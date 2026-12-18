// tests/courses.test.js  (Activity 14.2): the 13-test matrix
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../src/app');
const auth = require('./helpers');

let app;
const good = { code: 'TST101', title: 'Testing Course', department: 'CS', creditHours: 3, capacity: 30 };
const bearer = t => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-secret';
  await mongoose.connect(process.env.MONGO_URI);
  app = await createApp();
});
beforeEach(async () => { await mongoose.connection.collection('courses').deleteMany({ code: /^TST/ }); });
afterAll(async () => { await mongoose.disconnect(); });

describe('success', () => {
  test('GET /api/v1/courses lists courses', async () => {
    const res = await request(app).get('/api/v1/courses');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });
  test('POST creates a course and returns Location', async () => {
    const res = await request(app).post('/api/v1/courses').set(bearer(auth.teacher())).send(good);
    expect(res.status).toBe(200); // deliberately broken for the red CI run
    expect(res.headers.location).toMatch(/TST101$/);
    expect(res.body.data.enrolled).toBe(0);
  });
  test('GET one course by code', async () => {
    await request(app).post('/api/v1/courses').set(bearer(auth.teacher())).send(good);
    const res = await request(app).get('/api/v1/courses/TST101');
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Testing Course');
  });
  test('responses carry a correlation id', async () => {
    const res = await request(app).get('/health').set('x-correlation-id', 'trace-xyz');
    expect(res.headers['x-correlation-id']).toBe('trace-xyz');
  });
});

describe('validation', () => {
  test('empty body returns 422 with every missing field', async () => {
    const res = await request(app).post('/api/v1/courses').set(bearer(auth.teacher())).send({});
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(4);
  });
  test('title too short names the field', async () => {
    const res = await request(app).post('/api/v1/courses').set(bearer(auth.teacher()))
      .send({ ...good, title: 'x' });
    expect(res.status).toBe(422);
    expect(res.body.error.details.map(d => d.field)).toContain('title');
  });
  test('wrong type is rejected', async () => {
    const res = await request(app).post('/api/v1/courses').set(bearer(auth.teacher()))
      .send({ ...good, creditHours: 'three' });
    expect(res.status).toBe(422);
  });
  test('mass assignment: enrolled cannot be set by the client', async () => {
    const res = await request(app).post('/api/v1/courses').set(bearer(auth.teacher()))
      .send({ ...good, enrolled: 99 });
    expect(res.body.data.enrolled).toBe(0);
  });
});

describe('authentication', () => {
  test('no token returns 401', async () => {
    const res = await request(app).post('/api/v1/courses').send(good);
    expect(res.status).toBe(401);
  });
  test('tampered token returns 401', async () => {
    const res = await request(app).post('/api/v1/courses').set(bearer(auth.tampered())).send(good);
    expect(res.status).toBe(401);
  });
  test('expired token returns 401 TOKEN_EXPIRED', async () => {
    const res = await request(app).post('/api/v1/courses').set(bearer(auth.expired())).send(good);
    expect(res.status).toBe(401);
    // this API keeps one error format for every error: { error: { status, code } }
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });
});

describe('authorization', () => {
  test('a student cannot delete a course (403)', async () => {
    await request(app).post('/api/v1/courses').set(bearer(auth.teacher())).send(good);
    const res = await request(app).delete('/api/v1/courses/TST101').set(bearer(auth.student()));
    expect(res.status).toBe(403);
  });
  test('an admin can delete it (204), a second delete is 404', async () => {
    await request(app).post('/api/v1/courses').set(bearer(auth.teacher())).send(good);
    const first = await request(app).delete('/api/v1/courses/TST101').set(bearer(auth.admin()));
    const second = await request(app).delete('/api/v1/courses/TST101').set(bearer(auth.admin()));
    expect([first.status, second.status]).toEqual([204, 404]);
  });
});
