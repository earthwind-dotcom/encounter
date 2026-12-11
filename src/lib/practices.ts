import 'server-only';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import matter from 'gray-matter';
import type { Lang } from './i18n';

/**
 * Practices: small things to try before believing anything, the "Try This" series from the
 * editorial backlog. Each card says what the practice is, why people do it, how, what usually
 * goes wrong, and ends on an open door. Drawn from the spiritual-formation, worship-design and
 * creative-arts courses Irwin took at Life Pacific (2017 to 2021), written fresh for Encounter.
 *
 * content/practices/<slug>.md, with <slug>.<lang>.md beside it once translated. Public: no
 * account needed to read; "I did it today" needs one and writes to practice_log as practice:<slug>.
 */
const DIR = path.join(process.cwd(), 'content', 'practices');

export const PRACTICE_KINDS = {
  words: { en: 'With words', es: 'Con palabras', pt: 'Com palavras' },
  body: { en: 'With your breath', es: 'Con la respiración', pt: 'Com a respiração' },
  quiet: { en: 'In quiet', es: 'En silencio', pt: 'Em silêncio' },
  rest: { en: 'By resting', es: 'Descansando', pt: 'Descansando' },
  hands: { en: 'With your hands', es: 'Con las manos', pt: 'Com as mãos' },
  people: { en: 'With someone', es: 'Con alguien', pt: 'Com alguém' },
  reading: { en: 'By reading', es: 'Leyendo', pt: 'Lendo' },
} as const;
export type PracticeKind = keyof typeof PRACTICE_KINDS;

/**
 * The five section headings. The files keep the English ones as structural keys (tests and the
 * card shape rely on them); a translated practice shows them in its own language. ES and PT
 * wording: decisions F71/F80. PT is held for a native reviewer.
 */
export const PRACTICE_HEADINGS: Record<string, Record<Exclude<Lang, 'en'>, string>> = {
  'What it is': { es: 'Qué es', pt: 'O que é' },
  'Why people do this': { es: 'Por qué se hace', pt: 'Por que as pessoas fazem isso' },
  'How to do it': { es: 'Cómo hacerlo', pt: 'Como fazer' },
  'If it goes badly': { es: 'Si sale mal', pt: 'Se der errado' },
  'Where this leaves you': { es: '¿Y ahora qué?', pt: 'Onde isso deixa você' },
};

/**
 * Headings only some practices have. "Your way through this" (critic panel F133): permission to
 * stop, adapt or skip, in the practices that use silence or the breath.
 */
export const OPTIONAL_PRACTICE_HEADINGS: Record<string, Record<Exclude<Lang, 'en'>, string>> = {
  'Your way through this': { es: 'A tu manera', pt: 'Do seu jeito' },
};

/** Swaps the English structural headings for the reader's language. English passes through. */
export function localizeHeadings(body: string, lang: Lang): string {
  if (lang === 'en') return body;
  return body.replace(/^## (.+?)\s*$/gm, (line, h: string) => {
    const t = PRACTICE_HEADINGS[h] ?? OPTIONAL_PRACTICE_HEADINGS[h];
    return t ? `## ${t[lang]}` : line;
  });
}

export interface Practice {
  slug: string;
  order: number;
  kind: PracticeKind;
  title: string;
  short: string;
  time: string;
  passage: string;
  sources: string[];
  related: { href: string; label: string }[];
  body: string;
  lang: Lang;
  translated: boolean;
}

export const practiceKey = (slug: string) => `practice:${slug}`;

function read(file: string, slug: string, lang: Lang, translated: boolean): Practice {
  const { data, content } = matter(readFileSync(file, 'utf8'));
  return {
    slug,
    order: Number(data.order ?? 99),
    kind: (data.kind in PRACTICE_KINDS ? data.kind : 'quiet') as PracticeKind,
    title: String(data.title),
    short: String(data.short ?? '').trim(),
    time: String(data.time ?? ''),
    passage: String(data.passage ?? ''),
    sources: (data.sources ?? []) as string[],
    related: (data.related ?? []) as { href: string; label: string }[],
    body: localizeHeadings(content.trim(), lang),
    lang,
    translated,
  };
}

/** Practices in the reader's language where a translation exists, English otherwise. */
export const getPractices = cache((lang: Lang = 'en'): Practice[] => {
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

export const getPractice = (slug: string, lang: Lang = 'en') => getPractices(lang).find((p) => p.slug === slug) ?? null;
