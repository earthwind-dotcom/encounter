import type { NextRequest } from 'next/server';
import { BOOK_CODES } from '@/lib/bible-books';
import { familyOf } from '@/lib/word-families';
import { getBookCounts, getLexiconEntry, getWordUses } from '@/lib/word-study';
import { getLexiconNote } from '@/lib/lexicon-notes';

/**
 * The tap-a-word panel: a word's lexicon entry and a page of the verses that use it, each with the
 * English that renders it marked. `book` narrows to one book ("how does Mark use it?").
 * Open to anyone: Lesson 1 is public and taps words in place (see `src/lib/access.ts`); the
 * /study/words tool page stays a member page. The data is open, so responses cache for a day.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const strong = (q.get('strong') ?? '').slice(0, 8);
  const book = q.get('book') ?? undefined;
  if (book && !(BOOK_CODES as readonly string[]).includes(book)) return Response.json({ error: 'unknown book' }, { status: 400 });
  const offset = Math.max(0, Math.min(100_000, Number(q.get('offset')) || 0));
  const entry = getLexiconEntry(strong);
  if (!entry) return Response.json({ error: 'unknown word' }, { status: 404 });
  const uses = getWordUses(entry.strong, { book, offset, limit: 20 });
  // books: verses per book (whole Bible, F26); note: a "watch out" note in EN/ES/PT when the word has one (F25).
  return Response.json({ entry, ...uses, offset, family: familyOf(entry.strong), books: getBookCounts(entry.strong), note: getLexiconNote(entry.strong) }, { headers: { 'Cache-Control': 'public, max-age=86400' } });
}
