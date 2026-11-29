/** The word-study link for an article's passage ("Psalm 88", "2 Samuel 24 · 1 Chronicles 21"), or null. */
export function wordStudyHref(ref: string | undefined): string | null {
  const first = (ref ?? '').split(' · ')[0].trim();
  return /^(?:[123] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+/.test(first) ? `/study/words?ref=${encodeURIComponent(first)}` : null;
}
