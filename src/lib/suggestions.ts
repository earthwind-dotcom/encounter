import { z } from 'zod';
import type { Db } from './db';
import type { User } from './auth';
import { isLang, type Lang } from './i18n';

/**
 * "Suggest an edit" (F243). A signed-in member can flag something wrong on a content page (a
 * session, lesson, Hard Question, practice, word family or Library article): what's wrong, the
 * wording they'd suggest, and an optional source. It's stored in `edit_suggestions` (migration 14)
 * and read only by admins at /facilitate/suggestions, who accept, decline or add a note.
 *
 * Accepting never edits content: it marks the suggestion, and the change itself goes through a
 * pull request like any other. Nothing here sends email or forwards the text anywhere.
 *
 * Every rule about who may do what lives in these functions (not only in the pages), so the authz
 * tests in tests/suggestions.test.ts cover the real thing.
 */

export const SUGGESTION_KINDS = ['session', 'lesson', 'question', 'practice', 'word', 'library'] as const;
export type SuggestionKind = (typeof SUGGESTION_KINDS)[number];
export const SUGGESTION_STATUS = ['new', 'accepted', 'declined'] as const;
export type SuggestionStatus = (typeof SUGGESTION_STATUS)[number];

const PAGE_KINDS: [RegExp, SuggestionKind][] = [
  [/^\/course\/\d{1,3}$/, 'session'],
  [/^\/study\/\d{1,3}$/, 'lesson'],
  [/^\/study\/families\/[a-z0-9-]{1,80}$/, 'word'],
  [/^\/questions\/[a-z0-9-]{1,80}$/, 'question'],
  [/^\/practices\/[a-z0-9-]{1,80}$/, 'practice'],
  [/^\/library\/(reflections|roots|provenance|wonder)\/[a-z0-9-]{1,80}$/, 'library'],
];

/** Which kind of content page a path is, or null for anything that isn't one (the form only takes these). */
export function suggestionKind(page: string): SuggestionKind | null {
  return PAGE_KINDS.find(([re]) => re.test(page))?.[1] ?? null;
}

export const LIMITS = { wrong: 2000, suggested: 2000, source: 500 } as const;

const Input = z.object({
  page: z.string().max(200),
  wrong: z.string().trim().min(3, 'wrong').max(LIMITS.wrong, 'wrong'),
  suggested: z.string().trim().max(LIMITS.suggested, 'suggested').optional().default(''),
  source: z.string().trim().max(LIMITS.source, 'source').optional().default(''),
  lang: z.string().optional(),
});
export type SuggestionInput = z.input<typeof Input>;

export type SubmitResult = { ok: true; id: number } | { ok: false; error: 'signin' | 'page' | 'wrong' | 'suggested' | 'source' };

/** Saves a suggestion from a signed-in member. Visitors without an account can't (no anonymous inbox to moderate). */
export async function submitSuggestion(db: Db, user: Pick<User, 'id'> | null, input: SuggestionInput): Promise<SubmitResult> {
  if (!user) return { ok: false, error: 'signin' };
  const parsed = Input.safeParse(input);
  if (!parsed.success) {
    const field = String(parsed.error.issues[0].path[0] ?? 'wrong');
    return { ok: false, error: field === 'page' ? 'page' : (parsed.error.issues[0].message as 'wrong' | 'suggested' | 'source') };
  }
  const d = parsed.data;
  const kind = suggestionKind(d.page);
  if (!kind) return { ok: false, error: 'page' };
  const lang: Lang = d.lang && isLang(d.lang) ? d.lang : 'en';
  const [row] = await db.query<{ id: number }>(
    `INSERT INTO edit_suggestions (user_id, page, kind, lang, wrong, suggested, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [user.id, d.page, kind, lang, d.wrong, d.suggested, d.source],
  );
  return { ok: true, id: row.id };
}

export interface Suggestion {
  id: number;
  page: string;
  kind: SuggestionKind;
  lang: Lang;
  wrong: string;
  suggested: string;
  source: string;
  status: SuggestionStatus;
  note: string;
  created_at: Date;
  reviewed_at: Date | null;
  author: string | null;
  reviewer: string | null;
}

const isAdmin = (user: Pick<User, 'role'> | null) => user?.role === 'admin';

/** The review list, newest open ones first. Admins only: anyone else gets null, not an empty list. */
export async function listSuggestions(db: Db, user: Pick<User, 'role'> | null, status?: SuggestionStatus): Promise<Suggestion[] | null> {
  if (!isAdmin(user)) return null;
  const where = status ? 'WHERE s.status = $1' : '';
  return db.query<Suggestion>(
    `SELECT s.id, s.page, s.kind, s.lang, s.wrong, s.suggested, s.source, s.status, s.note, s.created_at, s.reviewed_at,
            a.name AS author, r.name AS reviewer
       FROM edit_suggestions s
       LEFT JOIN users a ON a.id = s.user_id
       LEFT JOIN users r ON r.id = s.reviewed_by
       ${where}
      ORDER BY (s.status = 'new') DESC, s.created_at DESC
      LIMIT 200`,
    status ? [status] : [],
  );
}

/** Counts by status, for the desk. Admins only. */
export async function suggestionCounts(db: Db, user: Pick<User, 'role'> | null): Promise<Record<SuggestionStatus, number> | null> {
  if (!isAdmin(user)) return null;
  const rows = await db.query<{ status: SuggestionStatus; n: number }>('SELECT status, count(*)::int AS n FROM edit_suggestions GROUP BY status');
  const out = { new: 0, accepted: 0, declined: 0 };
  for (const r of rows) out[r.status] = r.n;
  return out;
}

export const MAX_NOTE = 1000;

/**
 * An admin marks a suggestion accepted, declined or new again, with an optional note. Accepting
 * changes no content. Returns false (and changes nothing) for anyone who isn't an admin.
 */
export async function reviewSuggestion(db: Db, user: Pick<User, 'id' | 'role'> | null, id: number, status: string, note?: string): Promise<boolean> {
  if (!user || !isAdmin(user)) return false;
  if (!Number.isInteger(id) || id <= 0) return false;
  if (!(SUGGESTION_STATUS as readonly string[]).includes(status)) return false;
  const text = typeof note === 'string' ? note.trim().slice(0, MAX_NOTE) : null;
  const rows = await db.query<{ id: number }>(
    `UPDATE edit_suggestions
        SET status = $1,
            note = COALESCE($2, note),
            reviewed_by = CASE WHEN $1 = 'new' THEN NULL ELSE $3::int END,
            reviewed_at = CASE WHEN $1 = 'new' THEN NULL ELSE now() END
      WHERE id = $4 RETURNING id`,
    [status, text, user.id, id],
  );
  return rows.length === 1;
}

/** Saves only the note, leaving the status as it is. Admins only. */
export async function noteSuggestion(db: Db, user: Pick<User, 'id' | 'role'> | null, id: number, note: string): Promise<boolean> {
  if (!user || !isAdmin(user)) return false;
  if (!Number.isInteger(id) || id <= 0) return false;
  const rows = await db.query<{ id: number }>('UPDATE edit_suggestions SET note = $1 WHERE id = $2 RETURNING id', [String(note ?? '').trim().slice(0, MAX_NOTE), id]);
  return rows.length === 1;
}

/** Open ("new") suggestions per page, for the content desk. Admins only. */
export async function openSuggestionsByPage(db: Db, user: Pick<User, 'role'> | null): Promise<{ page: string; n: number }[] | null> {
  if (!isAdmin(user)) return null;
  return db.query<{ page: string; n: number }>(`SELECT page, count(*)::int AS n FROM edit_suggestions WHERE status = 'new' GROUP BY page`);
}
