import { getSession, getSessions } from '@/lib/content';
import { OG_SIZE, OG_TYPE, shareCard } from '@/lib/og';

export const alt = 'A session of the Encounter course';
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export function generateStaticParams() {
  return getSessions().map((s) => ({ n: String(s.n) }));
}

export default async function Image({ params }: { params: Promise<{ n: string }> }) {
  const s = getSession(Number((await params).n));
  const total = getSessions().length;
  return shareCard({ kicker: s ? `The Course · Session ${s.n} of ${total}` : 'The Course', title: s?.title ?? 'Meet Jesus properly', line: s?.question });
}
