// Admins can see the platform's books and settle payouts, so nobody can sign up as one.
// Create a normal account first, then run:  npm run make-admin -- you@example.com
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../models/User");

(async () => {
  const email = process.argv[2];
  if (!email) throw new Error("Usage: npm run make-admin -- you@example.com");
  await mongoose.connect(process.env.MONGODB_URL);
  const user = await User.findOneAndUpdate({ email }, { accountType: "Admin" });
  if (!user) throw new Error(`No account uses ${email}`);
  console.log(`${email} is now an admin. Log in again to use it`);
})()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
