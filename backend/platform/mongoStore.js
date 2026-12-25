const LedgerTransaction = require("../models/LedgerTransaction");
const { PayEvent, PayView, PayKey, PayDelivery, PayConfig, PaySettlement, PayReconciliation, PayCharge } = require("./models");
const { ConflictError, withBalances } = require("../core/index.mjs");

// The engine's storage on the server. It has the same functions as core/memoryStore.mjs,
// and tests/platform.test.js runs the same checks against both.

const isDuplicate = (error) => error.code === 11000;
const fromDb = ({ _id, ...rest }) => ({ id: _id, ...rest });
const toDb = ({ id, ...rest }) => ({ _id: id, ...rest });
const iso = (time) => new Date(time).toISOString();
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const paged = (total, { page, limit }) => ({ total, page, totalPages: Math.max(1, Math.ceil(total / limit)) });

const views = async (query) => (await query.lean()).map(({ doc }) => doc);
const sideTotal = (side) => ({ $sum: { $cond: [{ $eq: ["$entries.side", side] }, "$entries.amount", 0] } });

const createMongoStore = () => ({
  async appendEvents(events) {
    try {
      // Straight to the driver: the engine has checked these already, and this is the hottest write.
      await PayEvent.collection.insertMany(events.map((event) => ({ ...toDb(event), merchantId: event.data.merchantId ?? "-" })), { ordered: true });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictError();
      throw error;
    }
  },
  readEvents: async (stream) => (await PayEvent.find({ stream }).sort({ version: 1 }).lean()).map(({ _id, stream: s, version, type, data, at }) => ({ id: _id, stream: s, version, type, data, at })),

  async streamsBehind(since, before) {
    const rows = await PayEvent.aggregate([
      { $match: { at: { $gte: iso(since), $lte: iso(before) } } },
      { $group: { _id: "$stream", version: { $max: "$version" } } },
      { $lookup: { from: PayView.collection.name, localField: "_id", foreignField: "_id", pipeline: [{ $project: { version: 1 } }], as: "view" } },
      { $match: { $expr: { $lt: [{ $ifNull: [{ $first: "$view.version" }, 0] }, "$version"] } } },
    ]);
    return rows.map(({ _id }) => _id);
  },

  async claimKey(merchantId, key, request, paymentId, at) {
    const _id = `${merchantId}:${key}`;
    try {
      await PayKey.create({ _id, merchantId, request, paymentId, createdAt: at });
      return { isNew: true };
    } catch (error) {
      if (!isDuplicate(error)) throw error;
      const first = await PayKey.findById(_id).lean();
      return { isNew: false, request: first.request, paymentId: first.paymentId, at: first.createdAt.getTime() };
    }
  },

  async savePayment(payment) {
    const { id, merchantId, version, status, method, createdAt, updatedAt, capturedAt, settlementId, customer } = payment;
    const view = { merchantId, version, status, method, createdAt, updatedAt, capturedAt, settlementId, customer, doc: payment };
    try {
      // Matches only an older view, so a slow writer can never undo a newer one.
      await PayView.updateOne({ _id: id, version: { $lte: version } }, { $set: view }, { upsert: true });
    } catch (error) {
      if (!isDuplicate(error)) throw error; // the saved view is newer
    }
  },
  async listPayments(merchantId, query) {
    const filter = { merchantId, ...(query.status && { status: query.status }), ...(query.method && { method: query.method }) };
    if (query.search) {
      const pattern = new RegExp(escape(query.search), "i");
      filter.$or = [{ _id: pattern }, { "customer.email": pattern }, { "customer.name": pattern }, { "doc.description": pattern }];
    }
    const [payments, total] = await Promise.all([
      views(PayView.find(filter).sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit)),
      PayView.countDocuments(filter),
    ]);
    return { payments, ...paged(total, query) };
  },
  recentPayments: (merchantId, email, since) => views(PayView.find({ merchantId, "customer.email": email, createdAt: { $gte: iso(since) } }).sort({ createdAt: -1 }).limit(20)),
  openPayments: (merchantId, before) => views(PayView.find({ merchantId, status: { $in: ["created", "sent", "pending"] }, updatedAt: { $lte: iso(before) } }).limit(500)),
  capturedPayments: (merchantId) => views(PayView.find({ merchantId, capturedAt: { $type: "string" } }).sort({ createdAt: -1 }).limit(5000)),
  unsettledPayments: (merchantId) => views(PayView.find({ merchantId, capturedAt: { $type: "string" }, settlementId: null }).limit(5000)),
  listDisputes: (merchantId) => views(PayView.find({ merchantId, "doc.dispute": { $exists: true } }).sort({ "doc.dispute.openedAt": -1 }).limit(200)),

  // The same numbers as `summarise` in the memory store, worked out by the database.
  async stats(merchantId, since) {
    const isCaptured = { $eq: [{ $type: "$capturedAt" }, "string"] };
    const isFailed = { $eq: ["$status", "failed"] };
    const isBlocked = { $and: [isFailed, { $eq: ["$doc.failure.code", "blocked_by_risk"] }] };
    const count = (condition) => ({ $sum: { $cond: [condition, 1, 0] } });
    const [{ totals, byHour, byProcessor }] = await PayView.aggregate([
      { $match: { merchantId, createdAt: { $gte: iso(since) } } },
      { $facet: {
        totals: [{ $group: {
          _id: null, payments: { $sum: 1 }, volume: { $sum: { $cond: [isCaptured, "$doc.amount", 0] } }, captured: count(isCaptured), blocked: count(isBlocked),
          failed: count({ $and: [isFailed, { $not: [isBlocked] }] }), pending: count({ $and: [{ $not: [isCaptured] }, { $not: [isFailed] }] }),
          rerouted: count({ $and: [isCaptured, { $gt: [{ $size: "$doc.attempts" }, 1] }] }),
        } }],
        byHour: [
          { $group: { _id: { $substrBytes: ["$createdAt", 0, 13] }, volume: { $sum: { $cond: [isCaptured, "$doc.amount", 0] } }, captured: count(isCaptured), failed: count(isFailed) } },
          { $sort: { _id: 1 } },
        ],
        byProcessor: [
          { $unwind: "$doc.attempts" },
          { $set: { won: { $or: [{ $eq: ["$doc.attempts.outcome", "approved"] }, { $eq: ["$doc.processor", "$doc.attempts.processor"] }] } } },
          { $group: { _id: "$doc.attempts.processor", attempts: { $sum: 1 }, approved: count("$won"), volume: { $sum: { $cond: ["$won", "$doc.amount", 0] } } } },
        ],
      } },
    ]);
    const { _id, ...sums } = totals[0] ?? { payments: 0, volume: 0, captured: 0, failed: 0, pending: 0, rerouted: 0, blocked: 0 };
    return {
      ...sums,
      byHour: byHour.map(({ _id: hour, ...row }) => ({ hour, ...row })),
      byProcessor: Object.fromEntries(byProcessor.map(({ _id: id, ...row }) => [id, row])),
    };
  },

  async postJournal({ at, ...entry }) {
    try {
      await LedgerTransaction.create({ ...entry, createdAt: at });
    } catch (error) {
      if (!isDuplicate(error)) throw error; // already recorded
    }
  },
  async journal(merchantId, query) {
    const [rows, total] = await Promise.all([
      LedgerTransaction.find({ merchantId }).sort({ createdAt: -1, _id: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
      LedgerTransaction.countDocuments({ merchantId }),
    ]);
    return { journal: rows.map(toJournal), ...paged(total, query) };
  },
  journalOf: async (merchantId, paymentId) => (await LedgerTransaction.find({ merchantId, paymentId }).sort({ createdAt: 1, _id: 1 }).lean()).map(toJournal),
  accountTotals: (merchantId) => totalsBy(merchantId, "$entries.account").then((rows) => withBalances(rows.map(({ _id, ...row }) => ({ account: _id, ...row })))),
  async typeTotals(merchantId) {
    const rows = await totalsBy(merchantId, { type: "$type", account: "$entries.account" });
    return rows.map(({ _id, ...row }) => ({ ..._id, ...row }));
  },

  async addDelivery(delivery) {
    await PayDelivery.create(toDb(delivery)).catch((error) => {
      if (!isDuplicate(error)) throw error;
    });
  },
  saveDelivery: async ({ id, ...delivery }) => void (await PayDelivery.updateOne({ _id: id }, { $set: delivery })),
  getDelivery: async (merchantId, id) => {
    const found = await PayDelivery.findOne({ _id: id, merchantId }).lean();
    return found ? fromDb(found) : undefined;
  },
  deliveriesOf: async (merchantId, paymentId) => (await PayDelivery.find({ merchantId, paymentId }).sort({ createdAt: 1 }).lean()).map(fromDb),
  dueDeliveries: async (merchantId, now) => (await PayDelivery.find({ merchantId, nextAt: { $lte: now, $type: "number" } }).limit(100).lean()).map(fromDb),
  merchantsWithDueDeliveries: (now) => PayDelivery.distinct("merchantId", { nextAt: { $lte: now, $type: "number" } }),
  async listDeliveries(merchantId, query) {
    const [rows, total] = await Promise.all([
      PayDelivery.find({ merchantId }).sort({ createdAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
      PayDelivery.countDocuments({ merchantId }),
    ]);
    return { deliveries: rows.map(fromDb), ...paged(total, query) };
  },

  async getConfig(merchantId) {
    const found = await PayConfig.findById(merchantId).lean();
    if (!found) return undefined;
    const { _id, merchantId: _owner, ...config } = found;
    return config;
  },
  saveConfig: async (merchantId, changes) => void (await PayConfig.updateOne({ _id: merchantId }, { $set: { ...changes, merchantId } }, { upsert: true })),

  saveSettlement: async (settlement) => void (await PaySettlement.create(toDb(settlement))),
  listSettlements: async (merchantId) => (await PaySettlement.find({ merchantId }).sort({ at: -1 }).limit(50).lean()).map(fromDb),
  saveReconciliation: async (report) => void (await PayReconciliation.create(toDb(report))),
  listReconciliations: async (merchantId) => (await PayReconciliation.find({ merchantId }).sort({ at: -1 }).limit(50).lean()).map(fromDb),

  records: {
    save: async ({ processor, paymentId, amount }) =>
      void (await PayCharge.updateOne({ _id: `${processor}:${paymentId}` }, { $setOnInsert: { processor, paymentId, amount, merchantId: "-" } }, { upsert: true })),
    async find(processor, paymentId) {
      const charge = await PayCharge.findById(`${processor}:${paymentId}`).lean();
      return charge ? { processor, paymentId, amount: charge.amount } : undefined;
    },
  },
});

const toJournal = ({ merchantId, type, reference, paymentId, memo, entries, createdAt }) => ({
  merchantId, type, reference, ...(paymentId && { paymentId }), memo, entries, at: createdAt.toISOString(),
});
const totalsBy = (merchantId, key) =>
  LedgerTransaction.aggregate([
    { $match: { merchantId } },
    { $unwind: "$entries" },
    { $group: { _id: key, debits: sideTotal("debit"), credits: sideTotal("credit") } },
  ]);

module.exports = { createMongoStore };
