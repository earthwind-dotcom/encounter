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

const APP = path.resolve(__dirname, '../src/app');
const pages = (dir = APP): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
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

describe('missing join codes', () => {
  vi.mock('@/lib/cohorts', () => ({
    cohortInvite: (...a: unknown[]) => invite(...a),
    normalizeCode: (v: string) => v.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''),
  }));
  vi.mock('@/lib/db', () => ({ getDb: async () => ({}) }));

  beforeEach(async () => {
    invite.mockReset();
    (await import('@/lib/auth')).throttle.reset();
  });

  const h = (ip: string) => new Headers({ 'x-forwarded-for': ip });

  it('sends an unknown code to the join 404 and a real one to its page', async () => {
    const { missingKind } = await import('@/lib/not-found-route');
    invite.mockResolvedValue(null);
    expect(await missingKind('/join/BADCODE', h('1.1.1.1'))).toBe('join');
    invite.mockResolvedValue({ id: 1, code: 'ABCDEF' });
    expect(await missingKind('/join/ABCDEF', h('1.1.1.1'))).toBeNull();
    expect(await missingKind('/questions/xyz', h('1.1.1.1'))).toBe('page');
    expect(await missingKind('/questions', h('1.1.1.1'))).toBeNull();
  });

  it('counts misses on the same brake as the join page, and a blocked address goes to the page', async () => {
    const { missingKind } = await import('@/lib/not-found-route');
    const { throttle } = await import('@/lib/auth');
    invite.mockResolvedValue(null);
    for (let i = 0; i < 5; i++) expect(await missingKind(`/join/ZZZZZ${i}`, h('2.2.2.2'))).toBe('join');
    expect(throttle.isBlocked('2.2.2.2', 'join')).toBe(true);
    // The page answers "slow down" instead, so guessing can't tell real codes from fake ones.
    expect(await missingKind('/join/ZZZZZ9', h('2.2.2.2'))).toBeNull();
    expect(invite).toHaveBeenCalledTimes(5);
  });

  it('shares its counters through globalThis, so the proxy bundle and the pages see the same misses', async () => {
    const { throttle } = await import('@/lib/auth');
    throttle.fail('3.3.3.3', 'join');
    const store = (globalThis as unknown as { __encounterAttempts?: Map<string, unknown> }).__encounterAttempts;
    expect(store?.has('k:3.3.3.3|join')).toBe(true);
  });
});
