import { getLesson, getLessons } from '@/lib/study';
import { OG_SIZE, OG_TYPE, shareCard } from '@/lib/og';

export const alt = 'A lesson from Reading the Bible Well, on Encounter';
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export function generateStaticParams() {
  return getLessons().map((l) => ({ n: String(l.n) }));
}

export default async function Image({ params }: { params: Promise<{ n: string }> }) {
  const l = getLesson(Number((await params).n));
  return shareCard({ kicker: l ? `Reading the Bible Well · Lesson ${l.pos}` : 'Reading the Bible Well', title: l?.title ?? 'Reading the Bible Well', line: l?.question });
}
