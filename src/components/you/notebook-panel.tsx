'use client';

import Link from 'next/link';
import { useId, useMemo, useState } from 'react';
import { BookOpenText, PenLine, Search, X } from 'lucide-react';
import { filterWritings, type NoteKind } from '@/lib/you';

export interface PanelItem {
  key: string;
  kind: NoteKind;
  context: string;
  href: string;
  body: string;
  /** Already formatted for the reader's language ("Dec 10"). */
  date: string;
}

export interface PanelLabels {
  search: string;
  placeholder: string;
  all: string;
  pages: string;
  study: string;
  clear: string;
  showAll: string;
  showFewer: string;
  /** "{n} of {t}" */
  count: string;
  noMatch: string;
  kindPage: string;
  kindStudy: string;
}

const FIRST = 6;

/**
 * The notebook on /you: the most recent things they wrote, with a search box and a kind filter
 * (all, notes on pages, study answers). Filters in the browser over what the server sent, so
 * nothing they type here leaves the page. Each row links back to where it was written.
 */
export function NotebookPanel({ items, labels }: { items: PanelItem[]; labels: PanelLabels }) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<NoteKind | 'all'>('all');
  const [all, setAll] = useState(false);
  const id = useId();
  const hits = useMemo(() => filterWritings(items, q, kind), [items, q, kind]);
  const filtering = q.trim() !== '' || kind !== 'all';
  const shown = all || filtering ? hits : hits.slice(0, FIRST);
  const counts = { all: items.length, page: items.filter((i) => i.kind === 'page').length, study: items.filter((i) => i.kind === 'study').length };

  const chip = (k: NoteKind | 'all', label: string) => (
    <button
      key={k}
      type="button"
      aria-pressed={kind === k}
      onClick={() => setKind(k)}
      className={`you-chip sans inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-small font-medium sm:min-h-9 ${
        kind === k ? 'border-transparent bg-[var(--ink)] text-[var(--paper)]' : 'border-[var(--rule-strong)] text-[var(--ink-soft)] hover:text-[var(--ink)]'
      }`}
    >
      {label}
      <span className={`mono text-micro ${kind === k ? 'opacity-75' : 'text-[var(--faint)]'}`}>{counts[k]}</span>
    </button>
  );

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 sm:max-w-[320px] sm:flex-1" role="search">
          <label htmlFor={`${id}-q`} className="sr-only">{labels.search}</label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
          <input
            id={`${id}-q`}
            type="search"
            className="input !mt-0 !pl-10 !pr-10"
            placeholder={labels.placeholder}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoComplete="off"
            enterKeyHint="search"
          />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label={labels.clear} className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-[var(--faint)] hover:text-[var(--ink)]">
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={labels.search}>
          {chip('all', labels.all)}
          {chip('page', labels.pages)}
          {chip('study', labels.study)}
        </div>
      </div>

      <p className="sans mt-3 text-micro text-[var(--faint)]" aria-live="polite">
        {filtering ? labels.count.replace('{n}', String(hits.length)).replace('{t}', String(items.length)) : ''}
      </p>

      {shown.length ? (
        <ol className="m-0 mt-1 grid list-none gap-3 p-0 md:grid-cols-2" data-you-notes="">
          {shown.map((w) => (
            <li key={w.key} className="min-w-0">
              <Link href={w.href} className="you-note group flex h-full flex-col rounded-control p-4 text-[var(--ink)] sm:p-5">
                <span className="flex items-center gap-2">
                  <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${w.kind === 'study' ? 'bg-[var(--ok-soft)] text-[var(--ok)]' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`}>
                    {w.kind === 'study' ? <BookOpenText size={14} /> : <PenLine size={14} />}
                  </span>
                  <span className="sr-only">{w.kind === 'study' ? labels.kindStudy : labels.kindPage}: </span>
                  <span className="sans line-clamp-2 min-w-0 flex-1 text-micro font-semibold uppercase leading-snug tracking-[.08em] text-[var(--accent-ink)]">{w.context}</span>
                  <span className="mono shrink-0 self-start pt-0.5 text-micro text-[var(--faint)]">{w.date}</span>
                </span>
                <span className="mt-2.5 line-clamp-3 block whitespace-pre-line text-ui leading-relaxed text-[var(--ink-soft)] group-hover:text-[var(--ink)]">{w.body}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 border-y border-[var(--rule)] py-6 text-ui italic text-[var(--ink-soft)]">{labels.noMatch}</p>
      )}

      {!filtering && hits.length > FIRST && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="btn btn-ghost btn-sm mt-4">
          {all ? labels.showFewer : labels.showAll.replace('{n}', String(hits.length))}
        </button>
      )}
    </div>
  );
}
