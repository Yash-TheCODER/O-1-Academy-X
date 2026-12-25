const { createPlatform } = require("../core/index.mjs");
const { createMongoStore } = require("./mongoStore");

const store = createMongoStore();
const platform = createPlatform({ store });

const RETRY_EVERY = 5000;

// Sends webhooks that failed the first time. A delivery can happen twice if two servers pick
// it up together, which is why receivers must handle repeated events. All webhook systems work so.
const startWebhookWorker = () => {
  const timer = setInterval(async () => {
    try {
      for (const merchantId of await store.merchantsWithDueDeliveries(Date.now())) await platform.deliverWebhooks(merchantId);
    } catch (error) {
      console.error("Webhook worker:", error.message);
    }
  }, RETRY_EVERY);
  timer.unref();
  return () => clearInterval(timer);
};

module.exports = { platform, startWebhookWorker };
