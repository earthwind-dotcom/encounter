import type { Lang } from './i18n';

/**
 * Photographs used on the site: real places and objects from the Gospel story. Every entry names
 * its photographer and license, and the credit is printed beside the photo. Files live in
 * /public/photos. A slot whose photo is missing falls back to the dawn gradient.
 *
 * An object or a site can carry a museum plate: what it is, and where and when it's from, printed
 * under the photo like the label beside a case. Plate facts are kept to what is widely agreed.
 */
export interface Plate {
  object: Record<Lang, string>;
  /** A few words for a label laid on the photo itself ("Greek Bible, 4th century AD"). */
  tag: Record<Lang, string>;
  detail: Record<Lang, string>;
}
export interface Photo {
  src: string;
  alt: string;
  place: string;
  credit: string;
  license: string;
  href: string;
  width: number;
  height: number;
  plate?: Plate;
}

const BY2 = 'CC BY 2.0';
const BYSA3 = 'CC BY-SA 3.0';
const BYSA4 = 'CC BY-SA 4.0';
const BYSA2 = 'CC BY-SA 2.0';

/**
 * All from Wikimedia Commons; resized only (no other edits). Licenses read on each file page.
 * Checked by eye: no faces, no watermarks. 2026-11-27, and 2026-11-29 for the three plates
 * (Codex Sinaiticus, the Pilate Stone, the Capernaum synagogue), which replaced two sunsets on
 * the home page and the second Mount Arbel sunrise on /course.
 */
export const PHOTOS: Partial<Record<'hero' | 'course' | 'study' | 'questions' | 'questionsPage' | 'about' | 'invite', Photo>> = {
  hero: {
    src: '/photos/codex-sinaiticus.jpg',
    alt: 'Codex Sinaiticus lying open in its glass case: two parchment pages, each with four narrow columns of Greek capitals',
    place: 'British Library, London',
    credit: 'PotatoCow25',
    license: 'CC0',
    href: 'https://commons.wikimedia.org/wiki/File:Codex_Sinaiticus.jpg',
    width: 2000,
    height: 1255,
    plate: {
      object: { en: 'Codex Sinaiticus', es: 'Códice Sinaítico', pt: 'Códice Sinaítico' },
      tag: { en: 'Greek Bible, 4th century AD', es: 'Biblia griega, siglo IV d. C.', pt: 'Bíblia grega, século IV d.C.' },
      detail: {
        en: 'A Greek Bible on parchment, copied in the 4th century AD. One of the oldest complete New Testaments. British Library, London.',
        es: 'Una Biblia griega en pergamino, copiada en el siglo IV d. C. Uno de los Nuevos Testamentos completos más antiguos. British Library, Londres.',
        pt: 'Uma Bíblia grega em pergaminho, copiada no século IV d.C. Um dos Novos Testamentos completos mais antigos. British Library, Londres.',
      },
    },
  },
  invite: {
    src: '/photos/tiberias-dawn.jpg',
    alt: 'Soft first light over the Sea of Galilee from Tiberias, a boat resting on still water',
    place: 'Tiberias',
    credit: 'Grant Barclay',
    license: BY2,
    href: 'https://commons.wikimedia.org/wiki/File:Israel_Sunrise_over_Sea_of_Galilee_from_Scots_Hotel,_Tiberias_(15604871533).jpg',
    width: 2400,
    height: 1329,
  },
  questions: {
    src: '/photos/pilate-stone.jpg',
    alt: 'A worn limestone block with three lines of Latin capitals carved into it, the name of Pontius Pilate among them',
    place: 'Israel Museum, Jerusalem',
    credit: 'Carole Raddato',
    license: BYSA2,
    href: "https://commons.wikimedia.org/wiki/File:Dedicatory_inscription_found_reused_in_the_staircase_of_the_theatre_of_Caesarea,_the_first_and_only_mention_of_Pontius_Pilates%27_name_ever_unearthed,_26-36_AD,_Israel_Museum,_Jerusalem_(15655925251).jpg",
    width: 1356,
    height: 1812,
    plate: {
      object: { en: 'The Pilate Stone', es: 'La piedra de Pilato', pt: 'A pedra de Pilatos' },
      tag: { en: 'Caesarea Maritima, AD 26 to 36', es: 'Cesarea Marítima, 26 a 36 d. C.', pt: 'Cesareia Marítima, 26 a 36 d.C.' },
      detail: {
        en: 'A limestone dedication naming Pontius Pilate, prefect of Judea from AD 26 to 36. Found at Caesarea Maritima in 1961. Israel Museum, Jerusalem.',
        es: 'Una dedicatoria en piedra caliza que nombra a Poncio Pilato, prefecto de Judea del 26 al 36 d. C. Hallada en Cesarea Marítima en 1961. Museo de Israel, Jerusalén.',
        pt: 'Uma dedicatória em calcário que nomeia Pôncio Pilatos, prefeito da Judeia de 26 a 36 d.C. Encontrada em Cesareia Marítima em 1961. Museu de Israel, Jerusalém.',
      },
    },
  },
  course: {
    src: '/photos/capernaum-synagogue.jpg',
    alt: 'The white limestone columns and walls of the ancient synagogue at Capernaum under a clear sky',
    place: 'Capernaum, Sea of Galilee',
    credit: 'Berthold Werner',
    license: 'Public domain',
    href: 'https://commons.wikimedia.org/wiki/File:Kafarnaum_BW_20.jpg',
    width: 2000,
    height: 1332,
    plate: {
      object: { en: 'The synagogue at Capernaum', es: 'La sinagoga de Cafarnaúm', pt: 'A sinagoga de Cafarnaum' },
      tag: { en: 'Galilee, 4th or 5th century AD', es: 'Galilea, siglos IV o V d. C.', pt: 'Galileia, séculos IV ou V d.C.' },
      detail: {
        en: 'A limestone synagogue from about the 4th or 5th century AD, in the fishing town the Gospels make Jesus’ base in Galilee.',
        es: 'Una sinagoga de piedra caliza de alrededor de los siglos IV o V d. C., en el pueblo de pescadores que los Evangelios presentan como la base de Jesús en Galilea.',
        pt: 'Uma sinagoga de calcário de por volta dos séculos IV ou V d.C., na vila de pescadores que os Evangelhos apresentam como a base de Jesus na Galileia.',
      },
    },
  },
  questionsPage: {
    src: '/photos/wadi-qelt.jpg',
    alt: 'A bare limestone canyon in the Judean wilderness, Wadi Qelt',
    place: 'Wadi Qelt, Judean wilderness',
    credit: 'Hardscarf',
    license: BYSA4,
    href: 'https://commons.wikimedia.org/wiki/File:Wadi_Qelt_-_canyon.jpg',
    width: 2000,
    height: 1333,
  },
  study: {
    src: '/photos/capernaum-houses.jpg',
    alt: 'Basalt walls of the ancient houses at Capernaum, the Sea of Galilee beyond',
    place: 'Capernaum, Sea of Galilee',
    credit: 'Eduard Marmet',
    license: 'CC BY-SA 2.0',
    href: 'https://commons.wikimedia.org/wiki/File:Ruins_of_the_Byzantine_Village_in_Capernaum_(33840691954).jpg',
    width: 2000,
    height: 1333,
  },
  about: {
    src: '/photos/jerusalem-walls.jpg',
    alt: 'The Old City walls of Jerusalem in early light, near the Tower of David',
    place: 'Jerusalem',
    credit: 'Pninama',
    license: BYSA3,
    href: 'https://commons.wikimedia.org/wiki/File:%D7%97%D7%95%D7%9E%D7%AA_%D7%94%D7%A2%D7%99%D7%A8_%D7%94%D7%A2%D7%AA%D7%99%D7%A7%D7%94,_%D7%99%D7%A8%D7%95%D7%A9%D7%9C%D7%99%D7%9D.jpg',
    width: 2000,
    height: 1278,
  },
};
