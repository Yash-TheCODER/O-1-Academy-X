const { createPlatform } = require("../core/index.mjs");
const { createMongoStore } = require("./mongoStore");

const store = createMongoStore();
const platform = createPlatform({ store });

const RETRY_EVERY = 5000;
const REPAIR_EVERY = 60_000;
const WEEK = 7 * 24 * 60 * 60 * 1000;

const every = (pause, name, job) => {
  const timer = setInterval(() => job().catch((error) => console.error(`${name}:`, error.message)), pause);
  timer.unref();
  return () => clearInterval(timer);
};

// Two jobs. The first finishes what a crashed server left half done, starting with the last week.
// The second sends webhooks. A delivery can happen twice if two servers pick it up together,
// which is why receivers must handle repeated events. All webhook systems work so.
const startWorkers = () => {
  platform.repair({ since: Date.now() - WEEK }).catch((error) => console.error("Repair:", error.message));
  const stops = [
    every(REPAIR_EVERY, "Repair", () => platform.repair()),
    every(RETRY_EVERY, "Webhooks", async () => {
      for (const merchantId of await store.merchantsWithDueDeliveries(Date.now())) await platform.deliverWebhooks(merchantId);
    }),
  ];
  return () => stops.forEach((stop) => stop());
};

module.exports = { platform, startWorkers };
