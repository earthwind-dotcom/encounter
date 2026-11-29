import type { NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/session';
import { BOOK_CODES } from '@/lib/bible-books';
import { getLexiconEntry, getWordUses } from '@/lib/word-study';

/**
 * The tap-a-word panel: a word's lexicon entry and a page of the verses that use it, each with the
 * English that renders it marked. `book` narrows to one book ("how does Mark use it?").
 * Members only, like the course it serves. The data is open, so responses cache for a day.
 */
export async function GET(req: NextRequest) {
  if (!(await getCurrentUser())) return Response.json({ error: 'sign in' }, { status: 401 });
  const q = req.nextUrl.searchParams;
  const strong = (q.get('strong') ?? '').slice(0, 8);
  const book = q.get('book') ?? undefined;
  if (book && !(BOOK_CODES as readonly string[]).includes(book)) return Response.json({ error: 'unknown book' }, { status: 400 });
  const offset = Math.max(0, Math.min(100_000, Number(q.get('offset')) || 0));
  const entry = getLexiconEntry(strong);
  if (!entry) return Response.json({ error: 'unknown word' }, { status: 404 });
  const uses = getWordUses(entry.strong, { book, offset, limit: 20 });
  return Response.json({ entry, ...uses, offset }, { headers: { 'Cache-Control': 'private, max-age=86400' } });
}
