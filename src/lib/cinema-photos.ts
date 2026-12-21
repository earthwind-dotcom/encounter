import type { Lang } from './i18n';
import type { Photo } from './photos';

/**
 * The full-screen photographs of the cinematic home page (concept, 2026-12-20). All from Wikimedia
 * Commons; licenses read on each file page. Unlike PHOTOS these are edited, and the credits say so:
 * the two Mount Arbel frames (same morning, 6:17 and 6:29, 25 August 2018) are lined up, graded and
 * cut into layers so the sun can rise as the page scrolls.
 */
const C = 'https://commons.wikimedia.org/wiki/File:';
export const CINEMA = {
  arbel: {
    place: 'Mount Arbel, over the Sea of Galilee',
    credit: 'Gal Ekrony',
    license: 'CC BY-SA 4.0',
    licenseHref: 'https://creativecommons.org/licenses/by-sa/4.0/',
    href: `${C}%D7%96%D7%A8%D7%99%D7%97%D7%94_%D7%91%D7%94%D7%A8_%D7%90%D7%A8%D7%91%D7%9C.jpg`,
    href2: `${C}%D7%96%D7%A8%D7%99%D7%97%D7%94_%D7%9E%D7%9E%D7%A6%D7%A4%D7%94_%D7%90%D7%A8%D7%91%D7%9C.jpg`,
  },
  boat: {
    src: '/photos/cinema/boat-2560.webp',
    alt: 'A fishing boat in silhouette on the Sea of Galilee, the water gold with sunrise',
    place: 'Sea of Galilee',
    credit: 'Grant Barclay',
    license: 'CC BY 2.0',
    href: `${C}Israel_Sunrise_over_Sea_of_Galilee_(16037234180).jpg`,
    width: 2560,
    height: 1376,
  } satisfies Photo,
  day: {
    place: 'Sea of Galilee from the Mount of Beatitudes',
    credit: 'Bahnfrend',
    license: 'CC BY-SA 4.0',
    href: `${C}View_from_the_Mount_of_Beatitudes_panorama,_2019_(01).jpg`,
  },
} as const;

/**
 * The place names in the credits of the cinematic home page, for its other two languages (a photograph's own
 * record is in English). Spellings follow the site's Spanish and Portuguese: Capernaúm and Cafarnaum, mar de
 * Galilea and mar da Galileia. A place that is not listed here is printed as recorded.
 */
const PLACES: Record<string, Record<Exclude<Lang, 'en'>, string>> = {
  'Mount Arbel, over the Sea of Galilee': { es: 'Monte Arbel, sobre el mar de Galilea', pt: 'Monte Arbel, sobre o mar da Galileia' },
  'Sea of Galilee': { es: 'Mar de Galilea', pt: 'Mar da Galileia' },
  'Sea of Galilee from the Mount of Beatitudes': { es: 'El mar de Galilea desde el monte de las Bienaventuranzas', pt: 'O mar da Galileia visto do monte das Bem-aventuranças' },
  'Wadi Qelt, Judean wilderness': { es: 'Wadi Qelt, desierto de Judea', pt: 'Wadi Qelt, deserto da Judeia' },
  'Capernaum, Sea of Galilee': { es: 'Capernaúm, mar de Galilea', pt: 'Cafarnaum, mar da Galileia' },
  Jerusalem: { es: 'Jerusalén', pt: 'Jerusalém' },
  'British Library, London': { es: 'British Library, Londres', pt: 'British Library, Londres' },
};
export const placeName = (place: string, lang: Lang): string => (lang === 'en' ? place : (PLACES[place]?.[lang] ?? place));
