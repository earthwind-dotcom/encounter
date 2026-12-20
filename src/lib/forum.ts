import 'server-only';
import type { Db } from './db';
import { getCohort, groupRole, isCohortMember, leaveCohort, type Cohort, type GroupRole } from './cohorts';
import { groupUnits } from './group-units';
import { LIMITS, cleanBody, cleanLine, toId } from './forum-text';

/**
 * A group's forum: conversations only that group can read. Who may: its members, its leader, its
 * co-leaders, and admins. Everyone else gets the same answer as for a group that doesn't exist.
 *
 * Every function takes the viewer and checks them here, on each read and each write, and every
 * thread and post is looked up through its group, so an id from another group finds nothing.
 * Leaders take part like members; only admins hide posts (moderatePost). An archived group's forum
 * can be read, reported and deleted from, not added to.
 *
 * Deleting is real: the row goes. A conversation whose opening post is gone still shows its replies,
 * and one with no posts left goes too (a trigger in migration 19, so account deletion does the same).
 */
type Viewer = { id: number; role: string };
export type ForumRole = GroupRole | 'member';
export interface ForumAccess { role: ForumRole; group: Cohort }

export const REPORT_REASONS = ['harm', 'unkind', 'private', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** 'gone' is the only answer for "not your group", "not in this group" and "doesn't exist". */
export type ForumError = 'gone' | 'archived' | 'title' | 'body' | 'long' | 'lesson' | 'full' | 'own' | 'hidden' | 'reason' | 'already';
export type ForumResult<T = object> = ({ ok: true } & T) | { error: ForumError };

export const MAX_REPLIES = 300;
export const THREADS_PER_PAGE = 25;

/** The viewer's way into this group's forum, or null. */
export async function forumAccess(db: Db, user: Viewer | null, groupId: number): Promise<ForumAccess | null> {
  const id = toId(groupId);
  if (!user || !id) return null;
  const role: ForumRole | null = (await groupRole(db, user, id)) ?? ((await isCohortMember(db, user.id, id)) ? 'member' : null);
  const group = role && (await getCohort(db, id));
  return role && group ? { role, group } : null;
}

/**
 * A write in a group's forum. The viewer's place in the group is held until the write is done, so a
 * post can't land after they've left. (Accounts, then the group, then memberships: the order
 * deleting an account goes in.)
 */
async function write<T>(db: Db, user: Viewer | null, groupId: number, fn: (t: Db, a: ForumAccess) => Promise<ForumResult<T>>): Promise<ForumResult<T>> {
  const id = toId(groupId);
  if (!user || !id) return { error: 'gone' };
  return db.tx(async (t) => {
    await t.query('SELECT 1 FROM users WHERE id = $1 FOR KEY SHARE', [user.id]);
    await t.query('SELECT 1 FROM cohorts WHERE id = $1 FOR KEY SHARE', [id]);
    await t.query('SELECT 1 FROM cohort_members WHERE cohort_id = $1 AND user_id = $2 FOR KEY SHARE', [id, user.id]);
    await t.query('SELECT 1 FROM cohort_leaders WHERE cohort_id = $1 AND user_id = $2 FOR KEY SHARE', [id, user.id]);
    const a = await forumAccess(t, user, id);
    return a ? fn(t, a) : { error: 'gone' };
  });
}

// ---------- writing ----------

/** The sessions or lessons a conversation in this group can be about: whatever its course holds today. */
export const isGroupItem = (group: Cohort, key: string) => groupUnits(group.course, 'en').some((u) => u.key === key);

const badText = (title: string | null, body: string): ForumError | null => {
  if (title === '') return 'title';
  if (!body) return 'body';
  return (title?.length ?? 0) > LIMITS.title || body.length > LIMITS.body ? 'long' : null;
};

export async function startThread(db: Db, user: Viewer | null, groupId: number, input: { title: unknown; body: unknown; item?: unknown }): Promise<ForumResult<{ thread: number }>> {
  return write<{ thread: number }>(db, user, groupId, async (t, { group }) => {
    if (group.archived) return { error: 'archived' };
    const title = cleanLine(input.title);
    const body = cleanBody(input.body);
    const bad = badText(title, body);
    if (bad) return { error: bad };
    const item = typeof input.item === 'string' && input.item ? input.item : null;
    if (item && !isGroupItem(group, item)) return { error: 'lesson' };
    const [{ id }] = await t.query<{ id: number }>('INSERT INTO forum_threads (cohort_id, item_key) VALUES ($1, $2) RETURNING id', [group.id, item]);
    await t.query('INSERT INTO forum_posts (thread_id, user_id, opening, title, body) VALUES ($1, $2, true, $3, $4)', [id, user!.id, title, body]);
    return { ok: true, thread: id };
  });
}

export async function replyTo(db: Db, user: Viewer | null, groupId: number, threadId: number, text: unknown): Promise<ForumResult<{ post: number }>> {
  return write<{ post: number }>(db, user, groupId, async (t, { group }) => {
    const [thread] = await t.query<{ id: number }>('SELECT id FROM forum_threads WHERE id = $1 AND cohort_id = $2 FOR KEY SHARE', [toId(threadId), group.id]);
    if (!thread) return { error: 'gone' };
    if (group.archived) return { error: 'archived' };
    const body = cleanBody(text);
    const bad = badText(null, body);
    if (bad) return { error: bad };
    const [{ n }] = await t.query<{ n: number }>('SELECT count(*)::int AS n FROM forum_posts WHERE thread_id = $1 AND NOT opening', [thread.id]);
    if (n >= MAX_REPLIES) return { error: 'full' };
    const [{ id }] = await t.query<{ id: number }>('INSERT INTO forum_posts (thread_id, user_id, body) VALUES ($1, $2, $3) RETURNING id', [thread.id, user!.id, body]);
    return { ok: true, post: id };
  });
}

/** Change your own post. Not once an admin has hidden it, and not in a group you've left. */
export async function editPost(db: Db, user: Viewer | null, groupId: number, postId: number, input: { title?: unknown; body: unknown }): Promise<ForumResult> {
  return write<object>(db, user, groupId, async (t, { group }) => {
    const [post] = await t.query<{ opening: boolean; hidden: boolean }>(
      `SELECT p.opening, p.hidden_at IS NOT NULL AS hidden FROM forum_posts p JOIN forum_threads h ON h.id = p.thread_id
        WHERE p.id = $1 AND h.cohort_id = $2 AND p.user_id = $3 FOR NO KEY UPDATE OF p`,
      [toId(postId), group.id, user!.id],
    );
    if (!post) return { error: 'gone' };
    if (post.hidden) return { error: 'hidden' };
    if (group.archived) return { error: 'archived' };
    const title = post.opening ? cleanLine(input.title) : null;
    const body = cleanBody(input.body);
    const bad = badText(title, body);
    if (bad) return { error: bad };
    await t.query('UPDATE forum_posts SET title = $2, body = $3, edited_at = now() WHERE id = $1 AND (title IS DISTINCT FROM $2 OR body <> $3)', [toId(postId), title, body]);
    return { ok: true };
  });
}

/**
 * Delete your own post, for good. Works after leaving too: it's still yours. Says whether the
 * conversation is still there (for someone who can open it).
 */
export async function deletePost(db: Db, user: Viewer | null, postId: number): Promise<ForumResult<{ threadLeft: boolean }>> {
  if (!user) return { error: 'gone' };
  const [gone] = await db.query<{ thread_id: number }>('DELETE FROM forum_posts WHERE id = $1 AND user_id = $2 RETURNING thread_id', [toId(postId), user.id]);
  if (!gone) return { error: 'gone' };
  return { ok: true, threadLeft: (await db.query('SELECT 1 FROM forum_threads WHERE id = $1', [gone.thread_id])).length > 0 };
}

/** Leave a group, and delete what you posted there if you ask. One step, so access and posts go together. */
export async function leaveGroup(db: Db, userId: number, groupId: number, deletePosts = false): Promise<void> {
  const id = toId(groupId);
  if (!id) return;
  await db.tx(async (t) => {
    await leaveCohort(t, userId, id);
    if (deletePosts) await t.query('DELETE FROM forum_posts p USING forum_threads h WHERE h.id = p.thread_id AND h.cohort_id = $1 AND p.user_id = $2', [id, userId]);
  });
}

/** SQL: the viewer ($1, whose role is $2) still belongs to cohort `c`. Same rule as forumAccess. */
// IS NOT DISTINCT FROM: in a group with no leader, `=` would make NOT (...) null, and nothing would count as left.
const STILL_IN = `($2 = 'admin' OR (c.facilitator_id IS NOT DISTINCT FROM $1 AND $2 = 'facilitator')
  OR EXISTS (SELECT 1 FROM cohort_leaders l WHERE l.cohort_id = c.id AND l.user_id = $1)
  OR EXISTS (SELECT 1 FROM cohort_members m WHERE m.cohort_id = c.id AND m.user_id = $1))`;

/** Delete everything you posted in groups you can no longer open. Returns how many posts went. */
export async function deleteLeftPosts(db: Db, user: Viewer | null): Promise<number> {
  if (!user) return 0;
  const gone = await db.query(
    `DELETE FROM forum_posts p USING forum_threads h, cohorts c
      WHERE h.id = p.thread_id AND c.id = h.cohort_id AND p.user_id = $1 AND NOT ${STILL_IN} RETURNING p.id`,
    [user.id, user.role],
  );
  return gone.length;
}

// ---------- reading ----------

export interface ThreadRow {
  id: number;
  item_key: string | null;
  /** Null when the opening post was deleted; `hidden` when an admin hid it. */
  title: string | null;
  author: string | null;
  body: string | null;
  hidden: boolean;
  replies: number;
  last_at: Date;
  last_author: string;
  unread: number;
}

/** SQL: post `p` is new to the viewer ($2): someone else's, visible, later than they joined and than what they've seen. */
const UNREAD = `p.user_id <> $2 AND p.hidden_at IS NULL AND p.id > coalesce(r.last_post_id, 0) AND p.created_at >= coalesce(
  (SELECT m.joined_at FROM cohort_members m WHERE m.cohort_id = h.cohort_id AND m.user_id = $2),
  (SELECT l.added_at FROM cohort_leaders l WHERE l.cohort_id = h.cohort_id AND l.user_id = $2), '-infinity')`;

/** The conversations, the most recently active first. A hidden opening post's title and text are left out, for everyone but admins. */
export async function listThreads(db: Db, a: ForumAccess, viewerId: number, page = 1): Promise<{ threads: ThreadRow[]; total: number; pages: number }> {
  const [{ n: total }] = await db.query<{ n: number }>('SELECT count(*)::int AS n FROM forum_threads WHERE cohort_id = $1', [a.group.id]);
  const pages = Math.max(1, Math.ceil(total / THREADS_PER_PAGE));
  const at = Math.min(Math.max(1, page), pages);
  const rows = await db.query<ThreadRow>(
    `SELECT h.id, h.item_key, u.name AS author, coalesce(o.hidden_at IS NOT NULL, false) AS hidden,
            CASE WHEN o.hidden_at IS NULL OR $3 THEN o.title END AS title,
            CASE WHEN o.hidden_at IS NULL OR $3 THEN o.body END AS body,
            s.replies, z.created_at AS last_at, zu.name AS last_author, s.unread
       FROM forum_threads h
       LEFT JOIN forum_posts o ON o.thread_id = h.id AND o.opening
       LEFT JOIN users u ON u.id = o.user_id
       JOIN LATERAL (
         SELECT max(p.id) AS last_id, count(*) FILTER (WHERE NOT p.opening)::int AS replies, count(*) FILTER (WHERE ${UNREAD})::int AS unread
           FROM forum_posts p LEFT JOIN forum_reads r ON r.thread_id = p.thread_id AND r.user_id = $2
          WHERE p.thread_id = h.id) s ON true
       JOIN forum_posts z ON z.id = s.last_id
       JOIN users zu ON zu.id = z.user_id
      WHERE h.cohort_id = $1
      ORDER BY s.last_id DESC LIMIT ${THREADS_PER_PAGE} OFFSET $4`,
    [a.group.id, viewerId, a.role === 'admin', (at - 1) * THREADS_PER_PAGE],
  );
  return { threads: rows, total, pages };
}

export interface PostRow {
  id: number;
  user_id: number;
  author: string;
  badge: 'leader' | 'coleader' | 'admin' | null;
  opening: boolean;
  title: string | null;
  /** Null when hidden, for everyone but admins: the words never reach the browser. */
  body: string | null;
  hidden: boolean;
  created_at: Date;
  edited_at: Date | null;
  unread: boolean;
  reported: boolean;
}

/** One conversation in this group, oldest post first, or null. */
export async function getThread(db: Db, a: ForumAccess, viewerId: number, threadId: number): Promise<{ id: number; item_key: string | null; posts: PostRow[] } | null> {
  const [thread] = await db.query<{ id: number; item_key: string | null }>('SELECT id, item_key FROM forum_threads WHERE id = $1 AND cohort_id = $2', [toId(threadId), a.group.id]);
  if (!thread) return null;
  const posts = await db.query<PostRow>(
    `SELECT p.id, p.user_id, u.name AS author, p.opening, p.hidden_at IS NOT NULL AS hidden, p.created_at, p.edited_at,
            CASE WHEN c.facilitator_id = u.id AND u.role = 'facilitator' THEN 'leader'
                 WHEN EXISTS (SELECT 1 FROM cohort_leaders l WHERE l.cohort_id = c.id AND l.user_id = u.id) THEN 'coleader'
                 WHEN u.role = 'admin' THEN CASE WHEN c.facilitator_id = u.id THEN 'leader' ELSE 'admin' END END AS badge,
            CASE WHEN p.hidden_at IS NULL OR $3 THEN p.title END AS title,
            CASE WHEN p.hidden_at IS NULL OR $3 THEN p.body END AS body,
            (${UNREAD}) AS unread,
            EXISTS (SELECT 1 FROM forum_reports q WHERE q.post_id = p.id AND q.user_id = $2) AS reported
       FROM forum_posts p JOIN forum_threads h ON h.id = p.thread_id JOIN cohorts c ON c.id = h.cohort_id JOIN users u ON u.id = p.user_id
       LEFT JOIN forum_reads r ON r.thread_id = p.thread_id AND r.user_id = $2
      WHERE p.thread_id = $1 ORDER BY p.opening DESC, p.id`,
    [thread.id, viewerId, a.role === 'admin'],
  );
  return posts.length ? { ...thread, posts } : null;
}

/** Remembers how far the viewer has read. Never goes back, and never past the last post there is. */
export async function markRead(db: Db, user: Viewer | null, groupId: number, threadId: number, lastPostId: number): Promise<boolean> {
  const r = await write<object>(db, user, groupId, async (t, { group }) => {
    const done = await t.query(
      `INSERT INTO forum_reads (user_id, thread_id, last_post_id)
       SELECT $1, h.id, max(p.id) FROM forum_threads h JOIN forum_posts p ON p.thread_id = h.id
        WHERE h.id = $2 AND h.cohort_id = $3 AND p.id <= $4 GROUP BY h.id
       ON CONFLICT (user_id, thread_id) DO UPDATE SET last_post_id = greatest(forum_reads.last_post_id, EXCLUDED.last_post_id) RETURNING 1`,
      [user!.id, toId(threadId), group.id, toId(lastPostId)],
    );
    return done.length ? { ok: true } : { error: 'gone' };
  });
  return 'ok' in r;
}

export interface ForumDoor { id: number; name: string; archived: boolean; unread: number }

/** The forums of the groups this person is in or leads, with how many posts are new to them. */
export async function forumDoors(db: Db, user: Viewer): Promise<ForumDoor[]> {
  return db.query<ForumDoor>(
    `SELECT c.id, c.name, c.archived,
            (SELECT count(*)::int FROM forum_threads h JOIN forum_posts p ON p.thread_id = h.id
               LEFT JOIN forum_reads r ON r.thread_id = h.id AND r.user_id = $2
              WHERE h.cohort_id = c.id AND ${UNREAD}) AS unread
       FROM cohorts c
      WHERE (c.facilitator_id = $2 AND $1 IN ('facilitator', 'admin'))
         OR EXISTS (SELECT 1 FROM cohort_leaders l WHERE l.cohort_id = c.id AND l.user_id = $2)
         OR EXISTS (SELECT 1 FROM cohort_members m WHERE m.cohort_id = c.id AND m.user_id = $2)
      ORDER BY c.archived, c.created_at DESC`,
    [user.role, user.id],
  );
}

/** New posts in one group, for the leaders' page. */
export const unreadIn = async (db: Db, user: Viewer, groupId: number): Promise<number> => (await forumDoors(db, user)).find((d) => d.id === groupId)?.unread ?? 0;

export interface MyPost { id: number; title: string | null; body: string; created_at: Date; hidden: boolean; /** Null in a group they've left: no way back in. */ group: string | null; group_id: number | null; thread_id: number | null }

/** Everything this person has posted in any group, newest first, so they can find it and delete it after leaving. */
export async function myPosts(db: Db, user: Viewer): Promise<MyPost[]> {
  return db.query<MyPost>(
    `SELECT p.id, p.title, p.body, p.created_at, p.hidden_at IS NOT NULL AS hidden,
            CASE WHEN ${STILL_IN} THEN c.name END AS "group", CASE WHEN ${STILL_IN} THEN c.id END AS group_id, CASE WHEN ${STILL_IN} THEN h.id END AS thread_id
       FROM forum_posts p JOIN forum_threads h ON h.id = p.thread_id JOIN cohorts c ON c.id = h.cohort_id
      WHERE p.user_id = $1 ORDER BY p.id DESC`,
    [user.id, user.role],
  );
}

export const countMyPosts = async (db: Db, userId: number, groupId?: number): Promise<number> =>
  (
    await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM forum_posts p JOIN forum_threads h ON h.id = p.thread_id WHERE p.user_id = $1 AND ($2::int IS NULL OR h.cohort_id = $2::int)`,
      [userId, groupId ?? null],
    )
  )[0].n;

// ---------- reports, and the admins' queue ----------

export const isReportReason = (v: unknown): v is ReportReason => (REPORT_REASONS as readonly unknown[]).includes(v);

/** Report someone else's post to the admins: once per person per post. */
export async function reportPost(db: Db, user: Viewer | null, groupId: number, postId: number, input: { reason: unknown; note?: unknown }): Promise<ForumResult> {
  return write<object>(db, user, groupId, async (t, { group }) => {
    const [post] = await t.query<{ user_id: number; hidden: boolean }>(
      `SELECT p.user_id, p.hidden_at IS NOT NULL AS hidden FROM forum_posts p JOIN forum_threads h ON h.id = p.thread_id
        WHERE p.id = $1 AND h.cohort_id = $2 FOR KEY SHARE OF p`,
      [toId(postId), group.id],
    );
    if (!post) return { error: 'gone' };
    if (post.user_id === user!.id) return { error: 'own' };
    if (post.hidden) return { error: 'hidden' };
    if (!isReportReason(input.reason)) return { error: 'reason' };
    const note = cleanBody(input.note);
    if (note.length > LIMITS.note) return { error: 'long' };
    const added = await t.query(
      'INSERT INTO forum_reports (cohort_id, post_id, user_id, reason, note) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (post_id, user_id) DO NOTHING RETURNING id',
      [group.id, toId(postId), user!.id, input.reason, note],
    );
    return added.length ? { ok: true } : { error: 'already' };
  });
}

const isAdmin = (u: Viewer | null): u is Viewer => u?.role === 'admin';

/** Hide a post from the group, or show it again. Admins only, always with a reason. Hiding answers the post's open reports. */
export async function moderatePost(db: Db, user: Viewer | null, postId: number, action: unknown, why: unknown): Promise<ForumResult> {
  if (!isAdmin(user) || (action !== 'hide' && action !== 'restore')) return { error: 'gone' };
  const reason = cleanLine(why);
  if (!reason) return { error: 'reason' };
  if (reason.length > LIMITS.reason) return { error: 'long' };
  return db.tx(async (t) => {
    const [post] = await t.query<{ id: number }>(
      `UPDATE forum_posts SET hidden_at = CASE WHEN $2 = 'hide' THEN now() END WHERE id = $1 AND (hidden_at IS NULL) = ($2 = 'hide') RETURNING id`,
      [toId(postId), action],
    );
    if (!post) return { error: 'gone' };
    await t.query('INSERT INTO forum_moderation (post_id, admin_id, action, reason) VALUES ($1, $2, $3, $4)', [post.id, user.id, action, reason]);
    if (action === 'hide') await t.query('UPDATE forum_reports SET handled_at = now(), handled_by = $2 WHERE post_id = $1 AND handled_at IS NULL', [post.id, user.id]);
    return { ok: true };
  });
}

/** Mark a report, and any others open on the same post, as handled. Admins only. */
export async function handleReport(db: Db, user: Viewer | null, reportId: number): Promise<boolean> {
  if (!isAdmin(user)) return false;
  const done = await db.query(
    `UPDATE forum_reports SET handled_at = now(), handled_by = $2
      WHERE handled_at IS NULL AND (id = $1 OR post_id = (SELECT post_id FROM forum_reports WHERE id = $1)) RETURNING id`,
    [toId(reportId), user.id],
  );
  return done.length > 0;
}

export interface QueueReport { id: number; reporter: string; reason: ReportReason; note: string; created_at: Date; handled_at: Date | null; handler: string | null }
export interface ContextPost { id: number; author: string; title: string | null; body: string; created_at: Date; hidden: boolean }
export interface QueueItem {
  key: string;
  group: string;
  group_id: number;
  reports: QueueReport[];
  /** Null when its author has deleted it. */
  post: (ContextPost & { thread_id: number; edited_at: Date | null; item_key: string | null; thread_title: string | null }) | null;
  /** The two posts before it and the one after, as the group saw them. */
  before: ContextPost[];
  after: ContextPost[];
  history: { action: 'hide' | 'restore'; reason: string; admin: string | null; created_at: Date }[];
}

export async function openReports(db: Db, user: Viewer | null): Promise<number> {
  if (!isAdmin(user)) return 0;
  return (await db.query<{ n: number }>('SELECT count(DISTINCT coalesce(post_id, -id))::int AS n FROM forum_reports WHERE handled_at IS NULL'))[0].n;
}

/** The moderation queue, one entry per reported post, oldest waiting first (or the latest handled). Null unless the viewer is an admin. */
export async function reportQueue(db: Db, user: Viewer | null, show: 'open' | 'handled', limit = 50): Promise<QueueItem[] | null> {
  if (!isAdmin(user)) return null;
  const groups = await db.query<{ k: number }>(
    `SELECT coalesce(post_id, -id) AS k FROM forum_reports GROUP BY coalesce(post_id, -id)
      HAVING bool_or(handled_at IS NULL) = $1
      ORDER BY CASE WHEN $1 THEN bool_or(reason = 'harm' AND handled_at IS NULL) END DESC NULLS LAST,
               CASE WHEN $1 THEN min(created_at) END, max(handled_at) DESC LIMIT $2`,
    [show === 'open', limit],
  );
  const out: QueueItem[] = [];
  for (const { k } of groups) {
    const reports = await db.query<QueueReport & { group: string; group_id: number }>(
      `SELECT q.id, u.name AS reporter, q.reason, q.note, q.created_at, q.handled_at, a.name AS handler, c.name AS "group", c.id AS group_id
         FROM forum_reports q JOIN users u ON u.id = q.user_id JOIN cohorts c ON c.id = q.cohort_id LEFT JOIN users a ON a.id = q.handled_by
        WHERE coalesce(q.post_id, -q.id) = $1 ORDER BY q.id`,
      [k],
    );
    if (!reports.length) continue;
    const { group, group_id } = reports[0];
    const [post] = await db.query<NonNullable<QueueItem['post']>>(
      `SELECT p.id, p.thread_id, u.name AS author, p.title, p.body, p.created_at, p.edited_at, p.hidden_at IS NOT NULL AS hidden, h.item_key, o.title AS thread_title
         FROM forum_posts p JOIN users u ON u.id = p.user_id JOIN forum_threads h ON h.id = p.thread_id
         LEFT JOIN forum_posts o ON o.thread_id = h.id AND o.opening WHERE p.id = $1`,
      [k],
    );
    const near = (cmp: '<' | '>', n: number) =>
      db.query<ContextPost>(
        `SELECT p.id, u.name AS author, p.title, p.body, p.created_at, p.hidden_at IS NOT NULL AS hidden FROM forum_posts p JOIN users u ON u.id = p.user_id
          WHERE p.thread_id = $1 AND p.id ${cmp} $2 ORDER BY p.id ${cmp === '<' ? 'DESC' : ''} LIMIT ${n}`,
        [post.thread_id, post.id],
      );
    out.push({
      key: String(k),
      group,
      group_id,
      reports,
      post: post ?? null,
      before: post ? (await near('<', 2)).reverse() : [],
      after: post ? await near('>', 1) : [],
      history: post
        ? await db.query('SELECT m.action, m.reason, m.created_at, a.name AS admin FROM forum_moderation m LEFT JOIN users a ON a.id = m.admin_id WHERE m.post_id = $1 ORDER BY m.id DESC', [post.id])
        : [],
    });
  }
  return out;
}
