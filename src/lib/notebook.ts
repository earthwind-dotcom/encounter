import type { Db } from './db';
import type { Lang } from './i18n';
import { MAX_ENTRY } from './autosave';

/**
 * The study notebook for On Its Own Terms. A person picks one passage and works it through
 * every step of the course; each lesson's worksheet fields save here. A finished notebook is a
 * full study of that passage, written by them. Private: no facilitator or group ever sees it.
 */
export interface Study {
  id: number;
  passage: string;
  created_at: string;
  updated_at: string;
  /** How many fields have an answer. */
  filled: number;
}

/** Suggested passages: whole scenes from Mark, short enough to work closely. */
export const SUGGESTED_PASSAGES = [
  { ref: 'Mark 4:35–41', title: { en: 'The storm on the lake', es: 'La tormenta en el lago', pt: 'A tempestade no lago' } },
  { ref: 'Mark 10:46–52', title: { en: 'Bartimaeus by the road', es: 'Bartimeo junto al camino', pt: 'Bartimeu à beira do caminho' } },
  { ref: 'Mark 5:25–34', title: { en: 'The woman in the crowd', es: 'La mujer entre la multitud', pt: 'A mulher no meio da multidão' } },
  { ref: 'Mark 7:24–30', title: { en: 'The woman from Tyre', es: 'La mujer de Tiro', pt: 'A mulher de Tiro' } },
  { ref: 'Mark 8:27–38', title: { en: '"Who do you say I am?"', es: '«¿Quién dicen ustedes que soy?»', pt: '“Quem vocês dizem que eu sou?”' } },
  { ref: 'Mark 10:17–31', title: { en: 'The man with many possessions', es: 'El hombre con muchas posesiones', pt: 'O homem com muitos bens' } },
  { ref: 'Mark 12:28–34', title: { en: 'The most important command', es: 'El mandamiento más importante', pt: 'O mandamento mais importante' } },
  { ref: 'Mark 16:1–8', title: { en: 'The empty tomb', es: 'La tumba vacía', pt: 'O túmulo vazio' } },
] as const satisfies readonly { ref: string; title: Record<Lang, string> }[];

export { MAX_ENTRY };

/** An answer with one more paragraph at the end, the way "save to notebook" adds to it. */
export const appendLine = (existing: string, add: string) => (existing.trim() ? `${existing.replace(/\s+$/, '')}\n\n${add.trim()}` : add.trim());
/** The same, in an upsert's DO UPDATE on a table called x: what is there when it runs is what is added to. */
export const APPENDED = `CASE WHEN x.body ~ '\\S' THEN regexp_replace(x.body, '\\s+$', '') || E'\\n\\n' || EXCLUDED.body ELSE EXCLUDED.body END`;
export const MAX_STUDIES = 20;
const FIELD_RE = /^[a-z][a-z0-9-]{0,40}$/;
export const isFieldId = (v: unknown): v is string => typeof v === 'string' && FIELD_RE.test(v);

/** A passage reference as typed: trimmed, hyphens turned into the en dash the site prints. */
export const normalizePassage = (v: unknown) =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').replace(/(\d)\s*[-–]\s*(\d)/g, '$1–$2').slice(0, 60) : '';

const SELECT = `SELECT s.id, s.passage, s.created_at::text, s.updated_at::text,
  (SELECT count(*)::int FROM notebook_entries e WHERE e.study_id = s.id) AS filled
  FROM notebook_studies s`;

export async function listStudies(db: Db, userId: number): Promise<Study[]> {
  return db.query<Study>(`${SELECT} WHERE s.user_id = $1 ORDER BY s.updated_at DESC, s.id DESC`, [userId]);
}

/** A study, only if it belongs to this person. */
export async function getStudy(db: Db, userId: number, studyId: number): Promise<Study | null> {
  if (!Number.isInteger(studyId)) return null;
  return (await db.query<Study>(`${SELECT} WHERE s.id = $1 AND s.user_id = $2`, [studyId, userId]))[0] ?? null;
}

/** The one being worked on: the most recently touched. */
export async function currentStudy(db: Db, userId: number): Promise<Study | null> {
  return (await listStudies(db, userId))[0] ?? null;
}

export async function startStudy(db: Db, userId: number, passage: string): Promise<Study | null> {
  const p = normalizePassage(passage);
  if (!p) return null;
  const count = (await db.query<{ n: number }>('SELECT count(*)::int AS n FROM notebook_studies WHERE user_id = $1', [userId]))[0].n;
  if (count >= MAX_STUDIES) return null;
  const [row] = await db.query<{ id: number }>('INSERT INTO notebook_studies (user_id, passage) VALUES ($1, $2) RETURNING id', [userId, p]);
  return getStudy(db, userId, row.id);
}

/** A touch that always lands after the person's other studies, even within the same clock tick,
 *  so "most recently touched" never ties (which made the current study flip back at random). */
const TOUCH = `GREATEST(now(), (SELECT max(o.updated_at) FROM notebook_studies o WHERE o.user_id = notebook_studies.user_id) + interval '1 millisecond')`;

/** Brings a study back to the front, so the lessons write into it. */
export async function resumeStudy(db: Db, userId: number, studyId: number): Promise<boolean> {
  const rows = await db.query(`UPDATE notebook_studies SET updated_at = ${TOUCH} WHERE id = $1 AND user_id = $2 RETURNING id`, [studyId, userId]);
  return rows.length > 0;
}

export async function deleteStudy(db: Db, userId: number, studyId: number): Promise<boolean> {
  const rows = await db.query('DELETE FROM notebook_studies WHERE id = $1 AND user_id = $2 RETURNING id', [studyId, userId]);
  return rows.length > 0;
}

/** How many answers someone has written across all their studies (for the notebook count). */
export async function countEntries(db: Db, userId: number): Promise<number> {
  const rows = await db.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM notebook_entries e JOIN notebook_studies s ON s.id = e.study_id WHERE s.user_id = $1',
    [userId],
  );
  return rows[0]?.n ?? 0;
}

export async function getEntries(db: Db, userId: number, studyId: number): Promise<Record<string, string>> {
  const rows = await db.query<{ field: string; body: string }>(
    `SELECT e.field, e.body FROM notebook_entries e JOIN notebook_studies s ON s.id = e.study_id
     WHERE e.study_id = $1 AND s.user_id = $2`,
    [studyId, userId],
  );
  return Object.fromEntries(rows.map((r) => [r.field, r.body]));
}

/** Saves one answer. An empty answer removes the row. Refuses a study that isn't theirs. */
/** Adds to an answer inside the one statement that writes it. False means it came out too long: call this in a transaction and roll it back. */
export async function addToEntry(db: Db, userId: number, studyId: number, field: string, add: string): Promise<boolean> {
  if (!isFieldId(field) || !(await getStudy(db, userId, studyId))) return false;
  // The answer before the notebook, as saveEntry does, so the two never wait for each other.
  const [row] = await db.query<{ body: string }>(
    `INSERT INTO notebook_entries AS x (study_id, field, body) VALUES ($1, $2, $3)
     ON CONFLICT (study_id, field) DO UPDATE SET body = ${APPENDED}, updated_at = now() RETURNING body`,
    [studyId, field, add.trim()],
  );
  await db.query(`UPDATE notebook_studies SET updated_at = ${TOUCH} WHERE id = $1`, [studyId]);
  return row.body.length <= MAX_ENTRY;
}

export async function saveEntry(db: Db, userId: number, studyId: number, field: string, body: string): Promise<boolean> {
  if (!isFieldId(field) || typeof body !== 'string') return false;
  if (!(await getStudy(db, userId, studyId))) return false;
  // Too long is refused, never cut short: the page shows it and keeps the whole text.
  if (body.length > MAX_ENTRY) return false;
  const text = body;
  // One transaction: the answer and the study's "last touched" time move together.
  await db.tx(async (t) => {
    if (text.trim() === '') {
      await t.query('DELETE FROM notebook_entries WHERE study_id = $1 AND field = $2', [studyId, field]);
    } else {
      await t.query(
        `INSERT INTO notebook_entries (study_id, field, body) VALUES ($1, $2, $3)
         ON CONFLICT (study_id, field) DO UPDATE SET body = EXCLUDED.body, updated_at = now()`,
        [studyId, field, text],
      );
    }
    await t.query(`UPDATE notebook_studies SET updated_at = ${TOUCH} WHERE id = $1`, [studyId]);
  });
  return true;
}
