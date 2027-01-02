import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Db } from '../db';
import type { User } from '../auth';
import { HAS_STEP, provedWithin, RECENT_MINUTES_AWAY, stepDone, stepRequired } from '../second-step';

/**
 * OAuth 2.1 for the Claude connector, the way the MCP spec asks for it:
 *   - discovery: /.well-known/oauth-protected-resource (RFC 9728) and /.well-known/oauth-authorization-server (RFC 8414)
 *   - dynamic client registration (RFC 7591), limited to Claude's own callback and this computer (Claude Code)
 *   - authorization code + PKCE S256 only, resource indicator (RFC 8707) checked
 *   - one-hour access tokens; refresh tokens work once, and a reused one ends the connection
 * Only SHA-256 hashes of secrets, codes and tokens are stored. A connection acts as the person who approved it.
 * Admins only: the role is read again when a code is exchanged, when a token is refreshed and on every call,
 * so someone who stops being an admin loses Claude at the same moment. The approval itself needs a session that has done
 * the second sign-in step, if the admin has one or this server requires one (src/lib/second-step.ts).
 */
export const SCOPE = 'encounter';
export const ACCESS_TTL_S = 3600;
export const REFRESH_TTL_DAYS = 60;
const CODE_TTL_S = 300;
export const AUTH_METHODS = ['none', 'client_secret_post', 'client_secret_basic'] as const;
type AuthMethod = (typeof AUTH_METHODS)[number];

/** Claude's web, desktop and phone apps share one callback host; Claude Code listens on this computer. */
const CALLBACK_HOSTS = new Set(['claude.ai', 'claude.com']);
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);
export const CALLBACK_CSP = 'https://claude.ai https://claude.com http://localhost:* http://127.0.0.1:*';

export interface OAuthClient { client_id: string; secret_hash: string | null; name: string; redirect_uris: string[]; auth_method: AuthMethod }
export interface OAuthFailure { error: string; error_description: string; status: number }
const fail = (error: string, error_description: string, status = 400): OAuthFailure => ({ error, error_description, status });
export const isFailure = (x: unknown): x is OAuthFailure => !!x && typeof x === 'object' && 'error' in x && 'status' in x;

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const random = (prefix: string) => prefix + randomBytes(32).toString('base64url');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const inFuture = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();

export function isAllowedRedirect(uri: unknown): uri is string {
  if (typeof uri !== 'string' || uri.length > 2000) return false;
  let u: URL;
  try { u = new URL(uri); } catch { return false; }
  if (u.hash || u.username || u.password) return false;
  if (u.protocol === 'https:') return CALLBACK_HOSTS.has(u.host);
  return u.protocol === 'http:' && LOOPBACK.has(u.hostname);
}

/** Exact match, except a loopback address may come back on any port (RFC 8252 §7.3). */
function redirectMatches(registered: string, given: string): boolean {
  if (registered === given) return true;
  try {
    const a = new URL(registered), b = new URL(given);
    return a.protocol === 'http:' && b.protocol === 'http:' && LOOPBACK.has(a.hostname) && a.hostname === b.hostname && a.pathname === b.pathname && a.search === b.search && !b.hash && !b.username;
  } catch { return false; }
}

export async function getClient(q: Db, clientId: unknown): Promise<OAuthClient | null> {
  if (typeof clientId !== 'string' || !clientId || clientId.length > 100) return null;
  const [c] = await q.query<OAuthClient>('SELECT client_id, secret_hash, name, redirect_uris, auth_method FROM oauth_clients WHERE client_id = $1', [clientId]);
  return c ?? null;
}

export async function registerClient(q: Db, body: Record<string, unknown>): Promise<Record<string, unknown> | OAuthFailure> {
  const uris = body.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(isAllowedRedirect)) {
    return fail('invalid_redirect_uri', 'Only Claude’s callback or an address on this computer may be used.');
  }
  const method = (body.token_endpoint_auth_method ?? 'client_secret_basic') as AuthMethod;
  if (!AUTH_METHODS.includes(method)) return fail('invalid_client_metadata', `token_endpoint_auth_method must be one of ${AUTH_METHODS.join(', ')}.`);
  const grants = body.grant_types ?? ['authorization_code', 'refresh_token'];
  if (!Array.isArray(grants) || !grants.includes('authorization_code')) return fail('invalid_client_metadata', 'grant_types must include authorization_code.');
  const name = typeof body.client_name === 'string' && body.client_name.trim() ? body.client_name.trim().replace(/\s+/g, ' ').slice(0, 80) : 'Claude';
  const clientId = random('client_');
  const secret = method === 'none' ? null : random('secret_');
  // Registrations nobody finished using are dropped after a week, so open registration can't grow the table forever.
  await q.query(`DELETE FROM oauth_clients WHERE last_used_at IS NULL AND created_at < now() - interval '7 days'`);
  await q.query('INSERT INTO oauth_clients (client_id, secret_hash, name, redirect_uris, auth_method) VALUES ($1,$2,$3,$4::text::jsonb,$5)',
    [clientId, secret && sha(secret), name, JSON.stringify(uris), method]);
  return {
    client_id: clientId, ...(secret ? { client_secret: secret, client_secret_expires_at: 0 } : {}), client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: name, redirect_uris: uris, grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: method, scope: SCOPE,
  };
}

export async function authenticateClient(q: Db, clientId: unknown, secret: string | null): Promise<OAuthClient | OAuthFailure> {
  const c = await getClient(q, clientId);
  if (!c) return fail('invalid_client', 'Unknown client.', 401);
  if (c.auth_method !== 'none' && (!secret || !c.secret_hash || !same(sha(secret), c.secret_hash))) return fail('invalid_client', 'Wrong client credentials.', 401);
  return c;
}

const sameResource = (a: string, b: string) => a.replace(/\/+$/, '') === b.replace(/\/+$/, '');

export interface AuthorizeRequest { client: OAuthClient; redirectUri: string; state: string | null; codeChallenge: string }
export type AuthorizeCheck = { fatal: 'unknown_client' | 'bad_redirect' } | { back: string } | { ok: AuthorizeRequest };

/** The app's redirect address with the answer added (RFC 6749 §4.1.2, iss per RFC 9207). */
export function backToApp(redirectUri: string, params: Record<string, string | null>, issuer: string): string {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v !== null) u.searchParams.set(k, v);
  u.searchParams.set('iss', issuer);
  return u.toString();
}

/** A bad client or address is `fatal` (shown here, never redirected). Anything else goes `back` to the app as an OAuth error. */
export async function checkAuthorize(q: Db, p: Record<string, string | undefined>, origin: string): Promise<AuthorizeCheck> {
  const client = await getClient(q, p.client_id);
  if (!client) return { fatal: 'unknown_client' };
  const redirectUri = p.redirect_uri ?? (client.redirect_uris.length === 1 ? client.redirect_uris[0] : '');
  if (!isAllowedRedirect(redirectUri) || !client.redirect_uris.some((r) => redirectMatches(r, redirectUri))) return { fatal: 'bad_redirect' };
  const state = p.state ?? null;
  const back = (error: string, error_description: string) => ({ back: backToApp(redirectUri, { error, error_description, state }, origin) });
  if (p.response_type !== 'code') return back('unsupported_response_type', 'Only response_type=code is supported.');
  if (p.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(p.code_challenge ?? '')) return back('invalid_request', 'PKCE with S256 is required.');
  if (p.resource && !sameResource(p.resource, mcpUrl(origin)) && !sameResource(p.resource, origin)) return back('invalid_target', `This server only issues tokens for ${mcpUrl(origin)}.`);
  return { ok: { client, redirectUri, state, codeChallenge: p.code_challenge! } };
}

/**
 * A one-time code for the admin behind this browser session, who has just said who they are, or null. Finding the session and making the code are one
 * statement: a password change that deletes the session either comes first (no code) or waits and deletes the code too.
 */
export async function issueCode(q: Db, r: AuthorizeRequest, sessionToken: string): Promise<string | null> {
  const code = random('code_');
  await q.query(`DELETE FROM oauth_codes WHERE expires_at < now() - interval '1 day'`);
  const made = await q.query(
    `WITH s AS (SELECT s.user_id FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $3 AND s.expires_at > now() AND u.role = 'admin' AND ${stepDone('$7')} AND ${provedWithin('$8')} FOR KEY SHARE OF s)
     INSERT INTO oauth_codes (code_hash, client_id, user_id, redirect_uri, code_challenge, expires_at) SELECT $1, $2, user_id, $4, $5, $6::timestamptz FROM s RETURNING 1`,
    [sha(code), r.client.client_id, sha(sessionToken), r.redirectUri, r.codeChallenge, inFuture(CODE_TTL_S), stepRequired(), RECENT_MINUTES_AWAY]);
  return made.length ? code : null;
}

export interface TokenResponse { access_token: string; token_type: 'Bearer'; expires_in: number; refresh_token: string; scope: string }
const newTokens = () => ({ access: random('access_'), refresh: random('refresh_') });
/**
 * Refreshing gives the same answer if asked again within GRACE (a lost reply, two requests at once), without storing
 * the tokens: they are made from the old refresh token, which only the app has, and a random key made for this one
 * refresh, which only the database has.
 */
const GRACE = '30 seconds';
const tokensAfter = (refresh: string, key: string) => {
  const from = (kind: string) => `${kind}${createHmac('sha256', key).update(`${kind}:${refresh}`).digest('base64url')}`;
  return { access: from('access_'), refresh: from('refresh_') };
};
const response = (t: ReturnType<typeof newTokens>): TokenResponse => ({ access_token: t.access, token_type: 'Bearer', expires_in: ACCESS_TTL_S, refresh_token: t.refresh, scope: SCOPE });

export function pkceMatches(verifier: unknown, challenge: string): boolean {
  if (typeof verifier !== 'string' || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  return same(createHash('sha256').update(verifier).digest('base64url'), challenge);
}

/** An admin today, with the second step set up where this server requires it. */
const ADMIN_NOW = (required: string) => `u.role = 'admin' AND (${HAS_STEP} OR NOT ${required}::boolean)`;
const isAdmin = async (q: Db, userId: number) => !!(await q.query(`SELECT 1 FROM users u WHERE u.id = $1 AND ${ADMIN_NOW('$2')}`, [userId, stepRequired()])).length;

export async function exchangeCode(db: Db, client: OAuthClient, p: { code?: string; redirectUri?: string; verifier?: string; resource?: string }, origin: string): Promise<TokenResponse | OAuthFailure> {
  if (!p.code) return fail('invalid_request', 'code is required.');
  return db.tx(async (q): Promise<TokenResponse | OAuthFailure> => {
    const [row] = await q.query<{ client_id: string; user_id: number; redirect_uri: string; code_challenge: string; live: boolean; used: boolean; connection_id: number | null }>(
      `SELECT client_id, user_id, redirect_uri, code_challenge, expires_at > now() AS live, used_at IS NOT NULL AS used, connection_id
         FROM oauth_codes WHERE code_hash = $1 FOR UPDATE`, [sha(p.code!)]);
    if (!row || row.client_id !== client.client_id) return fail('invalid_grant', 'Unknown or expired code.');
    if (row.used) {
      if (row.connection_id) await q.query('UPDATE claude_connections SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [row.connection_id]);
      return fail('invalid_grant', 'This code was already used; the access it gave has been revoked.');
    }
    if (!row.live) return fail('invalid_grant', 'Unknown or expired code.');
    if (p.redirectUri !== undefined && p.redirectUri !== row.redirect_uri) return fail('invalid_grant', 'redirect_uri does not match.');
    if (!pkceMatches(p.verifier, row.code_challenge)) return fail('invalid_grant', 'code_verifier does not match.');
    if (p.resource && !sameResource(p.resource, mcpUrl(origin)) && !sameResource(p.resource, origin)) return fail('invalid_target', 'resource does not match.');
    if (!(await isAdmin(q, row.user_id))) return fail('invalid_grant', 'Only an Encounter admin can connect Claude.');
    const t = newTokens();
    const [{ id }] = await q.query<{ id: number }>(
      `INSERT INTO claude_connections (user_id, client_id, name, access_hash, access_expires_at, refresh_hash, refresh_expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [row.user_id, client.client_id, client.name, sha(t.access), inFuture(ACCESS_TTL_S), sha(t.refresh), inFuture(REFRESH_TTL_DAYS * 86_400)]);
    // One live connection per app registration: approving again replaces the old one.
    await q.query('UPDATE claude_connections SET revoked_at = now() WHERE user_id = $1 AND client_id = $2 AND id <> $3 AND revoked_at IS NULL', [row.user_id, client.client_id, id]);
    await q.query('UPDATE oauth_codes SET used_at = now(), connection_id = $2 WHERE code_hash = $1', [sha(p.code!), id]);
    await q.query('UPDATE oauth_clients SET last_used_at = now() WHERE client_id = $1', [client.client_id]);
    return response(t);
  });
}

export async function refreshGrant(db: Db, client: OAuthClient, refreshToken: string | undefined): Promise<TokenResponse | OAuthFailure> {
  if (!refreshToken) return fail('invalid_request', 'refresh_token is required.');
  const h = sha(refreshToken);
  return db.tx(async (q): Promise<TokenResponse | OAuthFailure> => {
    const [row] = await q.query<{ id: number; user_id: number; client_id: string; live: boolean }>(
      'SELECT id, user_id, client_id, refresh_expires_at > now() AS live FROM claude_connections WHERE refresh_hash = $1 AND revoked_at IS NULL FOR UPDATE', [h]);
    if (!row) {
      const [used] = await q.query<{ connection_id: number; user_id: number; answer_key: string; again: boolean }>(
        `SELECT t.connection_id, c.user_id, t.answer_key, (c.client_id = $2 AND t.used_at > now() - $3::interval) AS again
           FROM claude_used_tokens t JOIN claude_connections c ON c.id = t.connection_id WHERE t.refresh_hash = $1 AND c.revoked_at IS NULL`, [h, client.client_id, GRACE]);
      if (used?.again && (await isAdmin(q, used.user_id))) return response(tokensAfter(refreshToken, used.answer_key));
      // Any used token, however old, means someone has a copy: the connection ends.
      if (used) await q.query('UPDATE claude_connections SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [used.connection_id]);
      return fail('invalid_grant', 'Unknown, used or revoked refresh token.');
    }
    if (row.client_id !== client.client_id) return fail('invalid_grant', 'This refresh token belongs to another app.');
    if (!row.live || !(await isAdmin(q, row.user_id))) return fail('invalid_grant', 'This connection has expired; connect again.');
    const key = random('');
    const t = tokensAfter(refreshToken, key);
    await q.query('INSERT INTO claude_used_tokens (refresh_hash, connection_id, answer_key) VALUES ($1, $2, $3)', [h, row.id, key]);
    await q.query('UPDATE claude_connections SET access_hash = $2, access_expires_at = $3, refresh_hash = $4, refresh_expires_at = $5 WHERE id = $1',
      [row.id, sha(t.access), inFuture(ACCESS_TTL_S), sha(t.refresh), inFuture(REFRESH_TTL_DAYS * 86_400)]);
    return response(t);
  });
}

export async function revokeToken(q: Db, token: string | undefined, clientId: string): Promise<void> {
  if (!token || token.length > 200) return;
  const h = sha(token);
  await q.query('UPDATE claude_connections SET revoked_at = now() WHERE (access_hash = $1 OR refresh_hash = $1) AND client_id = $2 AND revoked_at IS NULL', [h, clientId]);
}

export interface Bearer { connectionId: number; user: User }

/** Who a bearer token belongs to, or null. Checked on every call, so disconnecting takes effect at once. */
export async function identify(q: Db, token: string | undefined): Promise<Bearer | null> {
  if (!token || token.length > 200) return null;
  const [r] = await q.query<User & { connection: number }>(
    `SELECT c.id AS connection, u.id, u.email, u.name, u.role, u.lang FROM claude_connections c JOIN users u ON u.id = c.user_id
      WHERE c.access_hash = $1 AND c.revoked_at IS NULL AND c.access_expires_at > now() AND ${ADMIN_NOW('$2')}`, [sha(token), stepRequired()]);
  if (!r) return null;
  await q.query(`UPDATE claude_connections SET last_used_at = now() WHERE id = $1 AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute')`, [r.connection]);
  return { connectionId: r.connection, user: { id: r.id, email: r.email, name: r.name, role: r.role, lang: r.lang } };
}

export const mcpUrl = (origin: string) => `${origin}/api/mcp`;

export const protectedResourceMetadata = (origin: string) => ({
  resource: mcpUrl(origin), authorization_servers: [origin], scopes_supported: [SCOPE], bearer_methods_supported: ['header'], resource_name: 'Encounter',
});

export const authorizationServerMetadata = (origin: string) => ({
  issuer: origin,
  authorization_endpoint: `${origin}/oauth/start`,
  token_endpoint: `${origin}/api/oauth/token`,
  registration_endpoint: `${origin}/api/oauth/register`,
  revocation_endpoint: `${origin}/api/oauth/revoke`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: [...AUTH_METHODS],
  revocation_endpoint_auth_methods_supported: [...AUTH_METHODS],
  scopes_supported: [SCOPE],
  authorization_response_iss_parameter_supported: true,
});

/** Ends every connection a person has: a new password, a lost role, or "Disconnect" on each. */
export async function endConnections(q: Db, userId: number): Promise<void> {
  await q.query('DELETE FROM oauth_codes WHERE user_id = $1 AND used_at IS NULL', [userId]);
  await q.query('UPDATE claude_connections SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId]);
}

/** What Claude did, and the copies that make it undoable, are kept this long (the privacy page says so). */
export const CLAUDE_RETENTION_DAYS = 30;
export async function purgeConnector(q: Db, now = new Date()): Promise<void> {
  const before = new Date(now.getTime() - CLAUDE_RETENTION_DAYS * 86_400_000).toISOString();
  await q.query('DELETE FROM claude_calls WHERE created_at < $1', [before]);
  await q.query('DELETE FROM oauth_codes WHERE expires_at < $1', [before]);
  await q.query('DELETE FROM claude_connections WHERE (revoked_at IS NOT NULL OR refresh_expires_at < now()) AND COALESCE(revoked_at, refresh_expires_at) < $1', [before]);
}
