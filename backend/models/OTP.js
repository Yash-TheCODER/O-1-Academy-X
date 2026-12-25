const mongoose = require("mongoose");
const mailSender = require("../utils/mailSender");
const { otpEmail } = require("../mail/templates");


const OTPSchema = new mongoose.Schema({
	email: {
		type: String,
		required: true,
		index: true,
	},
	otp: {
		type: String,
		required: true,
	},
	createdAt: {
		type: Date,
		default: Date.now,
		expires: 60 * 5,  // The document will be automatically deleted after 5 minutes of its creation time
	},
});


// Email the code before the document is saved, so a mail failure is reported to the user.
OTPSchema.pre("save", async function () {
	if (this.isNew) await mailSender(this.email, "Your verification code", otpEmail(this.otp));
});

module.exports = mongoose.model("OTP", OTPSchema);