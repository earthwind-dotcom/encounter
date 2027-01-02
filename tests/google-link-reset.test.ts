import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createTestDb, type Db } from '@/lib/db';
import { authenticate, createPasswordReset, createSession, createUser, getSessionUser, redeemPasswordReset, SESSION_COOKIE, signInMethods, throttle, unlinkGoogle, type User } from '@/lib/auth';
import { leaveCohort, recordAttendance } from '@/lib/cohorts';
import { LANG_HEADER } from '@/lib/lang-url';

/**
 * A password reset has to end every way in that a stolen session could have left behind, a connected Google account
 * above all, whichever lands first. Through the real callback, with Google's answer faked. The races only overlap on
 * real Postgres (TEST_DATABASE_URL); PGlite takes turns. Everyone here is made up.
 */
let raw: Db; // what the app uses
let db: Db; // what the code under test is given: `raw`, or `raw` with something happening part way
const jar = new Map<string, string>();
let requestHeaders: Record<string, string> = {};
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => db }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n)! } : undefined), set: (n: string, v: string) => void jar.set(n, v), delete: (n: string) => void jar.delete(n) }),
  headers: async () => new Headers(requestHeaders),
}));
const { GET: start } = await import('@/app/auth/google/route');
const { GET: callback } = await import('@/app/auth/google/callback/route');
const { requestConversation } = await import('@/app/actions');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** `raw`, but the first statement matching `at` is followed by `then`, inside transactions too. */
function interrupted(at: RegExp, then: () => Promise<unknown>): Db {
  let done = false;
  const wrap = (inner: Db): Db => ({
    query: async (sql, params) => {
      const rows = await inner.query(sql, params);
      if (!done && at.test(sql)) { done = true; await then(); }
      return rows as never;
    },
    exec: (sql) => inner.exec(sql),
    tx: (fn) => inner.tx((t) => fn(wrap(t))),
  });
  return wrap(raw);
}
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** One browser going to Google and back. `meanwhile` happens while Google is answering. */
async function google(claims: { sub: string; email: string; [k: string]: unknown }, sessionToken?: string, meanwhile?: () => Promise<unknown>) {
  const s = start(new NextRequest('http://localhost:3000/auth/google?next=/course/2'));
  const to = new URL(s.headers.get('location')!), flow = s.cookies.getAll()[0];
  vi.stubGlobal('fetch', vi.fn(async () => {
    await meanwhile?.();
    return Response.json({ id_token: `${b64({})}.${b64({ iss: 'https://accounts.google.com', aud: 'client-123', exp: Date.now() / 1000 + 3600, email_verified: true, name: 'G', nonce: to.searchParams.get('nonce'), ...claims })}.sig` });
  }));
  const cookie = [`${flow.name}=${flow.value}`, ...(sessionToken ? [`${SESSION_COOKIE}=${sessionToken}`] : [])].join('; ');
  const res = await callback(new NextRequest(`http://localhost:3000/auth/google/callback?code=abc&state=${to.searchParams.get('state')}`, { headers: { cookie } }));
  const at = new URL(res.headers.get('location')!);
  return { to: at.pathname, says: at.searchParams.get('google'), session: res.cookies.get(SESSION_COOKIE)?.value };
}
let n = 0;
const person = async (email = `p${++n}@example.test`): Promise<User> => createUser(raw, { email, name: `Person ${n}`, password: 'the first password', role: 'learner' });
const reset = async (u: User, on: Db = raw) => expect(await redeemPasswordReset(on, await createPasswordReset(on, u.id, null), 'the second password')).toBe(u.id);
const links = (u: User) => raw.query<{ subject: string; email: string }>('SELECT subject, email FROM identities WHERE user_id = $1', [u.id]);
const sessions = async (u: User) => (await raw.query('SELECT 1 FROM sessions WHERE user_id = $1', [u.id])).length;

beforeAll(async () => {
  process.env.GOOGLE_CLIENT_ID = 'client-123';
  process.env.GOOGLE_CLIENT_SECRET = 'secret';
  raw = await createTestDb(8);
}, 60_000);
beforeEach(() => { db = raw; });
afterEach(() => { vi.unstubAllGlobals(); jar.clear(); requestHeaders = {}; throttle.reset(); });

describe('a stolen session can’t leave a Google account behind', () => {
  it('connected before the reset: the reset removes it', async () => {
    const u = await person();
    expect(await google({ sub: 'thief-1', email: 'thief1@gmail.com' }, await createSession(raw, u.id))).toMatchObject({ to: '/account', says: 'connected' });
    await reset(u);
    expect(await links(u)).toEqual([]);
    const back = await google({ sub: 'thief-1', email: 'thief1@gmail.com' });
    expect((await getSessionUser(raw, back.session))?.id).not.toBe(u.id);
  });

  it('reset while Google is answering: nothing is connected, and it says why', async () => {
    const u = await person();
    const r = await google({ sub: 'thief-2', email: 'thief2@gmail.com' }, await createSession(raw, u.id), () => reset(u));
    expect(await links(u)).toEqual([]);
    expect(r).toEqual({ to: '/signin', says: 'signed_out', session: undefined });
  });

  it('reset at the very moment of connecting, whichever is first', async () => {
    const u = await person();
    let resetting: Promise<unknown> | undefined;
    db = interrupted(/INSERT INTO identities/, async () => { resetting = reset(u); await sleep(400); });
    await google({ sub: 'thief-3', email: 'thief3@gmail.com' }, await createSession(raw, u.id));
    await resetting;
    expect([await links(u), await sessions(u)]).toEqual([[], 0]);

    db = raw;
    const v = await person(), token = await createSession(raw, v.id);
    let connecting: ReturnType<typeof google> | undefined;
    await raw.tx(async (t) => { await reset(v, t); connecting = google({ sub: 'thief-4', email: 'thief4@gmail.com' }, token); await sleep(200); });
    await connecting;
    expect([await links(v), await sessions(v)]).toEqual([[], 0]);
  });

  it('signing in with the connected account during the reset leaves no session', async () => {
    const u = await person();
    await google({ sub: 'thief-5', email: 'thief5@gmail.com' }, await createSession(raw, u.id));
    let resetting: Promise<unknown> | undefined;
    db = interrupted(/UPDATE identities SET email/, async () => { resetting = reset(u); await sleep(400); });
    const r = await google({ sub: 'thief-5', email: 'thief5@gmail.com' });
    await resetting;
    expect((await getSessionUser(raw, r.session))?.id).not.toBe(u.id);
    expect([await links(u), await sessions(u)]).toEqual([[], 0]);
  });

  it('can’t pass as the owner’s own address without Google having verified it', async () => {
    const u = await person();
    const token = await createSession(raw, u.id);
    expect(await google({ sub: 'thief-6', email: u.email, email_verified: false }, token)).toMatchObject({ to: '/account', says: 'unverified' });
    await google({ sub: 'thief-6', email: 'thief6@gmail.com' }, token);
    await google({ sub: 'thief-6', email: u.email, email_verified: false });
    expect((await links(u))[0].email).toBe('thief6@gmail.com');
    await reset(u);
    expect(await links(u)).toEqual([]);
  });
});

describe('nobody is locked out', () => {
  it('a reset keeps the Google account with the person’s own email, however it was typed', async () => {
    const u = await person('ana@gmail.com');
    await google({ sub: 'ana', email: 'Ana@Gmail.com' });
    await raw.query(`UPDATE identities SET email = ' Ana@GMAIL.com' WHERE subject = 'ana'`);
    await reset(u);
    expect(await links(u)).toHaveLength(1);
    expect((await getSessionUser(raw, (await google({ sub: 'ana', email: 'ana@gmail.com' })).session))?.id).toBe(u.id);
  });

  it('someone who only uses Google keeps working, with and without setting a password', async () => {
    const first = await google({ sub: 'bo', email: 'bo@gmail.com' });
    const bo = (await getSessionUser(raw, first.session))!;
    // Their Google address changes. Same Google account, same Encounter account.
    expect((await getSessionUser(raw, (await google({ sub: 'bo', email: 'bo.new@gmail.com' })).session))?.id).toBe(bo.id);
    expect(await signInMethods(raw, bo.id)).toEqual({ hasPassword: false, googleEmail: 'bo.new@gmail.com' });
    // Setting a password drops the changed address, and the password is their way in. Then they connect it again.
    await reset(bo);
    expect(await signInMethods(raw, bo.id)).toEqual({ hasPassword: true, googleEmail: null });
    expect(await authenticate(raw, 'bo@gmail.com', 'the second password')).not.toBeNull();
    expect(await google({ sub: 'bo', email: 'bo.new@gmail.com' }, await createSession(raw, bo.id))).toMatchObject({ says: 'connected' });
  });

  it('a second Google account is refused, not swapped in, until the first is disconnected', async () => {
    const u = await person('cy@gmail.com');
    const token = await createSession(raw, u.id);
    await google({ sub: 'cy-work', email: 'cy@work.test' }, token);
    expect(await google({ sub: 'cy-home', email: 'cy@gmail.com' }, token)).toMatchObject({ to: '/account', says: 'already_linked' });
    expect(await google({ sub: 'cy-home', email: 'cy@gmail.com' })).toEqual({ to: '/signin', says: 'already_linked', session: undefined });
    expect((await links(u)).map((l) => l.subject)).toEqual(['cy-work']);
    // The same one again is fine.
    const again = await google({ sub: 'cy-work', email: 'cy@work.test' }, token);
    expect(again).toMatchObject({ says: 'connected' });
    expect(await unlinkGoogle(raw, u.id)).toBe(true);
    // Google said again who they are, so the session has a new key.
    expect(await google({ sub: 'cy-home', email: 'cy@gmail.com' }, again.session)).toMatchObject({ says: 'connected' });
  });
});

describe('two small ones', () => {
  it('someone leaving a group while its register is saved leaves nothing behind', async () => {
    const [lead, a, b] = [await person(), await person(), await person()];
    await raw.query(`UPDATE users SET role = 'facilitator' WHERE id = $1`, [lead.id]);
    const [{ id }] = await raw.query<{ id: number }>(`INSERT INTO cohorts (name, code, facilitator_id) VALUES ('Table', 'HJKMNP', $1) RETURNING id`, [lead.id]);
    for (const u of [a, b]) await raw.query('INSERT INTO cohort_members (cohort_id, user_id) VALUES ($1, $2)', [id, u.id]);
    let leaving: Promise<void> | undefined;
    const during = interrupted(/INSERT INTO cohort_attendance/, async () => { leaving = leaveCohort(raw, b.id, id); await sleep(200); });
    expect(await recordAttendance(during, { id: lead.id, role: 'facilitator' }, id, 1, [a.id, b.id], 13)).toEqual({ ok: true });
    await leaving;
    expect(await raw.query('SELECT user_id FROM cohort_attendance WHERE cohort_id = $1', [id])).toEqual([{ user_id: a.id }]);
    // Two leaders saving one register at once take turns.
    await Promise.all(Array.from({ length: 12 }, (_, i) => recordAttendance(raw, { id: lead.id, role: 'facilitator' }, id, 2, i % 2 ? [a.id] : [], 13)));
  });

  it('a message keeps the language of the page it was written on', async () => {
    const send = async (headers: Record<string, string>, cookie?: string) => {
      jar.clear();
      if (cookie) jar.set('enc_lang', cookie);
      requestHeaders = headers;
      const form = new FormData();
      for (const [k, v] of Object.entries({ name: 'Sam', contact: 'sam@example.test', message: 'Hola', consent: 'on' })) form.set(k, v);
      expect(await requestConversation(undefined as never, form)).toEqual({ ok: true });
      return (await raw.query<{ lang: string }>('SELECT lang FROM conversation_requests ORDER BY id DESC LIMIT 1'))[0].lang;
    };
    expect(await send({ [LANG_HEADER]: 'es' })).toBe('es');
    expect(await send({ [LANG_HEADER]: 'en' })).toBe('en');
    expect(await send({}, 'es')).toBe('es');
  });
});
