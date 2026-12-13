import { NextResponse, type NextRequest } from 'next/server';
import { MISSING_HEADER, MISSING_PATH, missingKind } from '@/lib/not-found-route';
import { LANG_HEADER, isBot, isLocalizable, preferredPrefix, splitLang } from '@/lib/lang-url';
import { LANG_COOKIE, isOffered, langFrom } from '@/lib/i18n';
import { CDN_CACHE_CONTROL, PUBLIC_CACHE_CONTROL, SESSION_COOKIE_NAME, internalPath, isPagePath, isStaticPublic, isTwinAddress } from '@/lib/public-cache';

/**
 * One public address. Once SITE_URL names the custom domain (encounter.understaffed.tech), anyone
 * arriving on the old *.up.railway.app address is sent there with a permanent redirect, path and
 * query kept. The health check stays reachable on any host so Railway's deploy checks still pass.
 *
 * Then real 404 pages: a document request for a content slug or join code that doesn't exist is
 * rewritten to a path no route matches, so Next renders the not-found page on the server (status
 * 404, noindex) instead of an empty shell. Content slugs are checked against the known list; join
 * codes are asked of the app over loopback (proxy code shares no modules or globals with the app).
 * See src/lib/not-found-route.ts.
 *
 * And language in the address (src/lib/lang-url.ts): /es/... and /pt/... are rewritten to the bare
 * route with the language in LANG_HEADER, so the Spanish page has its own URL for search, sharing
 * and caching. A bare public URL is English (the header says so, and the page reads no cookie for
 * it), except that a person whose saved language is Spanish or Portuguese is sent to their edition
 * once, on a full page load. Crawlers and link previews never are. /en/... folds into the bare URL,
 * and a prefix on a page that has no language editions (/es/you) is dropped.
 *
 * Every page lives under src/app/[lang]/ (F205, src/lib/public-cache.ts), so each page request is
 * finally rewritten onto that tree: /<lang><path>, with the URL's language on a public page and
 * the saved one on a private page. A public content page is prerendered and cached for visitors;
 * a request carrying the session cookie goes to its signed-in twin, rendered per request.
 */
export async function proxy(request: NextRequest) {
  const site = process.env.SITE_URL;
  if (site) {
    const target = new URL(site);
    const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '').split(',')[0].trim().toLowerCase();
    if (host.endsWith('.up.railway.app') && host !== target.host) {
      const url = new URL(request.nextUrl.pathname + request.nextUrl.search, target);
      return NextResponse.redirect(url, 308);
    }
  }

  // Only full page loads: client-side navigations and prefetches (RSC requests) already render
  // the not-found UI in the browser.
  const isGet = request.method === 'GET' || request.method === 'HEAD';
  const isDocument = isGet && !request.headers.has('rsc') && !request.headers.has('next-action') && !request.headers.has('next-router-prefetch');

  const pathname = request.nextUrl.pathname;
  if (pathname === '/en' || pathname.startsWith('/en/')) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || '/';
    return NextResponse.redirect(url, 308);
  }
  const { lang, path, prefixed } = splitLang(pathname);
  // Portuguese isn't offered yet (src/lib/i18n.ts OFFERED_LANGS): its addresses go to the English page.
  if (prefixed && !isOffered(lang)) {
    const url = request.nextUrl.clone();
    url.pathname = path;
    return NextResponse.redirect(url, 307);
  }
  if (prefixed && !isLocalizable(path) && isGet) {
    const url = request.nextUrl.clone();
    url.pathname = path;
    return NextResponse.redirect(url, 308);
  }

  // A reader who chose Spanish or Portuguese, landing on a bare public page: their edition.
  if (!prefixed && isDocument && isLocalizable(path) && !isBot(request.headers.get('user-agent'))) {
    const to = preferredPrefix(request.cookies.get(LANG_COOKIE)?.value, request.headers.get('accept-language'));
    if (to) {
      const url = request.nextUrl.clone();
      url.pathname = `/${to}${path === '/' ? '' : path}`;
      const res = NextResponse.redirect(url, 307);
      res.headers.set('Cache-Control', 'private, no-store');
      res.headers.set('Vary', 'Cookie, Accept-Language');
      return res;
    }
  }

  // The language header comes from the URL and nowhere else: a copy sent by the browser is dropped.
  const headers = new Headers(request.headers);
  headers.delete(LANG_HEADER);
  if (prefixed) headers.set(LANG_HEADER, lang);
  else if (isLocalizable(path)) headers.set(LANG_HEADER, 'en');

  // Not a page (route handlers, files): as before.
  if (!isPagePath(path)) {
    if (prefixed) {
      const url = request.nextUrl.clone();
      url.pathname = path;
      return NextResponse.rewrite(url, { request: { headers } });
    }
    return NextResponse.next({ request: { headers } });
  }

  // The page's language: the URL's on a public page, else the reader's saved choice.
  const pageLang = prefixed || isLocalizable(path) ? lang : langFrom(request.cookies.get(LANG_COOKIE)?.value, request.headers.get('accept-language'));

  // The signed-in twins have no address of their own.
  let kind: Awaited<ReturnType<typeof missingKind>> = isTwinAddress(path) ? 'page' : null;
  if (isDocument && !kind) {
    try {
      kind = await missingKind(path, request.headers);
    } catch (e) {
      // Never let the check take a page down: the page's own notFound() still answers.
      console.error('proxy 404 check failed', e);
    }
  }
  const url = request.nextUrl.clone();
  const signedIn = request.cookies.has(SESSION_COOKIE_NAME);
  if (kind) {
    headers.set(MISSING_HEADER, kind);
    headers.set(LANG_HEADER, pageLang);
    url.pathname = `/${pageLang}${MISSING_PATH}`;
  } else {
    url.pathname = internalPath(pageLang, path, signedIn);
  }
  const res = NextResponse.rewrite(url, { request: { headers } });
  // A cached public page, to a visitor: the CDN may keep it (CDN_CACHE_CONTROL), a browser must
  // ask again each time (an ETag makes that a 304), so signing in never shows a stored signed-out
  // copy. Next keeps a Cache-Control set here; signed-in twins and private pages keep Next's own
  // `private, no-store`.
  if (!kind && isGet && !signedIn && isStaticPublic(path)) {
    res.headers.set('Cache-Control', PUBLIC_CACHE_CONTROL);
    res.headers.set('CDN-Cache-Control', CDN_CACHE_CONTROL);
  }
  return res;
}

export const config = {
  matcher: ['/((?!api/health|_next/static|_next/image).*)'],
};
