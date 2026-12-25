const router = require("express").Router();
const { login, signUp, sendOTP, changePassword } = require("../controllers/Auth");
const { resetPasswordToken, resetPassword } = require("../controllers/ResetPassword");
const { auth } = require("../middlewares/auth");
const { authLimiter, mailLimiter } = require("../middlewares/rateLimiters");
const { validate, schemas } = require("../middlewares/validate");

router.post("/login", authLimiter, validate(schemas.login), login);
router.post("/signup", authLimiter, validate(schemas.signup), signUp);
router.post("/sendotp", mailLimiter, validate(schemas.sendOtp), sendOTP);
router.post("/changepassword", authLimiter, auth, validate(schemas.changePassword), changePassword);
router.post("/reset-password-token", mailLimiter, validate(schemas.resetPasswordToken), resetPasswordToken);
router.post("/reset-password", authLimiter, validate(schemas.resetPassword), resetPassword);

module.exports = router;
