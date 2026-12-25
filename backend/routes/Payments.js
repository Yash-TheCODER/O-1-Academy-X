const router = require("express").Router();
const { capturePayment, verifyPayment, getPurchaseHistory, refundPurchase, reportProblem } = require("../controllers/Payments");
const { auth, isStudent } = require("../middlewares/auth");
const { validate, schemas } = require("../middlewares/validate");

router.use(auth, isStudent);

router.post("/capturePayment", validate(schemas.capturePayment), capturePayment);
router.post("/verifyPayment", validate(schemas.verifyPayment), verifyPayment);
router.post("/refund", validate(schemas.refund), refundPurchase);
router.post("/dispute", validate(schemas.dispute), reportProblem);
router.get("/history", getPurchaseHistory);

module.exports = router;
