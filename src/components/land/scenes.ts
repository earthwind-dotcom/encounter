import { CINEMA } from '@/lib/cinema-photos';
import { PHOTOS, type Photo } from '@/lib/photos';

/** What a photograph is dimmed with so words can lie on it: a color, how much everywhere, and how much more toward the bottom. */
interface Veil { ink: [number, number, number]; all: number; low: number }
export interface LandShot {
  src: string;
  ratio: number;
  /** The upright cut for phones, and which part of it shows (0 left, 1 right). */
  phone: { src: string; ratio: number; x: number };
  x: number;
  /** From which part of the photo to which, top to bottom, while the page moves through the scene. */
  y: [number, number];
  zoom: [number, number];
  /** Where the light on the water is in the photo; it is kept under the sun of the course arc. */
  glow?: [number, number];
  light: Veil;
  dark: Veil;
  credit: Pick<Photo, 'place' | 'credit' | 'license' | 'href'> & { plate?: Photo['plate'] };
}
const f = (n: string) => ({ src: `/photos/land/${n}.webp`, phone: `/photos/land/${n}-phone.webp` });
const NIGHT: Veil['ink'] = [0.045, 0.045, 0.11];
const EARTH: Veil['ink'] = [0.075, 0.05, 0.06];

export const LAND = {
  /** Mount Arbel, minutes before sunrise (the same frame the home page opens on). */
  arbel: {
    src: '/photos/cinema/arbel-before-2560.webp', ratio: 2560 / 1706, phone: { src: '/photos/cinema/arbel-before-tall.webp', ratio: 1331 / 1706, x: 0.5 },
    x: 0.5, y: [0.5, 1], zoom: [1.3, 1.36], glow: [0.505, 0.512],
    light: { ink: NIGHT, all: 0.34, low: 0.34 }, dark: { ink: NIGHT, all: 0.5, low: 0.4 }, credit: CINEMA.arbel,
  },
  lake: {
    src: f('lake').src, ratio: 2400 / 1329, phone: { src: f('lake').phone, ratio: 864 / 1329, x: 0.5 },
    x: 0.6, y: [0, 1], zoom: [1.02, 1.14], light: { ink: NIGHT, all: 0.36, low: 0.46 }, dark: { ink: NIGHT, all: 0.52, low: 0.5 }, credit: PHOTOS.invite!,
  },
  synagogue: {
    src: f('synagogue').src, ratio: 2000 / 1332, phone: { src: f('synagogue').phone, ratio: 840 / 1332, x: 0.6 },
    x: 0.5, y: [0.1, 0.9], zoom: [1.06, 1.12], light: { ink: EARTH, all: 0.4, low: 0.3 }, dark: { ink: NIGHT, all: 0.62, low: 0.3 }, credit: PHOTOS.course!,
  },
  /** The hillside over the lake that tradition gives to the Sermon on the Mount. */
  hillside: {
    src: f('hillside').src, ratio: 3400 / 1102, phone: { src: f('hillside').phone, ratio: 768 / 1245, x: 0.5 },
    x: 0.86, y: [0, 1], zoom: [1.02, 1.12], light: { ink: EARTH, all: 0.14, low: 0.3 }, dark: { ink: NIGHT, all: 0.52, low: 0.4 }, credit: CINEMA.day,
  },
  walls: {
    src: f('walls').src, ratio: 2000 / 1278, phone: { src: f('walls').phone, ratio: 840 / 1278, x: 0.5 },
    x: 0.5, y: [0.1, 0.9], zoom: [1.06, 1.12], light: { ink: EARTH, all: 0.42, low: 0.3 }, dark: { ink: NIGHT, all: 0.62, low: 0.3 }, credit: PHOTOS.about!,
  },
  boat: {
    src: f('boat').src, ratio: 2400 / 1290, phone: { src: f('boat').phone, ratio: 870 / 1376, x: 0.5 },
    x: 0.5, y: [0, 1], zoom: [1.04, 1.16], light: { ink: EARTH, all: 0.36, low: 0.34 }, dark: { ink: NIGHT, all: 0.56, low: 0.34 }, credit: CINEMA.boat,
  },
} satisfies Record<string, LandShot> as Record<'arbel' | 'lake' | 'synagogue' | 'hillside' | 'walls' | 'boat', LandShot>;
export type SceneName = keyof typeof LAND;
