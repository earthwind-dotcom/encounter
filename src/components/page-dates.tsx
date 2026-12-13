import { pick, type Lang } from '@/lib/i18n';
import { contentDate, DATE_COPY } from '@/lib/content-dates';

/** The page's own dates at its foot: "Published September 28, 2026 · Updated December 10, 2026" (one date when they're the same day). */
export function PageDates({ published, updated, lang, className = '' }: { published?: string; updated?: string; lang: Lang; className?: string }) {
  if (!published && !updated) return null;
  const parts: [keyof typeof DATE_COPY, string][] = [];
  if (published) parts.push(['published', published]);
  if (updated && updated !== published) parts.push(['updated', updated]);
  return (
    <p className={`page-dates sans m-0 text-small text-[var(--faint)] ${className}`}>
      {parts.map(([k, d], i) => (
        <span key={k} className="block sm:inline">
          {i > 0 && <span aria-hidden="true" className="hidden sm:inline"> · </span>}
          {pick(DATE_COPY[k], lang)} <time dateTime={d}>{contentDate(d, lang)}</time>
        </span>
      ))}
    </p>
  );
}
