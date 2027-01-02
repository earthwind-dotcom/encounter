import { cookies } from 'next/headers';
import { getDb } from '@/lib/db';
import { getSessionUser, SESSION_COOKIE } from '@/lib/auth';
import { getCurrentUser } from '@/lib/session';
import { backToApp, checkAuthorize, issueCode } from '@/lib/connector/oauth';
import { publicOrigin } from '@/lib/connector/http';
import { CONNECT_PATH, PENDING_COOKIE, pendingRequest, requestKey } from '@/lib/connector/pending';

export const dynamic = 'force-dynamic';
const go = (url: string) => new Response(null, { status: 303, headers: { Location: url, 'Cache-Control': 'no-store' } });
/** Refused, then on to the page that explains it. */
const refuse = (status: number, next: string) => new Response(null, { status, headers: { Refresh: `0;url=${next}`, 'Cache-Control': 'no-store' } });

/**
 * The answer from the consent page. Needs an admin's session and a form sent from this site. The request itself is
 * re-read from the parked cookie and checked again.
 */
export async function POST(request: Request) {
  const h = request.headers;
  const origin = publicOrigin(h);
  const site = h.get('sec-fetch-site');
  if (site ? site !== 'same-origin' : h.get('origin') !== origin) return new Response('Cross-site request refused.', { status: 403 });
  const signedOut = () => refuse(401, `/signin?next=${encodeURIComponent(CONNECT_PATH)}`);
  const user = await getCurrentUser();
  if (!user) return signedOut();
  if (user.role !== 'admin') return refuse(403, CONNECT_PATH); // or the second step isn't done: that page asks for it
  const pending = await pendingRequest();
  if (!pending) return go(origin + CONNECT_PATH);
  const form = await request.formData();
  if (form.get('request') !== requestKey(pending)) return go(origin + CONNECT_PATH); // a newer request replaced it: show that one
  const db = await getDb();
  const check = await checkAuthorize(db, pending, origin);
  if ('fatal' in check) return go(origin + CONNECT_PATH);
  const jar = await cookies();
  // Made from the session itself, so one that ended a moment ago (a new password, say) gets nothing.
  const allowed = 'ok' in check && form.get('decision') === 'allow';
  const session = jar.get(SESSION_COOKIE)?.value ?? '';
  const code = allowed ? await issueCode(db, check.ok, session) : null;
  // Signed in too long ago to approve this: the page asks again, and the request waits.
  if (allowed && !code) return (await getSessionUser(db, session)) ? refuse(403, CONNECT_PATH) : signedOut();
  jar.delete(PENDING_COOKIE);
  if ('back' in check) return go(check.back);
  const { redirectUri, state } = check.ok;
  if (!code) return go(backToApp(redirectUri, { error: 'access_denied', error_description: 'You chose not to connect.', state }, origin));
  return go(backToApp(redirectUri, { code, state }, origin));
}
