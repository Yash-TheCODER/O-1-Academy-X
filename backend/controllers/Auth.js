const crypto = require("crypto");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const OTP = require("../models/OTP");
const Profile = require("../models/Profile");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { sendInBackground } = require("../utils/mailSender");
const { passwordUpdatedEmail } = require("../mail/templates");
const { findUserByEmail } = require("../utils/findUserByEmail");

exports.sendOTP = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (await findUserByEmail(email)) throw new ApiError(409, "That email already has an account. Try logging in");

  // Saving the document emails the code. It is never returned or logged:
  // the point of the code is to prove the person can read that inbox.
  const otp = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
  await OTP.create({ email, otp });

  res.json({ success: true, message: "We sent a code to your email" });
});

exports.signUp = asyncHandler(async (req, res) => {
  const { firstName, lastName, email, password, accountType, otp } = req.body;
  if (await findUserByEmail(email)) throw new ApiError(409, "That email already has an account. Try logging in");

  const latest = await OTP.findOne({ email }).sort({ createdAt: -1 });
  if (!latest) throw new ApiError(400, "That code has expired. Request a new one");
  if (latest.otp !== otp) throw new ApiError(400, "That code is not correct");

  const profile = await Profile.create({ gender: null, dateOfBirth: null, about: null, contactNumber: null });
  await User.create({
    firstName,
    lastName,
    email,
    accountType,
    password: await bcrypt.hash(password, 10),
    additionalDetails: profile._id,
    image: `https://api.dicebear.com/5.x/initials/svg?seed=${encodeURIComponent(`${firstName} ${lastName}`)}`,
  });
  await OTP.deleteMany({ email });

  res.status(201).json({ success: true, message: "Account created. You can log in now" });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await findUserByEmail(email).select("+password").populate("additionalDetails");

  // One message for both cases, so this route cannot be used to find out who has an account.
  if (!user || !(await bcrypt.compare(password, user.password))) throw new ApiError(401, "Email or password is incorrect");

  const token = jwt.sign({ id: user._id, email: user.email, accountType: user.accountType }, process.env.JWT_SECRET, { expiresIn: "24h" });
  const safeUser = user.toObject();
  delete safeUser.password;

  res.json({ success: true, token, user: safeUser, message: "Logged in" });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const user = await User.findById(req.user.id).select("+password");
  if (!user) throw new ApiError(404, "Account not found");
  if (!(await bcrypt.compare(oldPassword, user.password))) throw new ApiError(400, "Your current password is not correct");

  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();
  sendInBackground(user.email, "Your password was changed", passwordUpdatedEmail(user.firstName));

  res.json({ success: true, message: "Password updated" });
});
