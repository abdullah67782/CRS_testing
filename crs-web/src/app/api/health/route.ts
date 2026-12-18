// crs-web/src/app/api/health/route.ts
// A Next.js App Router route handler: a plain function over web-standard Request/Response.
const API_URL = process.env.API_URL ?? 'http://localhost:3000';

export async function GET(): Promise<Response> {
  try {
    const res = await fetch(`${API_URL}/health`, { cache: 'no-store', signal: AbortSignal.timeout(2000) });
    if (!res.ok) return Response.json({ status: 'down', api: res.status }, { status: 503 });
    return Response.json({ status: 'up' }, { status: 200 });
  } catch {
    return Response.json({ status: 'down' }, { status: 503 });
  }
}
