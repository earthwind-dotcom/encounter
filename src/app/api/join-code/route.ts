import { throttle } from '@/lib/auth';
import { cohortInvite, normalizeCode } from '@/lib/cohorts';
import { getDb } from '@/lib/db';
import { joinClientIp } from '@/lib/not-found-route';

export const dynamic = 'force-dynamic';

/**
 * Does a join code open a group? Asked by the proxy before /join/CODE renders, so an unknown code
 * gets a 404 page drawn on the server (src/lib/not-found-route.ts). The proxy runs apart from the
 * app and can't share its database connection or the brake's counters, so it asks here.
 *
 * It tells no more than the join page itself (404 or the group), behind the same brake on the
 * same address: a blocked address gets 'blocked', and the page then asks it to slow down.
 */
export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get('code') ?? '';
  const ip = joinClientIp(req.headers);
  const answer = (status: 'open' | 'missing' | 'blocked') => Response.json({ status }, { headers: { 'cache-control': 'no-store' } });
  if (throttle.isBlocked(ip, 'join')) return answer('blocked');
  if (await cohortInvite(await getDb(), raw)) return answer('open');
  if (normalizeCode(raw)) throttle.fail(ip, 'join');
  return answer('missing');
}
