import 'server-only';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { readContentFile } from './frontmatter';
import { FollowMeta } from './schemas';
import type { Lang } from './i18n';
import { getDb } from './db';
import { getCurrentUser } from './session';

/**
 * The written pieces of "After the yes" (content/follow): the Threshold page, and any short piece
 * that sits beside it. Each has a title, a one-paragraph summary, Markdown with the five confidence
 * labels, and an optional private notebook prompt. <slug>.<lang>.md beside it once translated; an
 * untranslated piece shows in English with the usual notice.
 */
const DIR = path.join(process.cwd(), 'content', 'follow');

export interface FollowPrompt {
  label: string;
  hint: string;
  placeholder: string;
}
export interface FollowPractice {
  title: string;
  body: string;
}
/** The short new-follower track (F41 F35): the Creed, the Table, a healthy church, doubt after yes. */
export const FIRST_WEEKS = 'first-weeks';

export interface FollowPiece {
  slug: string;
  /** 'first-weeks' for the new-follower track; empty for a page that stands on its own (Threshold). */
  track: string;
  order: number;
  kicker: string;
  title: string;
  short: string;
  prompt: FollowPrompt | null;
  practice: FollowPractice | null;
  sources: string[];
  body: string;
  lang: Lang;
  translated: boolean;
  /** True when this is a translation and its English changed after it was stamped (F240). */
  stale: boolean;
  /** YYYY-MM-DD: when this file (in this language) first went up, and when its meaning last changed. */
  published: string;
  updated: string;
}

function read(file: string, slug: string, lang: Lang, translated: boolean): FollowPiece {
  const { data, content, stale } = readContentFile(file, FollowMeta);
  const p = data.prompt;
  const pr = data.practice;
  return {
    slug,
    track: String(data.track ?? ''),
    order: Number(data.order ?? 99),
    kicker: String(data.kicker ?? ''),
    title: String(data.title),
    short: String(data.short ?? '').trim(),
    prompt: p ? { label: p.label, hint: p.hint ?? '', placeholder: p.placeholder ?? '' } : null,
    practice: pr ? { title: pr.title, body: pr.body } : null,
    sources: (data.sources ?? []) as string[],
    body: content.trim(),
    lang,
    translated,
    stale,
    published: data.published,
    updated: data.updated,
  };
}

/** Every piece in the reader's language where a translation exists, English otherwise. */
export const getFollowPieces = cache((lang: Lang = 'en'): FollowPiece[] => {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((f) => /^[a-z0-9-]+\.md$/.test(f))
    .map((f) => {
      const slug = f.replace(/\.md$/, '');
      const localized = path.join(DIR, `${slug}.${lang}.md`);
      return lang !== 'en' && existsSync(localized) ? read(localized, slug, lang, true) : read(path.join(DIR, f), slug, 'en', lang === 'en');
    })
    .sort((a, b) => a.order - b.order);
});

export const getFollowPiece = (slug: string, lang: Lang = 'en') => getFollowPieces(lang).find((p) => p.slug === slug) ?? null;

/** The new-follower track, in order. */
export const getFirstWeeks = (lang: Lang = 'en') => getFollowPieces(lang).filter((p) => p.track === FIRST_WEEKS);
/** The private notebook key for a piece's prompt. */
export const pieceKey = (slug: string) => `follow:${slug}`;

/** The signed-in reader's private note under a fixed key, for a notebook field on these pages. */
export async function followNote(itemKey: string): Promise<{ userId: number | null; note: string }> {
  const user = await getCurrentUser();
  if (!user) return { userId: null, note: '' };
  const rows = await (await getDb()).query<{ body: string }>('SELECT body FROM notes WHERE user_id = $1 AND item_key = $2', [user.id, itemKey]);
  return { userId: user.id, note: rows[0]?.body ?? '' };
}
