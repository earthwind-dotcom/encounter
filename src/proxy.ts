import { NextResponse, type NextRequest } from 'next/server';
import { MISSING_HEADER, MISSING_PATH, missingKind } from '@/lib/not-found-route';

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
  const isDocument = (request.method === 'GET' || request.method === 'HEAD') && !request.headers.has('rsc') && !request.headers.has('next-action');
  if (isDocument) {
    let kind = null;
    try {
      kind = await missingKind(request.nextUrl.pathname, request.headers);
    } catch (e) {
      // Never let the check take a page down: the page's own notFound() still answers.
      console.error('proxy 404 check failed', e);
    }
    if (kind) {
      const headers = new Headers(request.headers);
      headers.set(MISSING_HEADER, kind);
      return NextResponse.rewrite(new URL(MISSING_PATH, request.url), { request: { headers } });
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api/health|_next/static|_next/image).*)'],
};
