import { OG_SIZE, OG_TYPE, shareCard } from '@/lib/og';

export const alt = 'Encounter: You probably think you know who Jesus is. The Sea of Galilee at dawn.';
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return shareCard({
    kicker: 'An honest path to meeting Jesus',
    title: 'You probably think you know who *Jesus* is.',
    line: 'Real scholarship, in plain words. Your hardest questions welcome.',
  });
}
