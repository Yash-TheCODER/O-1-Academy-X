import { judge, RESPOND_WITHIN } from "./disputes.mjs";
import { ConflictError, DomainError } from "./errors.mjs";
import { journalFor, MERCHANT, settlementJournals, trialBalance } from "./ledger.mjs";
import { FEE_PERCENT, GST_PERCENT } from "./money.mjs";
import * as decide from "./payment.mjs";
import { evolve, replay, STATUS } from "./payment.mjs";
import { createProcessors, mask, PROCESSORS, TEST_INSTRUMENTS } from "./processors.mjs";
import { assess, DEFAULT_RISK, RULES } from "./risk.mjs";
import { breakerState, CLOSED, nextBreaker, rank, STRATEGIES } from "./router.mjs";
import { nextDelivery, PUBLIC_EVENTS, sign } from "./webhooks.mjs";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const STUCK_AFTER = 2 * MINUTE;
const KEY_IN_USE = 30 * 1000; // how long a request may take before a retry can take over its key
const REPAIR_AFTER = 10 * 1000;

export const DEFAULT_CONFIG = {
  strategy: "balanced",
  down: [], // processors switched off for testing
  risk: DEFAULT_RISK,
  endpointUp: true, // the merchant's webhook receiver
  webhookSecret: null,
};

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZabcdefghjkmnpqrstvwxyz";
const randomId = (prefix) => `${prefix}_${[...crypto.getRandomValues(new Uint8Array(14))].map((byte) => ALPHABET[byte % ALPHABET.length]).join("")}`;

// The use cases of the platform. It is given its storage, clock and randomness, so the same
// code runs on the server with MongoDB and in a visitor's browser with nothing but memory.
export function createPlatform({ store, now = Date.now, random = Math.random, newId = randomId }) {
  const iso = () => new Date(now()).toISOString();
  const processors = createProcessors({ records: store.records, random });

  async function getConfig(merchantId) {
    const saved = await store.getConfig(merchantId);
    return { ...DEFAULT_CONFIG, ...saved, breakers: { ...saved?.breakers } }; // a fresh object: merchants must never share one
  }

  // Saving events is the only write that decides anything. The view, the journal and the
  // webhooks are worked out from them, and can be written again at any time without harm.
  // Each step gets the payment as the step before left it, and all events go out in one write.
  async function commit(payment, ...steps) {
    const before = payment;
    const events = [];
    for (const step of steps) {
      const { type, data } = typeof step === "function" ? step(payment) : step;
      const event = { id: newId("evt"), stream: payment?.id ?? data.id, version: (payment?.version ?? 0) + 1, type, data, at: iso() };
      events.push(event);
      payment = evolve(payment, event);
    }
    await store.appendEvents(events);
    return project(before, events);
  }

  async function project(payment, events) {
    let current = payment;
    const writes = [];
    for (const event of events) {
      current = evolve(current, event);
      const journal = journalFor(event, current);
      if (journal) writes.push(store.postJournal({ ...journal, merchantId: current.merchantId, at: event.at }));
      if (PUBLIC_EVENTS[event.type]) {
        // Only stored here. A separate worker sends it, so a payment never waits for the merchant's server.
        writes.push(store.addDelivery({
          id: `dlv_${event.id}`, merchantId: current.merchantId, paymentId: current.id, event: PUBLIC_EVENTS[event.type],
          status: "waiting", attempts: [], nextAt: now(), createdAt: event.at,
        }));
      }
    }
    await Promise.all(writes);
    // The view goes last. Its version then proves that the journal and the webhooks are stored too,
    // and `repair` can find what a crash left behind by comparing versions.
    await store.savePayment(current);
    return current;
  }

  const load = async (merchantId, id) => {
    const payment = replay(await store.readEvents(id));
    // The same answer for "does not exist" and "belongs to someone else".
    if (payment?.merchantId !== merchantId) throw new DomainError("not_found", "We could not find that payment", 404);
    return payment;
  };

  // `opening` holds the first steps of a new payment, so they are saved together with "sent".
  async function route(opening, { merchantId, method }, config) {
    const candidates = rank(PROCESSORS, { strategy: config.strategy, breakers: config.breakers, method, now: now() });
    let payment = null;
    let steps = opening;
    for (const processor of candidates) {
      // Written before the call. If we crash now, the record shows that money may have moved.
      payment = await commit(payment, ...steps, (current) => decide.send(current, processor.id));
      const result = await processors.charge(processor, payment, !config.down.includes(processor.id));
      const before = config.breakers[processor.id] ?? CLOSED;
      const breaker = nextBreaker(before, result.outcome !== "unavailable", now());
      if (breaker !== before) {
        config.breakers[processor.id] = breaker;
        await store.saveConfig(merchantId, { breakers: config.breakers });
      }
      const answer = (current) => decide.answer(current, result);
      if (result.outcome === "approved") return commit(payment, answer, (current) => decide.capture(current));
      if (result.outcome === "timeout") return commit(payment, answer); // never try another bank: the first may have charged
      if (result.outcome === "declined") return commit(payment, answer, (current) => decide.fail(current, result.code, "The bank declined this payment"));
      steps = [answer]; // it was never reached, so the next bank is safe
    }
    return commit(payment, ...steps, (current) => decide.fail(current, "no_processor", "No processor could take this payment right now"));
  }

  const platform = {
    async createPayment(merchantId, input, idempotencyKey) {
      const { amount, method, instrument = {}, customer, description = "" } = input;
      const known = TEST_INSTRUMENTS.find(({ id }) => id === instrument.test);
      // The JSON text also serves to compare a repeated key with its first request.
      const text = JSON.stringify({
        merchantId, amount, method: known?.method ?? method, description, customer,
        instrument: known ? { label: mask(known.label), result: known.result, code: known.code, flagged: known.flagged } : { label: instrument.label ?? "test@upi" },
      });
      const request = JSON.parse(text);
      let draft = decide.create({ id: newId("pay"), ...request });

      if (idempotencyKey) {
        const claim = await store.claimKey(merchantId, idempotencyKey, text, draft.data.id, now());
        if (!claim.isNew) {
          if (claim.request !== text) {
            throw new DomainError("key_reused", "This idempotency key was already used for a different payment", 422);
          }
          const events = await store.readEvents(claim.paymentId);
          if (events.length) return { payment: replay(events), repeated: true };
          if (now() - claim.at < KEY_IN_USE) throw new ConflictError("The first request with this key is still being processed");
          // The first server stopped before it saved anything. Carry on under the id it chose, so
          // that even two retries at once can only create one payment.
          draft = decide.create({ id: claim.paymentId, ...request });
        }
      }

      const [config, history] = await Promise.all([getConfig(merchantId), store.recentPayments(merchantId, customer.email, 0)]);
      const recent = history.filter(({ createdAt }) => new Date(createdAt).getTime() >= now() - MINUTE);
      const risk = assess({ payment: draft.data, recent, known: history.length > 0, now: now() }, config.risk);
      const opening = [draft, (current) => decide.checkRisk(current, risk)];
      const payment =
        risk.decision === "block"
          ? await commit(null, ...opening, (current) => decide.fail(current, "blocked_by_risk", "Stopped before it reached a bank"))
          : await route(opening, request, config);
      return { payment, repeated: false };
    },

    async refund(merchantId, paymentId, { amount, reason } = {}) {
      const payment = await load(merchantId, paymentId);
      // Two refunds at once both read the same version. Only one can write the next.
      return commit(payment, decide.refund(payment, { refundId: newId("rfnd"), amount, reason }));
    },

    // In real life this call comes from the customer's bank.
    async openDispute(merchantId, paymentId, reason) {
      const payment = await load(merchantId, paymentId);
      const respondBy = new Date(now() + RESPOND_WITHIN).toISOString();
      return commit(payment, decide.dispute(payment, { disputeId: newId("disp"), reason, respondBy }));
    },
    async answerDispute(merchantId, paymentId, { items, summary = "" }) {
      const payment = await load(merchantId, paymentId);
      return commit(payment, decide.answerDispute(payment, { items, summary }));
    },
    // Lets the simulated bank decide. An unanswered dispute is lost once its deadline has passed.
    async decideDispute(merchantId, paymentId) {
      const payment = await load(merchantId, paymentId);
      if (payment.dispute?.status === "open" && now() < new Date(payment.dispute.respondBy).getTime()) {
        throw new DomainError("dispute_waiting", "The bank is still waiting for your evidence", 409);
      }
      const verdict = payment.dispute?.evidence ? judge(payment.dispute) : { outcome: "lost", note: "No evidence arrived before the deadline" };
      return commit(payment, decide.closeDispute(payment, verdict));
    },
    listDisputes: (merchantId) => store.listDisputes(merchantId),

    async getPayment(merchantId, id) {
      const payment = await load(merchantId, id);
      const [events, journal, deliveries] = await Promise.all([store.readEvents(id), store.journalOf(merchantId, id), store.deliveriesOf(merchantId, id)]);
      return { payment, events, journal, deliveries };
    },

    listPayments: (merchantId, query = {}) => store.listPayments(merchantId, { page: 1, limit: 20, ...query }),

    async overview(merchantId) {
      const since = now() - 24 * HOUR;
      const [stats, latest, config, accounts] = await Promise.all([
        store.stats(merchantId, since), store.listPayments(merchantId, { page: 1, limit: 8 }), getConfig(merchantId), store.accountTotals(merchantId),
      ]);
      return { ...stats, since: new Date(since).toISOString(), latest: latest.payments, processors: describeProcessors(config, stats), ledger: trialBalance(accounts), endpointUp: config.endpointUp };
    },

    async ledger(merchantId, { page = 1, limit = 20 } = {}) {
      const [accounts, journal] = await Promise.all([store.accountTotals(merchantId), store.journal(merchantId, { page, limit })]);
      return { ...trialBalance(accounts), ...journal };
    },

    // Where the money of each payment went: the merchant's share, our fee, tax and returns.
    async statement(merchantId) {
      const sums = {};
      for (const { type, account, debits, credits } of await store.typeTotals(merchantId)) sums[`${type}/${account}`] = credits - debits;
      const sum = (type, account) => sums[`${type}/${account}`] ?? 0;
      const fees = sum("payment", "fee_income");
      const tax = sum("payment", "gst_payable");
      return {
        collected: sum("payment", MERCHANT) + fees + tax,
        fees, tax,
        refunds: 0 - sum("refund", MERCHANT),
        disputesHeld: ["dispute_hold", "dispute_won", "dispute_lost"].reduce((held, type) => held + sum(type, "disputes_on_hold"), 0),
        disputesLost: 0 - sum("dispute_lost", "disputes_on_hold"),
        disputeCharges: 0 - sum("dispute_lost", MERCHANT),
        paidOut: 0 - sum("settlement", MERCHANT),
        due: Object.entries(sums).reduce((total, [key, value]) => (key.endsWith(`/${MERCHANT}`) ? total + value : total), 0),
        rates: FEE_PERCENT, gst: GST_PERCENT,
      };
    },

    // Runs once a day in production. Pays the merchant whatever the ledger says we owe.
    async settle(merchantId) {
      const accounts = await store.accountTotals(merchantId);
      const id = newId("setl");
      const { journals, payable, received } = settlementJournals(id, accounts);
      if (!payable) throw new DomainError("nothing_to_settle", "There is nothing to settle yet", 409);
      const payments = await store.unsettledPayments(merchantId);
      for (const journal of journals) await store.postJournal({ ...journal, merchantId, at: iso() });
      for (const { id: paymentId } of payments) {
        const payment = await load(merchantId, paymentId);
        await commit(payment, decide.settle(payment, id));
      }
      const settlement = { id, merchantId, amount: payable, received, payments: payments.length, at: iso() };
      await store.saveSettlement(settlement);
      return settlement;
    },
    listSettlements: (merchantId) => store.listSettlements(merchantId),

    // Asks each bank about the payments we are unsure of, and checks the ones we are sure of.
    async reconcile(merchantId, { stuckAfter = STUCK_AFTER } = {}) {
      const report = { id: newId("rec"), merchantId, at: iso(), matched: 0, captured: [], failed: [], mismatched: [] };
      for (const { id } of await store.openPayments(merchantId, now() - stuckAfter)) {
        let payment = await load(merchantId, id);
        const { processor } = payment.attempts.at(-1) ?? {};
        const charge = processor && (await processors.find(processor, id));
        if (payment.status === STATUS.SENT) payment = await commit(payment, decide.answer(payment, { outcome: "timeout", code: "no_reply", latency: 0 }));
        if (charge) {
          await commit(payment, decide.capture(payment, { late: true }));
          report.captured.push({ id, amount: payment.amount, processor });
        } else {
          await commit(payment, decide.fail(payment, "not_charged", "The bank has no record of this payment"));
          report.failed.push({ id, amount: payment.amount, processor });
        }
      }
      for (const { id, amount, processor } of await store.capturedPayments(merchantId)) {
        const charge = await processors.find(processor, id);
        if (charge?.amount === amount) report.matched += 1;
        else report.mismatched.push({ id, ours: amount, theirs: charge?.amount ?? 0, processor });
      }
      await store.saveReconciliation(report);
      return report;
    },
    listReconciliations: (merchantId) => store.listReconciliations(merchantId),

    async settings(merchantId) {
      const config = await getConfig(merchantId);
      const stats = await store.stats(merchantId, now() - 24 * HOUR);
      return {
        strategy: config.strategy,
        strategies: Object.entries(STRATEGIES).map(([id, { name, about }]) => ({ id, name, about })),
        processors: describeProcessors(config, stats),
        risk: { ...config.risk, rules: RULES.map(({ id, name, why, points }) => ({ id, name, why, points })) },
        endpointUp: config.endpointUp,
      };
    },
    async updateSettings(merchantId, changes) {
      const config = await getConfig(merchantId);
      const next = {};
      if (changes.strategy) {
        if (!STRATEGIES[changes.strategy]) throw new DomainError("invalid_strategy", "Unknown routing strategy");
        next.strategy = changes.strategy;
      }
      if (changes.processor) {
        const { id, up } = changes.processor;
        if (!PROCESSORS.some((processor) => processor.id === id)) throw new DomainError("invalid_processor", "Unknown processor");
        next.down = up ? config.down.filter((other) => other !== id) : [...new Set([...config.down, id])];
      }
      if (changes.risk) next.risk = { ...config.risk, ...changes.risk };
      if (changes.endpointUp !== undefined) next.endpointUp = changes.endpointUp;
      await store.saveConfig(merchantId, next);
      return platform.settings(merchantId);
    },

    // Sends whatever is due. A worker calls this every few seconds.
    async deliverWebhooks(merchantId) {
      const { endpointUp } = await getConfig(merchantId);
      for (const delivery of await store.dueDeliveries(merchantId, now())) {
        await store.saveDelivery(nextDelivery(delivery, endpointUp, now()));
      }
    },
    listDeliveries: (merchantId, query = {}) => store.listDeliveries(merchantId, { page: 1, limit: 20, ...query }),
    async replayDelivery(merchantId, id) {
      const delivery = await store.getDelivery(merchantId, id);
      if (!delivery) throw new DomainError("not_found", "We could not find that delivery", 404);
      const { endpointUp } = await getConfig(merchantId);
      const next = nextDelivery({ ...delivery, attempts: delivery.attempts.slice(-1) }, endpointUp, now());
      await store.saveDelivery({ ...next, attempts: [...delivery.attempts, next.attempts.at(-1)] });
      return next;
    },
    // The exact request a receiver gets. The secret is made the first time it is needed.
    async signedRequest(merchantId, id) {
      const delivery = await store.getDelivery(merchantId, id);
      if (!delivery) throw new DomainError("not_found", "We could not find that delivery", 404);
      if (!(await getConfig(merchantId)).webhookSecret) await store.saveConfig(merchantId, { webhookSecret: newId("whsec") });
      const [{ webhookSecret: secret }, payment] = await Promise.all([getConfig(merchantId), load(merchantId, delivery.paymentId)]);
      const body = JSON.stringify({ id: delivery.id, event: delivery.event, payment: { id: payment.id, amount: payment.amount, status: payment.status } });
      const timestamp = Math.floor(now() / 1000);
      return { secret, body, header: `t=${timestamp},v1=${await sign(secret, timestamp, body)}` };
    },

    // Finds payments whose events were saved but whose journal, webhooks or view were not, because
    // the server stopped in between, and finishes the job. The worker runs this every minute.
    async repair({ since = now() - HOUR } = {}) {
      const streams = await store.streamsBehind(since, now() - REPAIR_AFTER);
      for (const stream of streams) await project(null, await store.readEvents(stream));
      return streams.length;
    },

    // Rebuilds everything that is worked out from events. Used after a changed rule.
    async rebuild(merchantId, paymentId) {
      await load(merchantId, paymentId);
      return project(null, await store.readEvents(paymentId));
    },
  };

  const describeProcessors = (config, stats) =>
    PROCESSORS.map((processor) => ({
      ...processor,
      up: !config.down.includes(processor.id),
      breaker: breakerState(config.breakers[processor.id], now()),
      ...(stats.byProcessor[processor.id] ?? { attempts: 0, approved: 0, volume: 0 }),
    }));

  return platform;
}
