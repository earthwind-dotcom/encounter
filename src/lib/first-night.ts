import 'server-only';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { readContentFile } from './frontmatter';
import { LeaderMeta } from './schemas';
import type { Lang } from './i18n';
import { smartQuotes as q } from './typography';
import { FIRST_NIGHT_TRACK, type FirstNightPart } from './first-night-copy';

/**
 * The leader pieces (content/leaders): <slug>.md in English, <slug>.<lang>.md once translated. An
 * untranslated piece shows in English with the usual notice. Frontmatter text gets smart quotes
 * here, as the body does when it renders. Only `track: first-night` exists so far.
 */
const DIR = path.join(process.cwd(), 'content', 'leaders');

export interface LeaderPiece {
  slug: string;
  track: string;
  part: FirstNightPart;
  order: number;
  minutes: number;
  title: string;
  /** One line for the path. */
  question: string;
  short: string;
  checklist: string[];
  tryIt: { title: string; body: string; href: string; link: string };
  from: { label: string; href: string }[];
  body: string;
  lang: Lang;
  translated: boolean;
  /** True when this is a translation and its English changed after it was stamped (F240). */
  stale: boolean;
}

/** Frontmatter is checked against LeaderMeta (src/lib/schemas.ts); a bad field fails the build. */
function read(file: string, slug: string, lang: Lang, translated: boolean): LeaderPiece {
  const { data, content, stale } = readContentFile(file, LeaderMeta);
  return {
    slug,
    track: data.track,
    part: data.part as FirstNightPart,
    order: data.order,
    minutes: data.minutes,
    title: q(data.title),
    question: q(data.question),
    short: q(data.short.trim()),
    checklist: data.checklist.map(q),
    tryIt: { title: q(data.try.title), body: q(data.try.body), href: data.try.href, link: data.try.link },
    from: data.from.map((f) => ({ label: q(f.label), href: f.href })),
    body: content.trim(),
    lang,
    translated,
    stale,
  };
}

const getLeaderPieces = cache((lang: Lang = 'en'): LeaderPiece[] => {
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

/** "Before your first night", in order. */
export const getFirstNight = (lang: Lang = 'en') => getLeaderPieces(lang).filter((p) => p.track === FIRST_NIGHT_TRACK);
