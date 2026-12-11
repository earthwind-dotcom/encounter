import type { Lang } from './i18n';

/**
 * A page's own dates, as readers see them (F201). Every content file records `published` and
 * `updated` (YYYY-MM-DD) in its frontmatter (src/lib/schemas.ts DATES); a translation's dates are
 * its own file's. Writers bump `updated` when they change what a page says, not for a typo
 * (CONTRIBUTING.md), so "Updated" means the meaning moved.
 *
 * Pure: no server-only, so the byline, the review ledger and the tests share it.
 */

export const DATE_COPY = {
  published: { en: 'Published', es: 'Publicada', pt: 'Publicada' },
  updated: { en: 'Updated', es: 'Actualizada', pt: 'Atualizada' },
} satisfies Record<string, Record<Lang, string>>;

const LOCALE: Record<Lang, string> = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' };

/**
 * A YYYY-MM-DD date in the reader's language. `short` for the byline ("Dec 10, 2026",
 * "10 dic 2026", "10 de dez. de 2026"), `long` at the foot ("December 10, 2026",
 * "10 de diciembre de 2026", "10 de dezembro de 2026"). Read at noon UTC so no time zone moves the day.
 */
export function contentDate(date: string, lang: Lang, style: 'short' | 'long' = 'long'): string {
  const d = new Date(`${date}T12:00:00Z`);
  return new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: style === 'short' ? 'medium' : 'long', timeZone: 'UTC' }).format(d).replace(/\.(?= \d{4}$)/, '');
}

/** Sets `published` and `updated` in the frontmatter, text only: nothing else in the file moves. */
export function withDates(raw: string, published: string, updated: string): string {
  const nl = raw.includes('\r\n') ? '\r\n' : '\n';
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
  if (!m) throw new Error('no frontmatter');
  const lines = m[1].split(/\r?\n/).filter((l) => !/^(published|updated):/.test(l));
  // Before source_hash when there is one, so the translation stamp stays last.
  const at = lines.findIndex((l) => /^source_hash:/.test(l));
  lines.splice(at < 0 ? lines.length : at, 0, `published: ${published}`, `updated: ${updated}`);
  return `---${nl}${lines.join(nl)}${nl}---${m[2]}${raw.slice(m[0].length)}`;
}
