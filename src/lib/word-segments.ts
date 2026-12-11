/**
 * Pure helpers for the word study, safe on server and client. A verse's words carry English spans
 * (start/end offsets into the verse text); several Hebrew or Greek words can share one span
 * ("ahead of You" renders πρὸ σου προσώπου). `segmentVerse` cuts the text into plain runs and
 * tappable runs, each tappable run listing the indexes of the words behind it.
 */

export interface Segment {
  text: string;
  /** Indexes into the verse's word list; empty for plain text between words. */
  words: number[];
}

export function segmentVerse(text: string, spans: { start: number; end: number }[]): Segment[] {
  const bySpan = new Map<string, { start: number; end: number; words: number[] }>();
  spans.forEach((s, i) => {
    if (s.start < 0 || s.end <= s.start || s.end > text.length) return;
    const key = `${s.start}:${s.end}`;
    const hit = bySpan.get(key);
    if (hit) hit.words.push(i);
    else bySpan.set(key, { start: s.start, end: s.end, words: [i] });
  });
  const runs = [...bySpan.values()].sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let at = 0;
  for (const r of runs) {
    if (r.start < at) continue; // overlapping spans never happen in the data; skip rather than garble
    if (r.start > at) out.push({ text: text.slice(at, r.start), words: [] });
    out.push({ text: text.slice(r.start, r.end), words: r.words });
    at = r.end;
  }
  if (at < text.length) out.push({ text: text.slice(at), words: [] });
  return out;
}

/** "G2316" / "H7225" → its language and number, or null. */
export function parseStrong(id: string): { lang: 'greek' | 'hebrew'; n: number } | null {
  const m = /^([GH])0*(\d{1,5})$/i.exec(id.trim());
  if (!m || +m[2] === 0) return null;
  return { lang: m[1].toUpperCase() === 'G' ? 'greek' : 'hebrew', n: +m[2] };
}

/**
 * STEPBible glosses for a word with several senses repeat a head: "to release: leave",
 * "to release: forgive". Folds them into "to release (leave, forgive)". A bare head ("son" beside
 * "son: child") adds nothing and folds in too. Glosses with different heads are joined with "; ".
 */
export function formatGloss(gloss: string, senses: string[] = []): string {
  const groups = new Map<string, string[]>();
  for (const g of [gloss, ...senses].filter(Boolean)) {
    const i = g.indexOf(':');
    const [head, sub] = i < 0 ? [g.trim(), ''] : [g.slice(0, i).trim(), g.slice(i + 1).trim()];
    const subs = groups.get(head) ?? [];
    if (sub && !subs.includes(sub)) subs.push(sub);
    groups.set(head, subs);
  }
  return [...groups].map(([head, subs]) => (subs.length ? `${head} (${subs.join(', ')})` : head)).join('; ');
}

/**
 * Language and direction attributes for a Hebrew, Aramaic or Greek word: `he` with `dir="rtl"`, or
 * `grc` (ancient Greek, not Modern Greek `el`, so screen readers and hyphenation get it right).
 */
export function origAttrs(lang: 'hebrew' | 'greek' | boolean): { lang: 'he' | 'grc'; dir: 'rtl' | 'ltr' } {
  return lang === 'hebrew' || lang === true ? { lang: 'he', dir: 'rtl' } : { lang: 'grc', dir: 'ltr' };
}
