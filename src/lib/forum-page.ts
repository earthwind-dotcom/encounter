import 'server-only';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { getDb } from './db';
import { forumAccess } from './forum';
import { toId } from './forum-text';
import { getCurrentUser, requireUser } from './session';
import { stepHref } from './second-step';

/**
 * The door every forum page goes through. Signed out: sign in first, whatever the id, so the answer
 * says nothing about which groups exist. Signed in without a place in the group: the same 404 as a
 * group that was never there.
 */
export async function requireForum(raw: string, path: string) {
  const user = await requireUser(path);
  const db = await getDb();
  const access = await forumAccess(db, user, toId(raw));
  // For any id alike, so it says nothing about which groups exist.
  if (!access && user.step) redirect(stepHref(user.step, path));
  if (!access) notFound();
  return { user, db, access };
}

/** The same check for a page's title, which is worked out on its own: null gives the title nothing to say. */
export const forumTitle = cache(async (raw: string): Promise<string | null> => {
  const user = await getCurrentUser();
  return (await forumAccess(await getDb(), user, toId(raw)))?.group.name ?? null;
});
