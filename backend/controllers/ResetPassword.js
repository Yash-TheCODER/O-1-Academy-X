const crypto = require("crypto");
const bcrypt = require("bcrypt");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const mailSender = require("../utils/mailSender");
const { passwordResetEmail } = require("../mail/templates");
const { findUserByEmail } = require("../utils/findUserByEmail");

const HOUR = 60 * 60 * 1000;
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

exports.resetPasswordToken = asyncHandler(async (req, res) => {
  const user = await findUserByEmail(req.body.email);
  if (user) {
    const token = crypto.randomBytes(32).toString("hex");
    await User.updateOne({ _id: user._id }, { token: hashToken(token), resetPasswordExpires: new Date(Date.now() + HOUR) });
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    await mailSender(user.email, "Reset your password", passwordResetEmail(`${frontendUrl}/update-password/${token}`));
  }

  res.json({ success: true, message: "If that email has an account, a reset link is on its way" });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const { password, token } = req.body;
  const user = await User.findOneAndUpdate(
    { token: hashToken(token), resetPasswordExpires: { $gt: new Date() } },
    { password: await bcrypt.hash(password, 10), $unset: { token: 1, resetPasswordExpires: 1 } }
  );
  if (!user) throw new ApiError(400, "That reset link is invalid or has expired. Request a new one");

  res.json({ success: true, message: "Password updated. You can log in now" });
});
