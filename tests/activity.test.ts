import { readFileSync } from 'node:fs';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, migrate, type Db } from '@/lib/db';
import { createPasswordReset, createSession, createUser, maybePurge, resetPurgeClock, resolveGoogleSignIn, SESSION_COOKIE, throttle, type Role } from '@/lib/auth';
import { ACTIVITY, ACTIVITY_KINDS, ACTIVITY_PER_PAGE, listActivity, writeActivity } from '@/lib/activity';
import { ACTIVITY_LABEL } from '@/lib/activity-copy';

/** The activity record (src/lib/activity.ts, CONTROLS.md control 11). Everyone here is made up. */
const jar = new Map<string, string>();
const later: (() => unknown)[] = [];
let db: Db;
let real: Db;
let ip = 1;
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    has: (name: string) => jar.has(name),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
  headers: async () => new Headers({ host: 'localhost', 'accept-language': 'en', 'x-real-ip': `198.51.100.${ip}` }),
}));
vi.mock('next/navigation', async (orig) => ({
  ...(await orig<typeof import('next/navigation')>()),
  redirect: (to: string) => { throw Object.assign(new Error('NEXT_REDIRECT'), { to }); },
  notFound: () => { throw new Error('NEXT_NOT_FOUND'); },
}));
vi.mock('next/cache', async (orig) => ({ ...(await orig<typeof import('next/cache')>()), refresh: () => {}, revalidatePath: () => {} }));
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void later.push(fn) }));
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => db }));
const actions = await import('@/app/actions');
const { GET: startGoogle } = await import('@/app/auth/google/route');
const { GET: googleBack } = await import('@/app/auth/google/callback/route');
const { default: RecordPage } = await import('@/app/[lang]/facilitate/activity/page');
const { default: LearnerPage } = await import('@/app/[lang]/facilitate/learners/[id]/page');
const { default: DeskPage } = await import('@/app/[lang]/facilitate/page');
const { NextRequest } = await import('next/server');

const PASSWORD = 'long enough pw';
let n = 0;
const person = (role: Role = 'learner', email = `p${++n}@example.test`) => createUser(real, { email, name: `Person ${n}`, password: PASSWORD, role });
const signedInAs = async (id: number) => void jar.set(SESSION_COOKIE, await createSession(real, id));
/** What the action left for after its answer. */
const flush = async () => { for (const fn of later.splice(0)) await fn(); };
/** Runs an action or a page to its end, redirect or not. */
const run = async <T,>(p: Promise<T>): Promise<T | string> => {
  try { return await p; } catch (e) {
    if ((e as Error).message === 'NEXT_REDIRECT') return (e as { to?: string }).to!;
    throw e;
  }
};
const form = (fields: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, v); return f; };
const signIn = (email: string, password = PASSWORD) => run(actions.signIn(undefined, form({ email, password })));
let seen = 0;
/** The rows since last asked: [what, who, whom]. */
const fresh = async () => {
  const rows = await real.query<{ id: number; event: string; actor_id: number | null; subject_id: number | null }>('SELECT * FROM activity WHERE id > $1 ORDER BY id', [seen]);
  seen = rows.at(-1)?.id ?? seen;
  return rows.map((r) => [r.event, r.actor_id, r.subject_id]);
};
/** A database where the record can't be written, as if its table were broken. */
const broken = (inner: Db): Db => ({
  query: async (sql, params) => { if (/INTO activity/.test(sql)) throw new Error('the record is broken'); return inner.query(sql, params); },
  exec: (sql) => inner.exec(sql),
  tx: (fn) => inner.tx((t) => fn(broken(t))),
});

beforeAll(async () => { real = await createTestDb(); });
beforeEach(async () => { db = real; jar.clear(); later.length = 0; ip++; throttle.reset(); await fresh(); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('the table', () => {
  it('has nowhere to put anything but numbers, a short code and a time', async () => {
    const cols = await real.query<{ c: string; t: string }>(`SELECT column_name AS c, data_type AS t FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'activity' ORDER BY 1`);
    expect(cols).toEqual([{ c: 'actor_id', t: 'integer' }, { c: 'created_at', t: 'timestamp with time zone' }, { c: 'event', t: 'text' }, { c: 'id', t: 'integer' }, { c: 'subject_id', t: 'integer' }]);
    await expect(writeActivity(real, 'ana@example.test' as never, 1)).rejects.toThrow();
    for (const e of ACTIVITY) expect(e).toMatch(/^[a-z_]{1,40}$/);
  });

  it('refuses to change a row, or to delete one before its year is up', async () => {
    await writeActivity(real, 'role_admin', 1, 2);
    await expect(real.query('UPDATE activity SET actor_id = 9')).rejects.toThrow(/never changed/);
    await expect(real.query(`UPDATE activity SET created_at = now() - interval '2 years'`)).rejects.toThrow(/never changed/);
    await expect(real.query('DELETE FROM activity')).rejects.toThrow(/never changed/);
    await expect(real.query('TRUNCATE activity')).rejects.toThrow(/never changed/);
    expect(await fresh()).toEqual([['role_admin', 1, 2]]);
  });

  it('loses rows a year old to the daily clean-up, and nothing newer', async () => {
    await real.query(`INSERT INTO activity (event, actor_id, created_at) VALUES ('role_admin', 771, now() - interval '366 days'), ('role_admin', 772, now() - interval '364 days')`);
    resetPurgeClock();
    expect(await maybePurge(real)).toBe(true);
    expect((await real.query<{ a: number }>('SELECT actor_id AS a FROM activity WHERE actor_id IN (771, 772)')).map((r) => r.a)).toEqual([772]);
  });

  it('the rest of the clean-up runs when one part fails', async () => {
    await real.query(`INSERT INTO activity (event, actor_id, created_at) VALUES ('role_admin', 773, now() - interval '366 days')`);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const part of [/FROM sessions/, /FROM claude_calls/]) {
      resetPurgeClock();
      const ran: string[] = [];
      const db1: Db = { ...real, query: async (sql, params) => { ran.push(sql); if (part.test(sql)) throw new Error('this part is broken'); return real.query(sql, params); } };
      expect(await maybePurge(db1)).toBe(false);
      expect(ran.some((s) => s.includes('DELETE FROM activity'))).toBe(true);
    }
    expect(await real.query('SELECT 1 FROM activity WHERE actor_id = 773')).toEqual([]);
  });

  it('survives its own migration run again, rows and all', async () => {
    const other = await createTestDb();
    await writeActivity(other, 'talk_opened', 5);
    await other.query('DELETE FROM schema_migrations');
    await migrate(other);
    expect((await listActivity(other)).rows).toHaveLength(1);
    await expect(other.query('DELETE FROM activity')).rejects.toThrow(/never changed/);
  });
});

describe('signing in', () => {
  it('is written down by account number, after the answer', async () => {
    const u = await person();
    expect(await signIn(u.email)).toBe('/');
    expect(await fresh()).toEqual([]);
    await flush();
    expect(await fresh()).toEqual([['sign_in_password', u.id, null]]);
  });

  it('when refused, leaves the same single write for later whether or not the email has an account, and never the email', async () => {
    const u = await person();
    const known = await signIn(u.email, 'not the password');
    const left = later.length;
    const unknown = await signIn('stranger@example.test', 'not the password');
    expect(unknown).toEqual(known);
    expect([left, later.length]).toEqual([1, 2]);
    expect(await fresh()).toEqual([]);
    await flush();
    expect(await fresh()).toEqual([['sign_in_refused', null, u.id], ['sign_in_refused', null, null]]);
    const all = JSON.stringify(await real.query('SELECT * FROM activity'));
    for (const s of ['stranger', u.email, '198.51', 'Person']) expect(all).not.toContain(s);
  });

  it('tries the brake has stopped aren’t written, so a flood can’t fill the record', async () => {
    const u = await person();
    for (let i = 0; i < 12; i++) await signIn(u.email, 'not the password');
    await flush();
    expect(await fresh()).toHaveLength(5);
  });

  it('works when the record can’t be written', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    const u = await person();
    db = broken(real);
    expect(await signIn(u.email)).toBe('/');
    await flush();
    expect(await signIn(u.email, 'wrong')).toMatchObject({ error: expect.any(String) });
    await flush();
    expect(jar.get(SESSION_COOKIE)).toBeTruthy();
    expect(said).toHaveBeenCalledTimes(2);
    expect(await fresh()).toEqual([]);
  });

  it('making an account counts as a sign-in', async () => {
    await run(actions.signUp(undefined, form({ name: 'New', email: 'new@example.test', password: PASSWORD, consent: 'on' })));
    await flush();
    const [{ id }] = await real.query<{ id: number }>(`SELECT id FROM users WHERE email = 'new@example.test'`);
    expect(await fresh()).toEqual([['sign_in_password', id, null]]);
  });

  it('an account the server’s settings make an admin is in the record, and no other new account is', async () => {
    vi.stubEnv('ADMIN_EMAILS', 'chief@example.test, gchief@gmail.com');
    try {
      const u = await createUser(real, { email: 'Chief@example.test', name: 'Chief', password: PASSWORD });
      expect(u.role).toBe('admin');
      const g = await resolveGoogleSignIn(real, { sub: 'gchief', email: 'gchief@gmail.com', emailVerified: true, name: 'G', authoritative: true });
      await createUser(real, { email: 'plain@example.test', name: 'Plain', password: PASSWORD });
      expect(await fresh()).toEqual([['admin_by_settings', null, u.id], ['admin_by_settings', null, (g as { userId: number }).userId]]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('a new password by link, which signs them out everywhere, and the Google account it drops', async () => {
    const u = await person();
    await real.query(`INSERT INTO identities (provider, subject, user_id, email) VALUES ('google', 'not-theirs', $1, 'other@example.test')`, [u.id]);
    expect(await run(actions.resetPassword(undefined, form({ token: await createPasswordReset(real, u.id, null), password: 'another long one' })))).toBe('/');
    await flush();
    expect(await fresh()).toEqual([['password_reset', u.id, null], ['google_disconnected', u.id, null]]);
  });
});

describe('Google', () => {
  const google = async (claims: Record<string, unknown>, session?: string) => {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client'); vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret'); vi.stubEnv('SITE_URL', 'https://encounter.test');
    const s = startGoogle(new NextRequest('https://encounter.test/auth/google'));
    const to = new URL(s.headers.get('location')!);
    const body = { iss: 'https://accounts.google.com', aud: 'client', exp: Math.floor(Date.now() / 1000) + 600, iat: Math.floor(Date.now() / 1000), nonce: to.searchParams.get('nonce'), email_verified: true, name: 'G', ...claims };
    const part = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
    vi.stubGlobal('fetch', async () => Response.json({ id_token: `${part({ alg: 'RS256' })}.${part(body)}.x` }));
    const c = s.cookies.getAll()[0];
    const res = await googleBack(new NextRequest(`https://encounter.test/auth/google/callback?code=abc&state=${to.searchParams.get('state')}`, { headers: { cookie: [`${c.name}=${c.value}`, session ? `${SESSION_COOKIE}=${session}` : ''].filter(Boolean).join('; ') } }));
    vi.unstubAllEnvs();
    await flush();
    return new URL(res.headers.get('location')!);
  };

  it('signing in, connecting, disconnecting and being refused', async () => {
    const u = await person('learner', 'gia@gmail.com');
    await google({ sub: 'gia', email: 'gia@gmail.com' });
    expect(await fresh()).toEqual([['google_connected', u.id, null], ['sign_in_google', u.id, null]]);
    await google({ sub: 'gia', email: 'gia@gmail.com' });
    expect(await fresh()).toEqual([['sign_in_google', u.id, null]]);

    await signedInAs(u.id);
    await actions.unlinkGoogleAction();
    await actions.unlinkGoogleAction(); // nothing left to disconnect: nothing to write
    await flush();
    expect(await fresh()).toEqual([['google_disconnected', u.id, null]]);
    await google({ sub: 'gia-2', email: 'gia.other@gmail.com' }, await createSession(real, u.id));
    expect(await fresh()).toEqual([['google_connected', u.id, null]]);

    await person('learner', 'hal@yahoo.test');
    expect((await google({ sub: 'hal', email: 'hal@yahoo.test' })).search).toContain('email_exists');
    expect(await fresh()).toEqual([['sign_in_refused', null, null]]);
  });

  it('a made-up visit to Google’s return address writes nothing', async () => {
    await googleBack(new NextRequest('https://encounter.test/auth/google/callback?code=x&state=y'));
    await flush();
    expect(await fresh()).toEqual([]);
  });
});

describe('what admins do', () => {
  it('a role change and a reset link, with who and whom; changing nothing writes nothing', async () => {
    const [boss, u] = [await person('admin'), await person()];
    await signedInAs(boss.id);
    await actions.setRole(u.id, 'facilitator');
    await actions.setRole(u.id, 'facilitator');
    await actions.setRole(u.id, 'admin');
    await actions.setRole(u.id, 'learner');
    expect(await actions.issueResetLink(u.id)).toMatch(/^\/reset\//);
    expect(await fresh()).toEqual([['role_facilitator', boss.id, u.id], ['role_admin', boss.id, u.id], ['role_learner', boss.id, u.id], ['reset_link_made', boss.id, u.id]]);
  });

  it('neither happens when it can’t be written down', async () => {
    const [boss, u] = [await person('admin'), await person()];
    await signedInAs(boss.id);
    db = broken(real);
    await expect(actions.setRole(u.id, 'admin')).rejects.toThrow();
    await expect(actions.issueResetLink(u.id)).rejects.toThrow();
    expect(await real.query('SELECT role FROM users WHERE id = $1', [u.id])).toEqual([{ role: 'learner' }]);
    expect(await real.query('SELECT 1 FROM password_resets WHERE user_id = $1', [u.id])).toEqual([]);
  });

  it('someone who may not change a role leaves no row', async () => {
    const [u, other] = [await person(), await person()];
    await signedInAs(u.id);
    await actions.setRole(other.id, 'admin');
    await actions.issueResetLink(other.id);
    expect(await fresh()).toEqual([]);
  });

  it('opening a learner’s page, the Talk messages and this record, once a visit', async () => {
    const [boss, u] = [await person('admin'), await person()];
    await signedInAs(boss.id);
    const learner = () => LearnerPage({ params: Promise.resolve({ id: String(u.id) }) });
    const none = { searchParams: Promise.resolve({}) };
    await learner(); await learner();
    await DeskPage(none); await DeskPage(none);
    await RecordPage(none); await RecordPage(none);
    const rows = [['learner_opened', boss.id, u.id], ['talk_opened', boss.id, null], ['activity_opened', boss.id, null]];
    expect(await fresh()).toEqual(rows);
    // Eleven minutes on, it is a new visit. (The clock is moved by writing an older row: rows can't be changed.)
    const later = await person();
    await real.query(`INSERT INTO activity (event, actor_id, subject_id, created_at) VALUES ('learner_opened', $1, $2, now() - interval '11 minutes')`, [boss.id, later.id]);
    await fresh();
    await LearnerPage({ params: Promise.resolve({ id: String(later.id) }) });
    expect(await fresh()).toEqual([['learner_opened', boss.id, later.id]]);
  });

  it('a page that isn’t there, or isn’t theirs, writes nothing', async () => {
    const [boss, lead] = [await person('admin'), await person('facilitator')];
    await signedInAs(boss.id);
    await expect(LearnerPage({ params: Promise.resolve({ id: '2000000000' }) })).rejects.toThrow('NEXT_NOT_FOUND');
    await signedInAs(lead.id);
    await DeskPage({ searchParams: Promise.resolve({}) });
    await expect(RecordPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('NEXT_NOT_FOUND');
    expect(await fresh()).toEqual([]);
  });

  it('the pages open even when the record can’t be written', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const boss = await person('admin');
    await signedInAs(boss.id);
    db = broken(real);
    await expect(DeskPage({ searchParams: Promise.resolve({}) })).resolves.toBeTruthy();
  });
});

describe('a deleted account', () => {
  it('leaves its bare number in the record, with no name to go with it', async () => {
    const [boss, u] = [await person('admin'), await person()];
    await signedInAs(boss.id);
    await actions.setRole(u.id, 'facilitator');
    await signedInAs(u.id);
    expect(await run(actions.deleteAccount(form({ confirm: 'DELETE' })))).toBe('/?deleted=1');
    await flush();
    const { rows } = await listActivity(real);
    expect(rows.slice(0, 2)).toMatchObject([{ event: 'account_deleted', actor_id: u.id, actor: null }, { event: 'role_facilitator', actor: boss.name, subject_id: u.id, subject: null }]);
  });
});

describe('the page', () => {
  const html = async (q: Record<string, string> = {}) => renderToStaticMarkup(createElement('div', null, (await RecordPage({ searchParams: Promise.resolve(q) })) as ReactElement));

  it('shows names beside numbers, says when an account is gone, and narrows', async () => {
    const [boss, u] = [await person('admin'), await person()];
    await signedInAs(boss.id);
    await writeActivity(real, 'role_facilitator', boss.id, u.id);
    await writeActivity(real, 'sign_in_refused', null, 1_999_999_999);
    await writeActivity(real, 'sign_in_refused', null, null);
    const all = await html();
    for (const s of ['Changed a role to facilitator', boss.name, u.name, 'Account 1999999999 (deleted)', 'No account matched', 'Opened this record']) expect(all).toContain(s);
    expect(all).not.toContain(u.email);
    expect(all).not.toMatch(/<(form|button)/);
    const refused = await html({ show: 'refused' });
    expect(refused).toContain('Sign-in refused');
    expect(refused).not.toContain('Changed a role');
    await html({ show: 'nonsense', before: '9999999999' });
  });

  it('pages through, newest first, without repeating or dropping a row', async () => {
    await real.query(`INSERT INTO activity (event, actor_id) SELECT 'sign_in_google', g FROM generate_series(1, $1::int) g`, [ACTIVITY_PER_PAGE + 5]);
    const first = await listActivity(real, { kind: 'signins' });
    const second = await listActivity(real, { kind: 'signins', before: first.next! });
    expect(first.rows).toHaveLength(ACTIVITY_PER_PAGE);
    expect(second.rows[0].id).toBeLessThan(first.rows.at(-1)!.id);
    expect(second.rows.slice(0, 5).map((r) => r.actor_id)).toEqual([5, 4, 3, 2, 1]);
  });

  it('has a place and a name for everything that is written', () => {
    expect(Object.values(ACTIVITY_KINDS).flat().sort()).toEqual([...ACTIVITY].sort());
    expect(Object.keys(ACTIVITY_LABEL).sort()).toEqual([...ACTIVITY].sort());
  });

  it('is named on the privacy page with the time it is kept', () => {
    const privacy = readFileSync('src/app/[lang]/privacy/page.tsx', 'utf8');
    for (const s of ['for one year', 'durante un año', 'por um ano']) expect(privacy).toContain(s);
    expect(privacy).toMatch(/c\('a10'\)/);
  });
});
