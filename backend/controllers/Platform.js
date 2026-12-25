const crypto = require("crypto");
const { ApiKey } = require("../platform/models");
const { platform } = require("../platform");
const assistant = require("../services/assistantService");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const hash = (key) => crypto.createHash("sha256").update(key).digest("hex");

// Accepts either a signed-in user or an API key. Everything after this only sees merchantId.
exports.identify = (auth) => asyncHandler(async (req, res, next) => {
  const token = req.get("Authorization")?.replace(/^Bearer /, "");
  if (!token?.startsWith("nd_test_")) {
    return auth(req, res, (error) => {
      if (!error) req.merchantId = req.user.id;
      next(error);
    });
  }
  const key = await ApiKey.findOneAndUpdate({ hash: hash(token) }, { lastUsedAt: new Date() });
  if (!key) throw new ApiError(401, "That API key is not valid");
  req.merchantId = key.merchantId;
  next();
});
exports.signedInOnly = (req, res, next) => next(req.user ? undefined : new ApiError(403, "Log in to manage API keys"));

const send = (work, status = 200) => asyncHandler(async (req, res) => res.status(status).json({ success: true, data: await work(req) }));
const details = (req) => platform.getPayment(req.merchantId, req.params.id);

exports.createPayment = asyncHandler(async (req, res) => {
  const { payment, repeated } = await platform.createPayment(req.merchantId, req.body, req.get("Idempotency-Key"));
  if (repeated) res.set("Idempotent-Replay", "true");
  res.status(repeated ? 200 : 201).json({ success: true, data: { payment, repeated } });
});
exports.listPayments = send((req) => platform.listPayments(req.merchantId, req.query));
exports.getPayment = send(details);
exports.refund = send((req) => platform.refund(req.merchantId, req.params.id, req.body), 201);
exports.openDispute = send((req) => platform.openDispute(req.merchantId, req.params.id, req.body.reason), 201);
exports.answerDispute = send((req) => platform.answerDispute(req.merchantId, req.params.id, req.body));
exports.decideDispute = send((req) => platform.decideDispute(req.merchantId, req.params.id));
exports.listDisputes = send((req) => platform.listDisputes(req.merchantId));
exports.overview = send((req) => platform.overview(req.merchantId));
exports.ledger = send((req) => platform.ledger(req.merchantId, req.query));
exports.statement = send((req) => platform.statement(req.merchantId));
exports.settings = send((req) => platform.settings(req.merchantId));
exports.updateSettings = send((req) => platform.updateSettings(req.merchantId, req.body));
exports.settle = send((req) => platform.settle(req.merchantId), 201);
exports.listSettlements = send((req) => platform.listSettlements(req.merchantId));
exports.reconcile = send((req) => platform.reconcile(req.merchantId, { stuckAfter: 0 }), 201);
exports.listReconciliations = send((req) => platform.listReconciliations(req.merchantId));
exports.listDeliveries = send((req) => platform.listDeliveries(req.merchantId, req.query));
exports.replayDelivery = send((req) => platform.replayDelivery(req.merchantId, req.params.id));
exports.signedRequest = send((req) => platform.signedRequest(req.merchantId, req.params.id));

exports.explain = send(async (req) => assistant.explain(req.merchantId, await details(req)));
exports.evidence = send(async (req) => {
  const found = await details(req);
  if (!found.payment.dispute) throw new ApiError(409, "This payment has no dispute");
  return assistant.evidence(req.merchantId, found);
});
exports.ask = send((req) => assistant.ask(req.merchantId, platform, req.body.question));

exports.listKeys = send(async (req) => {
  const keys = await ApiKey.find({ merchantId: req.merchantId }).sort({ createdAt: -1 }).lean();
  return keys.map(({ _id, hint, createdAt, lastUsedAt }) => ({ id: _id, hint, createdAt, lastUsedAt }));
});
exports.createKey = send(async (req) => {
  if ((await ApiKey.countDocuments({ merchantId: req.merchantId })) >= 5) throw new ApiError(409, "Delete a key first. You can have five");
  const key = `nd_test_${crypto.randomBytes(24).toString("base64url")}`;
  await ApiKey.create({ _id: `key_${crypto.randomUUID()}`, merchantId: req.merchantId, hash: hash(key), hint: key.slice(-4) });
  return { key }; // the only time it is ever shown
}, 201);
exports.deleteKey = send(async (req) => {
  await ApiKey.deleteOne({ _id: req.params.id, merchantId: req.merchantId });
  return {};
});
