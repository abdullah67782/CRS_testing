// Graded task 3: log redaction and levels
const request = require('supertest');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const createApp = require('../src/app');
const User = require('../src/models/user.model');
const Course = require('../src/models/course.model');
const { logger, lines } = require('../src/utils/logger');
const auth = require('./helpers');

const EMAIL = 'logtest@test.local';
const PASSWORD = 'Sup3r-Secret-Pa55';
let app;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await User.deleteMany({ email: EMAIL });
  await User.create({ email: EMAIL, passwordHash: await bcrypt.hash(PASSWORD, 4), role: 'teacher' });
  app = await createApp();
});
beforeEach(() => { lines.length = 0; });
afterEach(() => { jest.restoreAllMocks(); });
afterAll(async () => {
  await User.deleteMany({ email: EMAIL });
  await mongoose.disconnect();
});

const raw = () => lines.map(l => JSON.stringify(l)).join('\n');

test('a login request never writes the password or the token into any log line', async () => {
  const res = await request(app).post('/api/auth/login')
    .set('x-correlation-id', 'login-ok-1')
    .send({ email: EMAIL, password: PASSWORD });
  expect(res.status).toBe(200);
  const token = res.body.accessToken;
  expect(token).toBeTruthy();

  // use the token, so the Authorization header passes through the logging middleware too
  await request(app).get('/api/v1/courses').set('Authorization', `Bearer ${token}`);

  expect(lines.length).toBeGreaterThan(0);
  expect(raw()).not.toContain(PASSWORD);
  expect(raw()).not.toContain(token);
  expect(raw().toLowerCase()).not.toContain('bearer');
});

test('the logger redacts password, authorization and accessToken if code logs them by mistake', () => {
  const token = auth.teacher();
  logger.info({
    password: PASSWORD,
    accessToken: token,
    req: { headers: { authorization: `Bearer ${token}` } },
  }, 'careless log call');
  const line = lines.find(l => l.msg === 'careless log call');
  expect(line.password).toBe('[Redacted]');
  expect(line.accessToken).toBe('[Redacted]');
  expect(line.req.headers.authorization).toBe('[Redacted]');
  expect(raw()).not.toContain(PASSWORD);
  expect(raw()).not.toContain(token);
});

test('a failed login produces a warn line with the email and no password', async () => {
  const res = await request(app).post('/api/auth/login')
    .set('x-correlation-id', 'login-bad-1')
    .send({ email: EMAIL, password: 'wrong-password' });
  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('INVALID_CREDENTIALS');

  const warn = lines.find(l => l.msg === 'login failed');
  expect(warn).toMatchObject({ level: 40, email: EMAIL, correlationId: 'login-bad-1' });
  expect(raw()).not.toContain('wrong-password');
});

test('an unhandled error produces an error line with the request correlation id', async () => {
  jest.spyOn(Course, 'find').mockImplementation(() => { throw new Error('database exploded'); });

  const res = await request(app).get('/api/v1/courses').set('x-correlation-id', 'boom-001');
  expect(res.status).toBe(500);
  expect(res.body).toEqual({ error: { status: 500, code: 'INTERNAL' } }); // no internals leaked

  const err = lines.find(l => l.level === 50);
  expect(err).toMatchObject({ msg: 'unhandled error', correlationId: 'boom-001' });
  expect(err.err.message).toBe('database exploded');
  const completed = lines.find(l => l.msg === 'request completed' && l.correlationId === 'boom-001');
  expect(completed.status).toBe(500);
});
