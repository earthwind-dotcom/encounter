import { getDb } from '@/lib/db';
import { authenticateClient, isFailure, revokeToken } from '@/lib/connector/oauth';
import { allow, callerIp, json, preflight, readOAuthForm } from '@/lib/connector/http';

export const dynamic = 'force-dynamic';

/** Claude disconnecting itself (RFC 7009). An unknown token still gets 200, as the RFC asks. */
export async function POST(request: Request) {
  if (!allow(`token:${callerIp(request)}`, 60, 60_000)) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '60' });
  const { params, clientId, clientSecret } = await readOAuthForm(request);
  const db = await getDb();
  const client = await authenticateClient(db, clientId, clientSecret);
  if (isFailure(client)) return json({ error: client.error, error_description: client.error_description }, client.status);
  await revokeToken(db, params.token, client.client_id);
  return json({});
}
export const OPTIONS = preflight;
