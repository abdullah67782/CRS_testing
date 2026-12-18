// tests/helpers.js  (Activity 14.2): sign tokens directly, so tests do not depend on the login route
const jwt = require('jsonwebtoken');

const secret = () => process.env.JWT_ACCESS_SECRET || 'test-secret';
const token = (role, opts = {}) =>
  jwt.sign({ sub: 'u-' + role, role, email: role + '@test.local' }, secret(), { expiresIn: '5m', ...opts });

module.exports = {
  teacher: () => token('teacher'),
  student: () => token('student'),
  admin: () => token('admin'),
  expired: () => token('teacher', { expiresIn: -10 }),
  tampered: () => token('teacher').slice(0, -4) + 'aaaa',
};
