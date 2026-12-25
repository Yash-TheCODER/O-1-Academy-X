require("dotenv").config();
const mongoose = require("mongoose");
const createApp = require("./app");
const { cloudinaryConnect } = require("./config/cloudinary");
const database = require("./config/database");
const { startWebhookWorker } = require("./platform");

const PORT = process.env.PORT || 4000;

const start = async () => {
  const missing = ["MONGODB_URL", "JWT_SECRET"].filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(", ")}. See .env.example`);

  cloudinaryConnect();
  // Listen first: /health can then report a database that is still connecting.
  const server = createApp().listen(PORT, () => console.log(`API listening on port ${PORT}`));

  // Let requests in progress finish when the host replaces this instance.
  const shutdown = () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);

  await database.connect();
  startWebhookWorker();
};

start().catch((error) => {
  console.error("Could not start the API:", error.message);
  process.exit(1);
});
