import { holdMembers } from '../cohorts';
import type { Db } from '../db';
import { CLAUDE_RETENTION_DAYS } from './oauth';

/**
 * Undo for anything Claude changed.
 *
 * While a tool runs, a trigger on the tables it may write to keeps each row it touched (migration 17): all of an
 * added or deleted row, and only the changed columns of an edited one. Undoing puts those back, but only if nobody
 * has changed them since; otherwise it stops, says so, and nothing is half-undone. An undo runs as a call of its
 * own, so it can be undone too.
 */
export type UndoProblem = 'unknown' | 'running' | 'already' | 'nothing' | 'changed' | 'used';
const SAYS: Record<UndoProblem, string> = {
  unknown: 'There is no change of yours with that number.',
  running: 'That change is still running.',
  already: 'That change was already undone.',
  nothing: 'There is nothing left to put back for that change.',
  changed: 'Something it touched has been changed since, so undoing would overwrite newer work. Undo the later change first, or fix it in the app.',
  used: 'Something newer depends on it, such as people who joined or answers written since, and undoing would damage that. Archive the group, or undo the later changes first.',
};
export class UndoError extends Error {
  constructor(public code: UndoProblem) {
    super(SAYS[code]);
  }
}

type Row = Record<string, unknown>;
interface Change { tbl: string; op: 'INSERT' | 'UPDATE' | 'DELETE'; row_key: Row; before: Row | null; after: Row | null }
interface Step { tbl: string; key: Row; before: Row | null; after: Row | null }

/** A touched time isn't work: it never blocks an undo, and is left alone unless moving it was all the call did (picking a notebook back up). */
const CLOCK = 'updated_at';
/** A call still "running" after this was cut off, by a restart say. Its transaction never finished, so it changed nothing. */
const STUCK = '5 minutes';
/** After this a change is as good as deleted, even if the hourly clean-up hasn't come round yet. */
const KEPT = `${CLAUDE_RETENTION_DAYS} days`;
/** Rows that vanish with their parent. An added parent is not removed while it holds any the same call didn't add. */
const CHILDREN: Record<string, { tbl: string; col: string }[]> = {
  cohorts: ['cohort_members', 'cohort_leaders', 'cohort_skips', 'cohort_attendance'].map((tbl) => ({ tbl, col: 'cohort_id' })),
  notebook_studies: [{ tbl: 'notebook_entries', col: 'study_id' }],
};

/** A group before its register, a notebook before its answers. (Postgres records a cascade parent first, so the order things were written down can't decide.) */
const parentsFirst = (a: { tbl: string }, b: { tbl: string }) => Number(b.tbl in CHILDREN) - Number(a.tbl in CHILDREN);

const ident = (s: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error('unexpected name in claude_changes');
  return `"${s}"`;
};
const stable = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const without = (r: Row, drop: string[]) => Object.fromEntries(Object.entries(r).filter(([k]) => !drop.includes(k)));

/** One step per row: how it looked before the call, and how the call left it (the touched columns, for an edit). */
function stepsFrom(changes: Change[]): Step[] {
  const rows = new Map<string, Step>();
  for (const c of changes) {
    const k = `${c.tbl}:${stable(c.row_key)}`;
    const r = rows.get(k);
    if (!r) { rows.set(k, { tbl: c.tbl, key: c.row_key, before: c.before, after: c.after }); continue; }
    if (r.before && c.before) r.before = { ...c.before, ...r.before };
    r.after = c.after && r.after ? { ...r.after, ...c.after } : c.after;
  }
  // In one order every time, so two undos at once wait for each other instead of deadlocking.
  const all = [...rows].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, r]) => r).filter((r) => r.before || r.after); // not: added and removed within the call
  const work = all.filter((r) => !(r.before && r.after) || Object.keys(r.after).some((col) => col !== CLOCK));
  return work.length ? work : all;
}

/** The SQL that finds one row by its key. */
function target(r: Step) {
  const keys = Object.keys(r.key);
  return { t: ident(r.tbl), where: keys.map((k, i) => `to_jsonb(x.${ident(k)}) = ($1::text::jsonb -> $${i + 2}::text)`).join(' AND '), args: [JSON.stringify(r.key), ...keys] };
}

async function putBack(q: Db, { removed, edited, added }: Record<'removed' | 'edited' | 'added', Step[]>) {
  // Deleted rows return first (parents before children), then edits, then added rows go (children before parents).
  for (const r of removed.sort(parentsFirst)) {
    const t = ident(r.tbl);
    await q.query(`INSERT INTO ${t} SELECT * FROM jsonb_populate_record(NULL::${t}, $1::text::jsonb)`, [JSON.stringify(r.before)]);
  }
  for (const r of edited) {
    const { t, where, args } = target(r);
    const before = without(r.before!, Object.keys(r.key));
    const cols = Object.keys(before).map(ident);
    if (cols.length) await q.query(`UPDATE ${t} x SET (${cols.join(', ')}) = (SELECT ${cols.map((c) => `p.${c}`).join(', ')} FROM jsonb_populate_record(NULL::${t}, $${args.length + 1}::text::jsonb) p) WHERE ${where}`, [...args, JSON.stringify(before)]);
  }
  for (const r of added.sort(parentsFirst).reverse()) {
    const { t, where, args } = target(r);
    await q.query(`DELETE FROM ${t} x WHERE ${where}`, args);
  }
}

/** Puts back everything `callId` changed. Run inside a transaction tagged with the undo's own call id. */
export async function undoCall(q: Db, o: { userId: number; callId: number; undoCallId: number }): Promise<{ rows: number; tool: string; subject: string }> {
  // Your own changes only: an undo can bring back a private note, and only its writer may see that.
  const [call] = await q.query<{ tool: string; subject: string; status: string; writes: boolean; undone_by: number | null; stuck: boolean }>(
    'SELECT tool, subject, status, writes, undone_by, created_at < now() - $3::interval AS stuck FROM claude_calls WHERE id = $1 AND user_id = $2 AND created_at > now() - $4::interval FOR UPDATE',
    [o.callId, o.userId, STUCK, KEPT],
  );
  if (!call || !call.writes) throw new UndoError('unknown');
  if (call.status === 'running' && !call.stuck) throw new UndoError('running');
  if (call.undone_by) throw new UndoError('already');
  // A register: hold the group and its members as take_attendance does, before reading what to put back. Someone who
  // leaves takes their undo copies with them (migration 17), so a row can't return after its person has gone.
  const groups = await q.query<{ id: number }>(`SELECT DISTINCT (row_key ->> 'cohort_id')::int AS id FROM claude_changes WHERE call_id = $1 AND tbl = 'cohort_attendance' ORDER BY 1`, [o.callId]);
  for (const { id } of groups) {
    await q.query('SELECT 1 FROM cohorts WHERE id = $1 FOR NO KEY UPDATE', [id]);
    await holdMembers(q, id);
  }
  const steps = stepsFrom(await q.query<Change>('SELECT tbl, op, row_key, before, after FROM claude_changes WHERE call_id = $1 ORDER BY id', [o.callId]));
  if (!steps.length) throw new UndoError('nothing');
  const added = steps.filter((s) => !s.before), removed = steps.filter((s) => !s.after), edited = steps.filter((s) => s.before && s.after);

  // Check every row before touching any: putting one back can cascade into another.
  for (const r of steps) {
    const { t, where, args } = target(r);
    // Only a row about to go blocks what points at it. An edited one mustn't hold up the app (see findGroupToChange).
    const [cur] = await q.query<{ j: Row }>(`SELECT to_jsonb(x) AS j FROM ${t} x WHERE ${where} FOR ${r.before ? 'NO KEY ' : ''}UPDATE`, args);
    if (!r.after ? cur : !cur || Object.entries(r.after).some(([k, v]) => k !== CLOCK && stable(cur.j[k]) !== stable(v))) throw new UndoError('changed');
  }
  for (const r of added) {
    for (const c of CHILDREN[r.tbl] ?? []) {
      const [{ n }] = await q.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${ident(c.tbl)} WHERE ${ident(c.col)} = $1`, [r.key.id]);
      if (n > added.filter((x) => x.tbl === c.tbl && x.key[c.col] === r.key.id).length) throw new UndoError('used');
    }
  }
  try {
    await putBack(q, { removed, edited, added });
  } catch (e) {
    // It belongs to something that has since gone, or something newer belongs to it.
    if ((e as { code?: string }).code === '23503') throw new UndoError('used');
    // Someone made the same row again in the app this very moment.
    if ((e as { code?: string }).code === '23505') throw new UndoError('changed');
    throw e;
  }
  // Deleting can reach further than the rows checked above. Then stop: throwing puts it all back.
  const known = new Set(steps.map((r) => `${r.tbl}:${stable(r.key)}`));
  const reached = await q.query<{ tbl: string; row_key: Row }>('SELECT tbl, row_key FROM claude_changes WHERE call_id = $1', [o.undoCallId]);
  if (reached.some((c) => !known.has(`${c.tbl}:${stable(c.row_key)}`))) throw new UndoError('used');
  await q.query('UPDATE claude_calls SET undoes = $2 WHERE id = $1', [o.undoCallId, o.callId]);
  // Each undo flips everything before it: undoing an undo brings the original back, undoing that takes it away again.
  let by: number | null = o.undoCallId;
  for (let id: number | null = o.callId, undone = true; id; undone = !undone) {
    const [c]: { undoes: number | null }[] = await q.query<{ undoes: number | null }>('UPDATE claude_calls SET undone_by = $2 WHERE id = $1 RETURNING undoes', [id, undone ? by : null]);
    by = id;
    id = c?.undoes ?? null;
  }
  return { rows: steps.length, tool: call.tool, subject: call.subject };
}

export interface ChangeRow { change: number; tool: string; summary: string; subject: string; at: Date; undone: boolean }
/** This admin's recent calls that changed something. Each admin sees their own. */
export const recentChanges = (q: Db, userId: number, limit: number) => q.query<ChangeRow>(
  `SELECT c.id AS change, c.tool, c.summary, c.subject, c.created_at AS at, c.undone_by IS NOT NULL AS undone
     FROM claude_calls c WHERE c.writes AND c.status = 'ok' AND c.user_id = $1 AND c.created_at > now() - $3::interval AND EXISTS (SELECT 1 FROM claude_changes x WHERE x.call_id = c.id) ORDER BY c.id DESC LIMIT $2`,
  [userId, limit, KEPT],
);
