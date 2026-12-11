import { permanentRedirect } from 'next/navigation';
import { FOLLOW_HREF } from '@/lib/follow-copy';

/** The first weeks are listed on /follow; the bare address goes there. */
export default function FirstWeeksIndex() {
  permanentRedirect(`${FOLLOW_HREF}#first-weeks`);
}
