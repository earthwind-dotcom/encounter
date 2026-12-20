import type { Lang } from './i18n';

/**
 * Public pages that are cached (F205).
 *
 * Every page lives under src/app/[lang]/, so the language is a route param (read anywhere with
 * getLang(), which uses next/root-params) and not a request header. The proxy (src/proxy.ts) maps
 * each address onto that tree: /es/questions/hell -> /es/questions/hell, /questions/hell ->
 * /en/questions/hell, and a private page like /you -> /<saved language>/you.
 *
 * The public content pages listed here are prerendered once per language with
 * `dynamic = 'force-static'` (cookies() and headers() read as empty, so the HTML is the
 * signed-out page and nothing else) and revalidated every CONTENT_REVALIDATE seconds. They are
 * what a visitor without a session cookie gets, with a public Cache-Control.
 *
 * A request that carries the session cookie is sent instead to the same page's signed-in twin,
 * src/app/[lang]/signed-in/<path>/page.tsx: a two-line file that re-exports the page with
 * `dynamic = 'force-dynamic'`, so it renders per request with the reader's progress, notes, locks
 * and header exactly as before, under `private, no-store`. A stale or forged cookie only costs a
 * dynamic render of the signed-out page; it never reaches the cached copy.
 *
 * Pure, with no server imports: the proxy, the pages and the tests share it.
 */

/** Seconds a cached public page is fresh before Next renders it again in the background. */
export const CONTENT_REVALIDATE = 3600;

/** Seconds a CDN may keep serving a stale copy while it fetches the next (next.config expireTime). */
export const CONTENT_EXPIRE = 86400;

/**
 * The browser's rule for a cached public page: anyone may store it, nobody may reuse it without
 * asking (max-age=0, must-revalidate). Browsers otherwise honour stale-while-revalidate and would
 * show a stored signed-out copy after sign-in, since the signed-in twin has the same address.
 */
export const PUBLIC_CACHE_CONTROL = 'public, max-age=0, must-revalidate';

/**
 * The CDN's rule (RFC 9213, which Cloudflare honours ahead of Cache-Control): fresh for an hour,
 * then served stale while the next copy is fetched, up to a day. Only for requests without the
 * session cookie; docs/OPS.md has the cache rule that must bypass on that cookie.
 */
export const CDN_CACHE_CONTROL = `public, max-age=${CONTENT_REVALIDATE}, stale-while-revalidate=${CONTENT_EXPIRE - CONTENT_REVALIDATE}`;

/** The session cookie's name (src/lib/auth.ts SESSION_COOKIE; a test keeps the two equal). */
export const SESSION_COOKIE_NAME = 'enc_session';

/** The folder of the signed-in twins, under src/app/[lang]/. Never reachable by its own address. */
export const SIGNED_IN_SEGMENT = 'signed-in';

const pathOnly = (href: string) => {
  const p = href.split(/[?#]/)[0].replace(/\/+$/, '');
  return p === '' ? '/' : p;
};

/** The cached pages, by route. Every one of them has a signed-in twin (tests/public-cache.test.ts). */
export const STATIC_PUBLIC_ROUTES = [
  '/',
  '/about',
  '/about/[slug]',
  '/course',
  '/course/[n]',
  '/course/pathway/[slug]',
  '/library',
  '/library/[section]',
  '/library/[section]/[slug]',
  '/practices',
  '/practices/[slug]',
  '/privacy',
  '/safeguarding',
  '/questions',
  '/questions/[slug]',
  '/study',
  '/study/[n]',
  '/study/families',
  '/study/families/[slug]',
] as const;

const STATIC_EXACT = new Set(STATIC_PUBLIC_ROUTES.filter((r) => !r.includes('[')));
const STATIC_PATTERNS = [
  /^\/about\/[^/]+$/,
  /^\/course\/\d+$/,
  /^\/course\/pathway\/[^/]+$/,
  /^\/library\/[^/]+$/,
  /^\/library\/[^/]+\/[^/]+$/,
  /^\/practices\/[^/]+$/,
  /^\/questions\/[^/]+$/,
  /^\/study\/(\d+|law|story|parable|poetry|prophecy|letter)$/,
  /^\/study\/families\/[^/]+$/,
];

/** True when the bare path is served by one of the cached pages (and so has a signed-in twin). */
export function isStaticPublic(href: string): boolean {
  const p = pathOnly(href);
  return STATIC_EXACT.has(p as (typeof STATIC_PUBLIC_ROUTES)[number]) || STATIC_PATTERNS.some((re) => re.test(p));
}

/** Paths the proxy leaves alone: route handlers, Next's own files and anything with an extension. */
export function isPagePath(pathname: string): boolean {
  if (/^\/(api|og|auth|_next|\.well-known|oauth\/start)(\/|$)/.test(pathname)) return false;
  const last = pathname.slice(pathname.lastIndexOf('/') + 1);
  return !last.includes('.');
}

/** True for an address that tries to open a signed-in twin directly. */
export const isTwinAddress = (path: string) => path === `/${SIGNED_IN_SEGMENT}` || path.startsWith(`/${SIGNED_IN_SEGMENT}/`);

/**
 * Where in src/app/[lang]/ a bare path is served: the cached page, or its signed-in twin when the
 * request carries a session cookie.
 */
export function internalPath(lang: Lang, path: string, hasSession: boolean): string {
  const rest = path === '/' ? '' : path;
  if (hasSession && isStaticPublic(path)) return `/${lang}/${SIGNED_IN_SEGMENT}${rest}`;
  return `/${lang}${rest}`;
}
