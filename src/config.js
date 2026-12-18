// Read at call time, so tests can set the env var before the first request.
function jwtSecret() {
  const s = process.env.JWT_ACCESS_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_ACCESS_SECRET is required in production');
  return 'test-secret';
}

module.exports = { jwtSecret };
