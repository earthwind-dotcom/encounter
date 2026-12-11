import { notFound } from 'next/navigation';
import { shareCard } from '@/lib/og';
import { cardLang, cardParams, cardText } from '@/lib/og-cards';

/**
 * The share cards, one per page and language: /og/es/course/3, /og/pt/questions/suffering,
 * /og/en/home. Every one is rendered at build time (a JPEG under 150 KB, src/lib/og.tsx).
 *
 * Why not opengraph-image.tsx beside each page: a file-convention image is generated per route,
 * and /es/course/3 is the same route as /course/3 (src/proxy.ts rewrites it), so the card could
 * only ever be English. Here the language is in the address, which is what a crawler or a link
 * preview (no cookies) needs. seo() points each page's og:image and twitter:image here.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return cardParams();
}

export async function GET(_req: Request, { params }: { params: Promise<{ lang: string; card: string[] }> }) {
  const { lang: raw, card } = await params;
  const lang = cardLang(raw);
  const text = lang ? cardText(lang, card) : null;
  if (!lang || !text) notFound();
  return shareCard({ ...text, lang });
}
