import { NextResponse, type NextRequest } from 'next/server';
import { FLOW_MAX_AGE_S, appOrigin, authorizationUrl, encodeFlow, flowCookieName, googleEnabled, newFlow, redirectUri } from '@/lib/google';

/** Starts Sign in with Google: remembers the flow's secrets in a short cookie, then off to Google. */
export function GET(request: NextRequest) {
  const origin = appOrigin(request.nextUrl.origin);
  if (!googleEnabled()) return NextResponse.redirect(new URL('/signin', origin));
  const flow = newFlow(request.nextUrl.searchParams.get('next') ?? '/account');
  const res = NextResponse.redirect(authorizationUrl(flow, redirectUri(origin)));
  res.cookies.set(flowCookieName(), encodeFlow(flow), {
    httpOnly: true,
    sameSite: 'lax', // Google returns with a top-level GET, which Lax allows.
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: FLOW_MAX_AGE_S,
  });
  res.headers.set('cache-control', 'no-store');
  return res;
}
