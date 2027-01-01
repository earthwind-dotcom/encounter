import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createTestDb, getDb, type Db } from '@/lib/db';
import { SESSION_COOKIE, authenticate, createSession, createUser, getSessionUser, resolveGoogleSignIn, signInMethods, unlinkGoogle, type GoogleProfile } from '@/lib/auth';
import {
  authorizationUrl,
  decodeFlow,
  encodeFlow,
  exchangeCode,
  googleIsAuthoritative,
  newFlow,
  pkceChallenge,
  readIdToken,
  safeNext,
} from '@/lib/google';
import { GET as start } from '@/app/auth/google/route';
import { GET as callback } from '@/app/auth/google/callback/route';

const CLIENT = 'client-123.apps.googleusercontent.com';
const now = Math.floor(Date.now() / 1000);
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const idToken = (claims: Record<string, unknown>) =>
  `${b64({ alg: 'RS256' })}.${b64({ iss: 'https://accounts.google.com', aud: CLIENT, exp: now + 3600, sub: 'g-1', email: 'ana@gmail.com', email_verified: true, name: 'Ana', nonce: 'n', ...claims })}.sig`;

describe('protocol pieces', () => {
  it('computes the PKCE S256 challenge (base64url SHA-256, checked against openssl)', () => {
    // printf %s <verifier> | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
    expect(pkceChallenge('dBjftJeZ4CVP-mJ92K9mGTnHvvq1G2H2aIg0Dg8LcxE')).toBe('9lUNaDtNm1jfzv190RjpEto83H30RuQX3JW7yf5xQvo');
  });

  it('round-trips the flow cookie and rejects junk', () => {
    const f = newFlow('/course/3');
    expect(decodeFlow(encodeFlow(f))).toEqual(f);
    expect(decodeFlow('not-json')).toBeNull();
    expect(decodeFlow(undefined)).toBeNull();
    expect(f.state).not.toBe(newFlow('/').state);
  });

  it('only returns to paths on this site', () => {
    expect(safeNext('/library/roots')).toBe('/library/roots');
    for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', 42, undefined]) expect(safeNext(bad)).toBe('/');
  });

  it('asks Google for the basic scopes with S256 PKCE', () => {
    const f = newFlow('/');
    const u = new URL(authorizationUrl(f, 'https://encounter.test/auth/google/callback', CLIENT));
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    const q = u.searchParams;
    expect(q.get('scope')).toBe('openid email profile');
    expect(q.get('code_challenge')).toBe(pkceChallenge(f.verifier));
    expect(q.get('code_challenge_method')).toBe('S256');
    expect(q.get('state')).toBe(f.state);
    expect(q.get('nonce')).toBe(f.nonce);
    expect(q.get('redirect_uri')).toBe('https://encounter.test/auth/google/callback');
    expect(u.toString()).not.toContain(f.verifier);
  });

  it('reads a good ID token and refuses a wrong issuer, audience, nonce or an expired one', () => {
    const ok = readIdToken(idToken({ email: ' Ana@Gmail.com ' }), { clientId: CLIENT, nonce: 'n' });
    expect(ok).toEqual({ sub: 'g-1', email: 'ana@gmail.com', emailVerified: true, name: 'Ana', hd: undefined });
    const bad = (claims: Record<string, unknown>, nonce = 'n') => () => readIdToken(idToken(claims), { clientId: CLIENT, nonce });
    expect(bad({ iss: 'https://evil.example' })).toThrow(/issuer/);
    expect(bad({ aud: 'someone-else' })).toThrow(/audience/);
    expect(bad({}, 'other')).toThrow(/nonce/);
    expect(bad({ exp: now - 3600 })).toThrow(/expired/);
    expect(bad({ email: undefined })).toThrow(/email/);
    expect(() => readIdToken('two.parts', { clientId: CLIENT, nonce: 'n' })).toThrow();
  });

  it('falls back to the email name when Google gives no name', () => {
    expect(readIdToken(idToken({ name: undefined, given_name: '' }), { clientId: CLIENT, nonce: 'n' }).name).toBe('ana');
  });

  it('treats Google as authoritative only for Gmail and Workspace addresses', () => {
    expect(googleIsAuthoritative({ email: 'a@gmail.com', emailVerified: true })).toBe(true);
    expect(googleIsAuthoritative({ email: 'a@church.org', emailVerified: true, hd: 'church.org' })).toBe(true);
    expect(googleIsAuthoritative({ email: 'a@yahoo.com', emailVerified: true })).toBe(false);
    expect(googleIsAuthoritative({ email: 'a@other.org', emailVerified: true, hd: 'church.org' })).toBe(false);
    expect(googleIsAuthoritative({ email: 'a@gmail.com', emailVerified: false })).toBe(false);
  });

  it('exchanges the code with the verifier and surfaces a failure', async () => {
    process.env.GOOGLE_CLIENT_ID = CLIENT;
    process.env.GOOGLE_CLIENT_SECRET = 'secret';
    const fetchOk = vi.fn(async () => Response.json({ id_token: 'tok' }));
    expect(await exchangeCode({ code: 'c', verifier: 'v', redirect: 'https://x/cb' }, fetchOk as unknown as typeof fetch)).toBe('tok');
    const body = (fetchOk.mock.calls[0] as unknown as [string, RequestInit])[1].body as URLSearchParams;
    expect(body.get('code_verifier')).toBe('v');
    expect(body.get('grant_type')).toBe('authorization_code');
    const fetchBad = vi.fn(async () => new Response('nope', { status: 400 }));
    await expect(exchangeCode({ code: 'c', verifier: 'v', redirect: 'https://x/cb' }, fetchBad as unknown as typeof fetch)).rejects.toThrow(/400/);
  });
});

describe('matching Google accounts', () => {
  let db: Db;
  beforeEach(async () => {
    db = await createTestDb();
  });
  const profile = (p: Partial<GoogleProfile> = {}): GoogleProfile => ({ sub: 'g-1', email: 'ana@gmail.com', emailVerified: true, name: 'Ana', authoritative: true, ...p });

  it('creates an account with no password, then finds it again by sub', async () => {
    const first = await resolveGoogleSignIn(db, profile(), { lang: 'es' });
    expect(first).toMatchObject({ created: true });
    const again = await resolveGoogleSignIn(db, profile({ email: 'ana.new@gmail.com' }));
    expect(again).toEqual({ userId: (first as { userId: number }).userId, created: false });
    const id = (first as { userId: number }).userId;
    expect(await signInMethods(db, id)).toEqual({ hasPassword: false, googleEmail: 'ana.new@gmail.com' });
    const [u] = await db.query<{ lang: string; name: string }>('SELECT lang, name FROM users WHERE id = $1', [id]);
    expect(u).toEqual({ lang: 'es', name: 'Ana' });
  });

  it('never lets a password sign-in into a Google-only account', async () => {
    await resolveGoogleSignIn(db, profile());
    expect(await authenticate(db, 'ana@gmail.com', '')).toBeNull();
    expect(await authenticate(db, 'ana@gmail.com', 'anything at all')).toBeNull();
  });

  it('links an existing account by email only when Google is authoritative', async () => {
    const gmail = await createUser(db, { email: 'ana@gmail.com', name: 'Ana', password: 'long enough pw' });
    expect(await resolveGoogleSignIn(db, profile())).toEqual({ userId: gmail.id, created: false, linked: true });

    await createUser(db, { email: 'bo@yahoo.com', name: 'Bo', password: 'long enough pw' });
    expect(await resolveGoogleSignIn(db, profile({ sub: 'g-2', email: 'bo@yahoo.com', authoritative: false }))).toEqual({ error: 'email_exists' });
    const [{ n }] = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM identities WHERE subject = 'g-2'");
    expect(n).toBe(0);
  });

  it('connects Google to whoever is signed in, but not one already linked elsewhere', async () => {
    const bo = await createUser(db, { email: 'bo@yahoo.com', name: 'Bo', password: 'long enough pw' });
    expect(await resolveGoogleSignIn(db, profile({ email: 'bo.other@gmail.com' }), { sessionToken: await createSession(db, bo.id) })).toEqual({ userId: bo.id, created: false, linked: true });
    const cy = await createUser(db, { email: 'cy@example.org', name: 'Cy', password: 'long enough pw' });
    expect(await resolveGoogleSignIn(db, profile(), { sessionToken: await createSession(db, cy.id) })).toEqual({ error: 'linked_elsewhere' });
  });

  it('won’t create an account from an unverified email', async () => {
    expect(await resolveGoogleSignIn(db, profile({ emailVerified: false, authoritative: false }))).toEqual({ error: 'unverified' });
  });

  it('gives ADMIN_EMAILS admin in production, as with passwords', async () => {
    const env = process.env as Record<string, string | undefined>;
    const prev = { node: env.NODE_ENV, admins: env.ADMIN_EMAILS };
    env.NODE_ENV = 'production';
    env.ADMIN_EMAILS = 'owner@gmail.com';
    try {
      const s = (await resolveGoogleSignIn(db, profile({ sub: 'g-s', email: 'stranger@gmail.com' }))) as { userId: number };
      const o = (await resolveGoogleSignIn(db, profile({ sub: 'g-o', email: 'owner@gmail.com' }))) as { userId: number };
      const roles = await db.query<{ id: number; role: string }>('SELECT id, role FROM users ORDER BY id');
      expect(roles.find((r) => r.id === s.userId)?.role).toBe('learner');
      expect(roles.find((r) => r.id === o.userId)?.role).toBe('admin');
    } finally {
      env.NODE_ENV = prev.node;
      env.ADMIN_EMAILS = prev.admins;
    }
  });

  it('disconnects only when a password remains, and deleting the account removes the link', async () => {
    const created = (await resolveGoogleSignIn(db, profile())) as { userId: number };
    expect(await unlinkGoogle(db, created.userId)).toBe(false);
    const bo = await createUser(db, { email: 'bo@yahoo.com', name: 'Bo', password: 'long enough pw' });
    await resolveGoogleSignIn(db, profile({ sub: 'g-2' }), { sessionToken: await createSession(db, bo.id) });
    expect(await unlinkGoogle(db, bo.id)).toBe(true);
    expect((await signInMethods(db, bo.id)).googleEmail).toBeNull();
    await db.query('DELETE FROM users WHERE id = $1', [created.userId]);
    const [{ n }] = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM identities');
    expect(n).toBe(0);
  });
});

describe('the routes', () => {
  const env = process.env as Record<string, string | undefined>;
  const saved = { id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET, site: env.SITE_URL };
  beforeEach(() => {
    env.GOOGLE_CLIENT_ID = CLIENT;
    env.GOOGLE_CLIENT_SECRET = 'secret';
    env.SITE_URL = 'https://encounter.test';
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    env.GOOGLE_CLIENT_ID = saved.id;
    env.GOOGLE_CLIENT_SECRET = saved.secret;
    env.SITE_URL = saved.site;
  });

  /** Runs start, then Google's return, as one browser would. */
  async function roundTrip({ claims = {}, tamperState = false, sessionToken }: { claims?: Record<string, unknown>; tamperState?: boolean; sessionToken?: string } = {}) {
    const s = start(new NextRequest('http://internal:8080/auth/google?next=/course/2'));
    const google = new URL(s.headers.get('location')!);
    expect(google.searchParams.get('redirect_uri')).toBe('https://encounter.test/auth/google/callback');
    const flowCookie = s.cookies.getAll()[0];
    const nonce = google.searchParams.get('nonce')!;
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ id_token: idToken({ nonce, ...claims }) })));
    const state = tamperState ? 'forged' : google.searchParams.get('state')!;
    const cookie = [`${flowCookie.name}=${flowCookie.value}`, sessionToken ? `${SESSION_COOKIE}=${sessionToken}` : ''].filter(Boolean).join('; ');
    return callback(new NextRequest(`https://encounter.test/auth/google/callback?code=abc&state=${state}`, { headers: { cookie } }));
  }

  it('signs a new person in and sends them where they were going', async () => {
    const res = await roundTrip({ claims: { sub: 'route-1', email: 'route1@gmail.com' } });
    expect(res.headers.get('location')).toBe('https://encounter.test/course/2');
    const token = res.cookies.get(SESSION_COOKIE)?.value;
    expect((await getSessionUser(await getDb(), token))?.email).toBe('route1@gmail.com');
  });

  it('refuses a forged state and signs nobody in', async () => {
    const res = await roundTrip({ claims: { sub: 'route-2', email: 'route2@gmail.com' }, tamperState: true });
    expect(res.headers.get('location')).toBe('https://encounter.test/signin?next=%2Fcourse%2F2&google=failed');
    expect(res.cookies.get(SESSION_COOKIE)).toBeUndefined();
  });

  it('refuses a token whose nonce wasn’t ours', async () => {
    const res = await roundTrip({ claims: { sub: 'route-3', email: 'route3@gmail.com', nonce: 'replayed' } });
    expect(res.headers.get('location')).toContain('google=failed');
  });

  it('treats “cancel” on Google’s page as cancelled', async () => {
    const res = await callback(new NextRequest('https://encounter.test/auth/google/callback?error=access_denied'));
    expect(res.headers.get('location')).toContain('google=cancelled');
  });

  it('connects Google for someone already signed in, without a new session', async () => {
    const db = await getDb();
    const u = await createUser(db, { email: 'route4@yahoo.com', name: 'R', password: 'long enough pw' });
    const token = await createSession(db, u.id);
    const res = await roundTrip({ claims: { sub: 'route-4', email: 'route4.g@gmail.com' }, sessionToken: token });
    expect(res.headers.get('location')).toBe('https://encounter.test/account?google=connected');
    expect(res.cookies.get(SESSION_COOKIE)).toBeUndefined();
    expect((await signInMethods(db, u.id)).googleEmail).toBe('route4.g@gmail.com');
  });

  it('is off, and just goes to the sign-in page, without credentials', async () => {
    delete env.GOOGLE_CLIENT_SECRET;
    const res = start(new NextRequest('http://localhost:3000/auth/google'));
    expect(res.headers.get('location')).toBe('https://encounter.test/signin');
  });
});
