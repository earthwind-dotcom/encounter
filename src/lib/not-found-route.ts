import 'server-only';
import { clientIpFrom } from './client-ip';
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

/**
 * The address the join page and /api/join-code throttle on: the same trusted-hop rule as the
 * server actions (src/lib/client-ip.ts), so a made-up leftmost X-Forwarded-For can't dodge it.
 */
export const joinClientIp = (h: Headers) => clientIpFrom(h);

/**
 * Where the proxy reaches the app: the server it runs in, by the port `next start` listens on (it
 * sets PORT). Not the public address, so the question never leaves the machine.
 */
const appOrigin = () => `http://127.0.0.1:${process.env.PORT || 3000}`;

/** null: let the page render. Otherwise the 404 to show. */
export async function missingKind(pathname: string, headers: Headers, origin = appOrigin()): Promise<MissingKind | null> {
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
  // Proxy code must not share modules or globals with the app (node_modules/next/dist/docs/01-app/
  // 03-api-reference/03-file-conventions/proxy.md), so a second database connection here would be
  // a second PGlite on the same folder. The app answers instead (src/app/api/join-code/route.ts),
  // with the join page's own lookup and brake. The reader's address goes along for the brake.
  const forward = new Headers();
  for (const k of ['x-forwarded-for', 'x-real-ip']) {
    const v = headers.get(k);
    if (v) forward.set(k, v);
  }
  const res = await fetch(`${origin}/api/join-code?code=${encodeURIComponent(raw)}`, { headers: forward, cache: 'no-store', signal: AbortSignal.timeout(3_000) });
  if (!res.ok) return null;
  const { status } = (await res.json()) as { status?: string };
  return status === 'missing' ? 'join' : null;
}
