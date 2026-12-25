// An error the caller can act on. `status` follows HTTP, so the API can pass it straight through.
export class DomainError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.status = status;
  }
}

// Someone else changed the same payment first. Load it again and decide again.
export class ConflictError extends DomainError {
  constructor(message = "This payment changed while we were working on it. Please try again") {
    super("conflict", message, 409);
  }
}
