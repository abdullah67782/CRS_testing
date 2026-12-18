// JWT middleware (as in Lab 5): roles student, teacher, admin
const jwt = require('jsonwebtoken');
const { HttpError } = require('../utils/errors');
const { jwtSecret } = require('../config');

function authenticate(req, res, next) {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme !== 'Bearer' || !token) return next(new HttpError(401, 'AUTH_REQUIRED'));
  try {
    req.user = jwt.verify(token, jwtSecret());
    return next();
  } catch (e) {
    return next(new HttpError(401, e.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID'));
  }
}

const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user && req.user.role) ? next() : next(new HttpError(403, 'FORBIDDEN'));

module.exports = { authenticate, requireRole };
