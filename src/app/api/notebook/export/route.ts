import { getDb } from '@/lib/db';
import { getLang } from '@/lib/lang';
import { getCurrentUser } from '@/lib/session';
import { siteUrl } from '@/lib/site';
import { exportFileName, writingsToMarkdown } from '@/lib/you';
import { loadWritings } from '@/lib/you-server';

/**
 * "Download my notes": everything the signed-in member has written, as one Markdown file. A GET
 * the page links to (the session cookie is SameSite=Lax, so it rides a same-site navigation). Reads
 * only their own rows, changes nothing, and is never cached by a browser or a proxy.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response('Sign in to download your notes.', { status: 401, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' } });
  const lang = await getLang();
  const now = new Date();
  const items = await loadWritings(await getDb(), user.id, lang);
  const body = writingsToMarkdown(items, { lang, name: user.name, origin: siteUrl(), now });
  return new Response(body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${exportFileName(now)}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex',
    },
  });
}
