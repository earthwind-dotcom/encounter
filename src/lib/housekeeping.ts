import 'server-only';
import { maybePurge } from './auth';
import { getDb } from './db';

/**
 * The clean-up (`purge` in auth.ts) on a clock of its own, so what the privacy page says is deleted goes even when
 * nobody signs in or uses Claude. Soon after the server starts, since a deploy restarts the clock, then once a day.
 */
export const FIRST_RUN_MS = 60_000;
export const DAILY_MS = 86_400_000;
const g = globalThis as unknown as { __encounterHousekeeping?: boolean };

export async function housekeeping(): Promise<void> {
  try {
    await maybePurge(await getDb());
  } catch (e) {
    console.error('[purge] failed', e instanceof Error ? e.message : e); // no database just now: tomorrow again
  }
}

/** Called once, from src/instrumentation.ts. The timers never keep the server from stopping. */
export function startHousekeeping(): void {
  if (g.__encounterHousekeeping) return;
  g.__encounterHousekeeping = true;
  setTimeout(() => void housekeeping(), FIRST_RUN_MS).unref();
  setInterval(() => void housekeeping(), DAILY_MS).unref();
}
