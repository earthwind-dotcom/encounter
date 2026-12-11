import Link from 'next/link';
import { ArrowRight, CircleDashed, ShieldCheck } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { getRegister, REVIEW_COPY as C, reviewMonth, type Review } from '@/lib/reviews';
import { lhref } from '@/lib/lang-url';
import { contentDate, DATE_COPY } from '@/lib/content-dates';

/**
 * The quiet "Review" line under a page's sources (F237): who checked what, and when. With no
 * entries it says, honestly, that no scholar has reviewed the page yet. See src/lib/reviews.ts.
 */
/** The page's own dates under the ledger: "Published September 28, 2026 · Updated December 10, 2026" (one date when they're the same day). */
function PageDates({ published, updated, lang }: { published?: string; updated?: string; lang: Lang }) {
  if (!published && !updated) return null;
  const parts: [keyof typeof DATE_COPY, string][] = [];
  if (published) parts.push(['published', published]);
  if (updated && updated !== published) parts.push(['updated', updated]);
  return (
    <p className="review-ledger-dates m-0 mt-2 text-[var(--faint)]">
      {parts.map(([k, d], i) => (
        <span key={k} className="block sm:inline">
          {i > 0 && <span aria-hidden="true" className="hidden sm:inline"> · </span>}
          {pick(DATE_COPY[k], lang)} <time dateTime={d}>{contentDate(d, lang)}</time>
        </span>
      ))}
    </p>
  );
}

export function ReviewLedger({ reviews, lang, textLang = lang, published, updated, className = '' }: { reviews: Review[]; lang: Lang; textLang?: Lang; published?: string; updated?: string; className?: string }) {
  const { roles, people } = getRegister();
  const done = reviews.length > 0;
  const Icon = done ? ShieldCheck : CircleDashed;
  return (
    <aside className={`review-ledger ${className}`} aria-labelledby="review-ledger-h" data-reviewed={done ? 'yes' : 'no'}>
      <span className="review-ledger-icon" aria-hidden="true"><Icon size={16} /></span>
      <div className="min-w-0">
        <h2 id="review-ledger-h" className="margin-kicker !mb-1">{pick(C.kicker, lang)}</h2>
        {done ? (
          <ul className="review-ledger-list">
            {reviews.map((r, i) => {
              const person = people.find((p) => p.id === r.who);
              const role = roles.find((x) => x.id === r.role);
              return (
                <li key={i}>
                  <span className="font-medium text-[var(--ink)]">{role ? pick(role.title, lang) : r.role}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{person?.name ?? r.who}</span>
                  <span aria-hidden="true"> · </span>
                  <time dateTime={r.date}>{reviewMonth(r.date, lang)}</time>
                  <span className="block text-[var(--faint)]" lang={textLang}>{r.scope}</span>
                </li>
              );
            })}
          </ul>
        ) : (
          <>
            <p className="m-0 font-medium text-[var(--ink)]">{pick(C.none, lang)}</p>
            <p className="m-0 mt-1">{pick(C.noneBody, lang)}</p>
          </>
        )}
        <PageDates published={published} updated={updated} lang={lang} />
        <Link href={lhref(lang, '/about/reviewers')} className="review-ledger-link group">
          {pick(C.how, lang)}
          <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </aside>
  );
}
