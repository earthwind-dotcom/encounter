import { getDb } from '@/lib/db';
import { authenticateClient, exchangeCode, isFailure, refreshGrant } from '@/lib/connector/oauth';
import { allow, callerIp, json, preflight, publicOrigin, readOAuthForm } from '@/lib/connector/http';

export const dynamic = 'force-dynamic';

/** An approved code (with its PKCE verifier) or a refresh token in, fresh tokens out. */
export async function POST(request: Request) {
  if (!allow(`token:${callerIp(request)}`, 60, 60_000)) return json({ error: 'rate_limited' }, 429, { 'Retry-After': '60' });
  const { params: p, clientId, clientSecret } = await readOAuthForm(request);
  const db = await getDb();
  const client = await authenticateClient(db, clientId, clientSecret);
  if (isFailure(client)) return json({ error: client.error, error_description: client.error_description }, client.status, { 'WWW-Authenticate': 'Basic realm="encounter"' });
  const r = p.grant_type === 'authorization_code'
    ? await exchangeCode(db, client, { code: p.code, redirectUri: p.redirect_uri, verifier: p.code_verifier, resource: p.resource }, publicOrigin(request.headers))
    : p.grant_type === 'refresh_token' ? await refreshGrant(db, client, p.refresh_token)
    : { error: 'unsupported_grant_type', error_description: 'Use authorization_code or refresh_token.', status: 400 };
  return isFailure(r) ? json({ error: r.error, error_description: r.error_description }, r.status) : json(r, 200, { Pragma: 'no-cache' });
}
export const OPTIONS = preflight;
