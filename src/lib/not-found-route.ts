import 'server-only';
import { contentPathStatus } from './known-paths';

/**
 * Which 404 page a request should get, decided in the proxy before the page renders.
 *
 * In Next 16 a page-level notFound() answers 404 with an empty HTML shell and draws the not-found
 * UI only after JavaScript loads, so readers without JavaScript and some crawlers saw a blank page.
 * A path that matches no route is rendered on the server in full (layout + app/not-found.tsx).
 * The proxy rewrites a known-missing path to MISSING_PATH, which matches nothing, and tells the
 * root not-found page which message to show through MISSING_HEADER.
 *
 * Pages still call notFound() themselves: that stays the answer for client-side navigations (the
 * proxy leaves those alone) and for anything this check doesn't cover.
 */

export const MISSING_HEADER = 'x-encounter-missing';
/** Matches no route (a leading underscore folder is private in the app router). */
export const MISSING_PATH = '/_missing';

export type MissingKind = 'page' | 'join';

const JOIN = /^\/join\/([^/]+)$/;

/** The address the join page throttles on, worked out the same way (src/app/join/[code]/page.tsx). */
export const joinClientIp = (h: Headers) => h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || 'local';

/** null: let the page render. Otherwise the 404 to show. */
export async function missingKind(pathname: string, headers: Headers): Promise<MissingKind | null> {
  const content = contentPathStatus(pathname);
  if (content) return content === 'missing' ? 'page' : null;

  const m = JOIN.exec(pathname);
  if (!m) return null;
  let raw: string;
  try {
    raw = decodeURIComponent(m[1]);
  } catch {
    return 'join';
  }
  // The same lookup and the same brake as the join page. A blocked address goes on to the page,
  // which says "slow down" rather than revealing whether the code exists.
  const [{ throttle }, { cohortInvite, normalizeCode }, { getDb }] = await Promise.all([import('./auth'), import('./cohorts'), import('./db')]);
  const ip = joinClientIp(headers);
  if (throttle.isBlocked(ip, 'join')) return null;
  if (await cohortInvite(await getDb(), raw)) return null;
  if (normalizeCode(raw)) throttle.fail(ip, 'join');
  return 'join';
}
