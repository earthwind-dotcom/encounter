import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Lang } from './i18n';
import { parseContent, RegisterSchema } from './schemas';

/**
 * The review ledger (F237). A page records who checked it, in what role, when, and what they
 * looked at, in its frontmatter:
 *
 *   reviews:
 *     - { who: jdoe, role: sources, date: 2027-01-15, scope: "Every citation and date" }
 *
 * `who` is a person in content/reviewers.json, the public register at /about/reviewers, and
 * `role` is one of the register's roles that person holds. Tests refuse anything else, so a page
 * can't claim a review by someone who isn't named, or in a role they don't hold. Readers see the
 * ledger under the sources; a page with no entries says plainly that no scholar has reviewed it.
 * Only a person's review goes here: automated checks (tests, AI critique) are not reviews.
 */

export interface Review {
  who: string;
  role: string;
  /** YYYY-MM-DD. */
  date: string;
  /** What they checked, in the page's language ("Sources and dates", "The whole session"). */
  scope: string;
}

export type L10n = Record<Lang, string>;
export interface ReviewerRole { id: string; title: L10n; who: L10n; covers: L10n }
export interface Reviewer { id: string; name: string; roles: string[]; credentials?: Partial<L10n>; since?: string }
export interface Register { roles: ReviewerRole[]; people: Reviewer[] }

let cached: Register | null = null;
export function getRegister(): Register {
  if (!cached) cached = parseContent(RegisterSchema, JSON.parse(readFileSync(path.join(process.cwd(), 'content', 'reviewers.json'), 'utf8')), 'content/reviewers.json');
  return cached;
}

const asDate = (v: unknown): string => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ''));

/** The `reviews:` list from parsed frontmatter, newest first. YAML dates arrive as Date objects. */
export function parseReviews(v: unknown): Review[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
    .map((r) => ({ who: String(r.who ?? ''), role: String(r.role ?? ''), date: asDate(r.date), scope: String(r.scope ?? '').trim() }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Problems with a page's ledger, for the tests: unknown people or roles, bad or future dates, empty scope. */
export function ledgerProblems(reviews: Review[], today = new Date().toISOString().slice(0, 10)): string[] {
  const { roles, people } = getRegister();
  const out: string[] = [];
  for (const r of reviews) {
    const person = people.find((p) => p.id === r.who);
    if (!person) out.push(`"${r.who}" is not in content/reviewers.json`);
    if (!roles.some((x) => x.id === r.role)) out.push(`unknown role "${r.role}"`);
    else if (person && !person.roles.includes(r.role)) out.push(`${r.who} does not hold the role "${r.role}"`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date) || Number.isNaN(Date.parse(r.date))) out.push(`bad date "${r.date}"`);
    else if (r.date > today) out.push(`date ${r.date} is in the future`);
    if (!r.scope) out.push(`review by ${r.who} has no scope`);
  }
  return out;
}

/** "December 2026" in the reader's language. Reviews show the month: the day adds nothing. */
export function reviewMonth(date: string, lang: Lang): string {
  const d = new Date(`${date}T12:00:00Z`);
  return new Intl.DateTimeFormat(lang === 'pt' ? 'pt-BR' : lang === 'es' ? 'es-MX' : 'en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
}

export const REVIEW_COPY = {
  kicker: { en: 'Review', es: 'Revisión', pt: 'Revisão' },
  none: { en: 'Not yet reviewed by a scholar.', es: 'Todavía no la ha revisado un especialista.', pt: 'Ainda não foi revisada por um especialista.' },
  noneBody: {
    en: 'Every work cited here is a real, published book or article, listed in the site’s bibliography. No specialist has checked this page yet, and it will say so here when one has.',
    es: 'Cada obra citada aquí es un libro o artículo real y publicado, registrado en la bibliografía del sitio. Ningún especialista ha revisado esta página todavía, y aquí lo dirá cuando alguien lo haga.',
    pt: 'Cada obra citada aqui é um livro ou artigo real e publicado, registrado na bibliografia do site. Nenhum especialista revisou esta página ainda, e isso vai aparecer aqui quando alguém revisar.',
  },
  reviewed: { en: 'Reviewed', es: 'Revisada', pt: 'Revisada' },
  how: { en: 'Who reviews, and what each review covers', es: 'Quién revisa y qué cubre cada revisión', pt: 'Quem revisa e o que cada revisão cobre' },
} satisfies Record<string, L10n>;

export const REGISTER_COPY = {
  rolesHeading: { en: 'The kinds of review', es: 'Los tipos de revisión', pt: 'Os tipos de revisão' },
  whoLabel: { en: 'Who', es: 'Quién', pt: 'Quem' },
  coversLabel: { en: 'What it covers', es: 'Qué cubre', pt: 'O que cobre' },
  peopleHeading: { en: 'Reviewers', es: 'Revisores', pt: 'Revisores' },
  peopleEmpty: {
    en: 'Nobody is named yet. Until someone is, every page says “Not yet reviewed by a scholar”, and that is the truth.',
    es: 'Todavía no hay nadie nombrado. Hasta que lo haya, cada página dice “Todavía no la ha revisado un especialista”, y es la verdad.',
    pt: 'Ainda não há ninguém nomeado. Até haver, cada página diz “Ainda não foi revisada por um especialista”, e é a verdade.',
  },
  since: { en: 'Reviewing since', es: 'Revisa desde', pt: 'Revisa desde' },
} satisfies Record<string, L10n>;
