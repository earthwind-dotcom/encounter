import 'server-only';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import matter from 'gray-matter';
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
export interface FollowPiece {
  slug: string;
  order: number;
  kicker: string;
  title: string;
  short: string;
  prompt: FollowPrompt | null;
  body: string;
  lang: Lang;
  translated: boolean;
}

function read(file: string, slug: string, lang: Lang, translated: boolean): FollowPiece {
  const { data, content } = matter(readFileSync(file, 'utf8'));
  const p = data.prompt as Partial<FollowPrompt> | undefined;
  return {
    slug,
    order: Number(data.order ?? 99),
    kicker: String(data.kicker ?? ''),
    title: String(data.title),
    short: String(data.short ?? '').trim(),
    prompt: p?.label ? { label: String(p.label), hint: String(p.hint ?? ''), placeholder: String(p.placeholder ?? '') } : null,
    body: content.trim(),
    lang,
    translated,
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

/** The signed-in reader's private note under a fixed key, for a notebook field on these pages. */
export async function followNote(itemKey: string): Promise<{ userId: number | null; note: string }> {
  const user = await getCurrentUser();
  if (!user) return { userId: null, note: '' };
  const rows = await (await getDb()).query<{ body: string }>('SELECT body FROM notes WHERE user_id = $1 AND item_key = $2', [user.id, itemKey]);
  return { userId: user.id, note: rows[0]?.body ?? '' };
}
