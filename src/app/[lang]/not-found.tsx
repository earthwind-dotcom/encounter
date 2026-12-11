import { headers } from 'next/headers';
import { JoinNotFoundPanel } from '@/components/join-not-found';
import { NotFoundPanel } from '@/components/not-found-panel';
import { MISSING_HEADER } from '@/lib/not-found-route';
import { getLang } from '@/lib/lang';

/**
 * A notFound() inside a page (client-side navigations to a missing slug). Full page loads of a
 * path that doesn't exist are drawn by src/app/global-not-found.tsx instead.
 */
export default async function NotFound() {
  const lang = await getLang();
  if ((await headers()).get(MISSING_HEADER) === 'join') return <JoinNotFoundPanel lang={lang} />;
  return <NotFoundPanel lang={lang} />;
}
