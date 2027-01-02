import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE } from './auth';
import { getDb } from './db';
import { RECENT_MINUTES, stepHref } from './second-step';
import { provedRecently } from './second-step-db';

export const sessionToken = async () => (await cookies()).get(SESSION_COOKIE)?.value;

/** Has the person on this request just said who they are (src/lib/second-step-db.ts)? */
export const isRecent = async (minutes = RECENT_MINUTES) => provedRecently(await getDb(), await sessionToken(), minutes);

/** Before changing how someone signs in, or anyone's role: unless they have just said who they are, ask, then back to `next`. */
export async function askAgain(next: string, minutes = RECENT_MINUTES): Promise<void> {
  if (!(await isRecent(minutes))) redirect(stepHref('enter', next));
}
