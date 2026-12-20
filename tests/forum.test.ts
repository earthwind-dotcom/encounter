import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestDb, migrate, type Db } from '@/lib/db';
import { createSession, SESSION_COOKIE, throttle } from '@/lib/auth';
import { joinCohort, joinOpenGroup, leaveCohort, openGroups, removeCoLeader, removeMember, setOpenToJoin } from '@/lib/cohorts';
import { MIGRATIONS } from '@/lib/migrations';
import * as F from '@/lib/forum';
import { FORUM, ERRORS, REASONS, ago } from '@/lib/forum-copy';
import { LIMITS, cleanBody, cleanLine, excerpt, linkify, toId } from '@/lib/forum-text';
import { notifyForumReport } from '@/lib/forum-notify';
import { PlainText } from '@/components/forum/parts';
import { GROUP_COURSE_IDS } from '@/lib/group-course';
import { GROUP_PRIVACY, GROUP_PRIVACY_STUDY, groupPrivacy } from '@/lib/join';
import { groupUnits } from '@/lib/group-units';
import { writingsToMarkdown } from '@/lib/you';
import { LANGS } from '@/lib/i18n';

/** A group's forum (src/lib/forum.ts, src/app/forum-actions.ts): who can reach it, and what happens to the words. */

const jar = new Map<string, string>();
let db: Db;
const later: (() => unknown)[] = [];
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n)! } : undefined), has: (n: string) => jar.has(n), set: () => {}, delete: () => {} }),
  headers: async () => new Headers({ 'accept-language': 'en' }),
}));
vi.mock('next/navigation', async (orig) => ({
  ...(await orig<typeof import('next/navigation')>()),
  redirect: (to: string) => { throw Object.assign(new Error('NEXT_REDIRECT'), { to }); },
  notFound: () => { throw new Error('NEXT_NOT_FOUND'); },
}));
vi.mock('next/cache', async (orig) => ({ ...(await orig<typeof import('next/cache')>()), refresh: () => {}, revalidatePath: () => {} }));
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void later.push(fn) }));
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => db }));
const act = await import('@/app/forum-actions');
const { leaveCohortAction } = await import('@/app/actions');

type U = { id: number; role: string; name: string };
let n = 0;
const user = async (name: string, role = 'learner'): Promise<U> =>
  (await db.query<U>(`INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, 'x', $3) RETURNING id, role, name`, [`${name.toLowerCase()}-${++n}@forum.test`, name, role]))[0];
const group = async (leader: U): Promise<{ id: number; code: string }> =>
  (await db.query<{ id: number; code: string }>('INSERT INTO cohorts (name, code, facilitator_id) VALUES ($1, $2, $3) RETURNING id, code', [`Group ${++n}`, `F${n}`, leader.id]))[0];
const count = async (sql: string, p: unknown[] = []) => Number((await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${sql}`, p))[0].n);
const form = (f: Record<string, unknown>) => { const d = new FormData(); for (const [k, v] of Object.entries(f)) d.set(k, String(v)); return d; };
const as = async (u: U | null) => { jar.clear(); if (u) jar.set(SESSION_COOKIE, await createSession(db, u.id, 'vitest')); };
const settle = async <T,>(p: Promise<T>) => p.then((value) => ({ value, to: undefined }), (e: Error & { to?: string }) => { if (e.message !== 'NEXT_REDIRECT') throw e; return { value: undefined, to: e.to }; });

/** Two groups side by side. `a`: Ana and Ben are members, Lea leads, Cole co-leads. `b`: Zoe is a member, Max leads. */
async function world() {
  const [lea, max, root] = [await user('Lea', 'facilitator'), await user('Max', 'facilitator'), await user('Root', 'admin')];
  const [ana, ben, cole, zoe, out] = [await user('Ana'), await user('Ben'), await user('Cole'), await user('Zoe'), await user('Out')];
  const [a, b] = [await group(lea), await group(max)];
  for (const u of [ana, ben]) await joinCohort(db, u.id, a.code);
  await joinCohort(db, zoe.id, b.code);
  await db.query('INSERT INTO cohort_leaders (cohort_id, user_id) VALUES ($1, $2)', [a.id, cole.id]);
  const start = async (u: U, g = a, title = 'Hello', body = 'First words') => {
    const r = await F.startThread(db, u, g.id, { title, body });
    if ('error' in r) throw new Error(r.error);
    return { thread: r.thread, post: (await db.query<{ id: number }>('SELECT id FROM forum_posts WHERE thread_id = $1', [r.thread]))[0].id };
  };
  const reply = async (u: U, thread: number, body = 'A reply', g = a) => {
    const r = await F.replyTo(db, u, g.id, thread, body);
    if ('error' in r) throw new Error(r.error);
    return r.post;
  };
  const see = async (u: U, g = a) => (await F.forumAccess(db, u, g.id))!;
  return { lea, max, root, ana, ben, cole, zoe, out, a, b, start, reply, see };
}

beforeAll(async () => { db = await createTestDb(); }, 60_000);
beforeEach(() => { throttle.reset(); later.length = 0; });

describe('migration 19', () => {
  it('can run twice, and works whether or not 18 has landed', async () => {
    const m = MIGRATIONS.find((x) => x.id === 19)!;
    const fresh = await createTestDb();
    await fresh.exec(m.sql);
    await fresh.exec(m.sql);
    // 18 arriving after 19: the runner goes by which ids are missing, not by the highest.
    await fresh.query('DELETE FROM schema_migrations WHERE id IN (17, 19)');
    await migrate(fresh);
    expect((await fresh.query<{ id: number }>('SELECT id FROM schema_migrations ORDER BY id')).map((r) => r.id)).toEqual(MIGRATIONS.map((x) => x.id));
  });
});

describe('who can open a forum', () => {
  it('members, the leader, co-leaders and admins; nobody else', async () => {
    const w = await world();
    const role = async (u: U | null, id = w.a.id) => (await F.forumAccess(db, u, id))?.role ?? null;
    expect([await role(w.ana), await role(w.lea), await role(w.cole), await role(w.root)]).toEqual(['member', 'leader', 'coleader', 'admin']);
    for (const u of [w.zoe, w.max, w.out, null]) expect(await role(u)).toBeNull();
    for (const id of [0, -1, 1.5, NaN, 99_999_999, 2 ** 40]) expect(await role(w.root, id)).toBeNull();
  });

  it('a member, a co-leader, the leader and an admin can each read, post, report, and change or delete their own', async () => {
    const w = await world();
    const { thread, post } = await w.start(w.ben);
    for (const u of [w.ana, w.cole, w.lea, w.root]) {
      expect((await F.getThread(db, await w.see(u), u.id, thread))!.posts[0].body, u.name).toBe('First words');
      await w.start(u);
      const mine = await w.reply(u, thread, `from ${u.name}`);
      expect(await F.editPost(db, u, w.a.id, mine, { body: 'changed' }), u.name).toEqual({ ok: true });
      expect(await F.reportPost(db, u, w.a.id, post, { reason: 'other' }), u.name).toEqual({ ok: true });
      expect(await F.deletePost(db, u, mine), u.name).toMatchObject({ ok: true });
    }
  });

  it('an outsider gets the same page answer for a real group and one that never was', async () => {
    const w = await world();
    const { thread } = await w.start(w.ana);
    const pages = {
      forum: (await import('@/app/[lang]/groups/[id]/page')).default,
      new: (await import('@/app/[lang]/groups/[id]/new/page')).default,
      leave: (await import('@/app/[lang]/groups/[id]/leave/page')).default,
      thread: (await import('@/app/[lang]/groups/[id]/[thread]/page')).default,
    };
    const { generateMetadata } = await import('@/app/[lang]/groups/[id]/page');
    const props = (id: unknown, t: unknown = thread) => ({ params: Promise.resolve({ id: String(id), thread: String(t) }), searchParams: Promise.resolve({}) });
    for (const u of [w.zoe, w.max, w.out]) {
      await as(u);
      for (const Page of Object.values(pages)) for (const id of [w.a.id, 99_999_999, 'nope', '9'.repeat(30)]) await expect(Page(props(id))).rejects.toThrow('NEXT_NOT_FOUND');
      // The name of a private group never reaches the title.
      expect((await generateMetadata(props(w.a.id))).title).toBe('Group forum');
      expect(JSON.stringify(await generateMetadata(props(w.a.id)))).toBe(JSON.stringify(await generateMetadata(props(99_999_999))));
      const leaders = await import('@/app/[lang]/facilitate/groups/[id]/page');
      expect(JSON.stringify(await leaders.generateMetadata(props(w.a.id)))).toBe(JSON.stringify(await leaders.generateMetadata(props(99_999_999))));
    }
    // Signed out: sign in, for any id.
    await as(null);
    for (const id of [w.a.id, 99_999_999]) await expect(pages.forum(props(id))).rejects.toThrow('NEXT_REDIRECT');
    // A thread of group A, asked for through group B by someone who may open B.
    await as(w.zoe);
    await expect(pages.thread(props(w.b.id))).rejects.toThrow('NEXT_NOT_FOUND');
    await as(w.ana);
    await expect(pages.thread(props(w.a.id))).resolves.toBeTruthy();
  });

  it('every way out ends access at once', async () => {
    const w = await world();
    const { thread, post } = await w.start(w.lea);
    const shut = async (u: U) => {
      expect(await F.forumAccess(db, u, w.a.id)).toBeNull();
      expect(await F.startThread(db, u, w.a.id, { title: 'x', body: 'y' })).toEqual({ error: 'gone' });
      expect(await F.replyTo(db, u, w.a.id, thread, 'y')).toEqual({ error: 'gone' });
      expect(await F.reportPost(db, u, w.a.id, post, { reason: 'spam' })).toEqual({ error: 'gone' });
      expect(await F.markRead(db, u, w.a.id, thread, post)).toBe(false);
      expect((await F.forumDoors(db, u)).map((d) => d.id)).not.toContain(w.a.id);
    };
    const bens = await w.reply(w.ben, thread);
    await leaveCohort(db, w.ana.id, w.a.id);
    await shut(w.ana);
    await removeMember(db, w.lea, w.a.id, w.ben.id);
    await shut(w.ben);
    expect(await F.editPost(db, w.ben, w.a.id, bens, { body: 'again' })).toEqual({ error: 'gone' });
    await removeCoLeader(db, w.lea, w.a.id, w.cole.id);
    await shut(w.cole);
    await db.query('UPDATE cohorts SET facilitator_id = NULL WHERE id = $1', [w.a.id]);
    await shut(w.lea);
  });

  it('an open group: a newcomer without a code reads what came before, the page warns everyone, and leaving or removal shuts it', async () => {
    const w = await world();
    await db.query(`UPDATE cohorts SET course = 'study-law' WHERE id = $1`, [w.a.id]);
    const { thread, post } = await w.start(w.ana, w.a, 'Before', 'written before they came');
    const forumPage = async (u: U) => {
      await as(u);
      const Page = (await import('@/app/[lang]/groups/[id]/page')).default;
      return renderToStaticMarkup(await Page({ params: Promise.resolve({ id: String(w.a.id) }), searchParams: Promise.resolve({}) }));
    };
    expect(await forumPage(w.ana)).not.toContain('data-forum-open');
    expect(await setOpenToJoin(db, w.lea, w.a.id, true)).toEqual({ ok: true });
    // Being listed shows an outsider the group's name, and nothing of its forum.
    expect(await F.forumAccess(db, w.out, w.a.id)).toBeNull();
    expect(JSON.stringify(await openGroups(db, 'study-law'))).not.toMatch(/Before|written|forum/);
    expect(await forumPage(w.ana)).toContain('data-forum-open');
    // Only a closed group needs the code to come back.
    const Leave = (await import('@/app/[lang]/groups/[id]/leave/page')).default;
    const leave = async () => renderToStaticMarkup(await Leave({ params: Promise.resolve({ id: String(w.a.id) }) }));
    expect(await leave()).not.toContain(FORUM.leaveCode.en);
    await setOpenToJoin(db, w.lea, w.a.id, false);
    expect(await leave()).toContain(FORUM.leaveCode.en);
    await setOpenToJoin(db, w.lea, w.a.id, true);

    await joinOpenGroup(db, w.out.id, w.a.id);
    const t = (await F.getThread(db, await w.see(w.out), w.out.id, thread))!;
    expect(t.posts[0]).toMatchObject({ body: 'written before they came', unread: false });
    await leaveCohort(db, w.out.id, w.a.id);
    expect(await F.forumAccess(db, w.out, w.a.id)).toBeNull();
    await joinOpenGroup(db, w.out.id, w.a.id);
    await removeMember(db, w.lea, w.a.id, w.out.id);
    expect(await F.forumAccess(db, w.out, w.a.id)).toBeNull();
    expect(await F.reportPost(db, w.out, w.a.id, post, { reason: 'spam' })).toEqual({ error: 'gone' });
  });

  it('a leader whose facilitator role is taken away loses it too', async () => {
    const w = await world();
    await db.query(`UPDATE users SET role = 'learner' WHERE id = $1`, [w.lea.id]);
    expect(await F.forumAccess(db, { ...w.lea, role: 'learner' }, w.a.id)).toBeNull();
    expect(await F.forumDoors(db, { ...w.lea, role: 'learner' })).toEqual([]);
  });
});

describe('ids from another group', () => {
  it('find nothing, read or write', async () => {
    const w = await world();
    const ours = await w.start(w.ana);
    const theirs = await w.start(w.zoe, w.b);
    const b = await w.see(w.zoe, w.b);
    expect(await F.getThread(db, b, w.zoe.id, ours.thread)).toBeNull();
    expect((await F.listThreads(db, b, w.zoe.id)).threads.map((t) => t.id)).toEqual([theirs.thread]);
    expect(await F.replyTo(db, w.zoe, w.b.id, ours.thread, 'hi')).toEqual({ error: 'gone' });
    expect(await F.reportPost(db, w.zoe, w.b.id, ours.post, { reason: 'harm' })).toEqual({ error: 'gone' });
    expect(await F.markRead(db, w.zoe, w.b.id, ours.thread, ours.post)).toBe(false);
    // Even someone in both groups, and even an admin, can't cross the two.
    await joinCohort(db, w.ana.id, w.b.code);
    expect(await F.editPost(db, w.ana, w.b.id, ours.post, { title: 'x', body: 'moved' })).toEqual({ error: 'gone' });
    expect(await F.replyTo(db, w.root, w.b.id, ours.thread, 'hi')).toEqual({ error: 'gone' });
    expect(await count('forum_posts WHERE thread_id = $1', [ours.thread])).toBe(1);
    expect(await count('forum_reports WHERE post_id = $1', [ours.post])).toBe(0);
  });

  it('the actions survive hostile forms', async () => {
    const w = await world();
    const { thread, post } = await w.start(w.ana);
    await as(w.zoe);
    for (const bad of [{}, { group: w.a.id, thread, post, body: 'x', title: 'x', reason: 'harm', do: 'hide', report: 1 }, { group: `${w.a.id} OR 1=1`, thread: '1e9', post: '-1', body: 'x', title: 'x' }, { group: '9'.repeat(40), thread: '9'.repeat(40), post: '9'.repeat(40), body: 'x', title: 'x' }]) {
      for (const a of [act.startThreadAction, act.replyAction, act.editPostAction, act.deletePostAction, act.moderatePostAction, act.handleReportAction]) expect((await settle(a(undefined, form(bad)))).value?.error, a.name).toBeTruthy();
      throttle.reset();
      expect((await act.reportPostAction(undefined, form(bad)))?.error).toBeTruthy();
    }
    const file = new FormData();
    file.set('group', String(w.a.id)); file.set('title', new File(['x'], 'x')); file.set('body', new File(['x'], 'x'));
    await as(w.ana);
    expect((await act.startThreadAction(undefined, file))?.error).toBe(ERRORS.title.en);
    expect(await act.markForumReadAction({} as never, [] as never, 'x' as never)).toBe(false);
    expect(await count('forum_posts WHERE thread_id = $1', [thread])).toBe(1);
  });
});

describe('writing', () => {
  it('starts a conversation about one of the course’s own sessions, and refuses any other key', async () => {
    const w = await world();
    const key = groupUnits('course', 'en')[2].key;
    expect(await F.startThread(db, w.ana, w.a.id, { title: 'a', body: 'b', item: key })).toMatchObject({ ok: true });
    for (const item of ['study:3', 'course:999', 'question:hell', '../etc', 'course:3 ']) expect(await F.startThread(db, w.ana, w.a.id, { title: 'a', body: 'b', item })).toEqual({ error: 'lesson' });
    // Every course a group can run takes its own lessons, and not another course's.
    for (const [i, course] of GROUP_COURSE_IDS.entries()) {
      await db.query('UPDATE cohorts SET course = $2 WHERE id = $1', [w.a.id, course]);
      const other = GROUP_COURSE_IDS[(i + 1) % GROUP_COURSE_IDS.length];
      expect(await F.startThread(db, w.ana, w.a.id, { title: 'a', body: 'b', item: groupUnits(course, 'en')[0].key }), course).toMatchObject({ ok: true });
      expect(await F.startThread(db, w.ana, w.a.id, { title: 'a', body: 'b', item: groupUnits(other, 'en')[0].key }), course).toEqual({ error: 'lesson' });
    }
  });

  it('keeps to the limits, without cutting anyone off silently', async () => {
    const w = await world();
    const go = (title: string, body: string) => F.startThread(db, w.ana, w.a.id, { title, body });
    expect(await go(' \u200b ', 'x')).toEqual({ error: 'title' });
    expect(await go('x', ' \n\u0000 ')).toEqual({ error: 'body' });
    expect(await go('x'.repeat(LIMITS.title + 1), 'x')).toEqual({ error: 'long' });
    expect(await go('x', 'x'.repeat(LIMITS.body + 1))).toEqual({ error: 'long' });
    expect(await go('x'.repeat(LIMITS.title), 'x'.repeat(LIMITS.body))).toMatchObject({ ok: true });
    const { thread } = await w.start(w.ana);
    await db.query(`INSERT INTO forum_posts (thread_id, user_id, body) SELECT $1, $2, 'r' FROM generate_series(1, ${F.MAX_REPLIES})`, [thread, w.ben.id]);
    expect(await F.replyTo(db, w.ana, w.a.id, thread, 'one more')).toEqual({ error: 'full' });
  });

  it('only the author edits, and the post says it was', async () => {
    const w = await world();
    const { thread, post } = await w.start(w.ana);
    for (const u of [w.ben, w.lea, w.cole, w.root]) {
      expect(await F.editPost(db, u, w.a.id, post, { title: 'x', body: 'hijacked' })).toEqual({ error: 'gone' });
      expect(await F.deletePost(db, u, post)).toEqual({ error: 'gone' });
    }
    // Saving it unchanged isn't an edit.
    await F.editPost(db, w.ana, w.a.id, post, { title: 'Hello', body: 'First words' });
    expect((await F.getThread(db, await w.see(w.ana), w.ana.id, thread))!.posts[0].edited_at).toBeNull();
    await F.editPost(db, w.ana, w.a.id, post, { title: 'Hello', body: 'Better words' });
    expect((await F.getThread(db, await w.see(w.ben), w.ben.id, thread))!.posts[0]).toMatchObject({ body: 'Better words', edited_at: expect.anything() });
  });

  it('a closed group can be read and deleted from, not added to', async () => {
    const w = await world();
    const { thread, post } = await w.start(w.ana);
    const mine = await w.reply(w.ben, thread);
    await db.query('UPDATE cohorts SET archived = true WHERE id = $1', [w.a.id]);
    expect(await F.startThread(db, w.ana, w.a.id, { title: 'x', body: 'y' })).toEqual({ error: 'archived' });
    expect(await F.replyTo(db, w.ana, w.a.id, thread, 'y')).toEqual({ error: 'archived' });
    expect(await F.editPost(db, w.ana, w.a.id, post, { title: 'x', body: 'y' })).toEqual({ error: 'archived' });
    expect((await F.getThread(db, await w.see(w.ana), w.ana.id, thread))!.posts).toHaveLength(2);
    expect(await F.reportPost(db, w.ana, w.a.id, mine, { reason: 'other' })).toEqual({ ok: true });
    expect(await F.deletePost(db, w.ben, mine)).toMatchObject({ ok: true });
  });

  it('the hourly brake is per account, and can’t be used up from the sign-in form', async () => {
    const w = await world();
    const { thread } = await w.start(w.lea);
    for (let i = 0; i < 25; i++) throttle.accountFail(`forum-post:${w.ana.id}`);
    await as(w.ana);
    const send = () => act.replyAction(undefined, form({ group: w.a.id, thread, body: 'hi' }));
    for (let i = 0; i < 20; i++) expect(await send()).toEqual({ ok: true });
    expect((await send())?.error).toBe(ERRORS.busy.en);
    expect((await act.startThreadAction(undefined, form({ group: w.a.id, title: 'x', body: 'y' })))?.error).toBe(ERRORS.busy.en);
    await as(w.ben);
    expect(await send()).toEqual({ ok: true });
  });
});

describe('deleting', () => {
  it('leaves a plain gap when others have replied, and nothing when nobody has', async () => {
    const w = await world();
    const alone = await w.start(w.ana);
    expect(await F.deletePost(db, w.ana, alone.post)).toEqual({ ok: true, threadLeft: false });
    const { thread, post } = await w.start(w.ana, w.a, 'My private title', 'My words');
    const r = await w.reply(w.ben, thread);
    expect(await F.deletePost(db, w.ana, post)).toEqual({ ok: true, threadLeft: true });
    const t = (await F.getThread(db, await w.see(w.lea), w.lea.id, thread))!;
    expect(t.posts.map((p) => p.id)).toEqual([r]);
    const list = (await F.listThreads(db, await w.see(w.lea), w.lea.id)).threads;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ title: null, author: null, body: null, hidden: false, replies: 1 });
    expect(JSON.stringify(list)).not.toContain('My private title');
    await F.deletePost(db, w.ben, r);
    expect(await count('forum_threads WHERE id = $1', [thread])).toBe(0);
  });

  it('deleting the account deletes the person’s posts, and keeps other people’s', async () => {
    const w = await world();
    const { thread } = await w.start(w.ana);
    await w.start(w.ana);
    const r = await w.reply(w.ben, thread);
    await F.reportPost(db, w.ana, w.a.id, r, { reason: 'spam' });
    await F.markRead(db, w.ana, w.a.id, thread, r);
    await db.query('DELETE FROM users WHERE id = $1', [w.ana.id]);
    for (const t of ['forum_posts', 'forum_reads', 'forum_reports']) expect(await count(`${t} WHERE user_id = $1`, [w.ana.id]), t).toBe(0);
    expect((await F.listThreads(db, await w.see(w.ben), w.ben.id)).threads.map((t) => t.id)).toEqual([thread]);
  });

  it('deleting a group deletes its forum, reports and all', async () => {
    const w = await world();
    const { thread, post } = await w.start(w.ana);
    const other = await w.start(w.zoe, w.b);
    await F.reportPost(db, w.ben, w.a.id, post, { reason: 'spam' });
    await F.moderatePost(db, w.root, post, 'hide', 'spam');
    await db.query('DELETE FROM cohorts WHERE id = $1', [w.a.id]);
    expect(await count('forum_threads WHERE id = $1', [thread])).toBe(0);
    expect(await count('forum_posts WHERE id = $1', [post])).toBe(0);
    expect(await count('forum_reports WHERE cohort_id = $1', [w.a.id])).toBe(0);
    expect(await count('forum_posts WHERE id = $1', [other.post])).toBe(1);
  });

  it('on leaving, posts stay unless asked; later they can still be found and deleted, one by one or together', async () => {
    const w = await world();
    const { thread, post } = await w.start(w.ana, w.a, 'Title', 'stays for now');
    const r1 = await w.reply(w.ana, thread, 'one');
    await w.reply(w.ana, thread, 'two');
    await w.reply(w.ben, thread, 'bens');
    const elsewhere = await joinCohort(db, w.ana.id, w.b.code).then(() => w.start(w.ana, w.b));
    await as(w.ana);
    expect((await settle(leaveCohortAction(w.a.id, form({ posts: 'keep' })))).to).toBe('/account?left=1#group');
    expect(await count('forum_posts WHERE thread_id = $1', [thread])).toBe(4);
    const mine = await F.myPosts(db, w.ana);
    expect(mine.filter((p) => p.group === null && p.thread_id === null).map((p) => p.body)).toEqual(['two', 'one', 'stays for now']);
    expect(mine.find((p) => p.id === elsewhere.post)!.group_id).toBe(w.b.id);
    expect(await act.deletePostAction(undefined, form({ post: r1 }))).toEqual({ ok: true });
    expect(await act.deleteLeftPostsAction()).toEqual({ ok: true });
    expect(await count('forum_posts WHERE id = $1', [post])).toBe(0);
    expect(await count('forum_posts WHERE thread_id = $1', [thread])).toBe(1);
    expect(await count('forum_posts WHERE id = $1', [elsewhere.post])).toBe(1);

    await as(w.ben);
    await settle(leaveCohortAction(w.a.id, form({ posts: 'delete' })));
    expect(await count('forum_posts WHERE user_id = $1', [w.ben.id])).toBe(0);
    expect(await count('forum_threads WHERE id = $1', [thread])).toBe(0);
  });

  it('leaving a group you aren’t in deletes nothing of anyone’s', async () => {
    const w = await world();
    const { post } = await w.start(w.ana);
    await as(w.zoe);
    await settle(leaveCohortAction(w.a.id, form({ posts: 'delete' })));
    expect(await count('forum_posts WHERE id = $1', [post])).toBe(1);
    expect(await F.forumAccess(db, w.ana, w.a.id)).toBeTruthy();
  });
});

describe('reports and hiding', () => {
  it('a report reaches only admins, once per person, and the email says nothing', async () => {
    const w = await world();
    const { post } = await w.start(w.ana, w.a, 'Secret title', 'Secret words');
    await as(w.ben);
    const send = (extra = {}) => act.reportPostAction(undefined, form({ group: w.a.id, post, reason: 'harm', note: 'worried about this', ...extra }));
    expect((await send({ reason: 'because' }))?.error).toBe(ERRORS.reason.en);
    expect((await send({ note: 'x'.repeat(LIMITS.note + 1) }))?.error).toBe(ERRORS.long.en);
    expect(later).toHaveLength(0);
    expect(await send()).toEqual({ ok: true });
    expect(later).toHaveLength(1);
    expect((await send())?.error).toBe(ERRORS.already.en);
    expect(later).toHaveLength(1);
    expect(await count('forum_reports WHERE post_id = $1', [post])).toBe(1);
    await as(w.ana);
    expect((await send())?.error).toBe(ERRORS.own.en);

    for (const u of [w.ana, w.ben, w.lea, w.cole, w.out, null]) {
      expect(await F.reportQueue(db, u, 'open')).toBeNull();
      expect(await F.openReports(db, u)).toBe(0);
    }
    const q = (await F.reportQueue(db, w.root, 'open'))!.find((x) => x.post?.id === post)!;
    expect(q.reports[0]).toMatchObject({ reporter: 'Ben', reason: 'harm', note: 'worried about this' });

    const sent: unknown[] = [];
    await notifyForumReport(async (e) => { sent.push(e); return { sent: true }; }, { ADMIN_EMAILS: 'irwin@example.test' } as never);
    expect(sent).toHaveLength(1);
    const mail = JSON.stringify(sent[0]);
    expect(mail).toContain('/facilitate/forum-reports');
    for (const s of ['Secret', 'Ana', 'Ben', 'worried', 'harm', 'Group ']) expect(mail).not.toContain(s);
  });

  it('five reports a quarter hour, then a pause', async () => {
    const w = await world();
    await as(w.ben);
    const out = [];
    for (let i = 0; i < 6; i++) out.push(await act.reportPostAction(undefined, form({ group: w.a.id, post: (await w.start(w.ana)).post, reason: 'spam' })));
    expect(out.map((r) => !!r?.ok)).toEqual([true, true, true, true, true, false]);
  });

  it('only an admin hides, with a reason; members get a placeholder and never the words', async () => {
    const w = await world();
    const { thread, post } = await w.start(w.ana, w.a, 'Cruel title', 'Cruel words');
    await w.reply(w.ben, thread);
    await F.reportPost(db, w.ben, w.a.id, post, { reason: 'unkind' });
    for (const u of [w.lea, w.cole, w.ben, w.ana, null]) expect(await F.moderatePost(db, u, post, 'hide', 'no')).toEqual({ error: 'gone' });
    expect(await F.moderatePost(db, w.root, post, 'hide', '  ')).toEqual({ error: 'reason' });
    expect(await F.moderatePost(db, w.root, post, 'delete', 'x')).toEqual({ error: 'gone' });
    expect(await F.moderatePost(db, w.root, post, 'hide', 'Cruel')).toEqual({ ok: true });
    expect(await F.moderatePost(db, w.root, post, 'hide', 'Cruel')).toEqual({ error: 'gone' });

    for (const u of [w.ben, w.lea, w.cole, w.ana]) {
      const a = await w.see(u);
      const seen = JSON.stringify([await F.getThread(db, a, u.id, thread), await F.listThreads(db, a, u.id)]);
      expect(seen, u.name).not.toMatch(/Cruel/);
      expect(seen).toContain('"hidden":true');
    }
    expect(JSON.stringify(await F.getThread(db, await w.see(w.root), w.root.id, thread))).toContain('Cruel words');
    // The author can't rewrite it back into view, and can still delete it. Reporting it again is pointless.
    expect(await F.editPost(db, w.ana, w.a.id, post, { title: 'x', body: 'y' })).toEqual({ error: 'hidden' });
    expect(await F.reportPost(db, w.lea, w.a.id, post, { reason: 'spam' })).toEqual({ error: 'hidden' });

    const done = (await F.reportQueue(db, w.root, 'handled'))!.find((x) => x.post?.id === post)!;
    expect(done.reports[0].handler).toBe('Root');
    expect(done.history[0]).toMatchObject({ action: 'hide', reason: 'Cruel', admin: 'Root' });
    expect(await F.moderatePost(db, w.root, post, 'restore', 'Fair after all')).toEqual({ ok: true });
    expect((await F.getThread(db, await w.see(w.ben), w.ben.id, thread))!.posts[0].body).toBe('Cruel words');
  });

  it('deleting a reported post doesn’t make the report disappear', async () => {
    const w = await world();
    const { post } = await w.start(w.ana, w.a, 'T', 'the evidence');
    await F.reportPost(db, w.ben, w.a.id, post, { reason: 'harm', note: 'please look' });
    await F.reportPost(db, w.cole, w.a.id, post, { reason: 'harm' });
    await F.deletePost(db, w.ana, post);
    const mine = (await F.reportQueue(db, w.root, 'open'))!.filter((q) => q.group_id === w.a.id);
    expect(mine.map((q) => [q.post, q.reports[0].reporter])).toEqual([[null, 'Ben'], [null, 'Cole']]);
    expect(JSON.stringify(mine)).not.toContain('the evidence');
    expect(await F.handleReport(db, w.lea, mine[0].reports[0].id)).toBe(false);
    expect(await F.handleReport(db, w.root, mine[0].reports[0].id)).toBe(true);
    expect((await F.reportQueue(db, w.root, 'open'))!.filter((q) => q.group_id === w.a.id)).toHaveLength(1);
  });
});

describe('unread', () => {
  it('counts other people’s visible posts since you joined, and forgets them once you’ve looked', async () => {
    const w = await world();
    const { thread } = await w.start(w.ana);
    const r = await w.reply(w.ben, thread);
    const un = async (u: U) => (await F.forumDoors(db, u)).find((d) => d.id === w.a.id)?.unread;
    expect([await un(w.ana), await un(w.ben), await un(w.lea), await un(w.cole)]).toEqual([1, 1, 2, 2]);
    expect(await un(w.zoe)).toBeUndefined();
    expect((await F.listThreads(db, await w.see(w.lea), w.lea.id)).threads[0].unread).toBe(2);
    // A made-up "last post" can't mark what hasn't been written yet as read.
    expect(await F.markRead(db, w.lea, w.a.id, thread, 2_000_000_000)).toBe(true);
    expect(await un(w.lea)).toBe(0);
    const r2 = await w.reply(w.ben, thread);
    expect(await un(w.lea)).toBe(1);
    await F.markRead(db, w.lea, w.a.id, thread, r); // an older tab never un-reads
    await F.moderatePost(db, w.root, r2, 'hide', 'x');
    expect(await un(w.lea)).toBe(0);
    await db.query(`UPDATE forum_posts SET created_at = now() - interval '1 day' WHERE thread_id = $1`, [thread]);
    await joinCohort(db, w.out.id, w.a.code);
    expect(await un(w.out)).toBe(0);
    // What someone read there is forgotten when they go.
    await F.markRead(db, w.out, w.a.id, thread, r);
    await leaveCohort(db, w.out.id, w.a.id);
    expect(await count('forum_reads WHERE user_id = $1', [w.out.id])).toBe(0);
  });

  it('pages the list without losing or repeating a conversation', async () => {
    const w = await world();
    const ids = [];
    for (let i = 0; i < F.THREADS_PER_PAGE + 3; i++) ids.push((await w.start(w.ana)).thread);
    const a = await w.see(w.ben);
    const [p1, p2, p9] = [await F.listThreads(db, a, w.ben.id, 1), await F.listThreads(db, a, w.ben.id, 2), await F.listThreads(db, a, w.ben.id, 9)];
    expect([...p1.threads, ...p2.threads].map((t) => t.id)).toEqual(ids.reverse());
    expect(p9.threads).toEqual(p2.threads);
  });
});

describe('plain text', () => {
  const html = (body: string) => renderToStaticMarkup(createElement(PlainText, { body, lang: 'en' as const }));
  it('shows markup as the letters typed', () => {
    const out = html('<img src=x onerror=alert(1)> **bold** [x](javascript:alert(1)) <a href="https://evil.example">hi</a>');
    expect(out).not.toMatch(/<img|<b>|<strong>/);
    expect(out).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(out).toContain('**bold**');
    expect(out.match(/<a /g)).toHaveLength(1);
  });
  it('links http and https only, safely', () => {
    const out = html('See https://example.org/a?b=1&c=2. Or (http://example.org/x_(y)).');
    expect(out).toContain('href="https://example.org/a?b=1&amp;c=2"');
    expect(out).toContain('href="http://example.org/x_(y)"');
    expect(out).toContain('rel="noopener noreferrer nofollow ugc"');
    for (const s of ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.org', 'https://user:pw@example.org', 'https://bank.com@evil.example', 'https://xn--pple-43d.com', 'https://аpple.com', 'http://localhost/x', 'https://', 'https://"onclick=alert(1)']) expect(linkify(s).some((p) => p.href), s).toBe(false);
    const s = 'a https://example.org, b\nhttps://example.org/z!';
    expect(linkify(s).map((p) => p.text).join('')).toBe(s);
  });
  it('drops what could hide or reorder words, or break the database', () => {
    expect(cleanBody('a\u0000b\u202Ecd\r\ne  \n\n\n\n\n\nf\n\n')).toBe('abcd\ne\n\n\nf');
    expect(cleanBody('👩‍👩‍👧 ok \ud800')).toBe('👩‍👩‍👧 ok \ufffd');
    expect(cleanLine(' one\n two ')).toBe('one two');
    expect(excerpt('word '.repeat(80)).length).toBeLessThanOrEqual(161);
    expect(['7', 7, '07', '7.0', '-7', '0x7', ' 7', '99999999999', 2 ** 31, null].map(toId)).toEqual([7, 7, 7, 0, 0, 0, 0, 0, 0, 0]);
  });
  it('stays fast on a hostile body', () => {
    const t = performance.now();
    linkify('https://a.b/' + '('.repeat(1990) + ')'.repeat(1990));
    linkify('https://a.b/' + '.'.repeat(3980));
    expect(performance.now() - t).toBeLessThan(300);
  });
});

describe('promises', () => {
  it('every string is in all three languages with no em dashes', () => {
    for (const rec of [...Object.values(FORUM), ...Object.values(ERRORS), ...Object.values(REASONS)]) for (const l of LANGS) {
      expect(rec[l]?.trim(), rec.en).toBeTruthy();
      expect(rec[l]).not.toMatch(/—/);
    }
    expect(ago(new Date(Date.now() - 7_200_000), 'es')).toBe('hace 2 horas');
  });
  it('the join page says who reads a post and that it outlasts leaving', () => {
    for (const g of [GROUP_PRIVACY, GROUP_PRIVACY_STUDY]) {
      expect(g.en).toMatch(/forum, everyone in the group, people who join later, its leaders and Encounter’s admins can read it with your name.*stays there if you leave/);
      expect(g.es).toMatch(/foro del grupo.*quienes se unan después.*Ahí se queda si sales/);
      expect(g.pt).toMatch(/fórum do grupo.*quem entrar depois.*fica lá se você sair/);
    }
  });
  it('every course’s privacy sentence names the course and carries the forum promise', () => {
    for (const c of GROUP_COURSE_IDS) {
      expect(groupPrivacy(c, 'en'), c).toContain('forum, everyone in the group, people who join later, its leaders and Encounter’s admins can read it');
      expect(groupPrivacy(c, 'es'), c).toContain('foro del grupo');
      expect(groupPrivacy(c, 'pt'), c).toContain('fórum do grupo');
    }
  });
  it('crisis help and who reads it come before every writing box', () => {
    for (const [f, crisis, box] of [['new', '<CrisisHelp', '<StartForm'], ['[thread]', '<CrisisStrip', '<ReplyForm']]) {
      const src = readFileSync(`src/app/[lang]/groups/[id]/${f}/page.tsx`, 'utf8');
      expect(src.indexOf(crisis)).toBeGreaterThan(0);
      expect(src.indexOf('<WhoReads')).toBeLessThan(src.indexOf(box));
      expect(src.indexOf(crisis)).toBeLessThan(src.indexOf(box));
    }
  });
  it('Claude, search, the sitemap and share cards know nothing of forums', () => {
    const files = ['src/app/sitemap.ts', 'src/lib/search.ts', 'src/lib/og-cards.ts', ...(readdirSync('src/lib/connector', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts')).map((f) => `src/lib/connector/${f}`)];
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/forum/i);
    expect(readFileSync('src/app/robots.ts', 'utf8')).toContain("'/groups'");
  });
  it('the download holds your own posts, and no one else’s', async () => {
    const w = await world();
    const { thread } = await w.start(w.ana, w.a, 'Mine', 'my words');
    await w.reply(w.ben, thread, 'ben’s words');
    await as(w.ana);
    const { GET } = await import('@/app/api/notebook/export/route');
    const text = await (await GET()).text();
    expect(text).toContain('my words');
    expect(text).not.toContain('ben’s words');
    expect(writingsToMarkdown([], { lang: 'en', name: 'A', origin: 'http://x', now: new Date() })).toContain('Nothing written yet.');
  });
});
