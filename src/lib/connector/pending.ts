import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { PENDING_COOKIE } from './pending-cookie';

/**
 * A "Connect" that is waiting while the person signs in. /oauth/start (no sign-in needed) parks Claude's request
 * in this short-lived cookie and moves on from our own page, so it survives a password sign-in and the round trip
 * to Google alike, and nothing from it has to travel through either of them.
 */
export { PENDING_COOKIE };
export const PENDING_MAX_AGE_S = 900;
export const CONNECT_PATH = '/oauth/authorize';

export async function pendingRequest(): Promise<Record<string, string> | null> {
  const v = (await cookies()).get(PENDING_COOKIE)?.value;
  return v ? Object.fromEntries(new URLSearchParams(v)) : null;
}

/** Ties the consent page to the request it showed: another tab can replace the cookie, but not what was read. */
export const requestKey = (p: Record<string, string>) => createHash('sha256').update(JSON.stringify(Object.entries(p).sort())).digest('base64url');
