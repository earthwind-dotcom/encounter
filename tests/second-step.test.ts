import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createSession, createUser, getSessionUser, maybePurge, resetPurgeClock, SESSION_COOKIE, throttle, type Role, type User } from '@/lib/auth';
import { base32, codeAt, matchCode, newRecoveryCode, otpauthUri, readTyped, seal, stepKey, unseal } from '@/lib/second-step';
import { enterCode, finishSetup, pendingSecret, provedRecently, replaceRecoveryCodes, startSetup, stepStatus, turnOff } from '@/lib/second-step-db';
import { resetSecondStep } from '@/lib/second-step-reset';
import { qrMatrix } from '@/lib/qr';

/** The second sign-in step for admins (src/lib/second-step.ts; CONTROLS.md, controls 2 and 4). Everyone here is made up. */
const jar = new Map<string, string>();
const later: (() => unknown)[] = [];
let db: Db;
let ip = 1;
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    has: (name: string) => jar.has(name),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
  headers: async () => new Headers({ host: 'localhost', origin: 'http://localhost', 'accept-language': 'en', 'x-real-ip': `203.0.113.${ip}` }),
}));
vi.mock('next/navigation', async (orig) => ({
  ...(await orig<typeof import('next/navigation')>()),
  redirect: (to: string) => { throw Object.assign(new Error('NEXT_REDIRECT'), { to }); },
  notFound: () => { throw new Error('NEXT_NOT_FOUND'); },
}));
vi.mock('next/cache', async (orig) => ({ ...(await orig<typeof import('next/cache')>()), refresh: () => {}, revalidatePath: () => {} }));
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void later.push(fn) }));
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => db }));
const actions = { ...(await import('@/app/actions')), ...(await import('@/app/step-actions')) };
const oauth = await import('@/lib/connector/oauth');
const { PENDING_COOKIE, requestKey } = await import('@/lib/connector/pending');
const { POST: decide } = await import('@/app/api/oauth/decision/route');
const { GET: startGoogle } = await import('@/app/auth/google/route');
const { GET: googleBack } = await import('@/app/auth/google/callback/route');
const { default: SetupPage } = await import('@/app/[lang]/account/second-step/page');
const { default: StepPage } = await import('@/app/[lang]/second-step/page');
const { NextRequest } = await import('next/server');

const env = process.env as Record<string, string | undefined>;
const PASSWORD = 'long enough pw';
let n = 0;
const person = (role: Role = 'admin', email = `s${++n}@example.test`) => createUser(db, { email, name: `Person ${n}`, password: PASSWORD, role });
const run = async <T,>(p: Promise<T>): Promise<T | string> => {
  try { return await p; } catch (e) {
    if ((e as Error).message === 'NEXT_REDIRECT') return (e as { to?: string }).to!;
    throw e;
  }
};
const form = (fields: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, v); return f; };
const flush = async () => { for (const fn of later.splice(0)) await fn(); };
const events = async (u: User) => (await db.query<{ event: string }>('SELECT event FROM activity WHERE actor_id = $1 OR subject_id = $1 ORDER BY id', [u.id])).map((r) => r.event);
const age = (u: User, minutes: number) =>
  db.query(`UPDATE sessions SET created_at = created_at - $2::int * interval '1 minute', proved_at = proved_at - $2::int * interval '1 minute', stepped_at = stepped_at - $2::int * interval '1 minute' WHERE user_id = $1`, [u.id, minutes]);

/** What their app shows: each call is the next code, half a minute on, since one code works once. */
let clock = Date.now();
const secretOf = async (u: User, column: 'secret' | 'pending' = 'secret') => unseal(stepKey()!, u.id, (await db.query<Record<string, string>>(`SELECT ${column} FROM second_steps WHERE user_id = $1`, [u.id]))[0][column])!;
const at = () => Math.floor(clock / 30_000);
const nextCode = async (u: User) => { clock += 30_000; vi.setSystemTime(clock); return codeAt(await secretOf(u), at()); };
/** An admin with the step on, and the ten codes. */
async function protectedAdmin(): Promise<{ u: User; codes: string[]; token: string }> {
  const u = await person();
  const session = await createSession(db, u.id);
  await startSetup(db, u.id);
  const done = (await finishSetup(db, session, codeAt((await pendingSecret(db, u.id))!, at())))!;
  return { u, ...done };
}

beforeAll(async () => { db = await createTestDb(6); });
beforeEach(() => {
  env.SECOND_STEP_KEY = randomBytes(32).toString('base64');
  delete env.REQUIRE_ADMIN_SECOND_STEP;
  vi.useFakeTimers({ toFake: ['Date'], now: clock });
  jar.clear(); later.length = 0; ip++; throttle.reset();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); delete env.SECOND_STEP_KEY; delete env.REQUIRE_ADMIN_SECOND_STEP; });

describe('the codes', () => {
  it('match the examples in RFC 6238', () => {
    const secret = Buffer.from('12345678901234567890');
    for (const [time, code] of [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'], [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130']] as const) {
      expect(codeAt(secret, Math.floor(time / 30), 8)).toBe(code);
    }
    expect(base32(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
  });

  it('are taken half a minute early or late, not more, and never one already used', () => {
    const secret = randomBytes(20), now = 1_800_000_000_000, step = now / 30_000;
    for (const d of [-1, 0, 1]) expect(matchCode(secret, codeAt(secret, step + d), 0, now)).toBe(step + d);
    for (const d of [-2, 2]) expect(matchCode(secret, codeAt(secret, step + d), 0, now)).toBeNull();
    expect(matchCode(secret, codeAt(secret, step), step, now)).toBeNull();
    expect(matchCode(secret, codeAt(secret, step - 1), step, now)).toBeNull();
  });

  it('are read however they’re spaced, and anything else is not a code', () => {
    expect(readTyped(' 123 456 ')).toEqual({ app: '123456' });
    const r = newRecoveryCode();
    expect(r).toMatch(/^([A-Z2-7]{4}-){3}[A-Z2-7]{4}$/);
    expect(readTyped(r.toLowerCase().replace(/-/g, ' '))).toEqual({ recovery: r.replace(/-/g, '') });
    for (const bad of ['12345', '1234567', '', null, {}, 'A'.repeat(1000)]) expect(readTyped(bad)).toBeNull();
  });

  it('fit in the QR code, however long the email', () => {
    for (const email of ['a@example.test', `${'long+name'.repeat(20)}@example.test`]) expect(() => qrMatrix(otpauthUri(randomBytes(20), email))).not.toThrow();
  });
});

describe('the secret', () => {
  it('opens only with this server’s key, for its own account, unaltered', () => {
    const key = stepKey()!, secret = randomBytes(20), sealed = seal(key, 7, secret);
    expect(unseal(key, 7, sealed)).toEqual(secret);
    expect(unseal(key, 8, sealed)).toBeNull();
    expect(unseal(randomBytes(32), 7, sealed)).toBeNull();
    const [v, iv, tag, body] = sealed.split('.');
    expect(unseal(key, 7, [v, iv, tag, Buffer.from(Buffer.from(body, 'base64url').map((b) => b ^ 1)).toString('base64url')].join('.'))).toBeNull();
    expect(unseal(key, 7, 'nonsense')).toBeNull();
  });

  it('needs a whole key: a short one counts as none', () => {
    for (const k of [undefined, '', 'secret', randomBytes(16).toString('base64'), randomBytes(32).toString('hex')]) expect(stepKey({ SECOND_STEP_KEY: k } as never)).toBeNull();
  });

  it('and the recovery codes, are never in the database as they are', async () => {
    const { u, codes } = await protectedAdmin();
    const secret = await secretOf(u);
    const all = JSON.stringify([await db.query('SELECT * FROM second_steps'), await db.query('SELECT * FROM recovery_codes'), await db.query('SELECT * FROM activity')]);
    for (const s of [base32(secret), secret.toString('hex'), secret.toString('base64'), secret.toString('base64url'), ...codes, ...codes.map((c) => c.replace(/-/g, ''))]) expect(all).not.toContain(s);
  });
});

describe('until the step is done', () => {
  it('an admin’s session is a learner’s, after a password sign-in', async () => {
    const { u } = await protectedAdmin();
    expect(await run(actions.signIn(undefined, form({ email: u.email, password: PASSWORD, next: '/facilitate' })))).toBe('/second-step?next=%2Ffacilitate');
    expect(await getSessionUser(db, jar.get(SESSION_COOKIE))).toMatchObject({ id: u.id, role: 'learner', step: 'enter' });
    expect(await run(actions.confirmItsYouAction(undefined, form({ code: await nextCode(u), next: '/facilitate' })))).toBe('/facilitate');
    const after = await getSessionUser(db, jar.get(SESSION_COOKIE));
    expect(after).toMatchObject({ role: 'admin' });
    expect(after?.step).toBeUndefined();
    await flush();
    expect(await events(u)).toEqual(['second_step_on', 'sign_in_password', 'second_step_passed']);
  });

  it('and after a Google one', async () => {
    const u = await person('admin', 'kim@gmail.com');
    await startSetup(db, u.id);
    await finishSetup(db, await createSession(db, u.id), codeAt((await pendingSecret(db, u.id))!, at()));
    const res = await google({ sub: 'kim', email: u.email }, { next: '/facilitate' });
    expect(res.to).toBe('/second-step?next=%2Ffacilitate');
    expect(await getSessionUser(db, res.session)).toMatchObject({ role: 'learner', step: 'enter' });
  });

  it('and after a new password by link', async () => {
    const { u } = await protectedAdmin();
    const { createPasswordReset } = await import('@/lib/auth');
    expect(await run(actions.resetPassword(undefined, form({ token: await createPasswordReset(db, u.id, null), password: 'another long one' })))).toBe('/second-step?next=%2F');
    expect(await getSessionUser(db, jar.get(SESSION_COOKIE))).toMatchObject({ step: 'enter' });
  });

  it('the other sessions they had open owe it too, and the code is asked for again after a day', async () => {
    const u = await person();
    const [here, elsewhere] = [await createSession(db, u.id), await createSession(db, u.id)];
    await startSetup(db, u.id);
    const { token } = (await finishSetup(db, here, codeAt((await pendingSecret(db, u.id))!, at())))!;
    expect(await getSessionUser(db, token)).toMatchObject({ role: 'admin' });
    expect(await getSessionUser(db, elsewhere)).toMatchObject({ role: 'learner', step: 'enter' });
    await age(u, 23 * 60);
    expect(await getSessionUser(db, token)).toMatchObject({ role: 'admin' });
    await age(u, 61);
    expect(await getSessionUser(db, token)).toMatchObject({ role: 'learner', step: 'enter' });
  });

  it('the account can’t be deleted either', async () => {
    const { u } = await protectedAdmin();
    jar.set(SESSION_COOKIE, await createSession(db, u.id));
    expect(await run(actions.deleteAccount(form({ confirm: 'DELETE' })))).toMatch(/^\/second-step/);
    expect(await db.query('SELECT 1 FROM users WHERE id = $1', [u.id])).toHaveLength(1);
  });

  it('learners and facilitators never meet it', async () => {
    env.REQUIRE_ADMIN_SECOND_STEP = '1';
    for (const role of ['learner', 'facilitator'] as const) {
      const u = await person(role);
      expect(await run(actions.signIn(undefined, form({ email: u.email, password: PASSWORD, next: '/you' })))).toBe('/you');
      expect((await getSessionUser(db, jar.get(SESSION_COOKIE)))?.role).toBe(role);
      await expect(SetupPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('NEXT_NOT_FOUND');
    }
  });
});

describe('a code', () => {
  it('works once, even sent twice at the same moment', async () => {
    const { u } = await protectedAdmin();
    const sessions = await Promise.all([1, 2, 3, 4].map(() => createSession(db, u.id)));
    const code = await nextCode(u);
    const all = await Promise.all(sessions.map((s) => enterCode(db, s, code)));
    expect(all.filter((r) => r.ok)).toHaveLength(1);
  });

  it('gives the session a new key, and the old one stops working', async () => {
    const { u } = await protectedAdmin();
    const before = await createSession(db, u.id);
    const r = await enterCode(db, before, await nextCode(u));
    expect(r.ok && r.token).not.toBe(before);
    expect(await getSessionUser(db, before)).toBeNull();
  });

  it('can be got wrong five times, from anywhere, and then even the right one waits; a recovery code doesn’t', async () => {
    const { u, codes } = await protectedAdmin();
    for (let i = 0; i < 5; i++) {
      jar.set(SESSION_COOKIE, await createSession(db, u.id)); ip++;
      expect(await actions.confirmItsYouAction(undefined, form({ code: '000000' }))).toMatchObject({ error: expect.stringContaining('didn’t work') });
    }
    expect(await actions.confirmItsYouAction(undefined, form({ code: await nextCode(u) }))).toMatchObject({ error: expect.stringContaining('paused') });
    expect(await run(actions.confirmItsYouAction(undefined, form({ code: codes[0], recovery: '1', next: '/facilitate' })))).toBe('/account/second-step?recovered=1&next=%2Ffacilitate');
    await flush();
    expect(await events(u)).toEqual(['second_step_on', ...Array(5).fill('second_step_refused'), 'recovery_code_used']);
    // A quarter of an hour on, they work again.
    await db.query(`UPDATE second_steps SET locked_until = now() - interval '1 second' WHERE user_id = $1`, [u.id]);
    expect((await enterCode(db, await createSession(db, u.id), await nextCode(u))).ok).toBe(true);
  });

  it('twenty wrong in a day stop them for a day', async () => {
    const { u } = await protectedAdmin();
    const s = await createSession(db, u.id);
    for (let i = 0; i < 20; i++) {
      expect(await enterCode(db, s, '000000')).toMatchObject({ why: 'wrong' });
      if (i < 19) await db.query('UPDATE second_steps SET locked_until = NULL WHERE user_id = $1', [u.id]);
    }
    const [{ h }] = await db.query<{ h: number }>('SELECT extract(epoch FROM locked_until - now())::float / 3600 AS h FROM second_steps WHERE user_id = $1', [u.id]);
    expect(h).toBeGreaterThan(23);
  });

  it('sent for an account without the step is neither counted nor written down', async () => {
    const u = await person('learner');
    jar.set(SESSION_COOKIE, await createSession(db, u.id));
    for (let i = 0; i < 8; i++) await actions.confirmItsYouAction(undefined, form({ code: '123456' }));
    await flush();
    expect(await events(u)).toEqual([]);
  });
});

describe('recovery codes', () => {
  it('there are ten, each works once, and new ones replace them', async () => {
    const { u, codes } = await protectedAdmin();
    expect(new Set(codes).size).toBe(10);
    const s = await createSession(db, u.id);
    const first = await enterCode(db, s, codes[3].toLowerCase());
    expect(first).toMatchObject({ ok: true, recovery: true });
    expect(await enterCode(db, await createSession(db, u.id), codes[3])).toMatchObject({ why: 'wrong' });
    expect((await stepStatus(db, u.id)).codesLeft).toBe(9);
    const fresh = (await replaceRecoveryCodes(db, u.id))!;
    expect(await enterCode(db, await createSession(db, u.id), codes[4])).toMatchObject({ why: 'wrong' });
    expect(await enterCode(db, await createSession(db, u.id), fresh[0])).toMatchObject({ ok: true });
    // Nobody else's opens this account.
    const other = await protectedAdmin();
    expect(await enterCode(db, await createSession(db, u.id), other.codes[0])).toMatchObject({ why: 'wrong' });
  });

  it('tries are limited', async () => {
    const { u, codes } = await protectedAdmin();
    jar.set(SESSION_COOKIE, await createSession(db, u.id));
    for (let i = 0; i < 5; i++) await actions.confirmItsYouAction(undefined, form({ code: newRecoveryCode(), recovery: '1' }));
    expect(await actions.confirmItsYouAction(undefined, form({ code: codes[0], recovery: '1' }))).toMatchObject({ error: expect.stringContaining('Too many') });
  });
});

describe('setting it up', () => {
  const html = async (page: Promise<unknown>) => renderToStaticMarkup(createElement('div', null, (await page) as ReactElement));
  const setupPage = () => html(SetupPage({ searchParams: Promise.resolve({}) }));

  it('shows the code to scan, takes the first code, gives the ten codes once, and ends Claude’s connections', async () => {
    const u = await person();
    jar.set(SESSION_COOKIE, await createSession(db, u.id));
    await db.query(`INSERT INTO oauth_clients (client_id, name, redirect_uris, auth_method) VALUES ('c-setup', 'Claude', '[]', 'none')`);
    await db.query(`INSERT INTO claude_connections (user_id, client_id, name, access_hash, access_expires_at, refresh_hash, refresh_expires_at) VALUES ($1, 'c-setup', 'Claude', 'a', now() + interval '1 hour', 'r', now() + interval '1 day')`, [u.id]);
    expect(await setupPage()).toContain('Start');
    await actions.startSecondStepAction();
    const secret = await secretOf(u, 'pending');
    expect(await setupPage()).toContain(base32(secret).match(/.{4}/g)!.join(' '));
    expect(await actions.finishSecondStepAction(undefined, form({ code: '000000' }))).toMatchObject({ error: expect.any(String) });
    expect((await stepStatus(db, u.id)).on).toBe(false);
    const done = await actions.finishSecondStepAction(undefined, form({ code: codeAt(secret, at()) }));
    expect(done?.codes).toHaveLength(10);
    expect((await getSessionUser(db, jar.get(SESSION_COOKIE)))?.role).toBe('admin');
    const page = await setupPage();
    for (const c of done!.codes!) expect(page).not.toContain(c);
    expect(page).not.toContain(base32(secret).slice(0, 4) + ' ' + base32(secret).slice(4, 8));
    expect(await db.query('SELECT 1 FROM claude_connections WHERE user_id = $1 AND revoked_at IS NULL', [u.id])).toEqual([]);
  });

  it('a QR code is good for 15 minutes, and isn’t shown to a session that hasn’t just said who it is', async () => {
    const u = await person();
    const s = await createSession(db, u.id);
    jar.set(SESSION_COOKIE, s);
    await startSetup(db, u.id);
    const secret = await secretOf(u, 'pending');
    await age(u, 25);
    expect(await setupPage()).not.toContain('data-step-secret');
    await db.query(`UPDATE second_steps SET pending_at = now() - interval '16 minutes' WHERE user_id = $1`, [u.id]);
    expect(await finishSetup(db, s, codeAt(secret, at()))).toBeNull();
  });

  it('doesn’t finish for someone who stopped being an admin meanwhile', async () => {
    const u = await person();
    const s = await createSession(db, u.id);
    await startSetup(db, u.id);
    await db.query(`UPDATE users SET role = 'learner' WHERE id = $1`, [u.id]);
    expect(await finishSetup(db, s, codeAt((await pendingSecret(db, u.id))!, at()))).toBeNull();
    expect((await stepStatus(db, u.id)).on).toBe(false);
  });

  it('a new phone takes over only when its first code is in', async () => {
    const { u, token } = await protectedAdmin();
    const old = await secretOf(u);
    await startSetup(db, u.id);
    expect(await secretOf(u)).toEqual(old);
    const r = await enterCode(db, await createSession(db, u.id), await nextCode(u));
    expect(r.ok).toBe(true);
    const fresh = await secretOf(u, 'pending');
    expect(await finishSetup(db, token, codeAt(fresh, at()))).not.toBeNull();
    expect(await secretOf(u)).toEqual(fresh);
  });

  it('without the server’s key it says it can’t be set up, and signing in works as before', async () => {
    delete env.SECOND_STEP_KEY;
    const u = await person();
    expect(await run(actions.signIn(undefined, form({ email: u.email, password: PASSWORD, next: '/facilitate' })))).toBe('/facilitate');
    expect((await getSessionUser(db, jar.get(SESSION_COOKIE)))?.role).toBe('admin');
    await actions.startSecondStepAction();
    expect((await stepStatus(db, u.id)).on).toBe(false);
    const page = await setupPage();
    expect(page).toContain('can’t be set up yet');
    expect(page).not.toContain('<button');
  });

  it('a key lost after it was set up closes the admin pages, and a recovery code still opens them', async () => {
    const { u, codes } = await protectedAdmin();
    const code = await nextCode(u);
    env.SECOND_STEP_KEY = randomBytes(32).toString('base64');
    const s = await createSession(db, u.id);
    expect(await enterCode(db, s, code)).toMatchObject({ why: 'unavailable' });
    delete env.SECOND_STEP_KEY;
    expect(await enterCode(db, s, code)).toMatchObject({ why: 'unavailable' });
    expect(await getSessionUser(db, s)).toMatchObject({ role: 'learner' });
    expect(await enterCode(db, s, codes[0])).toMatchObject({ ok: true });
  });

  it('turned off, sessions that still owed the code are signed out, and the one that did it stays', async () => {
    const { u, token } = await protectedAdmin();
    const owed = await createSession(db, u.id);
    jar.set(SESSION_COOKIE, token);
    await actions.turnOffSecondStepAction();
    expect(await getSessionUser(db, owed)).toBeNull();
    expect(await getSessionUser(db, token)).toMatchObject({ role: 'admin' });
  });

  it('goes with the admin role: no secret, no codes, no session that owed one, and a row that says who did it', async () => {
    const [{ u }, boss] = [await protectedAdmin(), await person()];
    const owed = await createSession(db, u.id);
    jar.set(SESSION_COOKIE, await createSession(db, boss.id));
    await actions.setRole(u.id, 'facilitator');
    expect(await db.query('SELECT 1 FROM second_steps WHERE user_id = $1 UNION ALL SELECT 1 FROM recovery_codes WHERE user_id = $1', [u.id])).toEqual([]);
    expect(await getSessionUser(db, owed)).toBeNull();
    expect(await events(boss)).toEqual(['role_facilitator', 'second_step_off']);
  });

  it('the count of wrong codes is cleared after a day, once any wait is over', async () => {
    const { u } = await protectedAdmin();
    const count = async () => (await db.query<{ misses: number }>('SELECT misses FROM second_steps WHERE user_id = $1', [u.id]))[0].misses;
    await enterCode(db, await createSession(db, u.id), '000000');
    const clean = async () => { resetPurgeClock(); expect(await maybePurge(db)).toBe(true); };
    await clean();
    expect(await count()).toBe(1);
    await db.query(`UPDATE second_steps SET misses_from = now() - interval '25 hours', locked_until = now() + interval '1 hour' WHERE user_id = $1`, [u.id]);
    await clean();
    expect(await count()).toBe(1);
    await db.query(`UPDATE second_steps SET locked_until = now() - interval '1 minute' WHERE user_id = $1`, [u.id]);
    await clean();
    expect(await count()).toBe(0);
  });

  it('turned off, it is gone, and the record says so', async () => {
    const { u, token } = await protectedAdmin();
    jar.set(SESSION_COOKIE, token);
    await actions.turnOffSecondStepAction();
    expect(await db.query('SELECT 1 FROM second_steps WHERE user_id = $1 UNION ALL SELECT 1 FROM recovery_codes WHERE user_id = $1', [u.id])).toEqual([]);
    expect(await events(u)).toEqual(['second_step_on', 'second_step_off']);
    await turnOff(db, u.id); // nothing to turn off, nothing to write
    expect(await events(u)).toHaveLength(2);
  });
});

describe('REQUIRE_ADMIN_SECOND_STEP', () => {
  it('can be met from an old session: who they are first, then setting it up', async () => {
    const u = await person();
    jar.set(SESSION_COOKIE, await createSession(db, u.id));
    await age(u, 11);
    env.REQUIRE_ADMIN_SECOND_STEP = '1';
    expect(await run(actions.startSecondStepAction())).toBe('/second-step?next=%2Faccount%2Fsecond-step');
    const asks = () => run(StepPage({ searchParams: Promise.resolve({ next: '/account/second-step' }) }));
    expect(renderToStaticMarkup(createElement('div', null, (await asks()) as ReactElement))).toContain('name="password"');
    expect(await run(actions.confirmItsYouAction(undefined, form({ password: PASSWORD, next: '/account/second-step' })))).toBe('/account/second-step');
    expect(await asks()).toBe('/account/second-step');
    await actions.startSecondStepAction();
    expect((await actions.finishSecondStepAction(undefined, form({ code: codeAt(await secretOf(u, 'pending'), at()) })))?.codes).toHaveLength(10);
  });

  it('is off unless it is set, and then an admin without the step can only set it up', async () => {
    const u = await person();
    expect(await run(actions.signIn(undefined, form({ email: u.email, password: PASSWORD, next: '/facilitate' })))).toBe('/facilitate');
    env.REQUIRE_ADMIN_SECOND_STEP = '1';
    expect(await getSessionUser(db, jar.get(SESSION_COOKIE))).toMatchObject({ role: 'learner', step: 'setup' });
    expect(await run(actions.signIn(undefined, form({ email: u.email, password: PASSWORD, next: '/facilitate' })))).toBe('/account/second-step');
    await actions.startSecondStepAction();
    expect((await actions.finishSecondStepAction(undefined, form({ code: codeAt(await secretOf(u, 'pending'), at()) })))?.codes).toHaveLength(10);
    expect((await getSessionUser(db, jar.get(SESSION_COOKIE)))?.role).toBe('admin');
  });
});

describe('Claude', () => {
  const ORIGIN = 'http://localhost';
  const ask = { response_type: 'code', client_id: '', redirect_uri: 'https://claude.ai/api/mcp/auth_callback', code_challenge: 'x'.repeat(43), code_challenge_method: 'S256' };
  const request = async () => {
    const c = (await oauth.registerClient(db, { redirect_uris: [ask.redirect_uri], token_endpoint_auth_method: 'none' })) as { client_id: string };
    return { ...ask, client_id: c.client_id };
  };
  const approve = async (p: Record<string, string>) => {
    jar.set(PENDING_COOKIE, new URLSearchParams(p).toString());
    return decide(new Request(`${ORIGIN}/api/oauth/decision`, { method: 'POST', headers: { host: 'localhost', origin: ORIGIN }, body: form({ request: requestKey(p), decision: 'allow' }) }));
  };

  it('can’t be approved until the step is done, by the page’s answer or by the code itself', async () => {
    const { u } = await protectedAdmin();
    const p = await request();
    const s = await createSession(db, u.id);
    jar.set(SESSION_COOKIE, s);
    expect((await approve(p)).status).toBe(403);
    const check = (await oauth.checkAuthorize(db, p, ORIGIN)) as { ok: import('@/lib/connector/oauth').AuthorizeRequest };
    expect(await oauth.issueCode(db, check.ok, s)).toBeNull();
    const r = await enterCode(db, s, await nextCode(u));
    jar.set(SESSION_COOKIE, r.ok ? r.token : '');
    const yes = await approve(p);
    expect([yes.status, new URL(yes.headers.get('location')!).searchParams.has('code')]).toEqual([303, true]);
    // Nor by someone who was last asked a while ago.
    await age(u, 25);
    expect((await approve(p)).status).toBe(403);
  });

  it('a connection stops working where the step is required and its admin hasn’t set it up', async () => {
    const u = await person();
    await db.query(`INSERT INTO oauth_clients (client_id, name, redirect_uris, auth_method) VALUES ('c-req', 'Claude', '[]', 'none')`);
    const { createHash } = await import('node:crypto');
    await db.query(`INSERT INTO claude_connections (user_id, client_id, name, access_hash, access_expires_at, refresh_hash, refresh_expires_at) VALUES ($1, 'c-req', 'Claude', $2, now() + interval '1 hour', 'r-req', now() + interval '1 day')`, [u.id, createHash('sha256').update('access_req').digest('hex')]);
    expect((await oauth.identify(db, 'access_req'))?.user.id).toBe(u.id);
    env.REQUIRE_ADMIN_SECOND_STEP = '1';
    expect(await oauth.identify(db, 'access_req')).toBeNull();
  });
});

/** Google's whole round trip, as one browser makes it. */
async function google(claims: Record<string, unknown>, { next = '/', session }: { next?: string; session?: string } = {}) {
  Object.assign(env, { GOOGLE_CLIENT_ID: 'client', GOOGLE_CLIENT_SECRET: 'secret', SITE_URL: 'https://encounter.test' });
  try {
    const s = startGoogle(new NextRequest(`https://encounter.test/auth/google?next=${encodeURIComponent(next)}`));
    const to = new URL(s.headers.get('location')!);
    const now = Math.floor(Date.now() / 1000);
    const part = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const body = { iss: 'https://accounts.google.com', aud: 'client', exp: now + 600, iat: now, nonce: to.searchParams.get('nonce'), email_verified: true, name: 'G', ...claims };
    vi.stubGlobal('fetch', async () => Response.json({ id_token: `${part({ alg: 'RS256' })}.${part(body)}.x` }));
    const c = s.cookies.getAll()[0];
    const res = await googleBack(new NextRequest(`https://encounter.test/auth/google/callback?code=abc&state=${to.searchParams.get('state')}`, { headers: { cookie: [`${c.name}=${c.value}`, session ? `${SESSION_COOKIE}=${session}` : ''].filter(Boolean).join('; ') } }));
    const at2 = new URL(res.headers.get('location')!);
    return { to: at2.pathname + at2.search, session: res.cookies.get(SESSION_COOKIE)?.value };
  } finally {
    for (const k of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'SITE_URL']) delete env[k];
  }
}

describe('asking again (control 4)', () => {
  const role = async (u: User) => (await db.query<{ role: string }>('SELECT role FROM users WHERE id = $1', [u.id]))[0].role;

  it('before a role or a reset link, ten minutes after signing in; the password is enough without the step', async () => {
    const [boss, u] = [await person(), await person('learner')];
    jar.set(SESSION_COOKIE, await createSession(db, boss.id));
    await age(boss, 11);
    expect(await run(actions.setRole(u.id, 'facilitator'))).toBe('/second-step?next=%2Ffacilitate');
    expect(await run(actions.issueResetLink(u.id))).toBe('/second-step?next=%2Ffacilitate');
    expect(await role(u)).toBe('learner');
    expect(await db.query('SELECT 1 FROM password_resets WHERE user_id = $1', [u.id])).toEqual([]);
    expect(await actions.confirmItsYouAction(undefined, form({ password: 'not it', next: '/facilitate' }))).toMatchObject({ error: expect.any(String) });
    expect(await run(actions.setRole(u.id, 'facilitator'))).toMatch(/^\/second-step/);
    expect(await run(actions.confirmItsYouAction(undefined, form({ password: PASSWORD, next: '/facilitate' })))).toBe('/facilitate');
    await actions.setRole(u.id, 'facilitator');
    expect(await role(u)).toBe('facilitator');
  });

  it('before an account is deleted, for everyone, and DELETE still has to be typed', async () => {
    const u = await person('learner');
    jar.set(SESSION_COOKIE, await createSession(db, u.id));
    const there = async () => (await db.query('SELECT 1 FROM users WHERE id = $1', [u.id])).length;
    await age(u, 11);
    expect(await run(actions.deleteAccount(form({ confirm: 'DELETE' })))).toBe('/second-step?next=%2Faccount%3Fdelete%3Dopen%23delete');
    expect(await there()).toBe(1);
    expect(await run(actions.confirmItsYouAction(undefined, form({ password: PASSWORD, next: '/account?delete=open#delete' })))).toBe('/account?delete=open#delete');
    expect(await run(actions.deleteAccount(form({ confirm: 'no' })))).toBe('/account?delete=confirm#delete');
    expect(await there()).toBe(1);
    expect(await run(actions.deleteAccount(form({ confirm: 'DELETE' })))).toBe('/?deleted=1');
    expect(await there()).toBe(0);
  });

  it('with the step on, only its code will do', async () => {
    const { u: boss, token } = await protectedAdmin();
    const u = await person('learner');
    jar.set(SESSION_COOKIE, token);
    await age(boss, 11);
    await run(actions.confirmItsYouAction(undefined, form({ password: PASSWORD, next: '/facilitate' })));
    expect(await run(actions.setRole(u.id, 'facilitator'))).toMatch(/^\/second-step/);
    for (const change of [actions.startSecondStepAction, actions.newRecoveryCodesAction, actions.turnOffSecondStepAction]) expect(await run(change() as Promise<unknown>)).toMatch(/^\/second-step/);
    expect((await stepStatus(db, boss.id)).on).toBe(true);
    await run(actions.confirmItsYouAction(undefined, form({ code: await nextCode(boss) })));
    await actions.setRole(u.id, 'facilitator');
    expect(await role(u)).toBe('facilitator');
  });

  it('the password is counted like a sign-in, whoever asks', async () => {
    const u = await person('learner');
    jar.set(SESSION_COOKIE, await createSession(db, u.id));
    for (let i = 0; i < 5; i++) await actions.confirmItsYouAction(undefined, form({ password: 'not it' }));
    expect(await actions.confirmItsYouAction(undefined, form({ password: PASSWORD }))).toMatchObject({ error: expect.stringContaining('Too many') });
    await flush();
    expect(await events(u)).toEqual(Array(5).fill('sign_in_refused'));
  });

  it('before Google is connected or disconnected, for everyone', async () => {
    const u = await person('learner', 'lou@gmail.com');
    const s = await createSession(db, u.id);
    await age(u, 25);
    expect((await google({ sub: 'lou', email: u.email }, { session: s })).to).toBe('/account?google=confirm_first');
    expect(await db.query('SELECT 1 FROM identities WHERE user_id = $1', [u.id])).toEqual([]);
    jar.set(SESSION_COOKIE, s);
    await run(actions.confirmItsYouAction(undefined, form({ password: PASSWORD })));
    expect((await google({ sub: 'lou', email: u.email }, { session: jar.get(SESSION_COOKIE) })).to).toBe('/account?google=connected');
    await age(u, 11);
    expect(await run(actions.unlinkGoogleAction())).toMatch(/^\/second-step/);
    expect(await db.query('SELECT 1 FROM identities WHERE user_id = $1', [u.id])).toHaveLength(1);
  });

  it('Google answers for someone without a password, and comes back to the page that asked; it never stands in for the code', async () => {
    const first = await google({ sub: 'max', email: 'max@gmail.com' });
    const max = (await getSessionUser(db, first.session))!;
    await age(max, 30);
    expect(await provedRecently(db, first.session)).toBe(false);
    const again = await google({ sub: 'max', email: 'max@gmail.com' }, { session: first.session, next: '/second-step?next=%2Faccount' });
    expect(again.to).toBe('/second-step?next=%2Faccount');
    // The same session under a new key, as after a password or a code.
    expect(await provedRecently(db, again.session)).toBe(true);
    expect(await getSessionUser(db, again.session)).toMatchObject({ id: max.id });
    expect(await getSessionUser(db, first.session)).toBeNull();
    expect(await db.query('SELECT 1 FROM sessions WHERE user_id = $1', [max.id])).toHaveLength(1);
    await db.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [max.id]);
    await startSetup(db, max.id);
    await finishSetup(db, await createSession(db, max.id), codeAt((await pendingSecret(db, max.id))!, at()));
    const third = await google({ sub: 'max', email: 'max@gmail.com' }, { session: again.session });
    expect(await getSessionUser(db, third.session)).toMatchObject({ step: 'enter' });
    expect(await provedRecently(db, third.session)).toBe(false);
  });

  it('with no password, and Google switched off on the server, the page offers a link by email', async () => {
    const me = (await getSessionUser(db, (await google({ sub: 'nia', email: 'nia@gmail.com' })).session))!;
    jar.set(SESSION_COOKIE, await createSession(db, me.id));
    await age(me, 11);
    const page = renderToStaticMarkup(createElement('div', null, (await StepPage({ searchParams: Promise.resolve({}) })) as ReactElement));
    expect(page).toContain('href="/forgot"');
    expect(page).not.toContain('name="password"');
  });

  it('the page asks for what will work, or says there’s nothing to do', async () => {
    const html = async () => renderToStaticMarkup(createElement('div', null, (await StepPage({ searchParams: Promise.resolve({ next: '//evil.example' }) })) as ReactElement));
    const u = await person();
    jar.set(SESSION_COOKIE, await createSession(db, u.id));
    expect(await html()).toContain('nothing to confirm');
    await age(u, 11);
    const asks = await html();
    expect(asks).toContain('name="password"');
    expect(asks).not.toContain('evil.example');
    const p = await protectedAdmin();
    jar.set(SESSION_COOKIE, await createSession(db, p.u.id));
    expect(await html()).toContain('one-time-code');
  });
});

describe('the command on the server', () => {
  it('turns the step off, signs them out, ends Claude, and is in the record with no one named as doing it', async () => {
    const { u, token } = await protectedAdmin();
    expect(await resetSecondStep(db, 'nobody@example.test')).toBe('no_account');
    expect(await resetSecondStep(db, ` ${u.email.toUpperCase()} `)).toBe('reset');
    expect(await resetSecondStep(db, u.email)).toBe('not_on');
    expect(await getSessionUser(db, token)).toBeNull();
    expect(await run(actions.signIn(undefined, form({ email: u.email, password: PASSWORD, next: '/facilitate' })))).toBe('/facilitate');
    expect(await db.query(`SELECT actor_id, subject_id FROM activity WHERE event = 'second_step_reset'`)).toEqual([{ actor_id: null, subject_id: u.id }]);
  });

  it.skipIf(!process.env.TEST_DATABASE_URL)('runs as written in docs/OPS.md, and changes nothing without --yes', async () => {
    const { u } = await protectedAdmin();
    const [{ s }] = await db.query<{ s: string }>('SELECT current_schema() AS s');
    const go = async (...args: string[]) => {
      const r = await promisify(execFile)(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', 'scripts/second-step-reset.mts', ...args], { env: { ...process.env, DATABASE_URL: `${process.env.TEST_DATABASE_URL}?search_path=${s}` } }).catch((e: { stdout: string }) => e);
      return r.stdout;
    };
    expect(await go(u.email)).toContain('Nothing changed yet');
    expect((await stepStatus(db, u.id)).on).toBe(true);
    expect(await go(u.email, '--yes')).toContain('Done.');
    expect((await stepStatus(db, u.id)).on).toBe(false);
    expect(await go(u.email)).toContain('doesn’t have the second step on');
  });
});
