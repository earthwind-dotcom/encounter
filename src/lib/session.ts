import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getDb } from './db';
import { SESSION_COOKIE, canFacilitate, getSessionUser, type User } from './auth';
import { canOpen } from './access';
import { stepHref } from './second-step';

/** Server Components' view of the session. Cached per request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getSessionUser(await getDb(), token);
});

export async function requireUser(next = '/account'): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  // An admin with the second step still to do is asked for it, rather than told the page isn't there.
  if (user.step && (next.startsWith('/facilitate') || next.startsWith('/oauth/'))) redirect(stepHref(user.step, next));
  return user;
}

/**
 * For member-only tools with nothing to preview (the notebook, word study). A visitor without an
 * account is sent to sign up, and comes back to the page they asked for. Which pages are open is
 * decided in `./access`; content pages behind the gate render a preview instead (see `pageAccess`).
 */
export async function requireMember(next: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent(next)}`);
  return user;
}

/** The viewer and whether this page is locked for them (a preview plus the free-account card). */
export async function pageAccess(path: string): Promise<{ user: User | null; locked: boolean }> {
  const user = await getCurrentUser();
  return { user, locked: !canOpen(path, !!user) };
}

export async function requireFacilitator(): Promise<User> {
  const user = await requireUser('/facilitate');
  if (!canFacilitate(user)) redirect('/');
  return user;
}

/**
 * The groups pages: facilitators and admins, and anyone a leader has added as a co-leader (any
 * role). Which group they may open is checked per group with `groupRole`.
 */
export async function requireGroupLeader(next = '/facilitate/groups'): Promise<User> {
  const user = await requireUser(next);
  const { leadsAnyGroup } = await import('./cohorts');
  if (!(await leadsAnyGroup(await getDb(), user))) redirect('/');
  return user;
}
