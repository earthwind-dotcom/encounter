import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { getDb } from '@/lib/db';
import { maybePurge } from '@/lib/auth';
import { readCapped } from '@/lib/read-capped';
import { identify } from '@/lib/connector/oauth';
import { allow, callerIp, json, preflight, publicOrigin, withCors } from '@/lib/connector/http';
import { buildServer } from '@/lib/connector/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * The MCP endpoint (Streamable HTTP, stateless). Signs in only with a bearer token from lib/connector/oauth.ts,
 * which is an admin's; the session cookie is ignored, so no website can reach it through a signed-in browser.
 */
export async function POST(request: Request): Promise<Response> {
  const origin = publicOrigin(request.headers);
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  const db = await getDb();
  await maybePurge(db); // at most once an hour: the 30 days hold even if nobody signs in
  const who = await identify(db, token);
  if (!who) {
    if (!allow(`mcp-fail:${callerIp(request)}`, 30, 60_000)) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '60' });
    const challenge = `Bearer realm="encounter", resource_metadata="${origin}/.well-known/oauth-protected-resource/api/mcp", scope="encounter"${token ? ', error="invalid_token"' : ''}`;
    return json({ error: 'unauthenticated' }, 401, { 'WWW-Authenticate': challenge });
  }
  if (!allow(`mcp:${who.connectionId}`, 180, 60_000)) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '60' });

  const body = await readCapped(request, 1_000_000);
  if (body === null) return json({ error: 'too_large' }, 413);
  const server = buildServer(who.user, origin);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return withCors(await transport.handleRequest(new Request(request.url, { method: 'POST', headers: request.headers, body })));
  } finally {
    await server.close();
  }
}

/** Stateless: no stream to open and no session to end. */
const notAllowed = () => json({ error: 'method_not_allowed' }, 405, { Allow: 'POST, OPTIONS' });
export function GET() {
  return notAllowed();
}
export function DELETE() {
  return notAllowed();
}
export const OPTIONS = preflight;
