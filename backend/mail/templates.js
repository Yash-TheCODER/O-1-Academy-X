// User-supplied text ends up in these emails, so every value is escaped.
const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const frontendUrl = () => process.env.FRONTEND_URL || "http://localhost:3000";

const layout = ({ title, body, cta }) => `<!DOCTYPE html>
<html>
  <head><meta charset="UTF-8"><title>${title}</title></head>
  <body style="margin:0;background:#f4f5f7;font-family:Arial,sans-serif;color:#161D29;line-height:1.5">
    <div style="max-width:560px;margin:0 auto;padding:32px 20px">
      <p style="font-size:18px;font-weight:bold;margin:0 0 16px">O(1) Academy X</p>
      <div style="background:#ffffff;border-radius:8px;padding:28px">
        <h1 style="font-size:22px;margin:0 0 16px">${title}</h1>
        ${body}
        ${cta ? `<p style="margin:24px 0 0"><a href="${cta.url}" style="display:inline-block;background:#FFD60A;color:#000814;padding:12px 20px;border-radius:6px;font-weight:bold;text-decoration:none">${cta.label}</a></p>` : ""}
      </div>
    </div>
  </body>
</html>`;

exports.otpEmail = (otp) =>
  layout({
    title: "Verify your email",
    body: `<p>Use this code to finish creating your account:</p>
      <p style="font-size:30px;font-weight:bold;letter-spacing:6px;margin:16px 0">${escapeHtml(otp)}</p>
      <p>It expires in 5 minutes. If you did not ask for it, you can ignore this email.</p>`,
  });

exports.passwordResetEmail = (url) =>
  layout({
    title: "Reset your password",
    body: "<p>Use the button below to choose a new password. The link works once and expires in 1 hour.</p><p>If you did not ask for it, you can ignore this email.</p>",
    cta: { label: "Choose a new password", url },
  });

exports.passwordUpdatedEmail = (name) =>
  layout({
    title: "Your password was changed",
    body: `<p>Hi ${escapeHtml(name)}, the password for your account was just changed.</p><p>If this was not you, reset your password now.</p>`,
    cta: { label: "Reset password", url: `${frontendUrl()}/forgot-password` },
  });

exports.enrollmentEmail = (name, courseNames) =>
  layout({
    title: "You're enrolled",
    body: `<p>Hi ${escapeHtml(name)}, you now have access to:</p><ul>${courseNames.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>`,
    cta: { label: "Start learning", url: `${frontendUrl()}/dashboard/enrolled-courses` },
  });

exports.paymentReceiptEmail = (name, { amount, orderId, paymentId }) =>
  layout({
    title: "Payment received",
    body: `<p>Hi ${escapeHtml(name)}, we received your payment of <strong>₹${escapeHtml(amount)}</strong>.</p>
      <p>Order ID: ${escapeHtml(orderId)}<br>Payment ID: ${escapeHtml(paymentId)}</p>`,
    cta: { label: "View purchases", url: `${frontendUrl()}/dashboard/purchase-history` },
  });

const contactDetails = ({ firstname, lastname, email, phoneNo, message }) =>
  `<p>Name: ${escapeHtml(firstname)} ${escapeHtml(lastname)}<br>Email: ${escapeHtml(email)}<br>Phone: ${escapeHtml(phoneNo || "-")}</p>
   <p style="white-space:pre-line">${escapeHtml(message)}</p>`;

exports.contactConfirmationEmail = (form) =>
  layout({ title: "We got your message", body: `<p>Thanks for writing in. Here is a copy of what you sent:</p>${contactDetails(form)}` });

exports.contactNotificationEmail = (form) => layout({ title: "New contact message", body: contactDetails(form) });
