// src/middleware/correlation.js  (Activity 14.1, replaces requestLogger from Lab 1)
const crypto = require('node:crypto');
const { logger, als } = require('../utils/logger');

const SAFE = /^[A-Za-z0-9._-]{1,64}$/; // reject anything that could pollute logs

module.exports = function correlation(req, res, next) {
  const incoming = req.get('x-correlation-id');
  const correlationId = incoming && SAFE.test(incoming) ? incoming : `req-${crypto.randomUUID()}`;
  req.id = correlationId;
  res.set('x-correlation-id', correlationId); // echoed so clients can quote it in bug reports
  const start = process.hrtime.bigint();

  als.run({ correlationId }, () => {
    logger.info({ method: req.method, path: req.originalUrl }, 'request received');
    res.on('finish', () => {
      logger.info({
        correlationId, // explicit, in case 'finish' fires outside the async context
        method: req.method,
        path: req.route ? (res.locals.baseUrl ?? req.baseUrl) + req.route.path : req.originalUrl, // route pattern, not the raw URL
        status: res.statusCode,
        durationMs: Math.round(Number(process.hrtime.bigint() - start) / 1e6),
      }, 'request completed');
    });
    next();
  });
};
