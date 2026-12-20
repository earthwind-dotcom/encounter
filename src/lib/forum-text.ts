/**
 * What people type in a group's forum: plain text, with line breaks and web links, and nothing
 * else. Pure, so the server, the page and the tests share it. Nothing here makes HTML: the page
 * renders the pieces as React text, so a tag someone types shows as the letters they typed.
 */

export const LIMITS = { title: 120, body: 4000, note: 500, reason: 300 } as const;

/** Control characters (a null byte would fail in Postgres) and marks that reorder or hide text. */
const UNSAFE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2028\u2029\u2060-\u2064\u2066-\u2069\uFEFF]/g;

/** Posted text, made safe to store: line breaks kept, at most two blank lines in a row. '' when there's nothing to read. */
export function cleanBody(v: unknown): string {
  if (typeof v !== 'string') return '';
  const s = v.replace(/\r\n?/g, '\n').replace(UNSAFE, '').toWellFormed().normalize('NFC');
  return s.replace(/[^\S\n]+$/gm, '').replace(/\n{4,}/g, '\n\n\n').replace(/^\n+/, '').trimEnd();
}

/** A title: one line. */
export const cleanLine = (v: unknown): string => cleanBody(v).replace(/\s+/g, ' ').trim();

export type Piece = { text: string; href?: string };

const URL_RE = /\bhttps?:\/\/[^\s<>"'`“”‘’«»]+/gi;

/** A web address as someone typed it, or null: http(s) only, no sign-in details and no look-alike (punycode) host. */
function safeHref(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.username || u.password || !u.hostname.includes('.') || /(^|\.)xn--/.test(u.hostname)) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Splits text into plain pieces and links. Joining every `text` gives back exactly what went in. */
export function linkify(body: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of body.matchAll(URL_RE)) {
    let raw = m[0];
    // Punctuation that ends the sentence isn't part of the address; a closing bracket is, if it was opened inside.
    for (;;) {
      const last = raw.at(-1)!;
      const open = { ')': '(', ']': '[', '}': '{' }[last];
      if (open ? raw.split(last).length > raw.split(open).length : /[.,;:!?…*_~]/.test(last)) raw = raw.slice(0, -1);
      else break;
    }
    const href = safeHref(raw);
    if (!href) continue;
    if (m.index > at) out.push({ text: body.slice(at, m.index) });
    out.push({ text: raw, href });
    at = m.index + raw.length;
  }
  if (at < body.length) out.push({ text: body.slice(at) });
  return out;
}

/** The first words of a post, on one line, for the list of conversations. */
export function excerpt(body: string, max = 160): string {
  const s = body.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max).toWellFormed();
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)).replace(/[\s,.;:]+$/, '')}…`;
}

/** An id from a URL or a form: a positive Postgres integer, or 0 (which matches no row). */
export function toId(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d{1,10}$/.test(v) ? Number(v) : 0;
  return Number.isInteger(n) && n > 0 && n <= 2_147_483_647 ? n : 0;
}
