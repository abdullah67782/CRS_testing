// Graded lab tasks 1 and 2
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../src/app');
const auth = require('./helpers');

let app;
const good = { code: 'TSG101', title: 'Graded Course', department: 'CS', creditHours: 3, capacity: 30 };
const bearer = t => ({ Authorization: `Bearer ${t}` });
const URL = '/api/v1/courses';

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  app = await createApp();
});
beforeEach(async () => {
  await mongoose.connection.collection('courses').deleteMany({ code: /^TSG/ });
  await request(app).post(URL).set(bearer(auth.teacher())).send(good);
});
afterAll(async () => { await mongoose.disconnect(); });

describe('Task 1: the 404 contract for GET /api/v1/courses/:code', () => {
  test('happy path returns the course', async () => {
    const res = await request(app).get(`${URL}/TSG101`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { ...good, enrolled: 0 } });
  });
  test('unknown code returns the exact 404 body', async () => {
    const res = await request(app).get(`${URL}/NOPE999`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { status: 404, code: 'NOT_FOUND' } });
  });
});

describe('Task 2: PATCH /api/v1/courses/:code matrix', () => {
  test('valid change returns 200 and is stored', async () => {
    const res = await request(app).patch(`${URL}/TSG101`).set(bearer(auth.teacher()))
      .send({ title: 'Renamed Course', capacity: 40 });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ code: 'TSG101', title: 'Renamed Course', capacity: 40 });
    const again = await request(app).get(`${URL}/TSG101`);
    expect(again.body.data.title).toBe('Renamed Course');
  });
  test('changing the code returns 422 READ_ONLY_FIELD', async () => {
    const res = await request(app).patch(`${URL}/TSG101`).set(bearer(auth.teacher()))
      .send({ code: 'TSG999' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('READ_ONLY_FIELD');
    expect(res.body.error.details.map(d => d.field)).toEqual(['code']);
  });
  test('unknown course returns 404 NOT_FOUND', async () => {
    const res = await request(app).patch(`${URL}/NOPE999`).set(bearer(auth.teacher()))
      .send({ title: 'Does Not Matter' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { status: 404, code: 'NOT_FOUND' } });
  });
  test('a student token returns 403 FORBIDDEN', async () => {
    const res = await request(app).patch(`${URL}/TSG101`).set(bearer(auth.student()))
      .send({ title: 'Student Edit' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
  // extra rows of the matrix
  test('invalid value returns 422 VALIDATION_FAILED', async () => {
    const res = await request(app).patch(`${URL}/TSG101`).set(bearer(auth.teacher()))
      .send({ creditHours: 'three' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
  test('enrolled cannot be patched by the client', async () => {
    const res = await request(app).patch(`${URL}/TSG101`).set(bearer(auth.teacher()))
      .send({ enrolled: 99 });
    expect(res.status).toBe(422);
    const again = await request(app).get(`${URL}/TSG101`);
    expect(again.body.data.enrolled).toBe(0);
  });
  test('no token returns 401', async () => {
    const res = await request(app).patch(`${URL}/TSG101`).send({ title: 'Anonymous Edit' });
    expect(res.status).toBe(401);
  });
});
