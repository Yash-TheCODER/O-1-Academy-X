import { accountTotals } from "./ledger.mjs";
import { ConflictError } from "./errors.mjs";
import { STATUS } from "./payment.mjs";

const empty = () => ({ events: {}, payments: {}, keys: {}, journal: [], deliveries: {}, charges: {}, configs: {}, settlements: [], reconciliations: [] });
const newestFirst = (a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0);
const page = (rows, { page: current, limit }) => ({ total: rows.length, page: current, totalPages: Math.max(1, Math.ceil(rows.length / limit)), rows: rows.slice((current - 1) * limit, current * limit) });

export const matches = ({ status, method, search }) => (payment) =>
  (!status || payment.status === status) &&
  (!method || payment.method === method) &&
  (!search || [payment.id, payment.customer.email, payment.customer.name, payment.description].some((text) => text.toLowerCase().includes(search.toLowerCase())));

// Turns payments into the numbers on the overview. The Mongo store does the same in a query.
export const summarise = (payments) => {
  const stats = { payments: payments.length, volume: 0, captured: 0, failed: 0, pending: 0, rerouted: 0, blocked: 0, byProcessor: {}, byHour: {} };
  for (const payment of payments) {
    const hour = payment.createdAt.slice(0, 13);
    const bucket = (stats.byHour[hour] ??= { hour, volume: 0, captured: 0, failed: 0 });
    if (payment.capturedAt) {
      stats.captured += 1;
      stats.volume += payment.amount;
      bucket.captured += 1;
      bucket.volume += payment.amount;
      if (payment.attempts.length > 1) stats.rerouted += 1;
    } else if (payment.status === STATUS.FAILED) {
      bucket.failed += 1;
      if (payment.failure.code === "blocked_by_risk") stats.blocked += 1;
      else stats.failed += 1;
    } else stats.pending += 1;

    for (const { processor, outcome } of payment.attempts) {
      const row = (stats.byProcessor[processor] ??= { attempts: 0, approved: 0, volume: 0 });
      row.attempts += 1;
      if (outcome === "approved" || payment.processor === processor) {
        row.approved += 1;
        row.volume += payment.amount;
      }
    }
  }
  return { ...stats, byHour: Object.values(stats.byHour).sort((a, b) => a.hour.localeCompare(b.hour)) };
};

// Keeps everything in one plain object. `load` and `save` connect it to localStorage in the
// browser. Tests leave them out. Everything returned is a copy.
export function createMemoryStore({ load = () => null, save = () => {} } = {}) {
  let db = load() ?? empty();
  const copy = (value) => (value === undefined ? undefined : structuredClone(value));
  const changed = () => save(db);
  const ownPayments = (merchantId) => Object.values(db.payments).filter((payment) => payment.merchantId === merchantId);
  const ownJournal = (merchantId) => db.journal.filter((entry) => entry.merchantId === merchantId);
  const ownDeliveries = (merchantId) => Object.values(db.deliveries).filter((delivery) => delivery.merchantId === merchantId);
  const byDate = (key) => (a, b) => b[key].localeCompare(a[key]);

  return {
    reset() {
      db = empty();
      changed();
    },

    async appendEvents(events) {
      const stream = (db.events[events[0].stream] ??= []);
      if (events[0].version !== stream.length + 1) throw new ConflictError();
      stream.push(...copy(events));
      changed();
    },
    readEvents: async (stream) => copy(db.events[stream] ?? []),

    // Payments with newer events than their saved view, looking at events between two moments.
    async streamsBehind(since, before) {
      const recent = ([, events]) => events.some(({ at }) => at >= new Date(since).toISOString() && at <= new Date(before).toISOString());
      return Object.entries(db.events).filter(recent).filter(([id, events]) => (db.payments[id]?.version ?? 0) < events.length).map(([id]) => id);
    },

    async claimKey(merchantId, key, request, paymentId, at) {
      const id = `${merchantId}:${key}`;
      if (db.keys[id]) return { isNew: false, ...db.keys[id] };
      db.keys[id] = { request, paymentId, at };
      changed();
      return { isNew: true };
    },

    async savePayment(payment) {
      if ((db.payments[payment.id]?.version ?? 0) > payment.version) return; // a newer view is already saved
      db.payments[payment.id] = copy(payment);
      changed();
    },
    async listPayments(merchantId, query) {
      const { rows, ...rest } = page(ownPayments(merchantId).filter(matches(query)).sort(newestFirst), query);
      return { payments: copy(rows), ...rest };
    },
    recentPayments: async (merchantId, email, since) =>
      copy(ownPayments(merchantId).filter((payment) => payment.customer.email === email && new Date(payment.createdAt).getTime() >= since)),
    openPayments: async (merchantId, before) =>
      copy(ownPayments(merchantId).filter(({ status, updatedAt }) => ["created", "sent", "pending"].includes(status) && new Date(updatedAt).getTime() <= before)),
    capturedPayments: async (merchantId) => copy(ownPayments(merchantId).filter(({ capturedAt }) => capturedAt)),
    unsettledPayments: async (merchantId) => copy(ownPayments(merchantId).filter(({ capturedAt, settlementId }) => capturedAt && !settlementId)),
    listDisputes: async (merchantId) => copy(ownPayments(merchantId).filter(({ dispute }) => dispute).sort((a, b) => b.dispute.openedAt.localeCompare(a.dispute.openedAt))),
    stats: async (merchantId, since) => summarise(ownPayments(merchantId).filter(({ createdAt }) => new Date(createdAt).getTime() >= since)),

    async postJournal(entry) {
      if (db.journal.some(({ reference }) => reference === entry.reference)) return;
      db.journal.push(copy(entry));
      changed();
    },
    async journal(merchantId, query) {
      const { rows, ...rest } = page(ownJournal(merchantId).reverse(), query);
      return { journal: copy(rows), ...rest };
    },
    journalOf: async (merchantId, paymentId) => copy(ownJournal(merchantId).filter((entry) => entry.paymentId === paymentId)),
    accountTotals: async (merchantId) => accountTotals(ownJournal(merchantId)),
    async typeTotals(merchantId) {
      const types = Map.groupBy ? Map.groupBy(ownJournal(merchantId), ({ type }) => type) : ownJournal(merchantId).reduce((map, entry) => map.set(entry.type, [...(map.get(entry.type) ?? []), entry]), new Map());
      return [...types].flatMap(([type, entries]) => accountTotals(entries).map((row) => ({ type, ...row })));
    },

    async addDelivery(delivery) {
      db.deliveries[delivery.id] ??= copy(delivery);
      changed();
    },
    async saveDelivery(delivery) {
      db.deliveries[delivery.id] = copy(delivery);
      changed();
    },
    getDelivery: async (merchantId, id) => copy(ownDeliveries(merchantId).find((delivery) => delivery.id === id)),
    deliveriesOf: async (merchantId, paymentId) => copy(ownDeliveries(merchantId).filter((delivery) => delivery.paymentId === paymentId)),
    dueDeliveries: async (merchantId, now) => copy(ownDeliveries(merchantId).filter(({ nextAt }) => nextAt !== null && nextAt <= now)),
    async listDeliveries(merchantId, query) {
      const { rows, ...rest } = page(ownDeliveries(merchantId).sort(newestFirst), query);
      return { deliveries: copy(rows), ...rest };
    },

    getConfig: async (merchantId) => copy(db.configs[merchantId]),
    async saveConfig(merchantId, changes) {
      db.configs[merchantId] = { ...db.configs[merchantId], ...copy(changes) };
      changed();
    },

    async saveSettlement(settlement) {
      db.settlements.push(copy(settlement));
      changed();
    },
    listSettlements: async (merchantId) => copy(db.settlements.filter((row) => row.merchantId === merchantId).sort(byDate("at"))),
    async saveReconciliation(report) {
      db.reconciliations.push(copy(report));
      changed();
    },
    listReconciliations: async (merchantId) => copy(db.reconciliations.filter((row) => row.merchantId === merchantId).sort(byDate("at"))),

    // The simulated banks' own records.
    records: {
      async save(charge) {
        db.charges[`${charge.processor}:${charge.paymentId}`] = copy(charge);
        changed();
      },
      find: async (processor, paymentId) => copy(db.charges[`${processor}:${paymentId}`]),
    },
  };
}
