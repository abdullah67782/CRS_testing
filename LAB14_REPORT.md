# Lab 14: API Testing and Structured Logging (CSC337)

**Name:** Muhammad Abdullah  
**Roll no:** SP23-BAI-027

System under test: the Express CRS API (`createApp()` in `src/app.js`), MongoDB, JWT roles `student`, `teacher`, `admin`.

## How to run

```powershell
npm install
npm test            # Jest + Supertest: 30 tests (API matrix, graded tasks, logging, tracing, Next.js route)
npm run test:api    # starts the API, waits for /health, runs Newman, stops the server
npm run build:collection   # regenerates postman/crs.collection.json and postman/local.env.json
powershell -ExecutionPolicy Bypass -File scripts\trace.ps1 -RollNo <yourRollNo>   # Activity 14.4 grep
```

No MongoDB is installed on this machine, so when `MONGO_URI` is not set the tests and `npm start` use an in-memory MongoDB 7.0 (`mongodb-memory-server`) and `npm start` seeds the demo users. With `MONGO_URI=mongodb://127.0.0.1:27017/crs_test` (as in CI) a real database is used and `npm run seed` creates the users. MongoDB 8.x could not start on this PC (missing Visual C++ runtime), so the version is pinned to 7.0.14 in `package.json`. `NODE_ENV=test` is set through `cross-env`, as the manual advises for Windows.

Demo accounts (Postman environment, seed script): `teacher@example.com`, `student@example.com`, `admin@example.com`, password `password123`. They are demo values only.

## Where each requirement is

| Requirement | File(s) | Result |
|---|---|---|
| 14.1 pino logger, levels, redaction, AsyncLocalStorage mixin | `src/utils/logger.js` | done |
| 14.1 correlation middleware, safe-id check, echo header, registered first | `src/middleware/correlation.js`, `src/app.js` | done |
| 14.1 data-layer log line `db: course persisted` | `src/services/course.service.js` | done |
| 14.1 `warn` on failed login (email, never password), `error` in error handler | `src/routes/auth.routes.js`, `src/middleware/errorHandler.js` | done |
| 14.2 token helper (teacher, student, admin, expired, tampered) | `tests/helpers.js` | done |
| 14.2 13-test matrix (success, validation, authentication, authorization) | `tests/courses.test.js` | 13 passing |
| 14.3 collection built by script, 4 folders, assertions, chained token | `scripts/buildCollection.js` → `postman/` | 0 failed |
| 14.4 grep one request across layers + automated test | `scripts/trace.ps1`, `tests/tracing.test.js` | done |
| 14.5 one command (`npm run test:api`), CI workflow, Next.js route test | `package.json`, `.github/workflows/api-tests.yml`, `crs-web/src/app/api/health/` | done |
| Task 1: 404 contract tests + Postman requests in 01_Success and 02_Validation | `tests/graded.test.js`, `scripts/buildCollection.js` | done |
| Task 2: PATCH matrix (200, 422 READ_ONLY_FIELD, 404, 403) + Postman requests | `src/routes/course.routes.js`, `tests/graded.test.js`, `scripts/buildCollection.js` | done |
| Task 3: redaction and levels proven by tests + grep output | `tests/logging.test.js`, below | done |
| Task 4: CI gate, red and green screenshots | `.github/workflows/api-tests.yml`, `screenshots/` | done (red run #2, green run #3) |

### API error contract

Every error has the same body: `{ "error": { "status", "code", "details?" } }`. Codes used: `VALIDATION_FAILED`, `READ_ONLY_FIELD` (422), `AUTH_REQUIRED`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `DUPLICATE_CODE` (409), `INTERNAL` (500, no internals leaked).

Roles: `POST` and `PATCH /courses` need teacher or admin, `DELETE` needs admin, `GET` is public.

Change from the manual's code: in the expired-token test the manual reads `res.body.code`. This API keeps one error format, so the test reads `res.body.error.code` (the manual says to adjust to your own implementation).

## Activity 14.1 checkpoint

`GET /health` with `x-correlation-id: trace-001` returns the same header and logs two JSON lines with `"correlationId":"trace-001"`. The header `x-correlation-id: bad id!` fails the `^[A-Za-z0-9._-]{1,64}$` check and a fresh id is used instead:

```
bad id replaced by: req-14fff28c-29d7-418a-9648-f258491cf477
```

(This is also tested automatically in `tests/tracing.test.js`.)

## Activity 14.2 checkpoint

```
PASS api tests/courses.test.js
  success:        lists courses, creates + Location, gets one by code, correlation id header
  validation:     empty body 422 (5 details), short title names field, wrong type 422, enrolled cannot be mass-assigned
  authentication: no token 401, tampered 401, expired 401 TOKEN_EXPIRED
  authorization:  student delete 403, admin delete 204 then 404
Tests: 13 passed, 13 total
```

Deliberate break: removing `requireRole('admin')` from `DELETE /courses/:code` gave `Tests: 1 failed, 12 passed`. The only failure was `authorization › a student cannot delete a course (403)`. The role check was then restored.

Full suite (`npm test`): 5 suites, **30 tests passed**.

## Activity 14.3 checkpoint

Collection folders: `01_Success` (health, three logins that save `token`, `studentToken`, `adminToken`, a reset step, list, create, get by code, patch), `02_Validation`, `03_Auth`, `04_Cleanup`. Collection-level tests check the `x-correlation-id` header and a response time under 500 ms on every request.

Two changes from the manual's script, so the run can be repeated: the cleanup deletes with an admin token (DELETE is admin-only here, so it gets 204 instead of 403 and PMN101 does not stay behind), and a reset step at the start removes PMN101 if an earlier run was aborted. "Malformed token" now really sends `Bearer not-a-jwt`.

```
│                requests │                19 │                0 │
│            test-scripts │                38 │                0 │
│              assertions │                68 │                0 │
EXIT: 0
```

Changing the expected status of "Create course" from 201 to 200 gave `assertions 68 | 1 failed`, `AssertionError status 201`, and **exit code 1**.

**Why is `{{token}}` saved by a script in the login request instead of pasted by hand?** Tokens expire (15 minutes here) and differ for every user and environment, so a pasted token goes stale and makes later requests fail for reasons that have nothing to do with the API. Saving it with `pm.environment.set` in the login test chains the requests, so the collection runs unattended in Newman and CI and also checks that login itself works.

## Activity 14.4: one request across layers

`scripts/trace.ps1 -RollNo <yourRollNo>` starts the server writing to `server.log`, creates `TRC101` with `x-correlation-id: task4-<rollNo>` and greps the log. Output of `scripts\trace.ps1 -RollNo sp23-bai-027`:

```
{"level":30,"time":1797611760072,"service":"crs-api","correlationId":"task4-sp23-bai-027","method":"POST","path":"/api/v1/courses","msg":"request received"}
{"level":30,"time":1797611760142,"service":"crs-api","correlationId":"task4-sp23-bai-027","event":"db.course.saved","code":"TRC101","msg":"db: course persisted"}
{"level":30,"time":1797611760149,"service":"crs-api","correlationId":"task4-sp23-bai-027","method":"POST","path":"/api/v1/courses/","status":201,"durationMs":77,"msg":"request completed"}
```

The order is route, service, route. The middle line comes from `course.service.js`, which never receives `req`: AsyncLocalStorage carries the id there. `tests/tracing.test.js` proves the same thing from the captured lines, and also checks the order.

**Discussion**

- *What does a correlation id give you in a microservice system?* Each service passes the id on in the `x-correlation-id` header to the next service, so every service logs the same id. One search in the log store then joins the whole request across services, which shows where it failed or where the time went. Clients can quote the id from the response header in a bug report.
- *What must never appear in a log line?* Passwords, access and refresh tokens, `Authorization` headers, API keys and secrets, full card numbers, and other sensitive personal data. Logs are copied to many systems and read by many people.
- *Which levels would you alert on?* `error` (50) and `fatal` (60) page someone at once. `warn` (40) is alerted on by rate, for example a spike of `login failed` lines from one email or IP (a brute-force attack). `info` and `debug` are for investigation, not alerts.

## Activity 14.5

- `npm run test:api` uses `start-server-and-test`: it starts the API, waits for `/health`, runs Newman, stops the server and returns Newman's exit code (0 on my run, 1 with the broken assertion).
- `.github/workflows/api-tests.yml` follows the manual: MongoDB 7 service, `npm ci`, `npm test`, `npm run seed` (the note says Newman needs seeded users), then `node scripts/buildCollection.js && npm run test:api`.
- Next.js contrast: `crs-web/src/app/api/health/route.ts` is a plain `GET()` over web-standard `Response`. `route.test.ts` mocks `fetch` and calls `GET()` directly, with no HTTP server: 503 `down` when the API is unreachable, 200 `up` when it answers. It runs in the same `npm test` through a second Jest project with `ts-jest`.

## Graded Task 1: the 404 contract

`tests/graded.test.js`:
- `GET /api/v1/courses/TSG101` returns 200 and exactly `{ data: { code, title, department, creditHours, capacity, enrolled: 0 } }`.
- `GET /api/v1/courses/NOPE999` returns 404 and exactly `{ error: { status: 404, code: 'NOT_FOUND' } }` (`toEqual`, so no extra fields).

Postman: "Get course by code" in `01_Success`, "Unknown course code (404 contract)" in `02_Validation` (exact body with `to.eql`).

## Graded Task 2: PATCH matrix

`PATCH /api/v1/courses/:code` (teacher or admin) updates only `title`, `department`, `creditHours`, `capacity`. Sending `code` is rejected with 422 `READ_ONLY_FIELD`.

| Case | Expected | Jest | Postman |
|---|---|---|---|
| valid change | 200, stored | ✓ | 01_Success "Patch course title" |
| changing code | 422 READ_ONLY_FIELD | ✓ | 02_Validation "Patch changing code" |
| unknown course | 404 NOT_FOUND | ✓ | 02_Validation "Patch unknown course" |
| student token | 403 FORBIDDEN | ✓ | 03_Auth "Student cannot patch" |
| extra: invalid value | 422 VALIDATION_FAILED | ✓ | |
| extra: `enrolled` only | 422, enrolled stays 0 | ✓ | |
| extra: no token | 401 | ✓ | |

## Graded Task 3: log redaction and levels

`tests/logging.test.js` (all passing):
1. A real login plus a request carrying the returned Bearer token: no captured line contains the password, the token or the word `Bearer`.
2. A careless `logger.info({ password, accessToken, req: { headers: { authorization } } })` comes out as `[Redacted]` for all three.
3. A failed login writes a `level: 40` line `login failed` with the email and the request's correlation id, and no password.
4. An unhandled error (the `Course.find` call mocked to throw) returns `{ error: { status: 500, code: 'INTERNAL' } }` and writes a `level: 50` `unhandled error` line with the same correlation id `boom-001` and the error message.

Grep output for one traced request (failed login, from `scripts/trace.ps1`):

```
{"level":30,"time":1797611760244,"service":"crs-api","correlationId":"task4-sp23-bai-027-badlogin","method":"POST","path":"/api/auth/login","msg":"request received"}
{"level":40,"time":1797611760527,"service":"crs-api","correlationId":"task4-sp23-bai-027-badlogin","email":"teacher@example.com","msg":"login failed"}
{"level":30,"time":1797611760593,"service":"crs-api","correlationId":"task4-sp23-bai-027-badlogin","method":"POST","path":"/api/auth/login","status":401,"durationMs":349,"msg":"request completed"}

--- secrets in server.log (should be 0) ---
0
```

## Graded Task 4: CI gate

Repository: https://github.com/abdullah67782/CRS_testing. The workflow `.github/workflows/api-tests.yml` runs `npm test` and `npm run test:api` (after `npm run seed`) on every push and pull request.

| Run | Commit | Result | Link |
|---|---|---|---|
| #1 first push | `Add roll number trace output to lab record` | green, all steps passed | [run 50281186844](https://github.com/abdullah67782/CRS_testing/actions/runs/50281186844) |
| #2 red | `Break one assertion (red CI run)`: `expect(res.status).toBe(200)` in "POST creates a course" | **failure** at `npm test` (exit code 1); seed and Newman steps skipped | [run 50281392216](https://github.com/abdullah67782/CRS_testing/actions/runs/50281392216) |
| #3 green | `Fix assertion (green CI run)`: back to `toBe(201)` | **success** | [run 50281662100](https://github.com/abdullah67782/CRS_testing/actions/runs/50281662100) |

Screenshots: `screenshots/task4-1-red-run.png` (red run), `screenshots/task4-2-green-run.png` (green run after the fix), `screenshots/task4-0-actions-list.png` (all three runs).

![Figure 1: red CI run #2, fails at npm test](screenshots/task4-1-red-run.png)
![Figure 2: green CI run #3 after the fix](screenshots/task4-2-green-run.png)
![Figure 3: all three workflow runs](screenshots/task4-0-actions-list.png)

## Viva answers

- **Why call `createApp()` instead of starting a server in the tests?** Supertest passes the app straight to an in-process server on a random port, so there are no fixed ports, no port clashes, no waiting for startup and nothing left running. Tests are faster and can run in parallel and in CI. It is why `createApp()` is split from `server.js`.
- **Why does the correlation id live in AsyncLocalStorage instead of a parameter?** Passing it as a parameter would mean adding it to every function signature in the route, service and data layers, and third-party code would drop it. AsyncLocalStorage keeps a per-request store that follows the async chain through every `await`, so any code, even code that never sees `req`, can log it through the logger's `mixin`.
- **Why validate the client-supplied id?** It is untrusted input written straight into logs and response headers. Without the strict `^[A-Za-z0-9._-]{1,64}$` check an attacker could inject line breaks to forge log lines, send huge strings to flood the logs, or put characters in that break log parsers. An invalid id is replaced by a fresh `req-<uuid>`.
- **Why test error codes and not only status numbers?** Many different failures share one status (401 can be missing, invalid or expired token; 422 can be validation or a read-only field). Clients branch on the code, for example refreshing the token only on `TOKEN_EXPIRED`, so the error body is part of the API contract and the tests must catch a changed code even when the status stays the same.
