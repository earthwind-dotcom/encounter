import { createHash, randomBytes } from 'node:crypto';
import { siteUrl } from './email';

/**
 * "Sign in with Google": OpenID Connect, authorization code flow with PKCE. No library and no
 * hosted auth service; it ends in the same session cookie a password sign-in gets.
 *
 * - The browser is sent to Google with a random `state`, a PKCE challenge and a `nonce`. Their
 *   secrets ride along in a short-lived httpOnly cookie, so only the browser that started the
 *   flow can finish it.
 * - The callback trades the code for an ID token straight from Google's token endpoint over TLS,
 *   with our client secret and the PKCE verifier. Received that way, OpenID Connect Core 3.1.3.7
 *   lets the client rely on TLS instead of checking the token's signature; we still check the
 *   issuer, audience, expiry and nonce.
 * - Accounts are matched on Google's stable `sub`, never on email alone. See `resolveGoogleSignIn`
 *   in auth.ts for when an email may link to an existing account.
 *
 * Off unless GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set. Setup: docs/GOOGLE-SIGNIN.md.
 */

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);
const CLOCK_SKEW_S = 60;
export const FLOW_MAX_AGE_S = 600;

export const googleEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** `__Host-` in production: only this exact origin, over HTTPS, can set it (no subdomain tossing). */
export const flowCookieName = () => (process.env.NODE_ENV === 'production' ? '__Host-enc_google' : 'enc_google');

/**
 * The public origin. SITE_URL (or Railway's domain) in production, where the request's own URL
 * can name the internal host behind the proxy; the request's origin in local development.
 */
export const appOrigin = (requestOrigin: string) =>
  process.env.SITE_URL || process.env.RAILWAY_PUBLIC_DOMAIN ? siteUrl() : requestOrigin.replace(/\/$/, '');

export const redirectUri = (origin: string) => `${origin}/auth/google/callback`;

export interface Flow {
  state: string;
  verifier: string;
  nonce: string;
  next: string;
}

const b64url = (buf: Buffer) => buf.toString('base64url');

export function newFlow(next: string): Flow {
  return { state: b64url(randomBytes(32)), verifier: b64url(randomBytes(48)), nonce: b64url(randomBytes(32)), next: safeNext(next) };
}

export const encodeFlow = (f: Flow) => Buffer.from(JSON.stringify(f)).toString('base64url');

export function decodeFlow(raw: string | undefined): Flow | null {
  if (!raw) return null;
  try {
    const f = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as Partial<Flow>;
    if (typeof f.state !== 'string' || typeof f.verifier !== 'string' || typeof f.nonce !== 'string') return null;
    return { state: f.state, verifier: f.verifier, nonce: f.nonce, next: safeNext(f.next) };
  } catch {
    return null;
  }
}

export const safeNext = (v: unknown) => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\') ? v : '/');

export const pkceChallenge = (verifier: string) => b64url(createHash('sha256').update(verifier).digest());

export function authorizationUrl(flow: Flow, redirect: string, clientId = process.env.GOOGLE_CLIENT_ID!): string {
  const u = new URL(AUTH_URL);
  u.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: 'code',
    scope: 'openid email profile',
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: pkceChallenge(flow.verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return u.toString();
}

export interface GoogleClaims {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  /** Workspace domain, present only when the account belongs to a Google Workspace org. */
  hd?: string;
}

/** Checks an ID token received directly from Google's token endpoint. Throws on anything off. */
export function readIdToken(idToken: string, { clientId, nonce, now = Math.floor(Date.now() / 1000) }: { clientId: string; nonce: string; now?: number }): GoogleClaims {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('malformed id_token');
  const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as Record<string, unknown>;
  if (!ISSUERS.has(String(p.iss))) throw new Error('wrong issuer');
  const aud = Array.isArray(p.aud) ? p.aud : [p.aud];
  if (!aud.includes(clientId)) throw new Error('wrong audience');
  if (typeof p.exp !== 'number' || p.exp + CLOCK_SKEW_S < now) throw new Error('expired');
  if (p.nonce !== nonce) throw new Error('nonce mismatch');
  if (typeof p.sub !== 'string' || !p.sub) throw new Error('no subject');
  if (typeof p.email !== 'string' || !p.email) throw new Error('no email');
  const email = p.email.trim().toLowerCase();
  const fallback = email.split('@')[0];
  const name = [p.name, p.given_name].find((v): v is string => typeof v === 'string' && v.trim() !== '')?.trim() ?? fallback;
  return {
    sub: p.sub,
    email,
    emailVerified: p.email_verified === true || p.email_verified === 'true',
    name: name.slice(0, 80),
    hd: typeof p.hd === 'string' ? p.hd : undefined,
  };
}

/**
 * Google is authoritative for an address when it is a Gmail address or belongs to a Workspace
 * org (`hd`). Only then does a verified email prove the person owns it today; a verified
 * third-party address may have changed hands since the Google account was made.
 */
export const googleIsAuthoritative = (c: Pick<GoogleClaims, 'email' | 'emailVerified' | 'hd'>) =>
  c.emailVerified && (/@(gmail|googlemail)\.com$/.test(c.email) || (!!c.hd && c.email.endsWith(`@${c.hd.toLowerCase()}`)));

export async function exchangeCode(
  { code, verifier, redirect }: { code: string; verifier: string; redirect: string },
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const res = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirect,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`token endpoint ${res.status}`);
  const body = (await res.json()) as { id_token?: unknown };
  if (typeof body.id_token !== 'string') throw new Error('no id_token');
  return body.id_token;
}

export type GoogleError = 'cancelled' | 'failed' | 'email_exists' | 'linked_elsewhere' | 'already_linked' | 'unverified' | 'signed_out';
export const GOOGLE_ERRORS: readonly GoogleError[] = ['cancelled', 'failed', 'email_exists', 'linked_elsewhere', 'already_linked', 'unverified', 'signed_out'];
export const isGoogleError = (v: unknown): v is GoogleError => GOOGLE_ERRORS.includes(v as GoogleError);
