/**
 * The filter row on the index pages (/questions, /library, /practices): a theme chip, a "for my
 * session" toggle and a search-within. Pure and client-safe, so the rules are tested once and the
 * component only applies them to the server-rendered list.
 */
export interface FilterState {
  /** The theme chip that is on, or null for All. */
  group: string | null;
  /** "For my session": only items linked to the member's current course session. */
  mine: boolean;
  /** Hrefs the search-within found, or null when nothing has been searched. */
  hits: ReadonlySet<string> | null;
}

export interface FilterItem {
  href: string;
  group: string;
  mine: boolean;
}

export const NO_FILTER: FilterState = { group: null, mine: false, hits: null };

export const isFiltering = (s: FilterState) => s.group !== null || s.mine || s.hits !== null;

/** Whether one item shows: every active filter must keep it. */
export function keeps(item: FilterItem, s: FilterState): boolean {
  if (s.group !== null && item.group !== s.group) return false;
  if (s.mine && !item.mine) return false;
  if (s.hits !== null && !s.hits.has(item.href)) return false;
  return true;
}

/** Hrefs that show, in page order. */
export const visible = (items: FilterItem[], s: FilterState) => items.filter((i) => keeps(i, s)).map((i) => i.href);

/** Read the filter from the address (?theme=history&mine=1&q=paul), keeping only known themes. */
export function fromSearch(search: string, groups: string[]): { group: string | null; mine: boolean; q: string } {
  const p = new URLSearchParams(search);
  const theme = p.get('theme');
  return { group: theme && groups.includes(theme) ? theme : null, mine: p.get('mine') === '1', q: (p.get('q') ?? '').slice(0, 120) };
}

/** The same filter written back into a query string ('' when nothing is on). */
export function toSearch(base: string, f: { group: string | null; mine: boolean; q: string }): string {
  const p = new URLSearchParams(base);
  for (const k of ['theme', 'mine', 'q']) p.delete(k);
  if (f.group) p.set('theme', f.group);
  if (f.mine) p.set('mine', '1');
  if (f.q.trim()) p.set('q', f.q.trim());
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** Fill {n}, {total} and {q} in a translated template. */
export const fill = (tpl: string, vars: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
