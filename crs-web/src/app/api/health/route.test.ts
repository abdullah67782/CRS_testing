// crs-web/src/app/api/health/route.test.ts  (Activity 14.5 contrast: no HTTP server needed)
import { GET } from './route';

afterEach(() => jest.restoreAllMocks());

test('health route reports down when the API is unreachable', async () => {
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('refused'));
  const res = await GET();
  expect(res.status).toBe(503);
  expect((await res.json()).status).toBe('down');
});

test('health route reports up when the API answers 200', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{"status":"ok"}', { status: 200 }));
  const res = await GET();
  expect(res.status).toBe(200);
  expect((await res.json()).status).toBe('up');
});
