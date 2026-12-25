const jwt = require("jsonwebtoken");
const ApiError = require("../utils/ApiError");

const readToken = (req) => {
  const [scheme, token] = (req.get("Authorization") || "").split(" ");
  return scheme === "Bearer" && token ? token : null;
};

exports.auth = (req, res, next) => {
  const token = readToken(req);
  if (!token) return next(new ApiError(401, "Please log in to continue"));
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    next(new ApiError(401, "Your session has expired. Please log in again"));
  }
};

// For public routes that show a little more to a signed-in user.
exports.optionalAuth = (req, res, next) => {
  const token = readToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      // A stale token on a public page just means "not signed in".
    }
  }
  next();
};

const requireRole = (role) => (req, res, next) =>
  next(req.user?.accountType === role ? undefined : new ApiError(403, `This action is only available to ${role} accounts`));

exports.isStudent = requireRole("Student");
exports.isInstructor = requireRole("Instructor");
exports.isAdmin = requireRole("Admin");
