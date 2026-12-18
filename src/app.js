// createApp() builds the app without opening a port, so Supertest can call it directly.
const express = require('express');
const mongoose = require('mongoose');
const correlation = require('./middleware/correlation');
const errorHandler = require('./middleware/errorHandler');
const { HttpError } = require('./utils/errors');

async function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.use(correlation); // first, so every later line carries the correlation id
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down' });
  });
  // remember the mount path: Express resets req.baseUrl when an error leaves the router
  const mount = (req, res, next) => { res.locals.baseUrl = req.baseUrl; next(); };
  app.use('/api/auth', mount, require('./routes/auth.routes'));
  app.use('/api/v1/courses', mount, require('./routes/course.routes'));

  app.use((req, res, next) => next(new HttpError(404, 'NOT_FOUND')));
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
