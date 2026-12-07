import { getQuestion, getQuestions } from '@/lib/content';
import { OG_SIZE, OG_TYPE, shareCard } from '@/lib/og';

export const alt = 'A hard question, answered straight, on Encounter';
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export function generateStaticParams() {
  return getQuestions('en').map((q) => ({ slug: q.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const q = getQuestion((await params).slug);
  return shareCard({ kicker: 'A hard question, answered straight', title: q?.title ?? 'Hard questions, answered straight', line: q?.short });
}
