import { clientIpFrom } from '../client-ip';
import { readCapped } from '../read-capped';
import { siteUrl } from '../site';

/** Plumbing shared by the connector's endpoints. None of them read the session cookie except the consent answer. */

/** The public address: SITE_URL (or Railway's domain), as in lib/google.ts; otherwise the host this request came in on (local development). */
export function publicOrigin(h: { get(name: string): string | null }): string {
  if (process.env.SITE_URL || process.env.RAILWAY_PUBLIC_DOMAIN) return new URL(siteUrl()).origin;
  const host = (h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost').split(',')[0].trim();
  const proto = (h.get('x-forwarded-proto') ?? 'http').split(',')[0].trim();
  return `${proto}://${host}`;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id, Mcp-Protocol-Version',
  'Access-Control-Max-Age': '86400',
};
export const preflight = () => new Response(null, { status: 204, headers: CORS });
export function withCors(r: Response): Response {
  const headers = new Headers(r.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  headers.set('Cache-Control', 'no-store');
  return new Response(r.body, { status: r.status, headers });
}
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => withCors(Response.json(body, { status, headers }));

/** Fixed-window limits, in memory: one server, and a restart only resets them. */
const windows = new Map<string, { n: number; start: number }>();
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    if (windows.size > 5000) for (const [k, v] of windows) if (now - v.start >= windowMs) windows.delete(k);
    windows.set(key, { n: 1, start: now });
    return true;
  }
  return ++w.n <= limit;
}
export const callerIp = (r: Request) => clientIpFrom(r.headers);

const MAX_BODY = 100_000;
/** Token and revocation requests: form-encoded (or JSON), credentials from HTTP Basic or the body. */
export async function readOAuthForm(request: Request): Promise<{ params: Record<string, string | undefined>; clientId: string | null; clientSecret: string | null }> {
  const params: Record<string, string | undefined> = {};
  const text = (await readCapped(request, MAX_BODY)) ?? '';
  try {
    const entries = (request.headers.get('content-type') ?? '').includes('application/json') ? Object.entries(JSON.parse(text) as object) : [...new URLSearchParams(text)];
    for (const [k, v] of entries) if (typeof v === 'string') params[k] = v;
  } catch { /* an unreadable body is an empty request: the endpoint answers invalid_request */ }
  let clientId = params.client_id ?? null, clientSecret = params.client_secret ?? null;
  const basic = request.headers.get('authorization')?.match(/^Basic\s+(\S+)$/i)?.[1];
  if (basic) {
    const [id, ...rest] = Buffer.from(basic, 'base64').toString('utf8').split(':');
    const decode = (s: string) => decodeURIComponent(s.replace(/\+/g, ' '));
    try { clientId = decode(id); clientSecret = decode(rest.join(':')); } catch { clientId = clientSecret = null; }
  }
  return { params, clientId, clientSecret };
}
