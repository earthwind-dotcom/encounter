import { getDb } from '@/lib/db';
import { readCapped } from '@/lib/read-capped';
import { isFailure, registerClient } from '@/lib/connector/oauth';
import { allow, callerIp, json, preflight } from '@/lib/connector/http';

export const dynamic = 'force-dynamic';

/** How Claude introduces itself (RFC 7591). Registering grants nothing: a person still signs in and approves. */
export async function POST(request: Request) {
  if (!allow(`register:${callerIp(request)}`, 20, 3_600_000)) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '3600' });
  const text = await readCapped(request, 20_000);
  if (text === null) return json({ error: 'invalid_client_metadata', error_description: 'That is too long.' }, 413);
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* handled below */ }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'invalid_client_metadata', error_description: 'Send the client metadata as JSON.' }, 400);
  const r = await registerClient(await getDb(), body as Record<string, unknown>);
  return isFailure(r) ? json({ error: r.error, error_description: r.error_description }, r.status) : json(r, 201);
}
export const OPTIONS = preflight;
