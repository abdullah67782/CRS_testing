// scripts/buildCollection.js   ->   node scripts/buildCollection.js   (Activity 14.3 + graded tasks 1, 2)
// Built by script so the collection is reviewable in git and identical on every machine.
const fs = require('node:fs');

const test = (...lines) => ({ listen: 'test', script: { type: 'text/javascript', exec: lines } });
const req = (name, method, path, { body, auth = true, tokenVar = 'token', headers = [], tests = [] } = {}) => ({
  name,
  event: [test(...tests)],
  request: {
    method,
    header: [{ key: 'Content-Type', value: 'application/json' },
      ...(auth ? [{ key: 'Authorization', value: `Bearer {{${tokenVar}}}` }] : []),
      ...headers],
    url: { raw: `{{baseUrl}}${path}`, host: ['{{baseUrl}}'], path: path.split('/').filter(Boolean) },
    ...(body ? { body: { mode: 'raw', raw: JSON.stringify(body) } } : {}),
  },
});

const status = n => `pm.test('status ${n}', () => pm.response.to.have.status(${n}));`;
const code = c => `pm.test('error ${c}', () => pm.expect(pm.response.json().error.code).to.eql('${c}'));`;
const login = (who, varName) => req(`Login as ${who} (saves ${varName})`, 'POST', '/api/auth/login', {
  auth: false,
  body: { email: `{{${who}Email}}`, password: `{{${who}Password}}` },
  tests: [status(200), `pm.environment.set('${varName}', pm.response.json().accessToken);`],
});
const good = { code: 'PMN101', title: 'Postman Course', department: 'CS', creditHours: 3, capacity: 30 };

const collection = {
  info: { name: 'CRS API', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' },
  event: [test( // collection-level checks run for every request
    "pm.test('has correlation id header', () => pm.response.to.have.header('x-correlation-id'));",
    "pm.test('under 500 ms', () => pm.expect(pm.response.responseTime).to.be.below(500));")],
  item: [
    { name: '01_Success', item: [
      req('Health', 'GET', '/health', { auth: false, tests: [status(200)] }),
      login('teacher', 'token'),
      login('student', 'studentToken'),
      login('admin', 'adminToken'),
      req('Reset (remove PMN101 left by an aborted run)', 'DELETE', '/api/v1/courses/PMN101', { tokenVar: 'adminToken',
        tests: ["pm.test('204 or 404', () => pm.expect([204, 404]).to.include(pm.response.code));"] }),
      req('List courses', 'GET', '/api/v1/courses', { auth: false, tests: [status(200)] }),
      req('Create course', 'POST', '/api/v1/courses', { body: good,
        tests: [status(201), "pm.test('Location set', () => pm.response.to.have.header('Location'));"] }),
      // Task 1
      req('Get course by code', 'GET', '/api/v1/courses/PMN101', { auth: false, tests: [status(200),
        "pm.test('title matches', () => pm.expect(pm.response.json().data.title).to.eql('Postman Course'));"] }),
      // Task 2
      req('Patch course title', 'PATCH', '/api/v1/courses/PMN101', { body: { title: 'Postman Course II' },
        tests: [status(200),
          "pm.test('title changed', () => pm.expect(pm.response.json().data.title).to.eql('Postman Course II'));"] }),
    ] },
    { name: '02_Validation', item: [
      req('Missing fields', 'POST', '/api/v1/courses', { body: {}, tests: [status(422), code('VALIDATION_FAILED')] }),
      req('Wrong type', 'POST', '/api/v1/courses', { body: { ...good, code: 'PMN102', creditHours: 'x' },
        tests: [status(422)] }),
      // Task 1
      req('Unknown course code (404 contract)', 'GET', '/api/v1/courses/NOPE999', { auth: false, tests: [status(404),
        "pm.test('exact 404 body', () => pm.expect(pm.response.json()).to.eql({ error: { status: 404, code: 'NOT_FOUND' } }));"] }),
      // Task 2
      req('Patch changing code', 'PATCH', '/api/v1/courses/PMN101', { body: { code: 'PMN999' },
        tests: [status(422), code('READ_ONLY_FIELD')] }),
      req('Patch unknown course', 'PATCH', '/api/v1/courses/NOPE999', { body: { title: 'Nobody Home' },
        tests: [status(404), code('NOT_FOUND')] }),
    ] },
    { name: '03_Auth', item: [
      req('No token', 'POST', '/api/v1/courses', { auth: false, body: good, tests: [status(401), code('AUTH_REQUIRED')] }),
      req('Malformed token', 'DELETE', '/api/v1/courses/PMN101', { auth: false,
        headers: [{ key: 'Authorization', value: 'Bearer not-a-jwt' }], tests: [status(401), code('TOKEN_INVALID')] }),
      // Task 2
      req('Student cannot patch', 'PATCH', '/api/v1/courses/PMN101', { tokenVar: 'studentToken',
        body: { title: 'Student Edit' }, tests: [status(403), code('FORBIDDEN')] }),
      req('Teacher cannot delete', 'DELETE', '/api/v1/courses/PMN101', { tests: [status(403), code('FORBIDDEN')] }),
    ] },
    { name: '04_Cleanup', item: [
      req('Delete course (admin)', 'DELETE', '/api/v1/courses/PMN101', { tokenVar: 'adminToken', tests: [status(204)] }),
    ] },
  ],
};

const env = (key, value) => ({ key, value, enabled: true });
fs.mkdirSync('postman', { recursive: true });
fs.writeFileSync('postman/crs.collection.json', JSON.stringify(collection, null, 2));
fs.writeFileSync('postman/local.env.json', JSON.stringify({ name: 'local', values: [ // demo accounts from npm run seed
  env('baseUrl', 'http://localhost:3000'),
  env('teacherEmail', 'teacher@example.com'), env('teacherPassword', 'password123'),
  env('studentEmail', 'student@example.com'), env('studentPassword', 'password123'),
  env('adminEmail', 'admin@example.com'), env('adminPassword', 'password123'),
  env('token', ''), env('studentToken', ''), env('adminToken', ''),
] }, null, 2));
console.log('wrote postman/crs.collection.json and postman/local.env.json');
