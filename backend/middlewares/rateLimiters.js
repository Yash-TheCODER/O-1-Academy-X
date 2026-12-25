const { rateLimit } = require("express-rate-limit");

const MINUTE = 60 * 1000;

const limiter = (limit, windowMs, message, options) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === "test" && !process.env.TEST_RATE_LIMITS,
    message: { success: false, message },
    ...options,
  });

exports.apiLimiter = limiter(600, 15 * MINUTE, "Too many requests. Please slow down");
// Only failed attempts count, so a shared office or college IP is not locked out by normal logins.
exports.authLimiter = limiter(20, 15 * MINUTE, "Too many attempts. Please try again in 15 minutes", { skipSuccessfulRequests: true });
// These send email, so they are the easiest to abuse.
exports.mailLimiter = limiter(6, 15 * MINUTE, "Too many emails requested. Please try again in 15 minutes");
// Each call can cost money, so this is tighter than the rest of the API.
exports.assistantLimiter = limiter(40, 15 * MINUTE, "You have asked a lot of questions. Please try again in a few minutes");
