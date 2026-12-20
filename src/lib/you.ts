import type { Db } from './db';
import type { Lang } from './i18n';

/**
 * The member's own page (/you): what they've written, gathered from both places it lives (notes
 * under a page, answers in a study notebook), a filter over it, and the Markdown export. Pure where
 * it can be, so the page, the export route and the tests share it. Private: only ever read for the
 * signed-in person's own id.
 */

export type NoteKind = 'page' | 'study';

/** One thing they wrote, in the shape the page and the export both use. */
export interface Writing {
  key: string;
  kind: NoteKind;
  /** Where it was written: "Session 3: ..." or "Mark 4:35–41 · Who is in the scene?". */
  context: string;
  href: string;
  body: string;
  /** ISO timestamp of the last edit. */
  at: string;
}

export interface RawNote {
  item_key: string;
  body: string;
  updated_at: string;
}
export interface RawAnswer {
  study_id: number;
  passage: string;
  field: string;
  body: string;
  updated_at: string;
}

/** Every note on a page, newest first (their own only). */
export async function pageNotes(db: Db, userId: number): Promise<RawNote[]> {
  return db.query<RawNote>('SELECT item_key, body, updated_at::text FROM notes WHERE user_id = $1 ORDER BY updated_at DESC', [userId]);
}

/** Every answer in every study notebook, newest first (their own only). */
export async function studyAnswers(db: Db, userId: number): Promise<RawAnswer[]> {
  return db.query<RawAnswer>(
    `SELECT s.id AS study_id, s.passage, e.field, e.body, e.updated_at::text FROM notebook_entries e
       JOIN notebook_studies s ON s.id = e.study_id WHERE s.user_id = $1 ORDER BY e.updated_at DESC`,
    [userId],
  );
}

/** Notes and study answers, merged and newest first. Blank ones (whitespace only) are left out. */
export function mergeWritings(
  notes: RawNote[],
  answers: RawAnswer[],
  describe: (itemKey: string) => { title: string; href: string },
  field: (id: string) => { label: string; lessonN: number } | undefined,
): Writing[] {
  return [
    ...notes.map((n) => {
      const d = describe(n.item_key);
      return { key: `n:${n.item_key}`, kind: 'page' as const, context: d.title, href: d.href, body: n.body, at: n.updated_at };
    }),
    ...answers.map((a) => {
      const f = field(a.field);
      return {
        key: `a:${a.study_id}:${a.field}`,
        kind: 'study' as const,
        context: f ? `${a.passage} · ${f.label}` : a.passage,
        href: f ? `/study/${f.lessonN}#notebook` : `/study/notebook?s=${a.study_id}`,
        body: a.body,
        at: a.updated_at,
      };
    }),
  ]
    .filter((w) => w.body.trim() !== '')
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/** Folds accents and case, so "corazon" finds "corazón" and "MARK" finds "Mark". */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** The notebook filter on /you: a kind (or all) and words that must all appear, in the text or where it was written. */
export function filterWritings<T extends Pick<Writing, 'kind' | 'context' | 'body'>>(items: T[], query: string, kind: NoteKind | 'all' = 'all'): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return items.filter((w) => {
    if (kind !== 'all' && w.kind !== kind) return false;
    if (!words.length) return true;
    const hay = fold(`${w.context}\n${w.body}`);
    return words.every((x) => hay.includes(x));
  });
}

const EXPORT: Record<string, Record<Lang, string>> = {
  title: { en: 'My Encounter notes', es: 'Mis notas de Encounter', pt: 'Minhas notas do Encounter' },
  exported: { en: 'Exported', es: 'Exportado el', pt: 'Exportado em' },
  private: {
    en: 'Everything you wrote on Encounter, newest first. This file is yours: nobody else was sent a copy.',
    es: 'Todo lo que escribiste en Encounter, lo más reciente primero. Este archivo es tuyo: nadie más recibió una copia.',
    pt: 'Tudo o que você escreveu no Encounter, o mais recente primeiro. Este arquivo é seu: ninguém mais recebeu uma cópia.',
  },
  pageNotes: { en: 'Notes on pages', es: 'Notas en páginas', pt: 'Notas em páginas' },
  forum: { en: 'Group forum posts', es: 'Publicaciones en foros de grupo', pt: 'Publicações em fóruns de grupo' },
  posted: { en: 'Posted', es: 'Publicado el', pt: 'Publicado em' },
  leftGroup: { en: 'A group you’ve left', es: 'Un grupo del que saliste', pt: 'Um grupo de que você saiu' },
  studies: { en: 'Study notebook', es: 'Cuaderno de estudio', pt: 'Caderno de estudo' },
  edited: { en: 'Last edited', es: 'Última edición', pt: 'Última edição' },
  none: { en: 'Nothing written yet.', es: 'Todavía no has escrito nada.', pt: 'Você ainda não escreveu nada.' },
};

/**
 * Postgres's text form of a timestamptz ("2026-12-10 20:15:31.5+00") as a Date. JavaScript can't
 * read the space or the two-digit zone, so both are put in ISO form; a bare date is midnight UTC.
 */
export function pgDate(text: string): Date {
  const t = text.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return new Date(`${t}T00:00:00Z`);
  return new Date(t.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'));
}

const LOCALE = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' } as const;
const day = (iso: string, lang: Lang) => {
  const d = pgDate(iso);
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : d.toLocaleDateString(LOCALE[lang], { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
};

/**
 * A heading can't be broken by what someone typed: line breaks fold to spaces and a leading "#"
 * is escaped. Bodies go in as written (they are the person's own Markdown or plain text).
 */
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim().replace(/^#/, '\\#');

/** The whole export: a title, then page notes, then study answers grouped by passage. */
export function writingsToMarkdown(items: Writing[], opts: { lang: Lang; name: string; origin: string; now: Date; forum?: { title: string | null; body: string; group: string | null; at: string }[] }): string {
  const { lang, origin } = opts;
  const p = (k: keyof typeof EXPORT) => EXPORT[k][lang];
  const out: string[] = [`# ${p('title')}`, '', `${oneLine(opts.name)} · ${p('exported')} ${day(opts.now.toISOString(), lang)}`, '', `_${p('private')}_`, ''];
  const pages = items.filter((w) => w.kind === 'page');
  const study = items.filter((w) => w.kind === 'study');
  const forum = opts.forum ?? [];
  if (!items.length && !forum.length) out.push(p('none'), '');
  const entry = (w: Writing, heading: string) => {
    out.push(`### ${oneLine(heading)}`, '', `${p('edited')}: ${day(w.at, lang)} · ${origin}${w.href}`, '', w.body.trim(), '');
  };
  if (pages.length) {
    out.push(`## ${p('pageNotes')}`, '');
    for (const w of pages) entry(w, w.context);
  }
  if (study.length) {
    out.push(`## ${p('studies')}`, '');
    for (const w of study) entry(w, w.context);
  }
  // Their own posts only: never what anyone else wrote in the group.
  if (forum.length) {
    out.push(`## ${p('forum')}`, '');
    for (const f of forum) out.push(`### ${oneLine(f.title ?? f.group ?? p('leftGroup'))}`, '', `${p('posted')}: ${day(f.at, lang)} · ${oneLine(f.group ?? p('leftGroup'))}`, '', f.body.trim(), '');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

/** The download's file name: ascii only, dated, so a second export doesn't overwrite the first. */
export const exportFileName = (now: Date) => `encounter-notes-${now.toISOString().slice(0, 10)}.md`;
