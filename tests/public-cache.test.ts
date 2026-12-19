import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from '@/lib/auth';
import { assertNotBuilding } from '@/lib/db';
import { KNOWN } from '@/lib/known-paths';
import { routeBarePath } from '@/lib/lang-url';
import {
  CDN_CACHE_CONTROL,
  CONTENT_EXPIRE,
  CONTENT_REVALIDATE,
  PUBLIC_CACHE_CONTROL,
  SESSION_COOKIE_NAME,
  SIGNED_IN_SEGMENT,
  STATIC_PUBLIC_ROUTES,
  internalPath,
  isPagePath,
  isStaticPublic,
} from '@/lib/public-cache';

/**
 * Public pages cache (F205, src/lib/public-cache.ts). The end-to-end proof on a production build
 * (byte-identical HTML for every visitor, no personal data in it, the headers per route type) is
 * scripts/check-public-cache.mts; these keep the pieces in step.
 */

const ROOT = path.resolve(__dirname, '..');
const LANG_DIR = path.join(ROOT, 'src/app/[lang]');
const TWIN_DIR = path.join(LANG_DIR, SIGNED_IN_SEGMENT);

const pages = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? pages(p) : f === 'page.tsx' ? [p] : [];
  });
const routeOf = (base: string, file: string) => '/' + path.relative(base, path.dirname(file)).split(path.sep).join('/');
const norm = (r: string) => (r === '/' ? '/' : r.replace(/\/$/, ''));

describe('which pages are cached', () => {
  const all = pages(LANG_DIR).filter((p) => !p.startsWith(TWIN_DIR + path.sep));
  const cached = all.filter((p) => /export const dynamic = 'force-static';/.test(readFileSync(p, 'utf8')));

  it('the list in public-cache.ts is exactly the pages that are force-static', () => {
    expect(cached.map((p) => norm(routeOf(LANG_DIR, p))).sort()).toEqual([...STATIC_PUBLIC_ROUTES].sort());
  });

  it('every cached page revalidates on the shared schedule and lists its params', () => {
    for (const p of cached) {
      const src = readFileSync(p, 'utf8');
      // Route segment config must be a literal; the constant documents it.
      expect(src, p).toMatch(new RegExp(`export const revalidate = ${CONTENT_REVALIDATE};`));
      if (/\[/.test(routeOf(LANG_DIR, p))) expect(src, p).toMatch(/export const dynamicParams = false;/);
    }
  });

  it('every cached page has a signed-in twin that re-exports it, rendered per request', () => {
    for (const p of cached) {
      const route = norm(routeOf(LANG_DIR, p));
      const twin = path.join(TWIN_DIR, route === '/' ? '' : route, 'page.tsx');
      expect(existsSync(twin), `${route}: add ${path.relative(ROOT, twin)}`).toBe(true);
      const src = readFileSync(twin, 'utf8');
      const page = readFileSync(p, 'utf8');
      expect(src, twin).toContain(`from '@/app/[lang]${route === '/' ? '' : route}/page';`);
      expect(src, twin).toMatch(/export const dynamic = 'force-dynamic';/);
      expect(src, twin).toMatch(/export \{ default\b/);
      if (/export async function generateMetadata/.test(page)) expect(src, twin).toMatch(/generateMetadata/);
      // The twin must not be cached, nor carry the page's own params list.
      expect(src, twin).not.toMatch(/force-static|revalidate|generateStaticParams/);
    }
  });

  it('there are no twins without a cached page', () => {
    const twins = pages(TWIN_DIR).map((p) => norm(routeOf(TWIN_DIR, p)));
    expect(twins.sort()).toEqual([...STATIC_PUBLIC_ROUTES].sort());
  });

  it('private and per-request pages stay dynamic', () => {
    for (const r of ['/you', '/account', '/talk', '/search', '/follow', '/signin', '/signup', '/facilitate', '/course/complete', '/study/notebook', '/study/words', '/join/[code]']) {
      const file = path.join(LANG_DIR, r, 'page.tsx');
      expect(existsSync(file), r).toBe(true);
      expect(readFileSync(file, 'utf8'), r).not.toMatch(/force-static|export const revalidate/);
      expect(isStaticPublic(r.replace('[code]', 'ABCDEF')), r).toBe(false);
    }
  });
});

describe('isStaticPublic()', () => {
  it('matches every real address of every cached page', () => {
    for (const r of STATIC_PUBLIC_ROUTES.filter((r) => !r.includes('['))) expect(isStaticPublic(r), r).toBe(true);
    for (const k of Object.values(KNOWN)) {
      if (!(STATIC_PUBLIC_ROUTES as readonly string[]).includes(k.page)) continue;
      for (const params of k.params()) {
        let url: string = k.page;
        for (const [key, v] of Object.entries(params)) url = url.replace(`[${key}]`, v);
        expect(isStaticPublic(url), url).toBe(true);
      }
    }
  });

  it('ignores the query and a trailing slash, and never matches member tools', () => {
    expect(isStaticPublic('/questions/hell?utm_source=ig')).toBe(true);
    expect(isStaticPublic('/questions/')).toBe(true);
    for (const p of ['/course/complete', '/study/complete', '/study/notebook', '/study/words', '/facilitate/pathway/overview', '/questions/a/b', '/signed-in', '/api/search']) expect(isStaticPublic(p), p).toBe(false);
  });
});

describe('the proxy', () => {
  const run = async (url: string, init: { headers?: Record<string, string>; cookie?: string; method?: string } = {}) => {
    const { proxy } = await import('@/proxy');
    const headers = new Headers(init.headers);
    if (init.cookie) headers.set('cookie', init.cookie);
    if (!headers.has('user-agent')) headers.set('user-agent', 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Safari/604.1');
    return proxy(new NextRequest(new URL(url, 'http://localhost:3000'), { headers, method: init.method ?? 'GET' }));
  };
  const target = (res: Response) => new URL(res.headers.get('x-middleware-rewrite')!).pathname;

  it('keeps the session cookie name in step with auth.ts', () => {
    expect(SESSION_COOKIE_NAME).toBe(SESSION_COOKIE);
  });

  it('sends a visitor to the cached page, with a public Cache-Control and a CDN rule', async () => {
    for (const [url, to] of [
      ['/questions/hell', '/en/questions/hell'],
      ['/es/questions/hell', '/es/questions/hell'],
      ['/es', '/es'],
      ['/', '/en'],
      ['/course/5', '/en/course/5'],
    ]) {
      const res = await run(url, { cookie: 'enc_lang=en; enc-theme=dark' });
      expect(target(res), url).toBe(to);
      expect(res.headers.get('cache-control'), url).toBe(PUBLIC_CACHE_CONTROL);
      expect(res.headers.get('cdn-cache-control'), url).toBe(CDN_CACHE_CONTROL);
    }
  });

  it('sends a request with the session cookie to the signed-in twin, with no public headers', async () => {
    for (const [url, to] of [
      ['/questions/hell', '/en/signed-in/questions/hell'],
      ['/es/course/5', '/es/signed-in/course/5'],
      ['/', '/en/signed-in'],
    ]) {
      const res = await run(url, { cookie: `${SESSION_COOKIE}=whatever` });
      expect(target(res), url).toBe(to);
      expect(res.headers.get('cache-control'), url).toBeNull();
      expect(res.headers.get('cdn-cache-control'), url).toBeNull();
    }
  });

  it('never marks a private page, a form post or a route handler public', async () => {
    for (const url of ['/you', '/account', '/talk', '/search?q=x', '/follow', '/facilitate', '/course/complete']) {
      const res = await run(url);
      expect(res.headers.get('cache-control'), url).toBeNull();
      expect(res.headers.get('cdn-cache-control'), url).toBeNull();
    }
    const post = await run('/questions/hell', { method: 'POST', headers: { 'next-action': 'abc' } });
    expect(post.headers.get('cache-control')).toBeNull();
    const api = await run('/api/search?q=x');
    expect(api.headers.get('x-middleware-rewrite')).toBeNull();
    expect(api.headers.get('cache-control')).toBeNull();
  });

  it('gives the twins no address of their own', async () => {
    for (const url of ['/signed-in', '/signed-in/questions/hell']) {
      const res = await run(url, { cookie: `${SESSION_COOKIE}=whatever` });
      expect(target(res), url).toMatch(/\/_missing$/);
    }
    // Under a language prefix it has no edition, so the prefix is dropped first (then the above).
    const es = await run('/es/signed-in/course/5');
    expect(es.status).toBe(308);
    expect(new URL(es.headers.get('location')!).pathname).toBe('/signed-in/course/5');
  });

  it('keeps the language redirect private', async () => {
    const res = await run('/questions/hell', { cookie: 'enc_lang=es' });
    expect(res.status).toBe(307);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('vary')).toBe('Cookie, Accept-Language');
    expect(res.headers.get('cdn-cache-control')).toBeNull();
  });
});

describe('helpers', () => {
  it('internalPath() maps an address onto src/app/[lang]', () => {
    expect(internalPath('en', '/', false)).toBe('/en');
    expect(internalPath('es', '/questions/hell', false)).toBe('/es/questions/hell');
    expect(internalPath('es', '/questions/hell', true)).toBe('/es/signed-in/questions/hell');
    expect(internalPath('pt', '/you', true)).toBe('/pt/you');
  });

  it('isPagePath() leaves route handlers and files alone', () => {
    for (const p of ['/api/search', '/og/en/home', '/auth/google', '/oauth/start', '/.well-known/oauth-authorization-server', '/.well-known/oauth-protected-resource/api/mcp', '/_next/data', '/robots.txt', '/icon.svg', '/photos/x.jpg']) expect(isPagePath(p), p).toBe(false);
    for (const p of ['/', '/questions/hell', '/you', '/join/ABC123', '/oauth/authorize']) expect(isPagePath(p), p).toBe(true);
  });

  it('routeBarePath() reads the bare route from a public or an internal address', () => {
    for (const [from, to] of [
      ['/en', '/'],
      ['/en/questions/hell', '/questions/hell'],
      ['/es/signed-in/course/5', '/course/5'],
      ['/en/signed-in', '/'],
      ['/es/questions', '/questions'],
      ['/you', '/you'],
      ['/', '/'],
    ]) expect(routeBarePath(from), from).toBe(to);
  });

  it('the CDN rule and next.config agree on how long a copy lives', () => {
    const config = readFileSync(path.join(ROOT, 'next.config.ts'), 'utf8');
    expect(config).toMatch(new RegExp(`expireTime: ${CONTENT_EXPIRE},`));
    expect(CDN_CACHE_CONTROL).toBe(`public, max-age=${CONTENT_REVALIDATE}, stale-while-revalidate=${CONTENT_EXPIRE - CONTENT_REVALIDATE}`);
    // Browsers revalidate every time: a stored signed-out copy is never shown after sign-in.
    expect(PUBLIC_CACHE_CONTROL).toMatch(/max-age=0/);
    expect(PUBLIC_CACHE_CONTROL).toMatch(/must-revalidate/);
    expect(PUBLIC_CACHE_CONTROL).not.toMatch(/stale-while-revalidate|s-maxage/);
  });
});

describe('the build never opens the database', () => {
  // On Railway, `next build` can't reach Postgres (private network) and the cached pages are
  // prerendered then. Proven end to end by building with an unreachable DATABASE_URL (PR #105).
  it('getDb() refuses during next build, and only then', () => {
    expect(() => assertNotBuilding({ NEXT_PHASE: 'phase-production-build' } as unknown as NodeJS.ProcessEnv)).toThrow(/during `next build`/);
    expect(() => assertNotBuilding({ NEXT_PHASE: 'phase-production-server' } as unknown as NodeJS.ProcessEnv)).not.toThrow();
    expect(() => assertNotBuilding({} as unknown as NodeJS.ProcessEnv)).not.toThrow();
  });

  it('a lesson page opens the database only for a member', () => {
    const src = readFileSync(path.join(LANG_DIR, 'study/[n]/page.tsx'), 'utf8');
    expect(src).toMatch(/const db = user \? await getDb\(\) : null;/);
  });
});
