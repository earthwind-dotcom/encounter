import { getPractice, getPractices } from '@/lib/practices';
import { OG_SIZE, OG_TYPE, shareCard } from '@/lib/og';

export const alt = 'A practice you can try, on Encounter';
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export function generateStaticParams() {
  return getPractices('en').map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const p = getPractice((await params).slug);
  return shareCard({ kicker: 'A practice you can try', title: p?.title ?? 'Practices you can try', line: p?.short });
}
