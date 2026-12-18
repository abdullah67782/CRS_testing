// One error type for every expected failure. The body format is a contract:
// { error: { status, code, details? } }
class HttpError extends Error {
  constructor(status, code, details) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

module.exports = { HttpError };
