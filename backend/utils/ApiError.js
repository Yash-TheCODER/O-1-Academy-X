// An error whose message is safe to show to the client.
// Anything else that gets thrown is reported as a generic 500 by the error handler.
class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

module.exports = ApiError;
