import { readdirSync, readFileSync } from 'node:fs';
import { inspect } from 'node:util';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createSession, createUser, getSessionUser, SESSION_COOKIE, throttle } from '@/lib/auth';
import { safeNext } from '@/lib/access';
import { createErrorAlerter, safePath } from '@/lib/error-alerts';
import { decodeFlow, encodeFlow, newFlow } from '@/lib/google';
import { readCapped } from '@/lib/read-capped';

/** The gaps closed while filling in CONTROLS.md (January 1, 2027). Each test fails without its fix. Everyone here is made up. */
const jar = new Map<string, string>();
const later: (() => unknown)[] = [];
const sent: { to: string }[] = [];
let db: Db;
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
vi.mock('next/cache', async (orig) => ({ ...(await orig<typeof import('next/cache')>()), refresh: () => {}, revalidatePath: () => {} }));
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void later.push(fn) }));
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => db }));
vi.mock('@/lib/email', async (orig) => ({ ...(await orig<typeof import('@/lib/email')>()), sendEmail: async (e: { to: string }) => (sent.push(e), { sent: true }) }));
const actions = await import('@/app/actions');
const { POST: register } = await import('@/app/api/oauth/register/route');
const { POST: token } = await import('@/app/api/oauth/token/route');
const { POST: notebook } = await import('@/app/api/notebook/route');
const { POST: mcp } = await import('@/app/api/mcp/route');
const { NextRequest } = await import('next/server');

beforeAll(async () => { db = await createTestDb(); });
beforeEach(() => { jar.clear(); later.length = 0; sent.length = 0; ip++; throttle.reset(); });
afterEach(() => vi.useRealTimers());
const flush = async () => { for (const fn of later.splice(0)) await fn(); };

describe('where sign-in sends someone next (control 8)', () => {
  const away = ['/\t/evil.example', '/\n/evil.example', '/\r/evil.example', '/\t\\evil.example', '//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', ''];
  it('never leaves this site, whatever the address hides', () => {
    for (const bad of away) expect(safeNext(bad), JSON.stringify(bad)).toBe('/');
    for (const good of ['/course/4', '/search?q=a%2Fb#x', '/join/ABC234']) expect(safeNext(good)).toBe(good);
  });
  it('holds through Google sign-in, going out and coming back', () => {
    for (const bad of away) {
      expect(newFlow(bad).next).toBe('/');
      expect(decodeFlow(encodeFlow({ state: 's', verifier: 'v', nonce: 'n', next: bad }))?.next).toBe('/');
    }
  });
});

describe('sign-ins end (control 4)', () => {
  it('60 days after signing in, however much they are used', async () => {
    const u = await createUser(db, { email: 'long@example.org', name: 'Long', password: 'long enough pw' });
    const t = await createSession(db, u.id);
    await db.query(`UPDATE sessions SET expires_at = now() + interval '20 days' WHERE user_id = $1`, [u.id]);
    expect(await getSessionUser(db, t)).not.toBeNull();
    const [s] = await db.query<{ ok: boolean }>(`SELECT expires_at < now() + interval '21 days' AS ok FROM sessions WHERE user_id = $1`, [u.id]);
    expect(s.ok).toBe(true);
  });
  it('and one renewed before this rule ends 60 days after it began', async () => {
    const u = await createUser(db, { email: 'old@example.org', name: 'Old', password: 'long enough pw' });
    const t = await createSession(db, u.id);
    await db.query(`UPDATE sessions SET created_at = now() - interval '61 days', expires_at = now() + interval '30 days' WHERE user_id = $1`, [u.id]);
    expect(await getSessionUser(db, t)).toBeNull();
  });
});

describe('error alerts (control 11)', () => {
  it('never carry a working reset link or a group code', async () => {
    expect(safePath('/reset/live-token-123')).toBe('/reset/[hidden]');
    expect(safePath('/es/reset/live-token-123?x=1')).toBe('/es/reset/[hidden]');
    expect(safePath('/join/ABC234')).toBe('/join/[hidden]');
    expect(safePath('/study/3')).toBe('/study/3');
    const out: string[] = [];
    const report = createErrorAlerter({ log: (l) => void out.push(l), recipients: () => ['a@example.org'], send: async (e) => (out.push(JSON.stringify(e)), { sent: true }) });
    await report(new Error('boom'), { path: '/reset/live-token-123', method: 'GET' });
    expect(out).toHaveLength(2);
    expect(out.join()).not.toContain('live-token-123');
  });
});

describe('forgot password (control 3)', () => {
  const ask = (email: string) => { const f = new FormData(); f.set('email', email); return actions.requestPasswordReset(undefined, f); };
  it('answers before any mail goes, so the wait says nothing about who has an account', async () => {
    await createUser(db, { email: 'known@example.org', name: 'Known', password: 'long enough pw' });
    expect(await ask('known@example.org')).toEqual({ ok: true });
    expect(sent).toHaveLength(0);
    await flush();
    expect(sent.map((e) => e.to)).toEqual(['known@example.org']);
    expect(await ask('nobody@example.org')).toEqual({ ok: true });
    await flush();
    expect(sent).toHaveLength(1);
  });
  it('stops filling one inbox when the requests come from many addresses, with the same answer', async () => {
    await createUser(db, { email: 'flooded@example.org', name: 'Flooded', password: 'long enough pw' });
    for (let i = 0; i < 30; i++) { ip = 100 + i; expect(await ask('flooded@example.org')).toEqual({ ok: true }); await flush(); }
    expect(sent).toHaveLength(20);
  });
});

describe('what an admin sends is checked too (control 6)', () => {
  it('a role, a person or a status that does not exist changes nothing', async () => {
    const boss = await createUser(db, { email: 'boss@example.org', name: 'Boss', password: 'long enough pw', role: 'admin' });
    const u = await createUser(db, { email: 'plain@example.org', name: 'Plain', password: 'long enough pw' });
    jar.set(SESSION_COOKIE, await createSession(db, boss.id));
    await expect(actions.setRole(u.id, 'owner' as never)).resolves.toBeUndefined();
    await expect(actions.setRole('x' as never, 'admin')).resolves.toBeUndefined();
    await expect(actions.setRequestStatus(1, 'gone' as never)).resolves.toBeUndefined();
    await expect(actions.setRequestStatus('x' as never, 'closed')).resolves.toBeUndefined();
    await expect(actions.issueResetLink('x' as never)).resolves.toBeNull();
    expect((await db.query<{ role: string }>('SELECT role FROM users WHERE id = $1', [u.id]))[0].role).toBe('learner');
    await actions.setRole(u.id, 'facilitator');
    expect((await db.query<{ role: string }>('SELECT role FROM users WHERE id = $1', [u.id]))[0].role).toBe('facilitator');
  });
});

describe('a refused write (control 12)', () => {
  it('never carries what the person wrote into the log', async () => {
    const all = (e: unknown) => inspect(e, { showHidden: true, depth: 5 });
    const row = await db.query('INSERT INTO notes (user_id, item_key, body) VALUES ($1, NULL, $2)', [1, 'my private words']).catch((e: unknown) => e);
    const value = await db.query('SELECT $1::text::integer', ['my private words']).catch((e: unknown) => e);
    const inTx = await db.tx((t) => t.query('INSERT INTO notes (user_id, item_key, body) VALUES ($1, NULL, $2)', [1, 'my private words'])).catch((e: unknown) => e);
    for (const e of [row, value, inTx]) {
      expect(e).toBeInstanceOf(Error);
      expect(all(e)).not.toContain('my private words');
    }
    expect((row as Error).message).toContain('item_key');
  });
});

describe('size is counted as it arrives (control 6)', () => {
  /** A body that never ends: reading it whole would never finish. */
  const endless = (type: string, headers: Record<string, string> = {}) => {
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({ pull(c) { pulled += 65_536; if (pulled > 50_000_000) c.error(new Error('read far too much')); else c.enqueue(new Uint8Array(65_536).fill(97)); } });
    return { init: { method: 'POST', body, duplex: 'half', headers: { 'content-type': type, 'x-real-ip': `203.0.113.${ip}`, host: 'localhost', ...headers } } as RequestInit, pulled: () => pulled };
  };
  it('reads up to the limit and no further', async () => {
    expect(await readCapped(new Request('http://localhost', { method: 'POST', body: 'héllo' }), 6)).toBe('héllo');
    expect(await readCapped(new Request('http://localhost', { method: 'POST', body: 'héllo' }), 5)).toBeNull();
    expect(await readCapped(new Request('http://localhost', { method: 'POST' }), 5)).toBe('');
  });
  it('on every address that takes a body from outside', async () => {
    const u = await createUser(db, { email: 'writer@example.org', name: 'Writer', password: 'long enough pw' });
    jar.set(SESSION_COOKIE, await createSession(db, u.id));
    const a = endless('application/json'), b = endless('application/x-www-form-urlencoded'), c = endless('application/json', { origin: 'http://localhost' });
    expect((await register(new Request('http://localhost/api/oauth/register', a.init))).status).toBe(413);
    expect((await token(new Request('http://localhost/api/oauth/token', b.init))).status).toBe(401);
    expect((await notebook(new NextRequest('http://localhost/api/notebook', c.init as never))).status).toBe(413);
    for (const x of [a, b, c]) expect(x.pulled()).toBeLessThan(2_000_000);
  });
  it('and Claude’s door turns strangers away before reading anything', async () => {
    const d = endless('application/json');
    expect((await mcp(new Request('http://localhost/api/mcp', d.init))).status).toBe(401);
    expect(d.pulled()).toBeLessThan(200_000);
  });
});

describe('raw HTML (control 7)', () => {
  /** These draw pages from content/ and three start-up scripts. Before adding one, check that nothing a person typed can reach it. */
  const CHECKED = [
    'src/app/[lang]/about/[slug]/page.tsx',
    'src/app/[lang]/course/[n]/page.tsx',
    'src/app/[lang]/facilitate/first-night/[slug]/page.tsx',
    'src/app/[lang]/facilitate/gospel-plainly/page.tsx',
    'src/app/[lang]/facilitate/group-kit/page.tsx',
    'src/app/[lang]/practices/[slug]/page.tsx',
    'src/app/[lang]/questions/[slug]/page.tsx',
    'src/app/[lang]/study/[n]/page.tsx',
    'src/app/[lang]/study/families/[slug]/page.tsx',
    'src/app/global-error.tsx',
    'src/app/global-not-found.tsx',
    'src/components/article-html.tsx',
    'src/components/behind-this.tsx',
    'src/components/cinema/home-cinema.tsx',
    'src/components/follow/follow-piece.tsx',
    'src/components/json-ld.tsx',
    'src/components/land/land.tsx',
    'src/components/lms/confidence-check.tsx',
    'src/components/lms/lesson-reader.tsx',
    'src/components/session-depth.tsx',
  ];
  it('is drawn only in the files that were checked for it', () => {
    const found = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && readFileSync(`src/${f}`, 'utf8').includes('dangerouslySetInnerHTML')).map((f) => `src/${f}`);
    expect(found.sort()).toEqual([...CHECKED].sort());
  });
});
