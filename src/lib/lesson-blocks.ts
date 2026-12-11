/**
 * Blocks a session guide can place in its running text, written as fenced directives so the
 * Markdown still reads plainly in an editor:
 *
 *   :::behind Sacrifice in its own world | Exodus 12:13; Leviticus 16:20–22
 *   A short paragraph on why these texts matter here. [consensus]
 *   :::
 *
 *   :::timeline
 *
 * `expandDirectives` turns them into placeholder HTML while the Markdown is rendered (so a page
 * that doesn't know about them still shows the paragraph), and `splitLessonBlocks` cuts the
 * rendered HTML at the placeholders so the session page can put real components there: the
 * passage reader for "Behind this", and the six-act story for the timeline.
 */

const BEHIND_RE = /^:::behind[ \t]+([^|\n]+?)[ \t]*\|[ \t]*([^\n]+?)[ \t]*\n([\s\S]*?)\n:::[ \t]*$/gm;
const TIMELINE_RE = /^:::timeline[ \t]*$/gm;

const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const unattr = (s: string) => s.replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/** Markdown with directives → Markdown with HTML blocks. `parse` renders the box's own Markdown. */
export function expandDirectives(md: string, parse: (md: string) => string): string {
  return md
    .replace(BEHIND_RE, (_, title: string, refs: string, body: string) => {
      // An HTML block in Markdown ends at the first blank line, so the box is written without any.
      const inner = parse(body.trim()).replace(/\n\s*\n/g, '\n').trim();
      return `\n<aside class="behind" data-title="${attr(title.trim())}" data-refs="${attr(refs.trim())}">\n${inner}\n</aside>\n`;
    })
    .replace(TIMELINE_RE, '\n<div class="story-timeline-slot" data-timeline=""></div>\n');
}

export type LessonBlock =
  | { kind: 'html'; html: string }
  | { kind: 'behind'; title: string; refs: string; html: string }
  | { kind: 'timeline' };

const SLOT_RE = /<aside class="behind" data-title="([^"]*)" data-refs="([^"]*)">([\s\S]*?)<\/aside>|<div class="story-timeline-slot" data-timeline=""><\/div>/g;

/** Rendered HTML → runs of plain HTML with the directive blocks between them. Empty runs are dropped. */
export function splitLessonBlocks(html: string): LessonBlock[] {
  const out: LessonBlock[] = [];
  let last = 0;
  const push = (s: string) => {
    if (s.trim()) out.push({ kind: 'html', html: s });
  };
  for (const m of html.matchAll(SLOT_RE)) {
    push(html.slice(last, m.index));
    out.push(m[1] === undefined ? { kind: 'timeline' } : { kind: 'behind', title: unattr(m[1]), refs: unattr(m[2]), html: m[3].trim() });
    last = m.index! + m[0].length;
  }
  push(html.slice(last));
  return out;
}

/** The directives as plain words, for search and reading-time counts. */
export const directivesAsText = (md: string) => md.replace(/^:::behind[ \t]+([^|\n]+?)[ \t]*\|[ \t]*([^\n]+)$/gm, '$1. $2.').replace(/^:::\w*[ \t]*$/gm, '');
