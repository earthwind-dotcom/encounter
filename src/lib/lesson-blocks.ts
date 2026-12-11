import { smartQuotesHtml } from './typography';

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
 * The solo learner's depth blocks (critic panel F99, F100, F101, F45/F98) use the same pattern:
 *
 *   :::check
 *   Jesus was crucified under Pontius Pilate. | consensus | A hostile Roman historian says so.
 *   :::
 *
 *   :::reflect outsiders
 *   Does it change anything for you that a hostile Roman source mentions the execution?
 *   An optional second paragraph is the hint under the prompt.
 *   :::
 *
 *   :::deeper E. P. Sanders, *The Historical Figure of Jesus* (Penguin, 1993)
 *   What to look for when you read it. The citation must already be in the session's Sources.
 *   :::
 *
 *   :::lookback A
 *   A short recap of the part, in Markdown.
 *   :::
 *
 * `check` is "How sure are historians?": one claim per line, `claim | label | why`, the label one of
 * the five keys. `reflect` is a saved, private prompt (its id keys the note). `deeper` is one
 * reading from the Sources with what to look for. `lookback` closes a part.
 *
 * `expandDirectives` turns them into placeholder HTML while the Markdown is rendered (so a page
 * that doesn't know about them still shows the paragraph), and `splitLessonBlocks` cuts the
 * rendered HTML at the placeholders so the session page can put real components there: the
 * passage reader for "Behind this", the six-act story for the timeline, and the depth blocks.
 */

const BEHIND_RE = /^:::behind[ \t]+([^|\n]+?)[ \t]*\|[ \t]*([^\n]+?)[ \t]*\n([\s\S]*?)\n:::[ \t]*$/gm;
const TIMELINE_RE = /^:::timeline[ \t]*$/gm;
const CHECK_RE = /^:::check[ \t]*\n([\s\S]*?)\n:::[ \t]*$/gm;
const REFLECT_RE = /^:::reflect[ \t]+([a-z0-9-]{1,30})[ \t]*\n([\s\S]*?)\n:::[ \t]*$/gm;
const DEEPER_RE = /^:::deeper[ \t]+([^\n]+?)[ \t]*\n([\s\S]*?)\n:::[ \t]*$/gm;
const LOOKBACK_RE = /^:::lookback[ \t]+([A-Z])[ \t]*\n([\s\S]*?)\n:::[ \t]*$/gm;

/** The five label keys a check may use (the same as `CONFIDENCE` in i18n, kept here so this file stays pure). */
export const CHECK_LABELS = ['consensus', 'strong majority', 'debated', 'our read', 'rejected'] as const;
export type CheckLabel = (typeof CHECK_LABELS)[number];
export interface CheckClaim {
  claim: string;
  label: CheckLabel;
  why: string;
}

/** `claim | label | why` lines → claims. A line with an unknown label is dropped (tests catch it in content). */
export function parseCheck(body: string): CheckClaim[] {
  return body
    .split('\n')
    .map((l) => l.replace(/^\s*[-*]\s+/, '').trim())
    .filter(Boolean)
    .map((l) => l.split('|').map((x) => x.trim()))
    .filter((p): p is [string, string, string] => p.length === 3 && (CHECK_LABELS as readonly string[]).includes(p[1].toLowerCase()) && !!p[0] && !!p[2])
    .map(([claim, label, why]) => ({ claim, label: label.toLowerCase() as CheckLabel, why }));
}

const enc = (v: unknown) => encodeURIComponent(JSON.stringify(v));
const dec = <T>(s: string): T => JSON.parse(decodeURIComponent(s)) as T;
const inline = (parse: (md: string) => string, md: string) => parse(md.trim()).trim().replace(/^<p>([\s\S]*)<\/p>$/, '$1');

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
    .replace(TIMELINE_RE, '\n<div class="story-timeline-slot" data-timeline=""></div>\n')
    .replace(CHECK_RE, (_, body: string) => {
      const claims = parseCheck(body).map((c) => ({ ...c, claim: inline(parse, c.claim), why: inline(parse, c.why) }));
      return `\n<div class="check-slot" data-claims="${enc(claims)}"></div>\n`;
    })
    .replace(REFLECT_RE, (_, id: string, body: string) => {
      const [prompt = '', ...hint] = body.trim().split(/\n\s*\n/);
      return `\n<div class="reflect-slot" data-reflect="${enc({ id, prompt: inline(parse, prompt.replace(/\s*\n\s*/g, ' ')), hint: hint.length ? inline(parse, hint.join(' ').replace(/\s*\n\s*/g, ' ')) : '' })}"></div>\n`;
    })
    .replace(DEEPER_RE, (_, cite: string, body: string) => {
      const inner = parse(body.trim()).replace(/\n\s*\n/g, '\n').trim();
      return `\n<aside class="deeper" data-cite="${enc(inline(parse, cite))}">\n${inner}\n</aside>\n`;
    })
    .replace(LOOKBACK_RE, (_, part: string, body: string) => {
      const inner = parse(body.trim()).replace(/\n\s*\n/g, '\n').trim();
      return `\n<aside class="lookback" data-part="${part}">\n${inner}\n</aside>\n`;
    });
}

export type LessonBlock =
  | { kind: 'html'; html: string }
  | { kind: 'behind'; title: string; refs: string; html: string }
  | { kind: 'timeline' }
  | { kind: 'check'; claims: CheckClaim[] }
  | { kind: 'reflect'; id: string; prompt: string; hint: string }
  | { kind: 'deeper'; cite: string; html: string }
  | { kind: 'lookback'; part: string; html: string };

/** The depth blocks, which the reader's rail lists under the step they sit in. */
export type DepthKind = 'check' | 'reflect' | 'deeper' | 'lookback';
export const isDepth = (b: LessonBlock): b is Extract<LessonBlock, { kind: DepthKind }> => b.kind === 'check' || b.kind === 'reflect' || b.kind === 'deeper' || b.kind === 'lookback';

const SLOT_RE =
  /<aside class="behind" data-title="([^"]*)" data-refs="([^"]*)">([\s\S]*?)<\/aside>|<div class="story-timeline-slot" data-timeline=""><\/div>|<div class="check-slot" data-claims="([^"]*)"><\/div>|<div class="reflect-slot" data-reflect="([^"]*)"><\/div>|<aside class="deeper" data-cite="([^"]*)">([\s\S]*?)<\/aside>|<aside class="lookback" data-part="([A-Z])">([\s\S]*?)<\/aside>/g;

/** Rendered HTML → runs of plain HTML with the directive blocks between them. Empty runs are dropped. */
export function splitLessonBlocks(html: string): LessonBlock[] {
  const out: LessonBlock[] = [];
  let last = 0;
  const push = (s: string) => {
    if (s.trim()) out.push({ kind: 'html', html: s });
  };
  for (const m of html.matchAll(SLOT_RE)) {
    push(html.slice(last, m.index));
    if (m[1] !== undefined) out.push({ kind: 'behind', title: unattr(m[1]), refs: unattr(m[2]), html: m[3].trim() });
    else if (m[4] !== undefined) out.push({ kind: 'check', claims: dec<CheckClaim[]>(m[4]).map((c) => ({ ...c, claim: smartQuotesHtml(c.claim), why: smartQuotesHtml(c.why) })) });
    else if (m[5] !== undefined) {
      const r = dec<{ id: string; prompt: string; hint: string }>(m[5]);
      out.push({ kind: 'reflect', id: r.id, prompt: smartQuotesHtml(r.prompt), hint: smartQuotesHtml(r.hint) });
    }
    else if (m[6] !== undefined) out.push({ kind: 'deeper', cite: smartQuotesHtml(dec<string>(m[6])), html: m[7].trim() });
    else if (m[8] !== undefined) out.push({ kind: 'lookback', part: m[8], html: m[9].trim() });
    else out.push({ kind: 'timeline' });
    last = m.index! + m[0].length;
  }
  push(html.slice(last));
  return out;
}

/** The directives as plain words, for search and reading-time counts. */
export const directivesAsText = (md: string) =>
  md
    .replace(/^:::behind[ \t]+([^|\n]+?)[ \t]*\|[ \t]*([^\n]+)$/gm, '$1. $2.')
    .replace(CHECK_RE, (_, body: string) => parseCheck(body).map((c) => `${c.claim} ${c.why}`).join('\n'))
    .replace(/^:::(?:deeper)[ \t]+([^\n]+)$/gm, '$1.')
    .replace(/^:::(?:reflect|lookback)[ \t]+\S+[ \t]*$/gm, '')
    .replace(/^:::\w*[ \t]*$/gm, '');
