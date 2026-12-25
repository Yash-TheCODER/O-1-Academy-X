import { describeEvent } from "../../content/platform";
import { sourceUrl } from "../../content/source";

// Things that go wrong with money. Each one is run by the real engine, on its own clock,
// and returns what was written down: a list of [title, explanation, tone].

const MERCHANT = "scenario";
const SECOND = 1000;
const priya = { name: "Priya", email: "priya@example.com" };
const order = (extra) => ({ amount: 149900, instrument: { test: "ok" }, customer: priya, description: "Annual plan", ...extra });

const setUp = async () => {
  const { createMemoryStore, createPlatform } = await import("../../../backend/core/index.mjs");
  const clock = { now: Date.now() };
  const platform = createPlatform({ store: createMemoryStore(), now: () => clock.now, random: () => 0.5 });
  return { platform, clock, story: async (id) => (await platform.getPayment(MERCHANT, id)).events.map(describeEvent) };
};

export const SCENARIOS = [
  {
    id: "double", tab: "The double click",
    problem: "Priya taps Pay. Nothing seems to happen, so she taps again.",
    pattern: "Idempotency key",
    why: "Both taps carry the same key. A unique index in the database lets only the first one create a payment, and the second gets the first one's answer.",
    source: sourceUrl("backend/core/platform.mjs"),
    async run() {
      const { platform, story } = await setUp();
      const [first] = [await platform.createPayment(MERCHANT, order(), "checkout-42")];
      const second = await platform.createPayment(MERCHANT, order(), "checkout-42");
      return [...(await story(first.payment.id)), ["Second tap arrives", second.payment.id === first.payment.id ? "Same key, so she gets the same payment back. Nothing is charged." : "A second payment was made.", "info"]];
    },
    result: "Two taps, one charge.",
  },
  {
    id: "lost", tab: "The lost reply",
    problem: "The bank charges Priya, but the connection drops before its answer reaches us.",
    pattern: "Pending, then reconcile",
    why: "Silence is not a no. The payment waits as pending instead of trying another bank, and reconciliation asks the first bank what happened.",
    source: sourceUrl("backend/core/payment.mjs"),
    async run() {
      const { platform, clock, story } = await setUp();
      const { payment } = await platform.createPayment(MERCHANT, order({ instrument: { test: "lost_reply" } }));
      clock.now += 180 * SECOND;
      await platform.reconcile(MERCHANT);
      return story(payment.id);
    },
    result: "Charged once, and found three minutes later.",
  },
  {
    id: "outage", tab: "The bank outage",
    problem: "It is the evening of a festival sale, and the best bank stops answering.",
    pattern: "Circuit breaker and routing",
    why: "Connection refused means nobody was charged, so another bank is safe. After three failures the breaker opens and later customers skip the broken bank.",
    source: sourceUrl("backend/core/router.mjs"),
    async run() {
      const { platform, story } = await setUp();
      await platform.updateSettings(MERCHANT, { processor: { id: "banyan", up: false } });
      const { payment } = await platform.createPayment(MERCHANT, order());
      for (const name of ["a", "b"]) await platform.createPayment(MERCHANT, order({ customer: { name, email: `${name}@example.com` } }));
      const { payment: fourth } = await platform.createPayment(MERCHANT, order({ customer: { name: "c", email: "c@example.com" } }));
      return [...(await story(payment.id)), ["Three failures later, the breaker is open", `The fourth customer went straight to a working bank: ${fourth.attempts.length} attempt.`, "info"]];
    },
    result: "Priya never noticed.",
  },
  {
    id: "stolen", tab: "The stolen card",
    problem: "A script has a stolen card and tries it again and again with ₹1.",
    pattern: "Risk rules",
    why: "People do not pay five times in a minute. The velocity rule counts recent payments and stops the next one before a bank sees it.",
    source: sourceUrl("backend/core/risk.mjs"),
    async run() {
      const { platform, story } = await setUp();
      const tries = [];
      const bot = order({ amount: 100, customer: { name: "Script", email: "x@mailinator.com" }, description: "Test" });
      while (tries.length < 9 && tries.at(-1)?.status !== "failed") tries.push((await platform.createPayment(MERCHANT, bot)).payment);
      const before = tries.length - 1;
      return [[`${before} payments of ₹1 in a few seconds`, "Each one looks harmless.", "quiet"], ...(await story(tries.at(-1).id))];
    },
    result: "Blocked on the fifth try.",
  },
  {
    id: "dispute", tab: "The dispute",
    problem: "Priya tells her bank that she never got what she paid for.",
    pattern: "Holds in a double-entry ledger",
    why: "The money moves to an account of its own, so nobody can spend it or refund it a second time. The evidence decides where it goes next.",
    source: sourceUrl("backend/core/disputes.mjs"),
    async run() {
      const { platform, clock, story } = await setUp();
      const { payment } = await platform.createPayment(MERCHANT, order({ instrument: { test: "ok_card" } }));
      clock.now += 86400 * SECOND;
      await platform.openDispute(MERCHANT, payment.id, "not_received");
      const refused = await platform.refund(MERCHANT, payment.id).then(() => null, (error) => error.message);
      await platform.answerDispute(MERCHANT, payment.id, { items: ["access_log", "receipt"], summary: "She used the service that day." });
      await platform.decideDispute(MERCHANT, payment.id);
      const events = await story(payment.id);
      return [...events.slice(0, -2), ["Someone tries to refund it anyway", `Refused. ${refused}.`, "warn"], ...events.slice(-2)];
    },
    result: "Every rupee accounted for, at every step.",
  },
  {
    id: "webhook", tab: "The silent shop",
    problem: "The payment works, but the shop's own server is down and never hears about it.",
    pattern: "Outbox with backoff",
    why: "The message is saved together with the payment, so it cannot get lost. A worker sends it, and waits longer after each failure.",
    source: sourceUrl("backend/core/webhooks.mjs"),
    async run() {
      const { platform, clock, story } = await setUp();
      await platform.updateSettings(MERCHANT, { endpointUp: false });
      const { payment } = await platform.createPayment(MERCHANT, order());
      const steps = await story(payment.id);
      for (const wait of [0, 5, 15]) {
        clock.now += wait * SECOND;
        if (wait === 15) await platform.updateSettings(MERCHANT, { endpointUp: true });
        await platform.deliverWebhooks(MERCHANT);
        const [delivery] = (await platform.getPayment(MERCHANT, payment.id)).deliveries;
        const works = delivery.status === "delivered";
        steps.push([`${wait ? `${wait} seconds later: ` : ""}${works ? "the shop answers" : "the shop does not answer"}`, works ? "Delivered on the third try." : "The message stays in the outbox.", works ? "good" : "warn"]);
      }
      return steps;
    },
    result: "The customer did not wait for any of it.",
  },
];
