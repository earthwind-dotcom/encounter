import { CONNECT_PATH, PENDING_COOKIE, PENDING_MAX_AGE_S } from '@/lib/connector/pending';
import { CLAUDE } from '@/lib/claude-copy';
import { HTML_LANG, langFrom, LANG_COOKIE } from '@/lib/i18n';
import { NextResponse, type NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';
const KEYS = ['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource'];

/** Where Claude sends someone to connect. Parks the request (src/lib/connector/pending.ts) and continues on our own site. */
export function GET(request: NextRequest) {
  const keep = new URLSearchParams();
  for (const k of KEYS) {
    const v = request.nextUrl.searchParams.get(k);
    if (v !== null) keep.set(k, v);
  }
  const value = keep.toString();
  if (value.length > 3500) return new Response('That connection request is too long.', { status: 400 });
  const lang = langFrom(request.cookies.get(LANG_COOKIE)?.value, request.headers.get('accept-language'));
  const res = new NextResponse(
    `<!doctype html><html lang="${HTML_LANG[lang]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Encounter</title><meta http-equiv="refresh" content="0;url=${CONNECT_PATH}"><style>body{font:18px/1.5 Georgia,serif;display:grid;place-items:center;min-height:90vh;margin:0;background:#f4eee6;color:#1d1b19}a{color:inherit}@media(prefers-color-scheme:dark){body{background:#14131c;color:#f1e9dd}}</style></head><body><a href="${CONNECT_PATH}">${CLAUDE.continue[lang]}</a></body></html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  );
  res.cookies.set(PENDING_COOKIE, value, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: PENDING_MAX_AGE_S });
  return res;
}
