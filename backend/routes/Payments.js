const router = require("express").Router();
const { capturePayment, verifyPayment, getPurchaseHistory } = require("../controllers/Payments");
const { auth, isStudent } = require("../middlewares/auth");
const { validate, schemas } = require("../middlewares/validate");

router.use(auth, isStudent);

router.post("/capturePayment", validate(schemas.capturePayment), capturePayment);
router.post("/verifyPayment", validate(schemas.verifyPayment), verifyPayment);
router.get("/history", getPurchaseHistory);

module.exports = router;
