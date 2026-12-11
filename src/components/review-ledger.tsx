import Link from 'next/link';
import { ArrowRight, CircleDashed, ShieldCheck } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { getRegister, REVIEW_COPY as C, reviewMonth, type Review } from '@/lib/reviews';
import { lhref } from '@/lib/lang-url';

/**
 * The quiet "Review" line under a page's sources (F237): who checked what, and when. With no
 * entries it says, honestly, that no scholar has reviewed the page yet. See src/lib/reviews.ts.
 */
export function ReviewLedger({ reviews, lang, textLang = lang, className = '' }: { reviews: Review[]; lang: Lang; textLang?: Lang; className?: string }) {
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
        <Link href={lhref(lang, '/about/reviewers')} className="review-ledger-link group">
          {pick(C.how, lang)}
          <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </aside>
  );
}
