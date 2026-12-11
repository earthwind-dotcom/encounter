import type { NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import { clientIpFrom } from '@/lib/client-ip';
import { isSameOrigin } from '@/lib/same-origin';
import { BEACON_EVENTS, isBot, type MeasureEvent } from '@/lib/measures';
import { beaconThrottle, recordMeasure } from '@/lib/measures-server';

/**
 * The measures beacon: a page says "this page was opened" or "this was read to the end", and one
 * anonymous daily counter goes up. Nothing about the person is stored: the address is used only
 * for the in-memory brake and then forgotten, and no cookie or session is read.
 * Same-origin JSON only, so another site can't post here. Always answers 204: the page never waits
 * on it and learns nothing from it.
 */
export async function POST(req: NextRequest) {
  const done = new Response(null, { status: 204 });
  if (!isSameOrigin(req.headers.get('origin'), req.headers.get('host'), req.headers.get('x-forwarded-host'))) return done;
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return done;
  if (isBot(req.headers.get('user-agent')) || req.headers.get('sec-gpc') === '1' || req.headers.get('dnt') === '1') return done;
  if (!beaconThrottle.allow(clientIpFrom(req.headers))) return done;
  const data = (await req.json().catch(() => null)) as { e?: unknown; i?: unknown; l?: unknown } | null;
  if (!data || typeof data.e !== 'string' || !BEACON_EVENTS.includes(data.e as MeasureEvent)) return done;
  await recordMeasure(await getDb(), data.e, data.i, data.l);
  return done;
}
