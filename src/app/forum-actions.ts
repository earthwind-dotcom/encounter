'use server';

import { refresh } from 'next/cache';
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { getDb } from '@/lib/db';
import { throttle } from '@/lib/auth';
import { getCurrentUser } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { ERRORS } from '@/lib/forum-copy';
import { toId } from '@/lib/forum-text';
import * as forum from '@/lib/forum';
import { notifyForumReport } from '@/lib/forum-notify';

/**
 * A group's forum. Everything in the form is untrusted: who may do what, and that a post belongs to
 * the group, is checked in src/lib/forum.ts on every call. The brakes count against the account,
 * not the address, so a group on one wifi can't lock each other out (or lock anyone out of signing
 * in): twenty posts and twenty edits an hour, five reports a quarter hour.
 */
export type ForumState = { ok?: boolean; error?: string } | undefined;

// Upper case: a sign-in attempt counts under the lower-cased email someone typed, so it can never use up these.
const postKey = (id: number) => `FORUM-POST:${id}`;
const editKey = (id: number) => `FORUM-EDIT:${id}`;

const no = async (e: keyof typeof ERRORS): Promise<ForumState> => ({ error: pick(ERRORS[e], await getLang()) });

/** False when this account has used up the hour's allowance; otherwise counts this one. */
function spend(key: string): boolean {
  if (throttle.accountBlocked(key)) return false;
  throttle.accountFail(key);
  return true;
}

export async function startThreadAction(_: ForumState, form: FormData): Promise<ForumState> {
  const user = await getCurrentUser();
  if (!user) return no('signin');
  const group = toId(form.get('group'));
  if (!spend(postKey(user.id))) return no('busy');
  const r = await forum.startThread(await getDb(), user, group, { title: form.get('title'), body: form.get('body'), item: form.get('item') });
  if ('error' in r) return no(r.error);
  redirect(`/groups/${group}/${r.thread}`);
}

export async function replyAction(_: ForumState, form: FormData): Promise<ForumState> {
  const user = await getCurrentUser();
  if (!user) return no('signin');
  if (!spend(postKey(user.id))) return no('busy');
  const r = await forum.replyTo(await getDb(), user, toId(form.get('group')), toId(form.get('thread')), form.get('body'));
  if ('error' in r) return no(r.error);
  refresh();
  return { ok: true };
}

export async function editPostAction(_: ForumState, form: FormData): Promise<ForumState> {
  const user = await getCurrentUser();
  if (!user) return no('signin');
  if (!spend(editKey(user.id))) return no('busy');
  const r = await forum.editPost(await getDb(), user, toId(form.get('group')), toId(form.get('post')), { title: form.get('title'), body: form.get('body') });
  if ('error' in r) return no(r.error);
  refresh();
  return { ok: true };
}

/** Your own post, in any group, even one you've left. */
export async function deletePostAction(_: ForumState, form: FormData): Promise<ForumState> {
  const user = await getCurrentUser();
  if (!user) return no('signin');
  const r = await forum.deletePost(await getDb(), user, toId(form.get('post')));
  if ('error' in r) return no(r.error);
  // Their post was the last one in the conversation: back to the forum, not to a 404.
  const group = toId(form.get('group'));
  if (group && !r.threadLeft) redirect(`/groups/${group}`);
  refresh();
  return { ok: true };
}

/** Everything you posted in groups you can no longer open. */
export async function deleteLeftPostsAction(): Promise<ForumState> {
  const user = await getCurrentUser();
  if (!user) return no('signin');
  await forum.deleteLeftPosts(await getDb(), user);
  refresh();
  return { ok: true };
}

/** Called by the page once someone has a conversation open. Quiet: it draws nothing. */
export async function markForumReadAction(groupId: number, threadId: number, lastPostId: number): Promise<boolean> {
  const user = await getCurrentUser();
  return forum.markRead(await getDb(), user, toId(groupId), toId(threadId), toId(lastPostId));
}

export async function reportPostAction(_: ForumState, form: FormData): Promise<ForumState> {
  const user = await getCurrentUser();
  if (!user) return no('signin');
  const who = `user:${user.id}`;
  if (throttle.isBlocked(who, 'forum-report')) return no('busy');
  throttle.fail(who, 'forum-report');
  const r = await forum.reportPost(await getDb(), user, toId(form.get('group')), toId(form.get('post')), { reason: form.get('reason'), note: form.get('note') });
  if ('error' in r) return no(r.error);
  // After the answer, so a slow mail server never holds up the person reporting.
  after(() => notifyForumReport().catch((err) => console.error('[forum] notify failed', err)));
  refresh();
  return { ok: true };
}

/** Hide a post, or show it again. Admins only (src/lib/forum.ts). */
export async function moderatePostAction(_: ForumState, form: FormData): Promise<ForumState> {
  const r = await forum.moderatePost(await getDb(), await getCurrentUser(), toId(form.get('post')), form.get('do'), form.get('reason'));
  if ('error' in r) return no(r.error);
  refresh();
  return { ok: true };
}

/** Admins only (src/lib/forum.ts). */
export async function handleReportAction(_: ForumState, form: FormData): Promise<ForumState> {
  if (!(await forum.handleReport(await getDb(), await getCurrentUser(), toId(form.get('report'))))) return no('gone');
  refresh();
  return { ok: true };
}
