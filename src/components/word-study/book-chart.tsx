import { ChevronDown } from 'lucide-react';
import { bookName } from '@/lib/bible-books';
import type { Lang } from '@/lib/i18n';

export interface BookChartLabels {
  /** Heading and table caption: "Where it’s used". */
  title: string;
  /** "Verses in each book of the Bible, most first." */
  summary: string;
  book: string;
  verses: string;
  /** Template: "All {n} books, in Bible order". */
  all: string;
  /** "this book" */
  here: string;
}

/** How many books the short list shows before "All N books". */
const TOP = 6;

/**
 * Verses per book for one word, as a calm bar chart that is a real table underneath (F26): a
 * caption, a header row, one row per book with its count as text, the bar only decoration
 * (aria-hidden). The short list shows the books that use it most, plus the reader's book when there
 * is one; the full list, in Bible order, folds out. No hooks, so it renders on the server (word
 * family pages) and in the tap-a-word panel.
 */
export function BookChart({ rows, lang, here, labels, className = '' }: { rows: [string, number][]; lang: Lang; here?: string; labels: BookChartLabels; className?: string }) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map(([, n]) => n));
  const byCount = [...rows].sort((a, b) => b[1] - a[1]);
  const top = byCount.slice(0, TOP);
  const mine = here ? rows.find(([b]) => b === here) : undefined;
  if (mine && !top.some(([b]) => b === here)) top.push(mine);

  const table = (list: [string, number][], caption: string, hidden: boolean) => (
    <table className="book-chart">
      <caption className={hidden ? 'sr-only' : 'sans m-0 mb-2 text-left text-micro text-[var(--ink-soft)]'}>{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">{labels.book}</th>
          <th scope="col">{labels.verses}</th>
        </tr>
      </thead>
      <tbody>
        {list.map(([b, n]) => {
          const on = b === here;
          return (
            <tr key={b} className={on ? 'book-chart-here' : undefined}>
              <th scope="row" className="sans">
                {bookName(b, lang)}
                {on && <span className="book-chart-tag">{labels.here}</span>}
              </th>
              <td className="sans">
                <span className="book-chart-cell">
                  <span className="book-chart-track" aria-hidden="true">
                    <span className="book-chart-bar" style={{ width: `${Math.max(3, Math.round((n / max) * 100))}%` }} />
                  </span>
                  <span className="book-chart-n">{n.toLocaleString(lang)}</span>
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  return (
    <div className={`book-chart-wrap ${className}`}>
      {table(top, labels.summary, false)}
      {rows.length > top.length && (
        <details className="group mt-2">
          <summary className="sans flex min-h-10 cursor-pointer list-none items-center gap-2 text-small font-medium text-[var(--accent-ink)]">
            <ChevronDown size={15} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" /> {labels.all.replace('{n}', String(rows.length))}
          </summary>
          <div className="mt-2">{table(rows, labels.all.replace('{n}', String(rows.length)), true)}</div>
        </details>
      )}
    </div>
  );
}
