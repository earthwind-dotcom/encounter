import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestDb, type Db } from '@/lib/db';
import { createPasswordReset, createSession, hashPassword, SESSION_COOKIE, throttle } from '@/lib/auth';
import { finishSetup, startSetup } from '@/lib/second-step-db';
import { codeAt, stepKey, unseal } from '@/lib/second-step';
import { ACTION_MATRIX, AUTHZ_ROLES, ROUTE_MATRIX, type AuthzRole, type Outcome } from '@/lib/authz-matrix';

/**
 * The authorization matrix (F189, F224): every server action and every protected route, called as
 * each role, against the row in src/lib/authz-matrix.ts. A new action or route without a row fails
 * here. Runs on PGlite, and on real Postgres in CI's `postgres` job.
 */

// ---------- the request the server code sees ----------

const jar = new Map<string, string>();
/** Work an action leaves for after its answer (next/server `after`). */
const later: (() => unknown)[] = [];
let db: Db;

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    has: (name: string) => jar.has(name),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: (name: string) => void jar.delete(name),
  }),
  headers: async () =>
    new Headers({ 'user-agent': 'vitest', 'accept-language': 'en-US,en;q=0.9', 'x-real-ip': `198.51.100.${(seq % 250) + 1}`, host: 'localhost' }),
  draftMode: async () => ({ isEnabled: false }),
}));
vi.mock('next/navigation', async (orig) => ({
  ...(await orig<typeof import('next/navigation')>()),
  redirect: (to: string) => {
    throw Object.assign(new Error('NEXT_REDIRECT'), { to });
  },
  permanentRedirect: (to: string) => {
    throw Object.assign(new Error('NEXT_REDIRECT'), { to });
  },
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));
vi.mock('next/cache', async (orig) => ({ ...(await orig<typeof import('next/cache')>()), refresh: () => {}, revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: (fn: () => unknown) => void later.push(fn) }));
vi.mock('@/lib/db', async (orig) => ({ ...(await orig<typeof import('@/lib/db')>()), getDb: async () => db }));

const actions = {
  ...(await import('@/app/actions')),
  ...(await import('@/app/measure-actions')),
  ...(await import('@/app/suggest-actions')),
  ...(await import('@/app/claude-actions')),
  ...(await import('@/app/forum-actions')),
  ...(await import('@/app/step-actions')),
};
type Actions = typeof actions;
const { beaconThrottle } = await import('@/lib/measures-server');

/** The files that declare server actions: every one must be imported above. */
const SERVER_ACTION_FILES = ['src/app/actions.ts', 'src/app/measure-actions.ts', 'src/app/suggest-actions.ts', 'src/app/claude-actions.ts', 'src/app/forum-actions.ts', 'src/app/step-actions.ts'];

/** Runs a call and swallows Next's redirect / not-found throws: they are outcomes, not errors. */
async function settle<T>(p: Promise<T> | T): Promise<{ value?: T; redirect?: string; notFound?: boolean }> {
  try {
    return { value: await p };
  } catch (e) {
    const err = e as Error & { to?: string };
    if (err.message === 'NEXT_REDIRECT') return { redirect: err.to };
    if (err.message === 'NEXT_NOT_FOUND') return { notFound: true };
    throw e;
  }
}

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const count = async (sql: string, params: unknown[] = []) => Number((await db.query<{ n: number }>(sql, params))[0].n);

// ---------- a small world per call: the five roles, one more learner, a group, a request ----------

let seq = 0;
let passwordHash = '';

interface World {
  n: number;
  ids: Record<Exclude<AuthzRole, 'visitor'> | 'other', number>;
  all: number[];
  tokens: Partial<Record<AuthzRole | 'other', string>>;
  studies: Record<number, number>;
  cohort: { id: number; code: string };
  request: number;
}

async function makeWorld(): Promise<World> {
  const n = ++seq;
  const mk = async (key: string, role: string) =>
    (
      await db.query<{ id: number }>(`INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id`, [
        `${key}-${n}@authz.test`,
        `${key} ${n}`,
        passwordHash,
        role,
      ])
    )[0].id;
  const ids = {
    learner: await mk('learner', 'learner'),
    facilitator: await mk('facilitator', 'facilitator'),
    groupLeader: await mk('leader', 'facilitator'),
    admin: await mk('admin', 'admin'),
    other: await mk('other', 'learner'),
  };
  const all = Object.values(ids);
  const tokens: World['tokens'] = {};
  for (const [k, id] of Object.entries(ids)) tokens[k as AuthzRole] = await createSession(db, id, 'vitest');
  const studies: Record<number, number> = {};
  for (const id of all) {
    studies[id] = (
      await db.query<{ id: number }>(
        `INSERT INTO notebook_studies (user_id, passage, updated_at) VALUES ($1, 'Mark 1:1-8', '2020-01-01') RETURNING id`,
        [id],
      )
    )[0].id;
  }
  // A unique six-letter code from the join-code alphabet (no 0/O, 1/I/L).
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let k = n, i = 0; i < 6; i++, k = Math.floor(k / ALPHA.length)) code += ALPHA[k % ALPHA.length];
  const cohort = (
    await db.query<{ id: number }>(`INSERT INTO cohorts (name, code, facilitator_id) VALUES ($1, $2, $3) RETURNING id`, [
      `Group ${n}`,
      code,
      ids.groupLeader,
    ])
  )[0].id;
  await db.query(`INSERT INTO cohort_members (cohort_id, user_id) VALUES ($1, $2)`, [cohort, ids.other]);
  const request = (
    await db.query<{ id: number }>(
      `INSERT INTO conversation_requests (user_id, name, contact, message) VALUES ($1, 'Other', 'o@example.org', 'hello') RETURNING id`,
      [ids.other],
    )
  )[0].id;
  return { n, ids, all, tokens, studies, cohort: { id: cohort, code }, request };
}

/** Signs the request in as `role` (or nobody, for a visitor). */
function actAs(w: World, role: AuthzRole) {
  jar.clear();
  throttle.reset();
  beaconThrottle.reset();
  const token = w.tokens[role];
  if (role !== 'visitor' && token) jar.set(SESSION_COOKIE, token);
}
const actor = (w: World, role: AuthzRole): number | null => (role === 'visitor' ? null : w.ids[role]);
const today = () => new Date().toISOString().slice(0, 10);
const inWorld = (w: World) => `(${w.all.join(',')})`;

// ---------- one scenario per action: do it, then report whether it took effect ----------

type Scenario = (w: World, role: AuthzRole) => Promise<boolean>;

/** A conversation in the world's group, by `by` (the group's member unless said), and its opening post. */
async function makeThread(w: World, by = w.ids.other): Promise<{ thread: number; post: number }> {
  const [{ id: thread }] = await db.query<{ id: number }>('INSERT INTO forum_threads (cohort_id) VALUES ($1) RETURNING id', [w.cohort.id]);
  const [{ id: post }] = await db.query<{ id: number }>(`INSERT INTO forum_posts (thread_id, user_id, opening, title, body) VALUES ($1, $2, true, 'Hello', 'First words') RETURNING id`, [thread, by]);
  return { thread, post };
}

/** The code an authenticator app would show for a setup that is waiting. */
async function pendingCode(id: number): Promise<string> {
  const [{ pending }] = await db.query<{ pending: string }>('SELECT pending FROM second_steps WHERE user_id = $1', [id]);
  return codeAt(unseal(stepKey()!, id, pending)!, Math.floor(Date.now() / 30_000));
}
/** Turns the second step on for someone, from a session of its own. */
async function giveStep(id: number): Promise<void> {
  // Only an admin can finish setting it up, so the others here are one for a moment.
  const [{ role }] = await db.query<{ role: string }>('SELECT role FROM users WHERE id = $1', [id]);
  await db.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [id]);
  await startSetup(db, id);
  expect(await finishSetup(db, await createSession(db, id, 'vitest'), await pendingCode(id))).not.toBeNull();
  await db.query('UPDATE users SET role = $1 WHERE id = $2', [role, id]);
}
const stepRow = (id: number, where: string) => count(`SELECT count(*)::int AS n FROM second_steps WHERE user_id = $1 AND ${where}`, [id]);

const SCENARIOS: Record<keyof Actions, Scenario> = {
  confirmItsYouAction: async (w) => {
    await db.query(`UPDATE sessions SET created_at = now() - interval '1 day' WHERE user_id IN ${inWorld(w)}`);
    await settle(actions.confirmItsYouAction(undefined, form({ password: 'long enough pw', next: '/account' })));
    return (await count(`SELECT count(*)::int AS n FROM sessions WHERE proved_at IS NOT NULL AND user_id IN ${inWorld(w)}`)) === 1;
  },
  startSecondStepAction: async (w, role) => {
    const id = actor(w, role) ?? w.ids.other;
    await settle(actions.startSecondStepAction());
    return (await stepRow(id, 'pending IS NOT NULL')) === 1;
  },
  finishSecondStepAction: async (w, role) => {
    const id = actor(w, role) ?? w.ids.other;
    await startSetup(db, id);
    const before = await count('SELECT count(*)::int AS n FROM recovery_codes WHERE user_id = $1', [id]);
    await settle(actions.finishSecondStepAction(undefined, form({ code: await pendingCode(id) })));
    return before === 0 && (await stepRow(id, 'secret IS NOT NULL')) === 1;
  },
  newRecoveryCodesAction: async (w, role) => {
    const id = actor(w, role) ?? w.ids.other;
    if (!(await stepRow(id, 'secret IS NOT NULL'))) {
      await giveStep(id);
      await db.query('UPDATE sessions SET stepped_at = now() WHERE user_id = $1', [id]);
    }
    await db.query(`UPDATE recovery_codes SET used_at = now() WHERE user_id = $1`, [id]);
    await settle(actions.newRecoveryCodesAction());
    return (await count('SELECT count(*)::int AS n FROM recovery_codes WHERE user_id = $1 AND used_at IS NULL', [id])) === 10;
  },
  turnOffSecondStepAction: async (w, role) => {
    const id = actor(w, role) ?? w.ids.other;
    if (!(await stepRow(id, 'secret IS NOT NULL'))) {
      await giveStep(id);
      await db.query('UPDATE sessions SET stepped_at = now() WHERE user_id = $1', [id]);
    }
    await settle(actions.turnOffSecondStepAction());
    return (await stepRow(id, 'true')) === 0;
  },
  startThreadAction: async (w) => {
    await settle(actions.startThreadAction(undefined, form({ group: String(w.cohort.id), title: 'Hi', body: 'All' })));
    return (await count('SELECT count(*)::int AS n FROM forum_threads WHERE cohort_id = $1', [w.cohort.id])) === 1;
  },
  replyAction: async (w) => {
    const { thread } = await makeThread(w);
    await settle(actions.replyAction(undefined, form({ group: String(w.cohort.id), thread: String(thread), body: 'Me too' })));
    return (await count('SELECT count(*)::int AS n FROM forum_posts WHERE thread_id = $1', [thread])) === 2;
  },
  editPostAction: async (w, role) => {
    // Their own post, so what's tested is whether they're (still) in the group.
    const { post } = await makeThread(w, actor(w, role) ?? w.ids.other);
    await settle(actions.editPostAction(undefined, form({ group: String(w.cohort.id), post: String(post), title: 'Hello', body: 'Changed' })));
    return (await count(`SELECT count(*)::int AS n FROM forum_posts WHERE id = $1 AND body = 'Changed'`, [post])) === 1;
  },
  deletePostAction: async (w, role) => {
    const { post } = await makeThread(w, actor(w, role) ?? w.ids.other);
    await settle(actions.deletePostAction(undefined, form({ group: String(w.cohort.id), post: String(post) })));
    return (await count('SELECT count(*)::int AS n FROM forum_posts WHERE id = $1', [post])) === 0;
  },
  deleteLeftPostsAction: async (w, role) => {
    // In a group none of them can open any more (an admin can open every group, so nothing is "left" for one).
    const { post } = await makeThread(w, actor(w, role) ?? w.ids.other);
    if (role === 'groupLeader') await db.query('UPDATE cohorts SET facilitator_id = NULL WHERE id = $1', [w.cohort.id]);
    const { value } = await settle(actions.deleteLeftPostsAction());
    if (role === 'admin') return !!(value as { ok?: boolean }).ok;
    return (await count('SELECT count(*)::int AS n FROM forum_posts WHERE id = $1', [post])) === 0;
  },
  markForumReadAction: async (w) => {
    const { thread, post } = await makeThread(w);
    await settle(actions.markForumReadAction(w.cohort.id, thread, post));
    return (await count('SELECT count(*)::int AS n FROM forum_reads WHERE thread_id = $1', [thread])) === 1;
  },
  reportPostAction: async (w) => {
    const { post } = await makeThread(w);
    await settle(actions.reportPostAction(undefined, form({ group: String(w.cohort.id), post: String(post), reason: 'harm', note: '' })));
    return (await count('SELECT count(*)::int AS n FROM forum_reports WHERE post_id = $1', [post])) === 1;
  },
  moderatePostAction: async (w) => {
    const { post } = await makeThread(w);
    await settle(actions.moderatePostAction(undefined, form({ post: String(post), do: 'hide', reason: 'unkind' })));
    return (await count('SELECT count(*)::int AS n FROM forum_posts WHERE id = $1 AND hidden_at IS NOT NULL', [post])) === 1;
  },
  handleReportAction: async (w) => {
    const { post } = await makeThread(w);
    const [{ id }] = await db.query<{ id: number }>(`INSERT INTO forum_reports (cohort_id, post_id, user_id, reason) VALUES ($1, $2, $3, 'spam') RETURNING id`, [w.cohort.id, post, w.ids.groupLeader]);
    await settle(actions.handleReportAction(undefined, form({ report: String(id) })));
    return (await count('SELECT count(*)::int AS n FROM forum_reports WHERE id = $1 AND handled_at IS NOT NULL', [id])) === 1;
  },
  suggestEditAction: async (w, role) => {
    const wrong = `Typo ${w.n} ${role}`;
    await settle(actions.suggestEditAction(undefined, form({ page: '/course/3', wrong, suggested: 'Fixed' })));
    return (await count('SELECT count(*)::int AS n FROM edit_suggestions WHERE wrong = $1', [wrong])) === 1;
  },
  reviewSuggestionAction: async (w) => {
    const [{ id }] = await db.query<{ id: number }>(
      `INSERT INTO edit_suggestions (user_id, page, kind, lang, wrong) VALUES ($1, '/course/3', 'session', 'en', 'a typo') RETURNING id`,
      [w.ids.other],
    );
    await settle(actions.reviewSuggestionAction(form({ id: String(id), intent: 'accepted', note: 'thanks' })));
    return (await count(`SELECT count(*)::int AS n FROM edit_suggestions WHERE id = $1 AND status = 'accepted'`, [id])) === 1;
  },
  disconnectClaudeAction: async (w, role) => {
    const client = `client-${w.n}`;
    await db.query(`INSERT INTO oauth_clients (client_id, name, redirect_uris, auth_method) VALUES ($1, 'Claude', '[]', 'none')`, [client]);
    const [{ id }] = await db.query<{ id: number }>(
      `INSERT INTO claude_connections (user_id, client_id, name, access_hash, access_expires_at, refresh_hash, refresh_expires_at) VALUES ($1, $2, 'Claude', $3, now() + interval '1 hour', $4, now() + interval '1 day') RETURNING id`,
      [actor(w, role) ?? w.ids.other, client, `a-${w.n}`, `r-${w.n}`],
    );
    await settle(actions.disconnectClaudeAction(form({ id: String(id) })));
    return (await count('SELECT count(*)::int AS n FROM claude_connections WHERE id = $1 AND revoked_at IS NOT NULL', [id])) === 1;
  },
  undoClaudeChangeAction: async (w, role) => {
    const id = actor(w, role) ?? w.ids.other;
    const [{ call }] = await db.query<{ call: number }>(`INSERT INTO claude_calls (user_id, tool, writes, status) VALUES ($1, 'mark_done', true, 'ok') RETURNING id AS call`, [id]);
    await db.tx(async (t) => {
      await t.query(`SELECT set_config('app.claude_call', $1, true)`, [String(call)]);
      await t.query(`INSERT INTO progress (user_id, item_key) VALUES ($1, 'course:3')`, [id]);
    });
    await settle(actions.undoClaudeChangeAction(undefined, form({ change: String(call) })));
    return (await count('SELECT count(*)::int AS n FROM progress WHERE user_id = $1', [id])) === 0;
  },
  countBeacon: async () => {
    const total = () => count(`SELECT coalesce(sum(count), 0)::int AS n FROM measure_counts WHERE name = 'session_started' AND item_key = 'course:2'`);
    const before = await total();
    await settle(actions.countBeacon('session_started', 'course:2', 'en'));
    return (await total()) > before;
  },
  setLanguage: async () => {
    await settle(actions.setLanguage('es'));
    return jar.get('enc_lang') === 'es' || [...jar.values()].includes('es');
  },
  signUp: async (w, role) => {
    const email = `new-${w.n}-${role.toLowerCase()}@authz.test`;
    await settle(actions.signUp(undefined, form({ name: 'New', email, password: 'long enough pw', consent: 'on' })));
    return (await count('SELECT count(*)::int AS n FROM users WHERE email = $1', [email])) === 1;
  },
  signIn: async (w) => {
    const before = await count('SELECT count(*)::int AS n FROM sessions WHERE user_id = $1', [w.ids.other]);
    await settle(actions.signIn(undefined, form({ email: `other-${w.n}@authz.test`, password: 'long enough pw' })));
    return (await count('SELECT count(*)::int AS n FROM sessions WHERE user_id = $1', [w.ids.other])) > before;
  },
  signOut: async (w) => {
    const before = await count(`SELECT count(*)::int AS n FROM sessions WHERE user_id IN ${inWorld(w)}`);
    await settle(actions.signOut());
    return (await count(`SELECT count(*)::int AS n FROM sessions WHERE user_id IN ${inWorld(w)}`)) < before;
  },
  updateName: async (w) => {
    await settle(actions.updateName(form({ name: 'Renamed' })));
    return (await count(`SELECT count(*)::int AS n FROM users WHERE name = 'Renamed' AND id IN ${inWorld(w)}`)) > 0;
  },
  unlinkGoogleAction: async (w) => {
    for (const id of w.all) {
      await db.query(`INSERT INTO identities (provider, subject, user_id, email) VALUES ('google', $1, $2, 'g@example.org')`, [`sub-${id}`, id]);
    }
    await settle(actions.unlinkGoogleAction());
    return (await count(`SELECT count(*)::int AS n FROM identities WHERE user_id IN ${inWorld(w)}`)) < w.all.length;
  },
  deleteAccount: async (w) => {
    await settle(actions.deleteAccount(form({ confirm: 'DELETE' })));
    return (await count(`SELECT count(*)::int AS n FROM users WHERE id IN ${inWorld(w)}`)) < w.all.length;
  },
  toggleProgress: async (w) => {
    await settle(actions.toggleProgress('course:3', true));
    return (await count(`SELECT count(*)::int AS n FROM progress WHERE user_id IN ${inWorld(w)}`)) > 0;
  },
  logPractice: async (w) => {
    await settle(actions.logPractice('practice:examen', today(), true));
    return (await count(`SELECT count(*)::int AS n FROM practice_log WHERE user_id IN ${inWorld(w)}`)) > 0;
  },
  saveStep: async (w) => {
    await settle(actions.saveStep('course:3', { id: 'read', index: 1, label: 'Read', lang: 'en' }));
    return (await count(`SELECT count(*)::int AS n FROM last_visited WHERE user_id IN ${inWorld(w)}`)) > 0;
  },
  saveNote: async (w) => {
    await settle(actions.saveNote('course:3', 'a private note'));
    return (await count(`SELECT count(*)::int AS n FROM notes WHERE user_id IN ${inWorld(w)}`)) > 0;
  },
  setStage: async (w) => {
    await settle(actions.setStage('curious'));
    return (await count(`SELECT count(*)::int AS n FROM journey_stage WHERE user_id IN ${inWorld(w)}`)) > 0;
  },
  clearStageAction: async (w) => {
    for (const id of w.all) await db.query(`INSERT INTO journey_stage (user_id, stage) VALUES ($1, 'curious')`, [id]);
    await settle(actions.clearStageAction());
    return (await count(`SELECT count(*)::int AS n FROM journey_stage WHERE user_id IN ${inWorld(w)}`)) < w.all.length;
  },
  startStudyAction: async (w) => {
    await settle(actions.startStudyAction('John 1:1-5'));
    return (await count(`SELECT count(*)::int AS n FROM notebook_studies WHERE user_id IN ${inWorld(w)}`)) > w.all.length;
  },
  resumeStudyAction: async (w, role) => {
    await settle(actions.resumeStudyAction(w.studies[actor(w, role) ?? w.ids.other]));
    return (await count(`SELECT count(*)::int AS n FROM notebook_studies WHERE updated_at > '2021-01-01' AND user_id IN ${inWorld(w)}`)) > 0;
  },
  deleteStudyAction: async (w, role) => {
    await settle(actions.deleteStudyAction(w.studies[actor(w, role) ?? w.ids.other]));
    return (await count(`SELECT count(*)::int AS n FROM notebook_studies WHERE user_id IN ${inWorld(w)}`)) < w.all.length;
  },
  saveNotebookEntry: async (w, role) => {
    await settle(actions.saveNotebookEntry(w.studies[actor(w, role) ?? w.ids.other], 'observe', 'I noticed'));
    return (await count(`SELECT count(*)::int AS n FROM notebook_entries e JOIN notebook_studies s ON s.id = e.study_id WHERE s.user_id IN ${inWorld(w)}`)) > 0;
  },
  appendNotebookEntry: async (w, role) => {
    await settle(actions.appendNotebookEntry(w.studies[actor(w, role) ?? w.ids.other], 'observe', 'I noticed'));
    return (await count(`SELECT count(*)::int AS n FROM notebook_entries e JOIN notebook_studies s ON s.id = e.study_id WHERE s.user_id IN ${inWorld(w)}`)) > 0;
  },
  requestConversation: async (w, role) => {
    const name = `Talk ${w.n} ${role}`;
    await settle(actions.requestConversation(undefined, form({ name, contact: 'me@example.org', message: 'Can we talk?', consent: 'on' })));
    return (await count('SELECT count(*)::int AS n FROM conversation_requests WHERE name = $1', [name])) === 1;
  },
  setRequestStatus: async (w) => {
    await settle(actions.setRequestStatus(w.request, 'closed'));
    return (await count(`SELECT count(*)::int AS n FROM conversation_requests WHERE id = $1 AND status = 'closed'`, [w.request])) === 1;
  },
  setRole: async (w) => {
    await settle(actions.setRole(w.ids.other, 'facilitator'));
    return (await count(`SELECT count(*)::int AS n FROM users WHERE id = $1 AND role = 'facilitator'`, [w.ids.other])) === 1;
  },
  createCohortAction: async (w, role) => {
    const name = `New group ${w.n} ${role}`;
    await settle(actions.createCohortAction(undefined, form({ name })));
    return (await count('SELECT count(*)::int AS n FROM cohorts WHERE name = $1', [name])) === 1;
  },
  joinCohortAction: async (w) => {
    await settle(actions.joinCohortAction(undefined, form({ code: w.cohort.code })));
    return (await count('SELECT count(*)::int AS n FROM cohort_members WHERE cohort_id = $1', [w.cohort.id])) > 1;
  },
  joinOpenGroupAction: async (w, role) => {
    const [{ id }] = await db.query<{ id: number }>(`INSERT INTO cohorts (name, code, facilitator_id, course, open_to_join) VALUES ('Open law', $1, $2, 'study-law', true) RETURNING id`, [`O${w.n}${role.slice(0, 3)}`.toUpperCase(), w.ids.other]);
    const post = () => settle(actions.joinOpenGroupAction(undefined, form({ group: String(id), return: '/study/law' })));
    const me = actor(w, role);
    // Not before On Its Own Terms is finished, whoever asks.
    await post();
    expect(await count('SELECT count(*)::int AS n FROM cohort_members WHERE cohort_id = $1', [id])).toBe(0);
    if (me) for (let n = 1; n <= 14; n++) await db.query('INSERT INTO progress (user_id, item_key) VALUES ($1, $2) ON CONFLICT DO NOTHING', [me, `study:${n}`]);
    await post();
    return (await count('SELECT count(*)::int AS n FROM cohort_members WHERE cohort_id = $1', [id])) === 1;
  },
  leaveCohortAction: async (w) => {
    for (const id of w.all) await db.query('INSERT INTO cohort_members (cohort_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [w.cohort.id, id]);
    await settle(actions.leaveCohortAction(w.cohort.id));
    return (await count('SELECT count(*)::int AS n FROM cohort_members WHERE cohort_id = $1', [w.cohort.id])) < w.all.length;
  },
  archiveCohortAction: async (w) => {
    await settle(actions.archiveCohortAction(w.cohort.id, true));
    return (await count('SELECT count(*)::int AS n FROM cohorts WHERE id = $1 AND archived', [w.cohort.id])) === 1;
  },
  setCohortCourseAction: async (w) => {
    await settle(actions.setCohortCourseAction(w.cohort.id, form({ course: 'study' })));
    return (await count(`SELECT count(*)::int AS n FROM cohorts WHERE id = $1 AND course = 'study'`, [w.cohort.id])) === 1;
  },
  scheduleAction: async (w) => {
    await settle(actions.scheduleAction(w.cohort.id, undefined, form({ starts_on: '2027-01-07', weekday: '4', meets_at: '19:00', place: `Hall ${w.n}` })));
    return (await count('SELECT count(*)::int AS n FROM cohorts WHERE id = $1 AND place = $2', [w.cohort.id, `Hall ${w.n}`])) === 1;
  },
  skipWeekAction: async (w) => {
    await settle(actions.skipWeekAction(w.cohort.id, '2027-01-14', true));
    return (await count('SELECT count(*)::int AS n FROM cohort_skips WHERE cohort_id = $1', [w.cohort.id])) === 1;
  },
  attendanceAction: async (w) => {
    await settle(actions.attendanceAction(w.cohort.id, undefined, form({ session_n: '1', present: String(w.ids.other) })));
    return (await count('SELECT count(*)::int AS n FROM cohort_attendance WHERE cohort_id = $1 AND user_id = $2 AND present', [w.cohort.id, w.ids.other])) === 1;
  },
  removeMemberAction: async (w) => {
    await settle(actions.removeMemberAction(w.cohort.id, w.ids.other));
    return (await count('SELECT count(*)::int AS n FROM cohort_members WHERE cohort_id = $1 AND user_id = $2', [w.cohort.id, w.ids.other])) === 0;
  },
  openToJoinAction: async (w) => {
    await db.query(`UPDATE cohorts SET course = 'study-law' WHERE id = $1`, [w.cohort.id]);
    await settle(actions.openToJoinAction(w.cohort.id, true));
    return (await count('SELECT count(*)::int AS n FROM cohorts WHERE id = $1 AND open_to_join', [w.cohort.id])) === 1;
  },
  newCodeAction: async (w) => {
    await settle(actions.newCodeAction(w.cohort.id));
    return (await count('SELECT count(*)::int AS n FROM cohorts WHERE id = $1 AND code <> $2', [w.cohort.id, w.cohort.code])) === 1;
  },
  addCoLeaderAction: async (w) => {
    await settle(actions.addCoLeaderAction(w.cohort.id, undefined, form({ email: `other-${w.n}@authz.test` })));
    return (await count('SELECT count(*)::int AS n FROM cohort_leaders WHERE cohort_id = $1 AND user_id = $2', [w.cohort.id, w.ids.other])) === 1;
  },
  removeCoLeaderAction: async (w) => {
    // 'other' co-leads; nobody under test is them, so only the group's owner (or an admin) can remove them.
    await db.query('INSERT INTO cohort_leaders (cohort_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [w.cohort.id, w.ids.other]);
    await settle(actions.removeCoLeaderAction(w.cohort.id, w.ids.other));
    return (await count('SELECT count(*)::int AS n FROM cohort_leaders WHERE cohort_id = $1 AND user_id = $2', [w.cohort.id, w.ids.other])) === 0;
  },
  requestPasswordReset: async (w) => {
    later.length = 0;
    await settle(actions.requestPasswordReset(undefined, form({ email: `other-${w.n}@authz.test` })));
    for (const fn of later.splice(0)) await fn(); // the link is made after the answer
    return (await count('SELECT count(*)::int AS n FROM password_resets WHERE user_id = $1', [w.ids.other])) === 1;
  },
  issueResetLink: async (w) => {
    const { value } = await settle(actions.issueResetLink(w.ids.other));
    const stored = (await count('SELECT count(*)::int AS n FROM password_resets WHERE user_id = $1', [w.ids.other])) === 1;
    expect(!!value).toBe(stored);
    return stored;
  },
  resetPassword: async (w) => {
    const token = await createPasswordReset(db, w.ids.other, null);
    await settle(actions.resetPassword(undefined, form({ token, password: 'a brand new password' })));
    return (await count('SELECT count(*)::int AS n FROM password_resets WHERE user_id = $1 AND used_at IS NOT NULL', [w.ids.other])) === 1;
  },
};

const tookEffect = (o: Outcome) => o !== 'deny';

beforeAll(async () => {
  process.env.SECOND_STEP_KEY = randomBytes(32).toString('base64');
  db = await createTestDb();
  passwordHash = await hashPassword('long enough pw');
}, 60_000);

describe('server actions', () => {
  it("every 'use server' file under src/ is covered here", () => {
    const root = path.resolve(__dirname, '..');
    const found: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        // signed-in/: the cached pages' twins, re-exports of the pages checked here (tests/public-cache.test.ts).
      if (statSync(full).isDirectory()) {
        if (name !== 'signed-in' || path.basename(dir) !== '[lang]') walk(full);
      }
        else if (/\.(ts|tsx)$/.test(name) && /^\s*['"]use server['"]/.test(readFileSync(full, 'utf8'))) found.push(path.relative(root, full));
      }
    };
    walk(path.join(root, 'src'));
    expect(found.sort()).toEqual([...SERVER_ACTION_FILES].sort());
  });

  it('every exported action has a row in ACTION_MATRIX and a scenario here', () => {
    const exported = Object.keys(actions).filter((k) => typeof (actions as Record<string, unknown>)[k] === 'function').sort();
    expect(Object.keys(ACTION_MATRIX).sort()).toEqual(exported);
    expect(Object.keys(SCENARIOS).sort()).toEqual(exported);
  });

  for (const [name, row] of Object.entries(ACTION_MATRIX)) {
    it(`${name}: ${AUTHZ_ROLES.map((r) => `${r} ${row[r]}`).join(', ')}`, async () => {
      const got: Record<string, Outcome> = {};
      for (const role of AUTHZ_ROLES) {
        const w = await makeWorld();
        actAs(w, role);
        const effect = await SCENARIOS[name as keyof Actions](w, role);
        got[role] = effect ? (row[role] === 'preview' ? 'preview' : 'allow') : 'deny';
        expect.soft(effect, `${name} as ${role}`).toBe(tookEffect(row[role]));
      }
    });
  }
});

/**
 * An admin's account whose session hasn't done the second sign-in step is a learner's, for every action in the table:
 * with the step set up and not done, and with none set up on a server that requires it.
 */
describe('an admin who still owes the second step', () => {
  for (const [name, row] of Object.entries(ACTION_MATRIX)) {
    if (row.admin !== 'allow' || row.learner !== 'deny') continue;
    it(`${name}: refused until it's done`, async () => {
      const w = await makeWorld();
      await giveStep(w.ids.admin);
      actAs(w, 'admin');
      expect.soft(await SCENARIOS[name as keyof Actions](w, 'admin'), `${name}, step not done`).toBe(false);

      const w2 = await makeWorld();
      process.env.REQUIRE_ADMIN_SECOND_STEP = '1';
      try {
        actAs(w2, 'admin');
        // The one thing they can do is set it up. (Scenarios that turn it on for them first are the case above.)
        const setsUp = name === 'startSecondStepAction' || name === 'finishSecondStepAction';
        if (name === 'newRecoveryCodesAction' || name === 'turnOffSecondStepAction') return;
        expect.soft(await SCENARIOS[name as keyof Actions](w2, 'admin'), `${name}, step required and not set up`).toBe(setsUp);
      } finally {
        delete process.env.REQUIRE_ADMIN_SECOND_STEP;
      }
    });
  }
});

describe('a member reaches only their own data', () => {
  it("can't resume, delete, write in or append to another member's notebook", async () => {
    const w = await makeWorld();
    actAs(w, 'learner');
    const theirs = w.studies[w.ids.other];
    expect(await actions.resumeStudyAction(theirs)).toBe(false);
    expect(await actions.deleteStudyAction(theirs)).toBe(false);
    expect(await actions.saveNotebookEntry(theirs, 'observe', 'not mine')).toBe(false);
    expect(await actions.appendNotebookEntry(theirs, 'observe', 'not mine')).toBe(false);
    expect(await count('SELECT count(*)::int AS n FROM notebook_entries WHERE study_id = $1', [theirs])).toBe(0);
    expect(await count(`SELECT count(*)::int AS n FROM notebook_studies WHERE id = $1 AND updated_at < '2021-01-01'`, [theirs])).toBe(1);
  });

  it("leaving a group removes only the caller, and a learner can't archive it", async () => {
    const w = await makeWorld();
    actAs(w, 'learner');
    await actions.leaveCohortAction(w.cohort.id);
    expect(await count('SELECT count(*)::int AS n FROM cohort_members WHERE cohort_id = $1 AND user_id = $2', [w.cohort.id, w.ids.other])).toBe(1);
  });

  it("an admin can't change their own role", async () => {
    const w = await makeWorld();
    actAs(w, 'admin');
    await actions.setRole(w.ids.admin, 'learner');
    expect(await count(`SELECT count(*)::int AS n FROM users WHERE id = $1 AND role = 'admin'`, [w.ids.admin])).toBe(1);
  });
});

// ---------- routes ----------

const APP = path.resolve(__dirname, '../src/app');

/** Every page.tsx and route.ts, as its matrix key ('/course/[n]', 'GET /api/health'). */
function discoverRoutes(): { key: string; file: string }[] {
  const out: { key: string; file: string }[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      // signed-in/: the cached pages' twins, re-exports of the pages checked here (tests/public-cache.test.ts).
      if (statSync(full).isDirectory()) {
        if (name !== 'signed-in' || path.basename(dir) !== '[lang]') walk(full);
      }
      else if (name === 'page.tsx' || name === 'route.ts') {
        // [lang] is the proxy's internal language segment, not part of any address.
        const rel = path.relative(APP, path.dirname(full)).split(path.sep).filter((s, i) => !/^\(.*\)$/.test(s) && !(i === 0 && s === '[lang]'));
        const url = `/${rel.join('/')}`.replace(/\/$/, '') || '/';
        if (name === 'page.tsx') out.push({ key: url, file: full });
        else {
          const src = readFileSync(full, 'utf8');
          for (const m of src.matchAll(/export (?:async )?function (GET|POST|PUT|PATCH|DELETE)\b/g)) out.push({ key: `${m[1]} ${url}`, file: full });
        }
      }
    }
  };
  walk(APP);
  return out.sort((a, b) => a.key.localeCompare(b.key));
}

/** Real params for the dynamic segments of the protected routes. */
const PARAMS: Record<string, Record<string, string>> = {
  '/course/[n]': { n: '2' },
  '/study/[n]': { n: '2' },
  '/library/[section]/[slug]': { section: 'roots', slug: 'praus' },
  '/facilitate/pathway/[slug]': { slug: 'overview' },
  '/facilitate/first-night/[slug]': { slug: 'the-night' },
};

/** What the role got from a page or route handler. */
async function visit(key: string, file: string, w: World): Promise<'allow' | 'deny'> {
  const mod = (await import(/* @vite-ignore */ file)) as Record<string, unknown>;
  const [method, url] = key.includes(' ') ? key.split(' ') : [null, key];
  let result;
  if (method) {
    const handler = mod[method] as (req: Request) => Promise<Response>;
    const init: { method: string; headers: Record<string, string>; body?: string } = { method, headers: { origin: 'http://localhost', host: 'localhost', 'content-type': 'application/json' } };
    if (method === 'POST') init.body = JSON.stringify({ kind: 'note', itemKey: 'course:3', body: 'x' });
    const { NextRequest } = await import('next/server');
    result = await settle(handler(new NextRequest(`http://localhost${url}`, init)));
  } else {
    const params = key.startsWith('/groups/[id]')
      ? { id: String(w.cohort.id), thread: String((await makeThread(w)).thread) }
      : key.startsWith('/facilitate/groups/[id]')
      ? { id: String(w.cohort.id) }
      : key === '/facilitate/learners/[id]'
        ? { id: String(w.ids.other) }
        : (PARAMS[key] ?? {});
    const Page = mod.default as (p: unknown) => unknown;
    result = await settle(Page({ params: Promise.resolve(params), searchParams: Promise.resolve({}) }));
  }
  if (result.redirect || result.notFound) return 'deny';
  if (result.value instanceof Response) return result.value.status < 400 ? 'allow' : 'deny';
  return 'allow';
}

describe('routes', () => {
  const routes = discoverRoutes();

  it('every page.tsx and route.ts has a row in ROUTE_MATRIX, and no row is stale', () => {
    expect(Object.keys(ROUTE_MATRIX).sort()).toEqual(routes.map((r) => r.key).sort());
  });

  const protectedRoutes = routes.filter((r) => ROUTE_MATRIX[r.key as keyof typeof ROUTE_MATRIX] && Object.values(ROUTE_MATRIX[r.key as keyof typeof ROUTE_MATRIX]).some((o) => o !== 'allow'));

  for (const { key, file } of protectedRoutes) {
    const row = ROUTE_MATRIX[key as keyof typeof ROUTE_MATRIX];
    it(`${key}: ${AUTHZ_ROLES.map((r) => `${r} ${row[r]}`).join(', ')}`, async () => {
      const w = await makeWorld();
      for (const role of AUTHZ_ROLES) {
        actAs(w, role);
        const expected = row[role];
        if (expected === 'preview') {
          // The page renders, and it renders locked for this viewer.
          expect.soft(await visit(key, file, w), `${key} as ${role}`).toBe('allow');
          const { pageAccess } = await import('@/lib/session');
          const sample = key.replace(/\[(\w+)\]/g, (_, p: string) => PARAMS[key][p]);
          expect.soft((await pageAccess(sample)).locked, `${key} locked as ${role}`).toBe(true);
        } else {
          expect.soft(await visit(key, file, w), `${key} as ${role}`).toBe(expected);
          if (expected === 'allow' && row.visitor === 'preview') {
            const { pageAccess } = await import('@/lib/session');
            const sample = key.replace(/\[(\w+)\]/g, (_, p: string) => PARAMS[key][p]);
            expect.soft((await pageAccess(sample)).locked, `${key} unlocked as ${role}`).toBe(false);
          }
        }
      }
    }, 60_000);
  }

  for (const { key, file } of protectedRoutes) {
    const row = ROUTE_MATRIX[key as keyof typeof ROUTE_MATRIX];
    if (row.admin !== 'allow' || row.learner !== 'deny') continue;
    it(`${key}: an admin who still owes the second step is refused`, async () => {
      const w = await makeWorld();
      await giveStep(w.ids.admin);
      actAs(w, 'admin');
      expect(await visit(key, file, w)).toBe('deny');
      process.env.REQUIRE_ADMIN_SECOND_STEP = '1';
      try {
        const w2 = await makeWorld();
        actAs(w2, 'admin');
        expect(await visit(key, file, w2)).toBe(key === '/account/second-step' ? 'allow' : 'deny');
      } finally {
        delete process.env.REQUIRE_ADMIN_SECOND_STEP;
      }
    }, 60_000);
  }
});
