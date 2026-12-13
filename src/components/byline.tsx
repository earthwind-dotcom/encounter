import { getImageProps } from 'next/image';
import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { AUTHOR } from '@/components/author-note';
import { lhref } from '@/lib/lang-url';
import { contentDate, DATE_COPY } from '@/lib/content-dates';

type L10n = Record<Lang, string>;

export const BYLINE_COPY = {
  by: { en: 'By', es: 'Por', pt: 'Por' },
  method: { en: 'How we label confidence', es: 'Cómo indicamos la certeza', pt: 'Como indicamos a certeza' },
} satisfies Record<string, L10n>;

/** The 28px portrait as a plain <img>, sized by the image optimizer (getImageProps runs on the server). */
const avatar = () => getImageProps({ src: AUTHOR.photo, alt: '', width: 28, height: 28 }).props;

/** Who wrote the page, under the title (F201, F197): the author's name, linked to who he is, and the method. */
/** A 44px tap area around a one-line text link (check:a11y): an absolutely positioned ::before. */
const TAP = "relative before:absolute before:inset-x-0 before:-inset-y-3.5 before:content-['']";

/**
 * `updated` (YYYY-MM-DD) adds a quiet "Updated Dec 10, 2026" to the line from the sm breakpoint up.
 * On a phone it stays out of the header (the first screen belongs to the passage, #98); the
 * page's foot (src/components/page-dates.tsx) shows both dates there.
 */
export function Byline({ lang, updated, className = '' }: { lang: Lang; updated?: string; className?: string }) {
  return (
    <p className={`byline sans m-0 flex flex-wrap items-center gap-x-4 gap-y-2 text-small sm:gap-x-2.5 leading-snug text-[var(--ink-soft)] ${className}`}>
      <span className="inline-flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img {...avatar()} className="block h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-[var(--rule-strong)]" style={{ objectPosition: '50% 28%' }} />
        <span>
          {pick(BYLINE_COPY.by, lang)}{' '}
          <Link href={lhref(lang, '/about/what')} rel="author" className={`${TAP} font-medium text-[var(--ink)] hover:text-[var(--accent-ink)]`}>{AUTHOR.name}</Link>
        </span>
      </span>
      {/* On a phone the items wrap: the dots only separate them on one line. */}
      <span aria-hidden="true" className="hidden text-[var(--rule-strong)] sm:inline">·</span>
      <Link href={lhref(lang, '/about/method')} className={`${TAP} text-[var(--accent-ink)] hover:text-[var(--ink)]`}>{pick(BYLINE_COPY.method, lang)}</Link>
      {/* An icon instead of a separator dot, so a wrap never leaves a dot hanging at the end of a line. */}
      {updated && (
        <span className="byline-updated hidden items-center gap-1.5 text-[var(--faint)] sm:inline-flex" data-updated={updated}>
          <CalendarClock size={13} aria-hidden="true" className="shrink-0" />
          <span>
            {pick(DATE_COPY.updated, lang)} <time dateTime={updated}>{contentDate(updated, lang, 'short')}</time>
          </span>
        </span>
      )}
    </p>
  );
}

