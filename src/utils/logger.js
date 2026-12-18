// src/utils/logger.js  (Activity 14.1)
const pino = require('pino');
const { AsyncLocalStorage } = require('node:async_hooks');

const als = new AsyncLocalStorage();
const lines = []; // captured log lines, used only by tests
const stream = process.env.NODE_ENV === 'test'
  ? { write: s => lines.push(JSON.parse(s)) }
  : process.stdout;

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  base: { service: 'crs-api' },
  redact: [
    'req.headers.authorization',
    'headers.authorization',
    'authorization',
    'password',
    '*.password',
    'accessToken',
    '*.accessToken',
  ],
  mixin() { // runs on every log call
    const store = als.getStore();
    return store ? { correlationId: store.correlationId } : {};
  },
}, stream);

module.exports = { logger, als, lines };
