const asyncHandler = require("../utils/asyncHandler");
const mailSender = require("../utils/mailSender");
const { contactConfirmationEmail, contactNotificationEmail } = require("../mail/templates");

exports.contactUsController = asyncHandler(async (req, res) => {
  const inbox = process.env.CONTACT_INBOX || process.env.BREVO_SENDER_EMAIL;
  await mailSender(inbox, `Contact form: ${req.body.firstname}`, contactNotificationEmail(req.body));
  mailSender.sendInBackground(req.body.email, "We got your message", contactConfirmationEmail(req.body));
  res.json({ success: true, message: "Message sent" });
});
