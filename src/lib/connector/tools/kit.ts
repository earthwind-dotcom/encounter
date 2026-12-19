import type { z } from 'zod';
import type { User } from '../../auth';
import type { Db } from '../../db';
import { siteUrl } from '../../site';
import { cohortsForFacilitator, type Cohort } from '../../cohorts';
import { buildDesk, type DeskRow } from '../../content-desk';

/** Who is asking, and the database to use. A writing tool gets the one transaction its whole call runs in. */
export interface Call { db: Db; user: User; callId: number }

/** What a tool is. `run` gets validated arguments and returns plain data. A writing tool also returns `summary` (for Claude) and `subject` (what it was about, for the Claude page). */
export interface Tool {
  name: string;
  title: string;
  description: string;
  input: z.ZodRawShape;
  /** false: only reads. true: adds or marks something (logged, undoable). 'removes': can delete, replace or reverse something (still undoable). */
  writes: false | true | 'removes';
  run(args: never, call: Call): Promise<unknown>;
}
export const tool = <S extends z.ZodRawShape>(t: Omit<Tool, 'input' | 'run'> & { input: S; run(args: z.infer<z.ZodObject<S>>, call: Call): Promise<unknown> }): Tool => t as unknown as Tool;

/** An error whose words are meant for the person. Anything else is logged and reported as a generic failure. */
export class ToolError extends Error {}

export const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null);
export const link = (path: string) => `${siteUrl()}${path}`;

/** The content never changes while the server runs, so the desk is read once. */
let desk: DeskRow[] | null = null;
export const allContent = () => (desk ??= buildDesk(process.cwd()));

/** Finds one by id or name. An unknown or ambiguous name comes back with the choices. */
export function pickOne<T extends { id: number; name: string }>(all: T[], ref: string | number, what: string): T {
  const s = String(ref).trim().toLowerCase();
  const exact = all.filter((x) => x.name.toLowerCase() === s);
  if (exact.length === 1) return exact[0];
  const byId = exact.length ? undefined : all.find((x) => String(x.id) === s);
  if (byId) return byId;
  const near = exact.length ? exact : s.length >= 2 ? all.filter((x) => x.name.toLowerCase().includes(s)) : [];
  if (near.length === 1) return near[0];
  const list = (near.length ? near : all).slice(0, 20).map((x) => `${x.name} (id ${x.id})`).join(', ');
  throw new ToolError(near.length ? `More than one ${what} matches “${ref}”: ${list}. Use the id.` : `No ${what} matches “${ref}”. ${list ? `There are: ${list}.` : 'There are none yet.'}`);
}
export const findGroup = async ({ db, user }: Call, ref: string | number): Promise<Cohort> => pickOne(await cohortsForFacilitator(db, user), ref, 'group');
/** The group, held until the call is done: what is read is still true when it is written back, whoever else is at it. */
export async function findGroupToChange(call: Call, ref: string | number): Promise<Cohort> {
  const { id } = await findGroup(call, ref);
  await call.db.query('SELECT 1 FROM cohorts WHERE id = $1 FOR UPDATE', [id]);
  return findGroup(call, id);
}

/** A content item by its address, file path or title. */
export function findContent(ref: string): DeskRow {
  const s = ref.trim().replace(/^https?:\/\/[^/]+/, '').replace(/[?#].*$/, '').replace(/^\/(es|pt)(?=\/)/, '').replace(/(.)\/$/, '$1');
  const all = allContent();
  const hit = all.find((r) => r.href === s) ?? all.find((r) => r.file === s.replace(/\.(es|pt)\.md$/, '.md')) ?? all.find((r) => r.title.toLowerCase() === s.toLowerCase());
  if (hit) return hit;
  const near = s.length >= 3 ? all.filter((r) => r.title.toLowerCase().includes(s.toLowerCase()) || r.href.includes(s.toLowerCase())) : [];
  if (near.length === 1) return near[0];
  throw new ToolError(near.length ? `More than one page matches “${ref}”: ${near.slice(0, 12).map((r) => `${r.title} (${r.href})`).join(', ')}.` : `No page matches “${ref}”. Use search_content or list_content to find its address.`);
}

/** The key progress and notes are kept under, from an address (/course/3) or the key itself. Null for a page that keeps neither. */
export function itemKey(row: DeskRow): string | null {
  const [, a, b, c] = row.href.split('/');
  switch (row.kind) {
    case 'session': return `course:${b}`;
    case 'lesson': return `study:${b}`;
    case 'question': return `question:${b}`;
    case 'practice': return `practice:${b}`;
    case 'library': return a === 'library' ? `library:${b}/${c}` : null;
    default: return null;
  }
}
