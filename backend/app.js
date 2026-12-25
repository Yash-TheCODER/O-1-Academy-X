const express = require("express");
const compression = require("compression");
const cors = require("cors");
const helmet = require("helmet");
const mongoose = require("mongoose");
const morgan = require("morgan");

const { apiLimiter } = require("./middlewares/rateLimiters");
const { notFound, errorHandler } = require("./middlewares/errorHandler");
const { razorpayWebhook } = require("./controllers/Payments");

// Building the app is separate from starting it, so tests can use it without opening a port.
const createApp = () => {
  const app = express();
  app.set("trust proxy", 1); // Render sits in front of the API; rate limits need the real client IP.
  app.disable("x-powered-by");

  app.use(helmet());
  app.use(compression());
  // Sessions use the Authorization header, not cookies, so no credentials are allowed cross-origin.
  // Set CORS_ORIGINS (comma separated) to limit which sites may call the API.
  const origins = process.env.CORS_ORIGINS?.split(",").map((origin) => origin.trim()).filter(Boolean);
  app.use(cors({ origin: origins?.length ? origins : "*", exposedHeaders: ["Idempotent-Replay"], maxAge: 86400 }));
  if (process.env.NODE_ENV !== "test") app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));

  app.get("/", (req, res) => res.json({ success: true, message: "Nodal API" }));
  app.get("/health", (req, res) => {
    const databaseUp = mongoose.connection.readyState === 1;
    res.status(databaseUp ? 200 : 503).json({ success: databaseUp, database: databaseUp ? "up" : "down", uptime: Math.round(process.uptime()) });
  });

  // The webhook signature covers the exact bytes sent, so this must come before express.json().
  app.post("/api/v1/payment/webhook", express.raw({ type: "*/*", limit: "1mb" }), razorpayWebhook);

  app.use("/api", apiLimiter);
  app.use(express.json({ limit: "1mb" }));

  app.use("/api/v1/auth", require("./routes/User"));
  app.use("/api/v1/profile", require("./routes/Profile"));
  app.use("/api/v1/course", require("./routes/Course"));
  app.use("/api/v1/payment", require("./routes/Payments"));
  app.use("/api/v1/finance", require("./routes/Finance"));
  app.use("/api/v1/platform", require("./routes/Platform"));
  app.use("/api/v1/reach", require("./routes/Contact"));

  app.use(notFound);
  app.use(errorHandler);
  return app;
};

module.exports = createApp;
