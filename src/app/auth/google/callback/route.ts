import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import { SESSION_COOKIE, SESSION_MAX_AGE_S, createSession, getSessionUser, resolveGoogleSignIn } from '@/lib/auth';
import { appOrigin, decodeFlow, exchangeCode, flowCookieName, googleEnabled, googleIsAuthoritative, readIdToken, redirectUri, type GoogleError } from '@/lib/google';
import { LANG_COOKIE, isLang } from '@/lib/i18n';

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Google sends the person back here. Finish the flow, then sign in, sign up, or connect. */
export async function GET(request: NextRequest) {
  const origin = appOrigin(request.nextUrl.origin);
  const q = request.nextUrl.searchParams;
  const flow = decodeFlow(request.cookies.get(flowCookieName())?.value);
  const db = await getDb();
  const current = await getSessionUser(db, request.cookies.get(SESSION_COOKIE)?.value);

  const finish = (path: string) => {
    const res = NextResponse.redirect(new URL(path, origin));
    res.cookies.delete(flowCookieName());
    res.headers.set('cache-control', 'no-store');
    return res;
  };
  const fail = (code: GoogleError) => {
    const back = current ? '/account' : `/signin?next=${encodeURIComponent(flow?.next ?? '/account')}`;
    return finish(`${back}${back.includes('?') ? '&' : '?'}google=${code}`);
  };

  if (!googleEnabled()) return finish('/signin');
  if (q.get('error')) return fail('cancelled');
  const code = q.get('code');
  const state = q.get('state');
  if (!flow || !code || !state || !same(state, flow.state)) return fail('failed');

  let outcome;
  try {
    const idToken = await exchangeCode({ code, verifier: flow.verifier, redirect: redirectUri(origin) });
    const claims = readIdToken(idToken, { clientId: process.env.GOOGLE_CLIENT_ID!, nonce: flow.nonce });
    const lang = request.cookies.get(LANG_COOKIE)?.value;
    outcome = await resolveGoogleSignIn(
      db,
      { ...claims, authoritative: googleIsAuthoritative(claims) },
      { currentUserId: current?.id ?? null, lang: isLang(lang) ? lang : 'en' },
    );
  } catch (err) {
    console.error('[google] sign-in failed:', err instanceof Error ? err.message : err);
    return fail('failed');
  }
  if ('error' in outcome) return fail(outcome.error);

  if (current) return finish('/account?google=connected');
  const res = finish(flow.next);
  const token = await createSession(db, outcome.userId, request.headers.get('user-agent') ?? '');
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_S,
  });
  return res;
}
