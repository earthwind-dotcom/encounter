import { getLang } from '@/lib/lang';
import { JoinNotFoundPanel } from '@/components/join-not-found';

/** A join link with a code that matches no open group (client-side navigations; full page loads get it from app/not-found.tsx). */
export default async function JoinNotFound() {
  return <JoinNotFoundPanel lang={await getLang()} />;
}
