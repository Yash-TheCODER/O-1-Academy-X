const axios = require("axios");

// Sends a transactional email through Brevo's HTTP API.
// Render's free web services block outbound SMTP ports (25/465/587), so a direct
// nodemailer connection times out there. Brevo's API runs over plain HTTPS.
const mailSender = async (email, title, body) => {
  if (!process.env.BREVO_API_KEY) {
    if (process.env.NODE_ENV === "production") throw new Error("BREVO_API_KEY is not set");
    // Local development without a mail key: print the text so sign-up still works.
    if (process.env.NODE_ENV !== "test") {
      const text = body.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      console.log(`[mail:dev] to=${email} subject="${title}"\n${text}`);
    }
    return { skipped: true };
  }

  const { data } = await axios.post(
    "https://api.brevo.com/v3/smtp/email",
    {
      sender: { email: process.env.BREVO_SENDER_EMAIL, name: "O(1) Academy X" },
      to: [{ email }],
      subject: title,
      htmlContent: body,
    },
    {
      headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
      timeout: 15000,
    }
  );
  return data;
};

// For mail that must not fail the request it belongs to (receipts, confirmations).
const sendInBackground = (...args) =>
  mailSender(...args).catch((error) => console.error("Mail failed:", error.response?.data?.message || error.message));

module.exports = mailSender;
module.exports.sendInBackground = sendInBackground;
