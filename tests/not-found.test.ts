import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { contentPathStatus, KNOWN, STATIC_SIBLINGS } from '@/lib/known-paths';

/**
 * Server-rendered 404s (src/lib/not-found-route.ts): the proxy rewrites a content slug or join
 * code that doesn't exist to a path no route matches, because a page-level notFound() in Next 16
 * sends an empty HTML shell. These tests keep the proxy's list in step with the pages.
 * The end-to-end check (status 404, the heading in the HTML) is scripts/check-actions.mts.
 */

// Every page lives under [lang] (the proxy's internal language segment); signed-in/ holds the
// cached pages' twins, which re-export them (src/lib/public-cache.ts).
const APP = path.resolve(__dirname, '../src/app/[lang]');
const pages = (dir = APP): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (dir === APP && f === 'signed-in') return [];
    return statSync(p).isDirectory() ? pages(p) : f === 'page.tsx' ? [p] : [];
  });
const route = (p: string) => '/' + path.relative(APP, path.dirname(p)).split(path.sep).join('/');

describe('known content paths', () => {
  it('covers every public dynamic page that lists its params, and each page uses the same list', () => {
    const listed = new Set(Object.values(KNOWN).map((r) => r.page));
    for (const p of pages()) {
      const src = readFileSync(p, 'utf8');
      const r = route(p);
      if (!/dynamicParams = false/.test(src) || r.startsWith('/facilitate/')) continue;
      expect(listed.has(r), `${r} is missing from KNOWN in src/lib/known-paths.ts`).toBe(true);
      expect(src, r).toMatch(/return KNOWN\.\w+\.params\(\);/);
    }
  });

  it('knows every page it lists, and only those', () => {
    for (const [key, r] of Object.entries(KNOWN)) {
      const params = r.params();
      expect(params.length, key).toBeGreaterThan(0);
      for (const p of params) {
        let url = r.page;
        for (const [k, v] of Object.entries(p)) url = url.replace(`[${k}]`, encodeURIComponent(v));
        expect(contentPathStatus(url), url).toBe('known');
      }
    }
    for (const bad of ['/questions/xyz', '/practices/nope', '/study/999', '/study/families/nope', '/library/roots/nope', '/library/nope', '/library/nope/x', '/about/nope', '/course/99', '/course/pathway/nope', '/follow/first-weeks/nope', '/questions/%E0%A4%A']) {
      expect(contentPathStatus(bad), bad).toBe('missing');
    }
  });

  it('leaves alone every static page, and paths that are not content routes', () => {
    for (const p of pages()) {
      const r = route(p);
      if (r.includes('[')) continue;
      expect(contentPathStatus(r === '/' ? '/' : r), `${r}: add it to STATIC_SIBLINGS in src/lib/known-paths.ts`).not.toBe('missing');
    }
    for (const s of STATIC_SIBLINGS) expect(pages().map(route), s).toContain(s);
    for (const other of ['/', '/questions', '/join/ABCDEF', '/account', '/questions/xyz/extra', '/facilitate/pathway/nope']) expect(contentPathStatus(other), other).toBeNull();
  });
});

const { invite } = vi.hoisted(() => ({ invite: vi.fn() }));
vi.mock('@/lib/cohorts', () => ({
  cohortInvite: (...a: unknown[]) => invite(...a),
  normalizeCode: (v: string) => v.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''),
}));
vi.mock('@/lib/db', () => ({ getDb: async () => ({}) }));

const h = (ip: string) => new Headers({ 'x-forwarded-for': ip });

describe('the join-code answer the proxy asks for (/api/join-code)', () => {
  beforeEach(async () => {
    invite.mockReset();
    (await import('@/lib/auth')).throttle.reset();
  });
  const ask = async (code: string, ip: string) => {
    const { GET } = await import('@/app/api/join-code/route');
    return ((await (await GET(new Request(`http://x/api/join-code?code=${code}`, { headers: h(ip) }))).json()) as { status: string }).status;
  };

  it('answers open or missing, like the join page', async () => {
    invite.mockResolvedValue(null);
    expect(await ask('BADCODE', '1.1.1.1')).toBe('missing');
    invite.mockResolvedValue({ id: 1, code: 'ABCDEF' });
    expect(await ask('ABCDEF', '1.1.1.1')).toBe('open');
  });

  it('counts misses on the join brake, and a blocked address is told to slow down, not whether the code exists', async () => {
    const { throttle } = await import('@/lib/auth');
    invite.mockResolvedValue(null);
    for (let i = 0; i < 5; i++) expect(await ask(`ZZZZZ${i}`, '2.2.2.2')).toBe('missing');
    expect(throttle.isBlocked('2.2.2.2', 'join')).toBe(true);
    expect(await ask('ZZZZZ9', '2.2.2.2')).toBe('blocked');
    expect(invite).toHaveBeenCalledTimes(5);
  });
});

describe('the proxy\'s 404 decision', () => {
  const calls: string[] = [];
  const answer = vi.fn<() => Response>();
  beforeEach(() => {
    calls.length = 0;
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push(`${url} ${new Headers(init.headers).get('x-forwarded-for') ?? ''}`);
      return answer();
    });
  });

  it('decides content routes from the known list, without asking the app', async () => {
    const { missingKind } = await import('@/lib/not-found-route');
    expect(await missingKind('/questions/xyz', h('1.1.1.1'), 'http://app')).toBe('page');
    expect(await missingKind('/questions/angry-at-god', h('1.1.1.1'), 'http://app')).toBeNull();
    expect(await missingKind('/questions', h('1.1.1.1'), 'http://app')).toBeNull();
    expect(calls).toEqual([]);
  });

  it('asks the app about join codes, passing the reader\'s address along', async () => {
    const { missingKind } = await import('@/lib/not-found-route');
    answer.mockReturnValueOnce(Response.json({ status: 'missing' }));
    expect(await missingKind('/join/BADCODE', h('9.9.9.9'), 'http://app')).toBe('join');
    expect(calls).toEqual(['http://app/api/join-code?code=BADCODE 9.9.9.9']);
    answer.mockReturnValueOnce(Response.json({ status: 'open' }));
    expect(await missingKind('/join/ABCDEF', h('9.9.9.9'), 'http://app')).toBeNull();
    answer.mockReturnValueOnce(Response.json({ status: 'blocked' }));
    expect(await missingKind('/join/ABCDEF', h('9.9.9.9'), 'http://app')).toBeNull();
    answer.mockReturnValueOnce(new Response('down', { status: 503 }));
    expect(await missingKind('/join/ABCDEF', h('9.9.9.9'), 'http://app')).toBeNull();
  });
});
