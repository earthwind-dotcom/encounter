/**
 * Smart quotes at render time (F138): the content keeps plain ' and " (easy to type and diff), and
 * readers see “ ” ‘ ’. Spanish and Portuguese content already uses the same curly marks, so all
 * three languages get them (whether Spanish should move to « » is an editorial call, not made here).
 *
 * A quote opens after a space, the start of a block or an opening bracket or dash, and closes
 * everywhere else; an apostrophe inside a word ("God's") is a closing single quote. Code, preformatted
 * text, HTML comments (<!-- participant -->) and every tag and attribute are left alone.
 */

const OPENS_AFTER = /[\s([{—–\-/“‘ ]/;
const WORDISH = /[\p{L}\p{N}]/u;

function curl(text: string, before: string): { out: string; last: string } {
  let out = '';
  let prev = before;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      out += prev === '' || OPENS_AFTER.test(prev) ? '“' : '”';
    } else if (ch === "'") {
      const next = text[i + 1] ?? '';
      // '70s and 'tis read as apostrophes; otherwise open after a space, close after anything else.
      const opens = (prev === '' || OPENS_AFTER.test(prev)) && !/\d/.test(next) && WORDISH.test(next);
      out += opens ? '‘' : '’';
    } else {
      out += ch;
    }
    prev = out[out.length - 1];
  }
  return { out, last: prev };
}

/** Plain text (a title, a question): every straight quote curled. */
export function smartQuotes(text: string): string {
  return text.includes('"') || text.includes("'") ? curl(text, '').out : text;
}

const INLINE = new Set(['a', 'em', 'strong', 'span', 'i', 'b', 'mark', 'sup', 'sub', 'abbr', 'cite', 'q', 'small', 'u', 's', 'del', 'ins', 'br', 'wbr', 'img']);
const SKIP = new Set(['code', 'pre', 'kbd', 'samp', 'script', 'style', 'textarea']);

/** Rendered HTML: text between tags curled; tags, attributes, comments and code untouched. */
export function smartQuotesHtml(html: string): string {
  if (!/["']|&quot;|&#39;|&#x27;/.test(html)) return html;
  const parts = html.split(/(<!--[\s\S]*?-->|<[^>]+>)/);
  let prev = '';
  let skipping = 0;
  return parts
    .map((part, i) => {
      if (i % 2 === 1) {
        if (part.startsWith('<!--')) return part;
        const m = /^<(\/?)([a-zA-Z][\w-]*)/.exec(part);
        if (m) {
          const name = m[2].toLowerCase();
          if (SKIP.has(name) && !part.endsWith('/>')) skipping += m[1] ? -1 : 1;
          if (skipping < 0) skipping = 0;
          // A new block starts fresh: the first quote in a paragraph opens.
          if (!INLINE.has(name)) prev = '';
        }
        return part;
      }
      if (!part || skipping > 0) return part;
      const decoded = part.replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'");
      const { out, last } = curl(decoded, prev);
      prev = last;
      return out;
    })
    .join('');
}
