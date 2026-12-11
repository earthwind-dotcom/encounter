import type { NextRequest } from 'next/server';
import { getLang } from '@/lib/lang';
import { isSearchScope, search } from '@/lib/search';
import { getCurrentUser } from '@/lib/session';
import { canOpen } from '@/lib/access';

/**
 * Quick search for the ⌘K palette: the top hits, in the reader's language. With `scope`
 * (/questions/, /library/ or /practices/) it is the index pages' "search within": the same index,
 * only hits under that path, and enough of them to filter a whole index.
 */
export async function GET(req: NextRequest) {
  // Open to anyone; each hit says whether this viewer needs an account to open it.
  const signedIn = !!(await getCurrentUser());
  const q = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 120);
  const lang = await getLang();
  const scopeParam = req.nextUrl.searchParams.get('scope');
  const scope = isSearchScope(scopeParam) ? scopeParam : undefined;
  const hits = q ? search(q, lang, scope ? 100 : 8, scope).map(({ href, section, title, snippet }) => ({ href, section, title, snippet, locked: !canOpen(href, signedIn) })) : [];
  return Response.json({ hits }, { headers: { 'Cache-Control': 'private, max-age=60' } });
}
