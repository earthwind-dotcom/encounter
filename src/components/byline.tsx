import Image from 'next/image';
import Link from 'next/link';
import { pick, type Lang } from '@/lib/i18n';
import { AUTHOR } from '@/components/author-note';
import { getRegister, reviewMonth, type L10n, type Review } from '@/lib/reviews';

export const BYLINE_COPY = {
  by: { en: 'By', es: 'Por', pt: 'Por' },
  /** "Not yet reviewed by a scholar", without the sentence's full stop. */
  none: { en: 'Not yet reviewed by a scholar', es: 'Todavía no la ha revisado un especialista', pt: 'Ainda não foi revisada por um especialista' },
  reviewed: { en: 'Reviewed by', es: 'Revisada por', pt: 'Revisada por' },
  method: { en: 'How we label confidence', es: 'Cómo indicamos la certeza', pt: 'Como indicamos a certeza' },
} satisfies Record<string, L10n>;

/**
 * Who wrote the page and who has checked it, under the title (F201, F197): the author's name,
 * linked to who he is; the newest entry of the review ledger, or plainly that no scholar has
 * reviewed it (src/lib/reviews.ts, the same truth the ledger under the sources tells); and the
 * method. It claims nothing the ledger doesn't hold.
 */
export function Byline({ reviews, lang, className = '' }: { reviews: Review[]; lang: Lang; className?: string }) {
  const latest = reviews[0];
  const person = latest && getRegister().people.find((p) => p.id === latest.who);
  return (
    <p className={`byline sans m-0 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-small leading-snug text-[var(--ink-soft)] ${className}`} data-reviewed={latest ? 'yes' : 'no'}>
      <span className="inline-flex items-center gap-2">
        <span className="relative block h-7 w-7 shrink-0 overflow-hidden rounded-full ring-1 ring-[var(--rule-strong)]">
          <Image src={AUTHOR.photo} alt="" fill sizes="28px" className="object-cover" style={{ objectPosition: '50% 28%' }} />
        </span>
        <span>
          {pick(BYLINE_COPY.by, lang)}{' '}
          <Link href="/about/what" rel="author" className="font-medium text-[var(--ink)] hover:text-[var(--accent-ink)]">{AUTHOR.name}</Link>
        </span>
      </span>
      <span aria-hidden="true" className="text-[var(--rule-strong)]">·</span>
      {latest ? (
        <span>
          {pick(BYLINE_COPY.reviewed, lang)} {person?.name ?? latest.who}, <time dateTime={latest.date}>{reviewMonth(latest.date, lang)}</time>
        </span>
      ) : (
        <Link href="/about/reviewers" className="text-inherit hover:text-[var(--accent-ink)]">{pick(BYLINE_COPY.none, lang)}</Link>
      )}
      <span aria-hidden="true" className="text-[var(--rule-strong)]">·</span>
      <Link href="/about/method" className="text-[var(--accent-ink)] hover:text-[var(--ink)]">{pick(BYLINE_COPY.method, lang)}</Link>
    </p>
  );
}

