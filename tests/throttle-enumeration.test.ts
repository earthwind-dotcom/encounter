import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { createTestDb, type Db } from '@/lib/db';
import {
  createPasswordReset,
  createSession,
  createUser,
  getSessionUser,
  maybePurge,
  purge,
  registerAccount,
  resetPurgeClock,
  signupNoticeEmail,
  signupSameAnswer,
  throttle,
} from '@/lib/auth';
import { clientIpFrom, clientIpWithSource, ipPrefix16 } from '@/lib/client-ip';
import { isDeleteConfirmation } from '@/lib/delete-confirm';
import config from '../next.config';

const h = (o: Record<string, string>) => new Headers(o);

describe('clientIpFrom (F206, F225)', () => {
  it('a forged leading X-Forwarded-For does not change the key', () => {
    const honest = clientIpFrom(h({ 'x-forwarded-for': '203.0.113.7' }));
    const forged = clientIpFrom(h({ 'x-forwarded-for': '1.2.3.4, 203.0.113.7' }));
    const forged2 = clientIpFrom(h({ 'x-forwarded-for': '9.9.9.9, 8.8.8.8,  203.0.113.7' }));
    expect(honest).toBe('203.0.113.7');
    expect(forged).toBe(honest);
    expect(forged2).toBe(honest);
  });

  it('prefers x-real-ip, which the edge sets, over any X-Forwarded-For', () => {
    expect(clientIpWithSource(h({ 'x-real-ip': '198.51.100.2', 'x-forwarded-for': '1.2.3.4, 198.51.100.2' }))).toEqual({
      ip: '198.51.100.2',
      source: 'x-real-ip',
    });
  });

  it('honours more trusted hops, and falls back to local with no headers', () => {
    expect(clientIpFrom(h({ 'x-forwarded-for': 'fake, 203.0.113.7, 10.0.0.1' }), 2)).toBe('203.0.113.7');
    expect(clientIpFrom(h({ 'x-forwarded-for': '203.0.113.7' }), 3)).toBe('203.0.113.7');
    expect(clientIpWithSource(h({}))).toEqual({ ip: 'local', source: 'none' });
    expect(clientIpFrom(h({ 'x-forwarded-for': ' , ' }))).toBe('local');
  });

  it('shows only a /16 for the debug route', () => {
    expect(ipPrefix16('203.0.113.7')).toBe('203.0.0.0/16');
    expect(ipPrefix16('::ffff:203.0.113.7')).toBe('203.0.0.0/16');
    expect(ipPrefix16('2001:db8::1')).toBe('2001::/16');
    expect(ipPrefix16('local')).toBe('local');
  });

  it('a forged XFF per request still lands in one throttle bucket', () => {
    throttle.reset();
    for (let i = 0; i < 5; i++) throttle.fail(clientIpFrom(h({ 'x-forwarded-for': `10.0.0.${i}, 203.0.113.7` })), 'a@example.org');
    expect(throttle.isBlocked(clientIpFrom(h({ 'x-forwarded-for': '10.9.9.9, 203.0.113.7' })), 'a@example.org')).toBe(true);
  });
});

describe('throttle', () => {
  beforeEach(() => {
    throttle.reset();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('locks an email after 20 misses from any address, for an hour, without touching other emails', () => {
    for (let i = 0; i < 19; i++) throttle.accountFail('a@example.org');
    expect(throttle.accountBlocked('a@example.org')).toBe(false);
    throttle.accountFail('a@example.org');
    expect(throttle.accountBlocked('a@example.org')).toBe(true);
    expect(throttle.accountBlocked('b@example.org')).toBe(false);
    vi.advanceTimersByTime(59 * 60_000);
    expect(throttle.accountBlocked('a@example.org')).toBe(true);
    vi.advanceTimersByTime(2 * 60_000);
    expect(throttle.accountBlocked('a@example.org')).toBe(false);
  });

  it('a successful sign-in clears the per-email counter', () => {
    for (let i = 0; i < 20; i++) throttle.accountFail('a@example.org');
    throttle.succeed('1.1.1.1', 'a@example.org');
    expect(throttle.accountBlocked('a@example.org')).toBe(false);
  });

  it('prunes expired entries on bump, so made-up addresses do not pile up', () => {
    for (let i = 0; i < 500; i++) throttle.fail(`10.0.${i >> 8}.${i & 255}`, 'k');
    expect(throttle.size()).toBe(1000); // a pair key and an IP key each
    vi.advanceTimersByTime(16 * 60_000);
    throttle.fail('203.0.113.7', 'k');
    expect(throttle.size()).toBe(2);
  });

  it('keeps the per-IP lock working within the window', () => {
    for (let i = 0; i < 30; i++) throttle.fail('203.0.113.7', `k${i}`);
    expect(throttle.isBlocked('203.0.113.7', 'fresh')).toBe(true);
    vi.advanceTimersByTime(16 * 60_000);
    expect(throttle.isBlocked('203.0.113.7', 'fresh')).toBe(false);
  });
});

describe('purge (F211)', () => {
  let db: Db;
  beforeEach(async () => {
    db = await createTestDb();
    resetPurgeClock();
  });

  it('deletes expired sessions and reset links older than 7 days, and keeps the rest', async () => {
    const u = await createUser(db, { email: 'p@example.org', name: 'P', password: 'long enough pw' });
    const keep = await createSession(db, u.id);
    const gone = await createSession(db, u.id);
    await db.query("UPDATE sessions SET expires_at = now() - interval '1 minute' WHERE id = $1", [createHash('sha256').update(gone).digest('hex')]);

    await createPasswordReset(db, u.id, null, 1);
    await createPasswordReset(db, u.id, null, 1);
    await db.query("UPDATE password_resets SET created_at = now() - interval '8 days' WHERE used_at IS NOT NULL");

    expect(await purge(db)).toEqual({ sessions: 1, resets: 1 });
    expect(await db.query('SELECT 1 FROM sessions')).toHaveLength(1);
    expect(await db.query('SELECT 1 FROM password_resets')).toHaveLength(1);
    expect((await getSessionUser(db, keep))?.id).toBe(u.id);
    // Running it again changes nothing.
    expect(await purge(db)).toEqual({ sessions: 0, resets: 0 });
  });

  it('never removes a live session the person is using', async () => {
    const u = await createUser(db, { email: 'q@example.org', name: 'Q', password: 'long enough pw' });
    const token = await createSession(db, u.id);
    await purge(db);
    expect((await getSessionUser(db, token))?.id).toBe(u.id);
  });

  it('maybePurge runs at most once an hour', async () => {
    const t0 = Date.parse('2026-12-10T12:00:00Z');
    expect(await maybePurge(db, t0)).toBe(true);
    expect(await maybePurge(db, t0 + 30 * 60_000)).toBe(false);
    expect(await maybePurge(db, t0 + 61 * 60_000)).toBe(true);
  });

  it('maybePurge never throws, so sign-in is never blocked by housekeeping', async () => {
    const broken = { query: async () => { throw new Error('db down'); }, exec: async () => {} } as unknown as Db;
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(maybePurge(broken, Date.now())).resolves.toBe(false);
    spy.mockRestore();
  });
});

describe('sign-up for an existing email (F207, decision 10)', () => {
  let db: Db;
  beforeEach(async () => {
    db = await createTestDb();
  });

  it('is off unless SIGNUP_SAME_ANSWER=1', () => {
    expect(signupSameAnswer({} as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(signupSameAnswer({ SIGNUP_SAME_ANSWER: '0' } as unknown as NodeJS.ProcessEnv)).toBe(false);
    expect(signupSameAnswer({ SIGNUP_SAME_ANSWER: '1' } as unknown as NodeJS.ProcessEnv)).toBe(true);
  });

  it('flag off: says the account exists, as before', async () => {
    await createUser(db, { email: 'e@example.org', name: 'E', password: 'long enough pw' });
    const r = await registerAccount(db, { email: 'E@example.org', name: 'X', password: 'another long pw' }, { sameAnswer: false });
    expect(r).toEqual({ kind: 'exists' });
  });

  it('flag on: answers quietly, hands back the owner to notify, and changes nothing', async () => {
    const owner = await createUser(db, { email: 'e@example.org', name: 'E', password: 'long enough pw' });
    const r = await registerAccount(db, { email: 'e@example.org', name: 'X', password: 'another long pw' }, { sameAnswer: true });
    expect(r).toEqual({ kind: 'exists_quiet', owner });
    const [row] = await db.query<{ n: number; name: string }>('SELECT count(*)::int AS n, max(name) AS name FROM users');
    expect(row).toEqual({ n: 1, name: 'E' });
  });

  it('new sign-ups are the same in both flag states', async () => {
    for (const sameAnswer of [false, true]) {
      const r = await registerAccount(db, { email: `new-${sameAnswer}@example.org`, name: 'N', password: 'long enough pw' }, { sameAnswer });
      expect(r.kind).toBe('created');
    }
  });

  it('the existing-email path costs a password hash, like creating an account', async () => {
    await createUser(db, { email: 'e@example.org', name: 'E', password: 'long enough pw' });
    const t = Date.now();
    await registerAccount(db, { email: 'e@example.org', name: 'X', password: 'another long pw' }, { sameAnswer: true });
    expect(Date.now() - t).toBeGreaterThan(5); // scrypt N=16384 takes tens of ms; a bare lookup takes ~1
  });

  it('the notice email tells the owner, in their language, with sign-in and reset links', () => {
    for (const lang of ['en', 'es', 'pt'] as const) {
      const m = signupNoticeEmail({ email: 'e@example.org', name: 'Ana' }, lang, 'https://example.test');
      expect(m.to).toBe('e@example.org');
      expect(m.text).toContain('Ana');
      expect(m.text).toContain('https://example.test/forgot');
      expect(m.action.href).toBe('https://example.test/signin');
      expect(m.text).not.toMatch(/—/);
    }
  });
});

describe('typed DELETE confirmation (F208)', () => {
  it('accepts the word in any of the three languages, case-insensitively', () => {
    for (const w of ['DELETE', 'delete', ' Delete ', 'BORRAR', 'excluir']) expect(isDeleteConfirmation(w)).toBe(true);
  });
  it('refuses anything else', () => {
    for (const w of ['', 'yes', 'DELET', null, undefined, 42]) expect(isDeleteConfirmation(w)).toBe(false);
  });
});

describe('COOP header (F213)', () => {
  it('sends Cross-Origin-Opener-Policy: same-origin on every path', async () => {
    const rules = await config.headers!();
    const all = rules.find((r) => r.source === '/:path*')!;
    expect(all.headers.find((x) => x.key === 'Cross-Origin-Opener-Policy')?.value).toBe('same-origin');
  });
});
