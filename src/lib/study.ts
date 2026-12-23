import 'server-only';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { readContentFile } from './frontmatter';
import { LessonMeta } from './schemas';
import { outlineMedia, readingMinutes, type LessonMedia } from './content';
import { smartQuotes } from './typography';
import { pick, type Lang } from './i18n';
import type { OutlineModule } from '@/components/lms/types';
import { englishChip } from './course-outline';
import { trackOf, type Track } from './study-tracks';

/**
 * On Its Own Terms: the course on reading the Bible for yourself. Part one (lessons 1 to 14) teaches the inductive method (observe,
 * investigate, interpret, reflect) in plain words, with one worked example carried through every
 * lesson (Mark 2:1–12) while the reader works their own passage in the notebook.
 *
 * Built on the method taught in Introduction to Biblical Languages and Exegesis at Life Pacific
 * College (fall 2017). Parts 5 to 10 carry the method into the kinds of writing (law, story, parable,
 * poetry, prophecy and apocalyptic, letters), each a short course of its own that walks the same four
 * steps on that kind, starting from the passages of Irwin's BIBL 230B and Romans projects (2018, 2020).
 * Prophecy and apocalyptic (Amos 5, Jeremiah 1 and 31, Isaiah 53, Daniel 7, Revelation 4 and 5) is six lessons that each walk all
 * four steps.
 * The lessons are written fresh for Encounter; none of those courses' text
 * is reproduced.
 *
 * content/study/lesson-NN.md, with <lang> beside it (lesson-NN.es.md) once translated.
 */
const DIR = path.join(process.cwd(), 'content', 'study');

export type FieldKind = 'line' | 'long' | 'outline';
export interface NotebookField {
  id: string;
  label: string;
  hint?: string;
  kind: FieldKind;
}

export const STUDY_PARTS = {
  start: { badge: '0', en: 'Before you start', es: 'Antes de empezar', pt: 'Antes de começar', q: { en: 'Why read slowly at all?', es: '¿Por qué leer despacio?', pt: 'Por que ler devagar?' } },
  observe: { badge: '1', en: 'Observe', es: 'Observar', pt: 'Observar', q: { en: 'What does it actually say?', es: '¿Qué dice en realidad?', pt: 'O que ela diz de fato?' } },
  investigate: { badge: '2', en: 'Investigate', es: 'Investigar', pt: 'Investigar', q: { en: 'What would the first readers have heard?', es: '¿Qué habrían oído los primeros lectores?', pt: 'O que os primeiros leitores teriam ouvido?' } },
  interpret: { badge: '3', en: 'Interpret', es: 'Interpretar', pt: 'Interpretar', q: { en: 'What is it saying, as a whole?', es: '¿Qué está diciendo, en conjunto?', pt: 'O que ela está dizendo, como um todo?' } },
  reflect: { badge: '4', en: 'Reflect', es: 'Reflexionar', pt: 'Refletir', q: { en: 'What does it ask of me?', es: '¿Qué me pide a mí?', pt: 'O que ela pede de mim?' } },
  // Part two (2026-11-30), split 2026-12-11: each kind of writing is its own part, a mini-course
  // that walks the same four steps (observe, investigate, interpret, reflect) on that kind.
  law: { badge: '5', en: 'Law', es: 'La ley', pt: 'A lei', q: { en: 'How do you read ancient rules as good news?', es: '¿Cómo se leen unas reglas antiguas como buena noticia?', pt: 'Como ler regras antigas como boa notícia?' } },
  story: { badge: '6', en: 'Story', es: 'La historia', pt: 'A história', q: { en: 'How does a story teach without telling you what to think?', es: '¿Cómo enseña una historia sin decirte qué pensar?', pt: 'Como uma história ensina sem dizer o que pensar?' } },
  parable: { badge: '7', en: 'Parable', es: 'La parábola', pt: 'A parábola', q: { en: 'What does a short story of Jesus do to the people who hear it?', es: '¿Qué le hace una historia corta de Jesús a quien la oye?', pt: 'O que uma história curta de Jesus faz com quem a ouve?' } },
  poetry: { badge: '8', en: 'Poetry', es: 'La poesía', pt: 'A poesia', q: { en: 'How do you read a prayer slowly enough to hear it?', es: '¿Cómo se lee una oración tan despacio que la puedas oír?', pt: 'Como ler uma oração devagar o bastante para ouvi-la?' } },
  // Added 2026-12-11 (F14): a part of two lessons, six since 2026-12-19, each walking all four steps on one passage.
  // It sits after Poetry because the prophets charge the people with breaking the law, in poems.
  prophecy: { badge: '9', en: 'Prophecy and apocalyptic', es: 'Profecía y apocalíptica', pt: 'Profecia e apocalíptica', q: { en: 'Who is being warned, and why?', es: '¿A quién se advierte, y por qué?', pt: 'Quem está sendo advertido, e por quê?' } },
  letter: { badge: '10', en: 'Letter', es: 'La carta', pt: 'A carta', q: { en: 'How do you read someone else’s mail?', es: '¿Cómo se lee el correo de otra persona?', pt: 'Como ler a correspondência de outra pessoa?' } },
} as const;
export type StudyPart = keyof typeof STUDY_PARTS;

/** The four steps, in order. Parts 1 to 4 teach one each; every kind of writing walks all four. */
export const MOVES = ['observe', 'investigate', 'interpret', 'reflect'] as const;
export type Move = (typeof MOVES)[number];
/** The parts that are a kind of writing (Parts 5 to 10). */
export const KIND_PARTS = ['law', 'story', 'parable', 'poetry', 'prophecy', 'letter'] as const satisfies readonly StudyPart[];
export const isKindPart = (p: StudyPart) => (KIND_PARTS as readonly string[]).includes(p);
/**
 * Kinds taught as a short part: each lesson walks all four steps on one passage in one sitting, so its
 * lessons have no `move` (Prophecy and apocalyptic: Amos 5, then Daniel 7).
 */
export const WHOLE_STEP_PARTS = ['prophecy'] as const satisfies readonly StudyPart[];
export const isWholeStepPart = (p: StudyPart) => (WHOLE_STEP_PARTS as readonly string[]).includes(p);
/** The kinds that walk the four steps one lesson at a time (Law, Story, Parable, Poetry, Letter). */
export const STEPPED_KIND_PARTS = ['law', 'story', 'parable', 'poetry', 'letter'] as const satisfies readonly (typeof KIND_PARTS)[number][];

type Meta = { title: string; question: string; step: string; doTime: string };
/**
 * Lesson titles, questions and step names for languages whose lesson text isn't translated yet,
 * so an index never mixes a Spanish label with an English title. The lesson body stays English,
 * under the "not translated yet" notice. Portuguese has not been reviewed by a native speaker.
 */
const LESSON_META: Record<number, Partial<Record<Lang, Meta>>> = {
  1: { es: { title: '¿Por qué leer despacio?', question: 'Todo el mundo ya sabe lo que dice la Biblia. ¿O no?', step: 'Prepararse', doTime: '10 min con tu pasaje' }, pt: { title: 'Por que ler devagar?', question: 'Todo mundo já sabe o que a Bíblia diz. Ou não?', step: 'Preparar-se', doTime: '10 min com sua passagem' } },
  2: { es: { title: 'Lee primero el libro entero', question: '¿Puedes entender una página si te saltas el resto del libro?', step: 'Observaciones del libro', doTime: '60 a 90 min con tu pasaje' }, pt: { title: 'Leia primeiro o livro inteiro', question: 'Dá para entender uma página pulando o resto do livro?', step: 'Observações do livro', doTime: '60 a 90 min com sua passagem' } },
  3: { es: { title: 'Mira de cerca el pasaje', question: '¿Qué hay de verdad en la página, antes de decidir qué significa?', step: 'Observaciones del pasaje', doTime: '60 a 90 min con tu pasaje' }, pt: { title: 'Olhe de perto a passagem', question: 'O que está de fato na página, antes de você decidir o que significa?', step: 'Observações da passagem', doTime: '60 a 90 min com sua passagem' } },
  4: { es: { title: '¿Qué necesitas averiguar?', question: 'De todas tus preguntas, ¿cuáles se interponen de verdad entre tú y el punto?', step: 'Preguntas clave', doTime: '20 a 30 min con tu pasaje' }, pt: { title: 'O que você precisa descobrir?', question: 'De todas as suas perguntas, quais ficam mesmo entre você e o ponto?', step: 'Perguntas-chave', doTime: '20 a 30 min com sua passagem' } },
  5: { es: { title: '¿Qué tipo de escrito es?', question: '¿Leerías un poema como lees una noticia?', step: 'Tipo de escrito', doTime: '45 a 60 min con tu pasaje' }, pt: { title: 'Que tipo de texto é este?', question: 'Você leria um poema como lê uma notícia?', step: 'Tipo de texto', doTime: '45 a 60 min com sua passagem' } },
  6: { es: { title: 'Haz el mapa del pasaje', question: '¿Cómo está construido, y qué te dice esa construcción?', step: 'Esquema de la estructura', doTime: '60 min con tu pasaje' }, pt: { title: 'Faça o mapa da passagem', question: 'Como ela é construída, e o que essa construção diz?', step: 'Esboço da estrutura', doTime: '60 min com sua passagem' } },
  7: { es: { title: 'Palabras clave, imágenes y el versículo clave', question: '¿Qué palabras llevan el peso, y cuáles no son literales?', step: 'Palabras clave y versículo clave', doTime: '45 min con tu pasaje' }, pt: { title: 'Palavras-chave, imagens e o versículo-chave', question: 'Quais palavras carregam o peso, e quais não são literais?', step: 'Palavras-chave e versículo-chave', doTime: '45 min com sua passagem' } },
  8: { es: { title: 'Estudia bien una palabra', question: '¿Qué significaba esta palabra para la gente que la usó primero?', step: 'Estudio de palabras', doTime: '45 min con tu pasaje, o 2 horas en la versión larga' }, pt: { title: 'Estude bem uma palavra', question: 'O que esta palavra significava para quem a usou primeiro?', step: 'Estudo de palavras', doTime: '45 min com sua passagem, ou 2 horas na versão longa' } },
  9: { es: { title: 'El mundo detrás del texto', question: '¿Qué sabían los primeros lectores sin que nadie se lo dijera?', step: 'Trasfondo y contexto', doTime: '60 a 120 min con tu pasaje' }, pt: { title: 'O mundo por trás do texto', question: 'O que os primeiros leitores sabiam sem que ninguém dissesse?', step: 'Pano de fundo e contexto', doTime: '60 a 120 min com sua passagem' } },
  10: { es: { title: 'Sigue la lógica', question: '¿Cómo se apoya cada frase en la anterior?', step: 'Hilo del pensamiento', doTime: '30 a 60 min con tu pasaje' }, pt: { title: 'Siga a lógica', question: 'Como cada frase se apoia na anterior?', step: 'Fio do pensamento', doTime: '30 a 60 min com sua passagem' } },
  11: { es: { title: 'Compara tu trabajo con el de los expertos', question: 'Ahora que hiciste tu propia lectura, ¿qué ven los especialistas?', step: 'Lo que dicen los expertos (comentarios)', doTime: '60 a 90 min con tu pasaje' }, pt: { title: 'Compare seu trabalho com o dos especialistas', question: 'Agora que você fez sua própria leitura, o que os especialistas veem?', step: 'O que dizem os especialistas (comentários)', doTime: '60 a 90 min com sua passagem' } },
  12: { es: { title: '¿Qué está diciendo?', question: '¿Puedes decir el punto del pasaje en una frase y mostrar tus pruebas?', step: 'El punto del pasaje', doTime: '60 a 120 min con tu pasaje' }, pt: { title: 'O que ela está dizendo?', question: 'Você consegue dizer o ponto da passagem numa frase e mostrar suas evidências?', step: 'O ponto da passagem', doTime: '60 a 120 min com sua passagem' } },
  13: { es: { title: 'Lo que muestra sobre Dios y sobre la gente', question: 'Debajo de la historia concreta, ¿qué afirma este pasaje que es verdad?', step: 'Lo que afirma', doTime: '45 min con tu pasaje' }, pt: { title: 'O que ela mostra sobre Deus e sobre as pessoas', question: 'Por baixo da história concreta, o que esta passagem afirma ser verdade?', step: 'O que ela afirma', doTime: '45 min com sua passagem' } },
  15: { es: { title: 'Leer una ley: primero el rescate, después las reglas', question: '¿Por qué alguien leería reglas antiguas como una buena noticia?', step: 'Leer la ley', doTime: '45 min con tu pasaje' }, pt: { title: 'Ler uma lei: primeiro o resgate, depois as regras', question: 'Por que alguém leria regras antigas como uma boa notícia?', step: 'Ler a lei', doTime: '45 min com sua passagem' } },
  16: { es: { title: 'Leer una historia: el narrador casi nunca lo dice en voz alta', question: 'Si el autor no te dice qué pensar, ¿cómo lo sabes?', step: 'Leer una historia', doTime: '60 min con tu pasaje' }, pt: { title: 'Ler uma história: o narrador quase nunca diz em voz alta', question: 'Se o autor não diz o que pensar, como você sabe?', step: 'Ler uma história', doTime: '60 min com sua passagem' } },
  17: { es: { title: 'Leer una parábola: averigua a quién se la contó', question: '¿A quién le hablaba Jesús cuando contó esta historia?', step: 'Leer una parábola', doTime: '45 min con tu pasaje' }, pt: { title: 'Ler uma parábola: descubra para quem foi contada', question: 'Com quem Jesus estava falando quando contou esta história?', step: 'Ler uma parábola', doTime: '45 min com sua passagem' } },
  18: { es: { title: 'Leer un poema: versos que hacen eco', question: '¿Qué pasa si lees una oración tan despacio que la puedes oír?', step: 'Leer poesía', doTime: '45 min con tu pasaje' }, pt: { title: 'Ler um poema: versos que ecoam', question: 'O que acontece se você ler uma oração devagar o bastante para ouvi-la?', step: 'Ler poesia', doTime: '45 min com sua passagem' } },
  19: { es: { title: 'Leer una carta: ¿qué pregunta está respondiendo?', question: 'Estás leyendo el correo de otra persona. ¿Qué preguntaban?', step: 'Leer una carta', doTime: '60 min con tu pasaje' }, pt: { title: 'Ler uma carta: que pergunta ela está respondendo?', question: 'Você está lendo a correspondência de outra pessoa. O que eles perguntavam?', step: 'Ler uma carta', doTime: '60 min com sua passagem' } },
  14: { es: { title: 'Deja que te lea', question: 'Ya leíste el pasaje. ¿Qué pasa si dejas que te haga sus preguntas?', step: 'Vivirlo', doTime: '45 min con tu pasaje' }, pt: { title: 'Deixe que ela leia você', question: 'Você leu a passagem. O que acontece se deixar que ela faça perguntas a você?', step: 'Vivê-la', doTime: '45 min com sua passagem' } },
};

export interface Lesson {
  /**
   * The lesson's id: its file (lesson-NN.md), URL (/study/NN) and progress key (study:NN). It never
   * changes once published, so saved progress and links stay valid. It is NOT the course order.
   */
  n: number;
  /** Its place in all the study lessons (1, 2, 3...): what a group's week grid shows. See getLessons. */
  pos: number;
  /** Which reading course it belongs to (src/lib/study-tracks.ts): On Its Own Terms or a kind of writing. */
  track: Track;
  /** Its place in that course: what readers see as "Lesson 2" of Rescue Before Rules. */
  trackPos: number;
  part: StudyPart;
  /** In a kind-of-writing part, which of the four steps this lesson walks. */
  move?: Move;
  /** Its place in its part when the numbers don't give it (Prophecy). */
  order?: number;
  title: string;
  question: string;
  /** The step's name in the method ("Passage observations"). */
  step: string;
  /** Rough time to do the notebook step, as a whole phrase ("45 min on your passage, or 2 hours for the long version"). */
  doTime: string;
  notebook: NotebookField[];
  /** The worked example's passage when it isn't Mark 2:1–12 (part two works a new passage per lesson). */
  example: string;
  body: string;
  /** Optional talk or film for the lesson: a file we host, or a film on YouTube. See docs/MEDIA.md. */
  media?: LessonMedia;
  minutes: number;
  translated: boolean;
  /** True when this is a translation and its English changed after it was stamped (F240). */
  stale: boolean;
  /** YYYY-MM-DD: when this file (in this language) first went up, and when its meaning last changed. */
  published: string;
  updated: string;
}

export const lessonKey = (n: number) => `study:${n}`;
export const EXAMPLE_PASSAGE = 'Mark 2:1–12';

function readLesson(file: string, translated: boolean): Lesson {
  const { data, content, stale } = readContentFile(file, LessonMeta);
  return {
    n: data.n,
    pos: 0,
    track: trackOf(data.part),
    trackPos: 0,
    part: data.part,
    move: data.move,
    order: data.order,
    title: smartQuotes(String(data.title)),
    question: smartQuotes(String(data.question ?? '')),
    step: String(data.step ?? ''),
    doTime: String(data.doTime ?? ''),
    notebook: (data.notebook ?? []).map((f) => ({ ...f, kind: f.kind ?? 'long' })),
    example: String(data.example ?? EXAMPLE_PASSAGE),
    body: content.trim(),
    media: data.media as LessonMedia | undefined,
    minutes: readingMinutes(content),
    translated,
    stale,
    published: data.published,
    updated: data.updated,
  };
}

/**
 * Course order: by part (STUDY_PARTS order), then by step inside a kind of writing (MOVES order),
 * then by `order` where the frontmatter gives one, else by number. Lessons 1 to 19 keep their numbers; each kind's first lesson (Observe) is its old
 * lesson (15 law, 16 story, 17 parable, 18 poetry, 19 letter), and the other three steps take new
 * numbers from 20 up (law 20 to 22, story 23 to 25, parable 26 to 28, poetry 29 to 31, letter 32 to
 * 34). Prophecy and apocalyptic, between Poetry and Letter, is 35, 37, 38, 39, 36, 40. So a lesson's number is its
 * id, and `pos` is where it sits in the course: adding a part never changes a saved key.
 */
export function courseOrder<T extends { n: number; part: StudyPart; move?: Move; order?: number }>(lessons: T[]): (T & { pos: number })[] {
  const parts = Object.keys(STUDY_PARTS);
  const step = (m?: Move) => (m ? MOVES.indexOf(m) : 0);
  return [...lessons]
    .sort((a, b) => parts.indexOf(a.part) - parts.indexOf(b.part) || step(a.move) - step(b.move) || (a.order ?? a.n) - (b.order ?? b.n))
    .map((l, i) => ({ ...l, pos: i + 1 }));
}

/** Number each lesson inside its own reading course: Law's lessons are 1 to 4 of Rescue Before Rules. */
export function withTrackPos<T extends { part: StudyPart }>(lessons: T[]): (T & { trackPos: number })[] {
  const seen = new Map<Track, number>();
  return lessons.map((l) => {
    const t = trackOf(l.part);
    const i = (seen.get(t) ?? 0) + 1;
    seen.set(t, i);
    return { ...l, trackPos: i };
  });
}

/** One reading course's lessons, in order. */
export const trackLessons = (track: Track, lang: Lang = 'en') => getLessons(lang).filter((l) => l.track === track);

export const getLessons = cache((lang: Lang = 'en'): Lesson[] => {
  if (!existsSync(DIR)) return [];
  return withTrackPos(courseOrder(
    readdirSync(DIR)
      .filter((f) => /^lesson-\d+\.md$/.test(f))
      .map((f) => {
        const localized = path.join(DIR, f.replace(/\.md$/, `.${lang}.md`));
        if (lang !== 'en' && existsSync(localized)) return readLesson(localized, true);
        const lesson = readLesson(path.join(DIR, f), lang === 'en');
        const meta = lang === 'en' ? undefined : LESSON_META[lesson.n]?.[lang];
        return meta ? { ...lesson, ...meta } : lesson;
      }),
  ));
});

/** The lesson numbers in course order: the order "what's next" walks (pickUp, the path). */
export const studyOrder = (lang: Lang = 'en') => getLessons(lang).map((l) => l.n);

export const getLesson = (n: number, lang: Lang = 'en') => getLessons(lang).find((l) => l.n === n) ?? null;

/** Every notebook field in course order, with the lesson it belongs to. */
export function allFields(lang: Lang = 'en') {
  return getLessons(lang).flatMap((l) => l.notebook.map((f) => ({ ...f, lesson: l })));
}

/** The course in the shape the LMS components take. */
export function studyModules(lang: Lang, done: Set<string>, lessons: Lesson[] = getLessons(lang)): OutlineModule[] {
  return (Object.keys(STUDY_PARTS) as StudyPart[])
    .map((p) => ({
      id: p,
      badge: STUDY_PARTS[p].badge,
      title: pick(STUDY_PARTS[p], lang),
      lessons: lessons
        .filter((l) => l.part === p)
        .map((l) => ({ id: lessonKey(l.n), href: `/study/${l.n}`, n: l.trackPos, title: l.title, done: done.has(lessonKey(l.n)), minutes: l.minutes, media: outlineMedia(l.media), ...englishChip(lang, l.translated) })),
    }))
    .filter((m) => m.lessons.length);
}
