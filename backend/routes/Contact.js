const router = require("express").Router();
const { contactUsController } = require("../controllers/ContactUs");
const { mailLimiter } = require("../middlewares/rateLimiters");
const { validate, schemas } = require("../middlewares/validate");

router.post("/contact", mailLimiter, validate(schemas.contact), contactUsController);

module.exports = router;
