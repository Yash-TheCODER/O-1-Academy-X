// Compares our books with Razorpay and repairs what is missing. Run it on a schedule:
//   npm run reconcile
// Exits with code 1 if the ledger does not balance, so a cron job can alert on it.
require("dotenv").config();
const mongoose = require("mongoose");
const { reconcile } = require("../services/reconciliationService");

(async () => {
  await mongoose.connect(process.env.MONGODB_URL);
  const report = await reconcile();
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.balanced ? 0 : 1;
})()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
