const router = require("express").Router();
const api = require("../controllers/Platform");
const { auth } = require("../middlewares/auth");
const { assistantLimiter } = require("../middlewares/rateLimiters");
const { validate, schemas } = require("../middlewares/validate");

router.use(api.identify(auth));

router.route("/payments").get(validate(schemas.paymentQuery, "query"), api.listPayments).post(validate(schemas.payment), api.createPayment);
router.get("/payments/:id", api.getPayment);
router.post("/payments/:id/refunds", validate(schemas.paymentRefund), api.refund);

router.get("/disputes", api.listDisputes);
router.post("/payments/:id/dispute", validate(schemas.dispute), api.openDispute);
router.post("/payments/:id/dispute/answer", validate(schemas.disputeAnswer), api.answerDispute);
router.post("/payments/:id/dispute/decision", api.decideDispute);

router.get("/overview", api.overview);
router.get("/ledger", validate(schemas.pageQuery, "query"), api.ledger);
router.get("/statement", api.statement);
router.route("/settlements").get(api.listSettlements).post(api.settle);
router.route("/reconciliations").get(api.listReconciliations).post(api.reconcile);
router.route("/settings").get(api.settings).patch(validate(schemas.platformSettings), api.updateSettings);
router.get("/webhooks", validate(schemas.pageQuery, "query"), api.listDeliveries);
router.post("/webhooks/:id/replay", api.replayDelivery);
router.get("/webhooks/:id/request", api.signedRequest);

router.post("/payments/:id/explain", assistantLimiter, api.explain);
router.post("/payments/:id/dispute/draft", assistantLimiter, api.evidence);
router.post("/assistant", assistantLimiter, validate(schemas.question), api.ask);

router.use("/keys", api.signedInOnly);
router.route("/keys").get(api.listKeys).post(api.createKey);
router.delete("/keys/:id", api.deleteKey);

module.exports = router;
