import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import { noteActivity } from '@/lib/activity';
import { afterAnswer } from '@/lib/after-answer';
import { SESSION_COOKIE, getSessionUser, maybePurge, sessionCookieOptions, signInWithGoogle, type GoogleOutcome } from '@/lib/auth';
import { appOrigin, decodeFlow, exchangeCode, flowCookieName, googleEnabled, googleIsAuthoritative, readIdToken, redirectUri, type GoogleError } from '@/lib/google';
import { STEP_PATH } from '@/lib/second-step';
import { afterSignIn } from '@/lib/second-step-db';
import { LANG_COOKIE, LANG_COOKIE_OPTIONS, langFrom, langToRestore } from '@/lib/i18n';

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Google sends the person back here. Finish the flow, then sign in, sign up, or connect. */
export async function GET(request: NextRequest) {
  const origin = appOrigin(request.nextUrl.origin);
  const q = request.nextUrl.searchParams;
  const flow = decodeFlow(request.cookies.get(flowCookieName())?.value);
  const db = await getDb();
  const session = request.cookies.get(SESSION_COOKIE)?.value;
  const current = await getSessionUser(db, session);

  const finish = (path: string) => {
    const res = NextResponse.redirect(new URL(path, origin));
    res.cookies.delete(flowCookieName());
    res.headers.set('cache-control', 'no-store');
    return res;
  };
  const fail = (code: GoogleError) => {
    const back = current && code !== 'signed_out' ? '/account' : `/signin?next=${encodeURIComponent(flow?.next ?? '/')}`;
    return finish(`${back}${back.includes('?') ? '&' : '?'}google=${code}`);
  };

  if (!googleEnabled()) return finish('/signin');
  if (q.get('error')) return fail('cancelled');
  const code = q.get('code');
  const state = q.get('state');
  if (!flow || !code || !state || !same(state, flow.state)) return fail('failed');

  await maybePurge(db); // housekeeping, as on a password sign-in; never blocks signing in
  let outcome: GoogleOutcome, token: string | null;
  try {
    const idToken = await exchangeCode({ code, verifier: flow.verifier, redirect: redirectUri(origin) });
    const claims = readIdToken(idToken, { clientId: process.env.GOOGLE_CLIENT_ID!, nonce: flow.nonce });
    ({ outcome, token } = await signInWithGoogle(
      db,
      { ...claims, authoritative: googleIsAuthoritative(claims) },
      // A new account keeps the language the reader is seeing: their choice, else their browser's.
      {
        sessionToken: current ? session : null,
        lang: langFrom(request.cookies.get(LANG_COOKIE)?.value, request.headers.get('accept-language')),
        userAgent: request.headers.get('user-agent') ?? '',
      },
    ));
  } catch (err) {
    console.error('[google] sign-in failed:', err instanceof Error ? err.message : err);
    return fail('failed');
  }
  // The activity record. Only what Google really vouched for is written, so nobody can fill it from outside.
  if ('error' in outcome) {
    if (!current) afterAnswer(() => noteActivity(db, 'sign_in_refused', null));
    return fail(outcome.error);
  }
  const { userId, linked } = outcome;
  afterAnswer(async () => {
    if (linked) await noteActivity(db, 'google_connected', userId);
    if (token && !current) await noteActivity(db, 'sign_in_google', userId);
  });

  // Signed in already: they connected Google, or used it to say again who they are (the page that asked is next).
  // The second gives the session a new key, as a password or a code does.
  if (current || !token) {
    const back = finish(!linked && flow.next.startsWith(`${STEP_PATH}?`) ? flow.next : '/account?google=connected');
    if (token) back.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return back;
  }
  const res = finish(await afterSignIn(db, token, flow.next));
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  // A browser with no language cookie gets the one saved on the account (F86, F94).
  const saved = await db.query<{ lang: string }>('SELECT lang FROM users WHERE id = $1', [outcome.userId]);
  const lang = langToRestore(request.cookies.get(LANG_COOKIE)?.value, saved[0]?.lang);
  if (lang) res.cookies.set(LANG_COOKIE, lang, LANG_COOKIE_OPTIONS);
  return res;
}
