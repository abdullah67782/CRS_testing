const { HttpError } = require('../utils/errors');
const { logger } = require('../utils/logger');

// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    const body = { status: err.status, code: err.code };
    if (err.details) body.details = err.details;
    return res.status(err.status).json({ error: body });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { status: 400, code: 'BAD_JSON' } });
  }
  // Anything else is a bug: log it with the stack (and the correlation id, via the mixin),
  // but never leak internals to the client.
  logger.error({ err }, 'unhandled error');
  return res.status(500).json({ error: { status: 500, code: 'INTERNAL' } });
};
