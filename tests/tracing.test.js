// tests/tracing.test.js  (Activity 14.4)
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../src/app');
const { lines } = require('../src/utils/logger');
const auth = require('./helpers');

test('one request can be traced across route and service layers', async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const app = await createApp();
  await mongoose.connection.collection('courses').deleteMany({ code: 'TST900' });
  await request(app).post('/api/v1/courses')
    .set({ Authorization: `Bearer ${auth.teacher()}`, 'x-correlation-id': 'trace-001' })
    .send({ code: 'TST900', title: 'Traced Course', department: 'CS', creditHours: 3, capacity: 30 });
  const mine = lines.filter(l => l.correlationId === 'trace-001').map(l => l.msg);
  expect(mine).toEqual(expect.arrayContaining(['request received', 'db: course persisted', 'request completed']));
  // and in that order: route -> service -> route
  expect(mine.indexOf('request received')).toBeLessThan(mine.indexOf('db: course persisted'));
  expect(mine.indexOf('db: course persisted')).toBeLessThan(mine.indexOf('request completed'));
  await mongoose.disconnect();
});

test('an unsafe client-supplied id is replaced by a fresh req- id', async () => {
  const app = await createApp();
  const res = await request(app).get('/health').set('x-correlation-id', 'bad id!');
  expect(res.headers['x-correlation-id']).toMatch(/^req-[0-9a-f-]{36}$/);
});
