import { getImageProps } from 'next/image';
import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { AUTHOR } from '@/components/author-note';
import { getRegister, reviewMonth, type L10n, type Review } from '@/lib/reviews';
import { lhref } from '@/lib/lang-url';
import { contentDate, DATE_COPY } from '@/lib/content-dates';

export const BYLINE_COPY = {
  by: { en: 'By', es: 'Por', pt: 'Por' },
  /** "Not yet reviewed by a scholar", without the sentence's full stop. */
  none: { en: 'Not yet reviewed by a scholar', es: 'Todavía no la ha revisado un especialista', pt: 'Ainda não foi revisada por um especialista' },
  reviewed: { en: 'Reviewed by', es: 'Revisada por', pt: 'Revisada por' },
  method: { en: 'How we label confidence', es: 'Cómo indicamos la certeza', pt: 'Como indicamos a certeza' },
} satisfies Record<string, L10n>;

/** The 28px portrait as a plain <img>, sized by the image optimizer (getImageProps runs on the server). */
const avatar = () => getImageProps({ src: AUTHOR.photo, alt: '', width: 28, height: 28 }).props;

/**
 * Who wrote the page and who has checked it, under the title (F201, F197): the author's name,
 * linked to who he is; the newest entry of the review ledger, or plainly that no scholar has
 * reviewed it (src/lib/reviews.ts, the same truth the ledger under the sources tells); and the
 * method. It claims nothing the ledger doesn't hold.
 */
/** A 44px tap area around a one-line text link (check:a11y): an absolutely positioned ::before. */
const TAP = "relative before:absolute before:inset-x-0 before:-inset-y-3.5 before:content-['']";

/**
 * `updated` (YYYY-MM-DD) adds a quiet "Updated Dec 10, 2026" to the line from the sm breakpoint up.
 * On a phone it stays out of the header (the first screen belongs to the passage, #98); the review
 * ledger at the foot of the page shows both dates there.
 */
export function Byline({ reviews, lang, updated, className = '' }: { reviews: Review[]; lang: Lang; updated?: string; className?: string }) {
  const latest = reviews[0];
  const person = latest && getRegister().people.find((p) => p.id === latest.who);
  return (
    <p className={`byline sans m-0 flex flex-wrap items-center gap-x-4 gap-y-2 text-small sm:gap-x-2.5 leading-snug text-[var(--ink-soft)] ${className}`} data-reviewed={latest ? 'yes' : 'no'}>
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
      {latest ? (
        <span>
          {pick(BYLINE_COPY.reviewed, lang)} {person?.name ?? latest.who}, <time dateTime={latest.date}>{reviewMonth(latest.date, lang)}</time>
        </span>
      ) : (
        <Link href={lhref(lang, '/about/reviewers')} className={`${TAP} text-inherit hover:text-[var(--accent-ink)]`}>{pick(BYLINE_COPY.none, lang)}</Link>
      )}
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

