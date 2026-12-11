import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { annotateStanding } from '@/lib/annotate';
import { getLibrary, orderCrossLinks, plainReflectionLabels, tagLegacyBadges, type LibrarySection } from '@/lib/content';

/**
 * F242: content/library.json became one file per article (content/library/<section>/<slug>.html).
 * While the old JSON is still in the tree, this proves the new loader gives exactly what the old
 * one gave: same sections in the same order, same notes, same articles, same HTML after the same
 * processing, same search text.
 */
const ROOT = path.resolve(__dirname, '..');
const OLD = path.join(ROOT, 'content', 'library.json');

function oldLibrary(): Record<string, LibrarySection> {
  const lib: Record<string, LibrarySection> = JSON.parse(readFileSync(OLD, 'utf8'));
  for (const [key, section] of Object.entries(lib)) {
    for (const a of section.articles) {
      a.html = annotateStanding(orderCrossLinks(tagLegacyBadges(a.html)));
      if (key === 'reflections') {
        a.html = plainReflectionLabels(a.html);
        a.text = plainReflectionLabels(a.text);
      }
    }
  }
  return lib;
}

describe.runIf(existsSync(OLD))('the per-article Library matches library.json', () => {
  const before = oldLibrary();
  const after = getLibrary();
  it('has the same sections, in order, with the same notes', () => {
    expect(Object.keys(after)).toEqual(Object.keys(before));
    for (const k of Object.keys(before)) expect(after[k].note, k).toEqual(before[k].note);
  });
  it('has the same articles, in order, with the same fields and HTML', () => {
    for (const k of Object.keys(before)) {
      expect(after[k].articles.map((a) => a.slug), k).toEqual(before[k].articles.map((a) => a.slug));
      after[k].articles.forEach((a, i) => {
        const b = before[k].articles[i];
        expect({ ...a, text: '' }, a.id).toEqual({ ...b, text: '' });
      });
    }
  });
  it('derives the same search text, except one stale character the old file kept', () => {
    for (const k of Object.keys(before)) {
      after[k].articles.forEach((a, i) => {
        const b = before[k].articles[i];
        // praus: the HTML's mis-encoded &#8737; was fixed to ΰ; the stored text never was.
        expect(a.text, a.id).toBe(a.slug === 'praus' ? b.text.replace('πρα∡ς', 'πραΰς') : b.text);
      });
    }
  });
});
