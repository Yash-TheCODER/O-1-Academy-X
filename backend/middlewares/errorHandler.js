const ApiError = require("../utils/ApiError");
const { DomainError } = require("../core/index.mjs");

exports.notFound = (req, res, next) => next(new ApiError(404, `No route for ${req.method} ${req.path}`));

// Turns every error into the same { success, message } shape the client expects.
// Express only treats a function with four arguments as an error handler.
// eslint-disable-next-line no-unused-vars
exports.errorHandler = (error, req, res, next) => {
  let { status, message } = error;

  if (error.name === "CastError") {
    status = 400;
    message = "That id is not valid";
  } else if (error.name === "ValidationError") {
    status = 400;
  } else if (error.code === 11000) {
    status = 409;
    message = "That already exists";
  } else if (error.type === "entity.parse.failed") {
    message = "The request body is not valid JSON";
  }

  if (!status || status >= 500) {
    if (!(error instanceof ApiError || error instanceof DomainError)) {
      console.error(`${req.method} ${req.originalUrl}`, error);
      message = "Something went wrong. Please try again";
    }
    status ||= 500;
  }

  res.status(status).json({ success: false, message, ...(error instanceof DomainError && { code: error.code }), ...(error.details && { errors: error.details }) });
};
