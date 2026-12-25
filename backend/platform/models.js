const mongoose = require("mongoose");

// Collections of the payments platform. Ids are the readable ones the engine makes, like pay_...
const define = (name, fields, indexes = []) => {
  const schema = new mongoose.Schema({ _id: String, merchantId: { type: String, required: true }, ...fields }, { versionKey: false, minimize: false });
  for (const [keys, options] of indexes) schema.index(keys, options);
  return mongoose.model(name, schema);
};
const Mixed = mongoose.Schema.Types.Mixed;

// The source of truth. The unique index is what makes concurrent changes safe: two requests
// that read version 4 both try to write version 5, and the database lets one through.
const PayEvent = define("PayEvent", { stream: String, version: Number, type: String, data: Mixed, at: String }, [[{ stream: 1, version: 1 }, { unique: true }], [{ at: 1 }]]);

// The current state of each payment, kept for fast lists. It can be rebuilt from the events.
const PayView = define(
  "PayView",
  { version: Number, status: String, method: String, createdAt: String, updatedAt: String, capturedAt: String, settlementId: String, customer: Mixed, doc: Mixed },
  [[{ merchantId: 1, createdAt: -1 }], [{ merchantId: 1, status: 1, createdAt: -1 }], [{ merchantId: 1, "customer.email": 1, createdAt: -1 }]]
);

const PayKey = define("PayKey", { request: String, paymentId: String, createdAt: { type: Date, default: Date.now, expires: "30d" } });
const PayDelivery = define(
  "PayDelivery",
  { paymentId: String, event: String, status: String, attempts: [Mixed], nextAt: Number, createdAt: String },
  [[{ nextAt: 1 }, { partialFilterExpression: { nextAt: { $type: "number" } } }], [{ merchantId: 1, createdAt: -1 }], [{ paymentId: 1 }]]
);
const PayConfig = define("PayConfig", { strategy: String, down: { type: [String], default: undefined }, breakers: Mixed, risk: Mixed, endpointUp: Boolean, webhookSecret: String });
const PaySettlement = define("PaySettlement", { amount: Number, received: Number, payments: Number, at: String }, [[{ merchantId: 1, at: -1 }]]);
const PayReconciliation = define("PayReconciliation", { at: String, matched: Number, captured: [Mixed], failed: [Mixed], mismatched: [Mixed] }, [[{ merchantId: 1, at: -1 }]]);
// Stands in for the banks' own databases.
const PayCharge = define("PayCharge", { processor: String, paymentId: String, amount: Number });
// Only a hash is kept, so a leaked database does not leak working keys.
const ApiKey = define("ApiKey", { hash: { type: String, unique: true }, hint: String, createdAt: { type: Date, default: Date.now }, lastUsedAt: Date }, [[{ merchantId: 1 }]]);
const AssistantCall = define("AssistantCall", { kind: String, source: String, output: Mixed, tokens: Mixed, at: { type: Date, default: Date.now } }, [[{ merchantId: 1, at: -1 }]]);

module.exports = { PayEvent, PayView, PayKey, PayDelivery, PayConfig, PaySettlement, PayReconciliation, PayCharge, ApiKey, AssistantCall };
