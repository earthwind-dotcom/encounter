'use server';

import { headers } from 'next/headers';
import { getDb } from '@/lib/db';
import { clientIpFrom } from '@/lib/client-ip';
import { BEACON_EVENTS, isBot, type MeasureEvent } from '@/lib/measures';
import { beaconThrottle, recordMeasure } from '@/lib/measures-server';

/**
 * The measures beacon: a page says "this page was opened", "this session was started" or "this
 * was read to the end", and one anonymous daily counter goes up (src/lib/measures.ts). Nothing
 * about the person is stored: no session or cookie is read, and the address is used only for the
 * in-memory brake, then forgotten. Server actions only accept same-origin posts. Returns nothing,
 * so a page learns nothing from it.
 */
export async function countBeacon(e: string, i: string, l: string): Promise<void> {
  if (typeof e !== 'string' || !BEACON_EVENTS.includes(e as MeasureEvent)) return;
  const h = await headers();
  if (isBot(h.get('user-agent')) || h.get('sec-gpc') === '1' || h.get('dnt') === '1') return;
  if (!beaconThrottle.allow(clientIpFrom(h))) return;
  await recordMeasure(await getDb(), e, i, l);
}
