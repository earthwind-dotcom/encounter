import type { LessonBlock } from './lesson-blocks';
import type { TocItem } from './toc';
import type { ReaderEntry } from '@/components/lms/types';

/**
 * The lesson reader's rail (L4), in page order: the text, the guide's steps (with the "Behind this"
 * boxes that sit inside each one listed under it), then whatever the page adds after the guide
 * (a place to write, the practice, the questions it raises) and the end. Pure, so the session and
 * lesson pages and the tests share it. `behindIds` are the ids the page gives the boxes, in order.
 */
export function readerEntries({
  read,
  toc,
  blocks,
  after = [],
  end,
}: {
  read?: { id: string; text: string };
  toc: TocItem[];
  /** The guide cut into runs around its boxes (lib/lesson-blocks); omit for a guide with none. */
  blocks?: LessonBlock[];
  after?: { id: string; text: string; kind: ReaderEntry['kind'] }[];
  end: { id: string; text: string };
}): ReaderEntry[] {
  const steps: ReaderEntry[] = toc.map((t, i) => ({ id: t.id, text: t.text, kind: 'step', step: i }));
  const byId = new Map(steps.map((s) => [s.id, s]));
  let last: ReaderEntry | undefined;
  let k = 0;
  for (const b of blocks ?? []) {
    if (b.kind === 'html') {
      for (const m of b.html.matchAll(/<h2[^>]*\bid="([^"]+)"/g)) last = byId.get(m[1]) ?? last;
    } else if (b.kind === 'behind') {
      const sub = { id: behindId(k++), text: b.title };
      const owner = last ?? steps[0];
      if (owner) (owner.subs ??= []).push(sub);
    }
  }
  return [
    ...(read ? [{ ...read, kind: 'read' as const }] : []),
    ...steps,
    ...after.map((a) => ({ ...a })),
    { ...end, kind: 'end' as const },
  ];
}

/** The id of the k-th "Behind this" box on a page (0-based). */
export const behindId = (k: number) => `behind-${k + 1}`;
