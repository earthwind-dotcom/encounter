'use client';

import { useEffect, useRef, useState } from 'react';
import { BookmarkCheck, Search, SearchX, X } from 'lucide-react';
import { fill, fromSearch, isFiltering, keeps, toSearch, type FilterState } from '@/lib/index-filter';
import { useLhref } from '@/components/lang-context';

export interface CatalogLabels {
  /** Visually hidden label for the search field, e.g. "Search within Hard Questions". */
  search: string;
  placeholder: string;
  clearSearch: string;
  themes: string;
  all: string;
  /** "Showing {n} of {total} questions" */
  showing: string;
  /** "All {total} questions" */
  showingAll: string;
  searching: string;
  emptyTitle: string;
  /** With {q} when a search is on. */
  emptySearchTitle: string;
  emptyBody: string;
  clearAll: string;
  searchEverywhere: string;
  searchFailed: string;
}

/**
 * The filter row of an index page: theme chips, an optional "for my session" toggle and a
 * search-within that asks the same index as ⌘K (/api/search with a scope). The list itself is
 * server-rendered; each entry carries data-item / data-href / data-group / data-mine and this only
 * hides what doesn't match. With JavaScript off everything stays visible and the search box falls
 * back to the full search page.
 *
 * Inside the list: [data-section] wrappers hide when none of their items show, and [data-feature]
 * blocks (the featured picks, which repeat entries) step aside while any filter is on.
 */
export function CatalogFilter({
  scope,
  groups,
  mine,
  total,
  labels,
  children,
}: {
  scope: '/questions/' | '/library/' | '/practices/';
  groups: { id: string; label: string; count: number }[];
  /** The "for my session" toggle, only for a signed-in member with a current session that has items here. */
  mine?: { label: string; count: number } | null;
  total: number;
  labels: CatalogLabels;
  children: React.ReactNode;
}) {
  const lh = useLhref();
  const [group, setGroup] = useState<string | null>(null);
  const [mineOn, setMineOn] = useState(false);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ term: string; hrefs: Set<string> } | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(total);
  const list = useRef<HTMLDivElement>(null);
  const ready = useRef(false);

  // Start from the address, so a filtered view can be shared or come back to.
  useEffect(() => {
    const f = fromSearch(window.location.search, groups.map((g) => g.id));
    const id = setTimeout(() => {
      setGroup(f.group);
      setMineOn(f.mine && !!mine);
      setQ(f.q);
      ready.current = true;
    }, 0);
    return () => clearTimeout(id);
    // Only once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const term = q.trim();
  const searching = term.length >= 2;

  // Search within: the same index as ⌘K, scoped to this page. Debounced; a stale answer never wins.
  useEffect(() => {
    if (!searching) return;
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?scope=${encodeURIComponent(scope)}&q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { hits: { href: string }[] };
        setFound({ term, hrefs: new Set(data.hits.map((h) => h.href)) });
        setFailed(false);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setFailed(true);
      }
    }, 180);
    return () => {
      clearTimeout(id);
      ctrl.abort();
    };
  }, [term, searching, scope]);

  const hits = searching && found ? found.hrefs : null;
  const pending = searching && found?.term !== term && !failed;
  const state: FilterState = { group, mine: mineOn, hits };
  const filtering = isFiltering(state);
  const hitsKey = hits ? [...hits].join('|') : '';

  // Apply the filter to the server-rendered list.
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const s: FilterState = { group, mine: mineOn, hits };
    let n = 0;
    root.querySelectorAll<HTMLElement>('[data-item]').forEach((el) => {
      const keep = keeps({ href: el.dataset.href ?? '', group: el.dataset.group ?? '', mine: el.dataset.mine === '1' }, s);
      el.hidden = !keep;
      if (keep) n++;
    });
    root.querySelectorAll<HTMLElement>('[data-section]').forEach((sec) => {
      sec.hidden = !sec.querySelector('[data-item]:not([hidden])');
    });
    root.querySelectorAll<HTMLElement>('[data-feature]').forEach((el) => {
      el.hidden = isFiltering(s);
    });
    const id = setTimeout(() => setShown(n), 0);
    if (ready.current) {
      const next = toSearch(window.location.search, { group, mine: mineOn, q });
      if (next !== window.location.search) window.history.replaceState(window.history.state, '', `${window.location.pathname}${next}${window.location.hash}`);
    }
    return () => clearTimeout(id);
    // hitsKey stands in for the hits set.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group, mineOn, hitsKey, q]);

  const clearAll = () => {
    setGroup(null);
    setMineOn(false);
    setQ('');
    setFound(null);
  };

  const chip = (id: string | null, label: string, count: number) => (
    <button
      key={id ?? 'all'}
      type="button"
      aria-pressed={group === id}
      onClick={() => setGroup(id)}
      className="catalog-chip"
      data-on={group === id ? '' : undefined}
    >
      {label}
      <span className="catalog-chip-n">{count}</span>
    </button>
  );

  const status = pending ? labels.searching : filtering ? fill(labels.showing, { n: shown, total }) : fill(labels.showingAll, { total });

  return (
    <>
      <div className="catalog-bar no-print" data-catalog-bar="">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          <form
            role="search"
            action={lh('/search')}
            className="catalog-search"
            onSubmit={(e) => {
              e.preventDefault();
              (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.blur();
            }}
          >
            <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--faint)]" />
            <label className="sr-only" htmlFor={`catalog-q-${scope.replace(/\//g, '')}`}>{labels.search}</label>
            <input
              id={`catalog-q-${scope.replace(/\//g, '')}`}
              name="q"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={labels.placeholder}
              autoComplete="off"
              enterKeyHint="search"
              className="catalog-input"
            />
            {q && (
              <button type="button" onClick={() => setQ('')} className="catalog-clear" aria-label={labels.clearSearch}>
                <X size={15} aria-hidden="true" />
              </button>
            )}
          </form>
          {mine && (
            <button type="button" aria-pressed={mineOn} onClick={() => setMineOn((v) => !v)} className="catalog-chip catalog-mine" data-on={mineOn ? '' : undefined}>
              <BookmarkCheck size={15} aria-hidden="true" />
              {mine.label}
              <span className="catalog-chip-n">{mine.count}</span>
            </button>
          )}
          <p className="sans m-0 ml-auto text-small text-[var(--faint)]" role="status" aria-live="polite">
            {status}
          </p>
        </div>
        <div className="catalog-chips scrollbar-none" role="group" aria-label={labels.themes}>
          {chip(null, labels.all, total)}
          {groups.map((g) => chip(g.id, g.label, g.count))}
        </div>
      </div>

      {failed && searching && <p className="sans mt-4 text-small text-[var(--danger)]">{labels.searchFailed}</p>}

      <div ref={list}>{children}</div>

      {filtering && !pending && shown === 0 && (
        <div className="catalog-empty paper mt-8 flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:p-8" data-catalog-empty="">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]">
            <SearchX size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-body font-medium leading-snug">{hits ? fill(labels.emptySearchTitle, { q: term }) : labels.emptyTitle}</p>
            <p className="sans mt-1 text-small text-[var(--ink-soft)]">{labels.emptyBody}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm" onClick={clearAll}>{labels.clearAll}</button>
            {hits && (
              <a href={lh(`/search?q=${encodeURIComponent(term)}`)} className="btn btn-sm btn-ghost">{labels.searchEverywhere}</a>
            )}
          </div>
        </div>
      )}
    </>
  );
}
