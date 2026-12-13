import 'server-only';
import { getQuestion, getQuestions, getSession, getSessions } from './content';
import { LANGS, isLang, pick, type Lang } from './i18n';
import { getPractice, getPractices } from './practices';
import { getLesson, getLessons } from './study';
import { TRACK_META } from './study-tracks';
import type { CardText } from './og';

/**
 * What each share card says, in each language (F229). The cards live at /og/<lang>/<card>
 * (src/app/og/[lang]/[...card]/route.ts) and every page points og:image at its own language's
 * card through seo() (src/lib/seo.ts, shareCardPath). Crawlers and link previews send no cookie,
 * so the language has to be in the image's address, not read from the request.
 *
 * A card whose text isn't translated yet keeps the kicker in the reader's language and the English
 * title (the content getters fall back to English), never a blank.
 */

type Copy = Record<Lang, string>;

const HOME = {
  kicker: { en: 'An honest path to meeting Jesus', es: 'Un camino honesto para conocer a Jesús', pt: 'Um caminho honesto para conhecer Jesus' },
  title: {
    en: 'You probably think you know who *Jesus* is.',
    es: 'Probablemente crees que ya sabes quién es *Jesús*.',
    pt: 'Você provavelmente acha que já sabe quem é *Jesus*.',
  },
  line: {
    en: 'Real scholarship, in plain words. Your hardest questions welcome.',
    es: 'Investigación seria, en palabras sencillas. Tus preguntas más difíciles son bienvenidas.',
    pt: 'Pesquisa séria, em palavras simples. Suas perguntas mais difíceis são bem-vindas.',
  },
} satisfies Record<string, Copy>;

const COURSE: Copy = { en: 'Come and See', es: 'Ven y ve', pt: 'Vem e vê' };
const SESSION_OF: Copy = { en: 'Session {n} of {total}', es: 'Sesión {n} de {total}', pt: 'Sessão {n} de {total}' };
const STUDY: Copy = { en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' };
const LESSON: Copy = { en: 'Lesson', es: 'Lección', pt: 'Lição' };
const QUESTION: Copy = { en: 'A hard question, answered straight', es: 'Una pregunta difícil, respondida sin rodeos', pt: 'Uma pergunta difícil, respondida sem rodeios' };
const PRACTICE: Copy = { en: 'A practice you can try', es: 'Una práctica que puedes probar', pt: 'Uma prática que você pode experimentar' };

/** The first non-empty string: a translated title, else the English one, else the section's name. */
const first = (...xs: (string | undefined | null)[]) => xs.find((x) => x && x.trim()) ?? '';

/**
 * The text of one card: `card` is the page path without its leading slash, split
 * (['course', '3'], ['questions', 'suffering']), or ['home']. null when there is no such card.
 */
export function cardText(lang: Lang, card: string[]): CardText | null {
  const [kind, id, ...rest] = card;
  if (rest.length) return null;
  if (kind === 'home' && id === undefined) return { kicker: pick(HOME.kicker, lang), title: pick(HOME.title, lang), line: pick(HOME.line, lang) };
  if (id === undefined) return null;
  switch (kind) {
    case 'course': {
      if (!/^\d+$/.test(id)) return null;
      const s = getSession(Number(id), lang);
      if (!s) return null;
      const total = getSessions(lang).length;
      const kicker = `${pick(COURSE, lang)} · ${pick(SESSION_OF, lang).replace('{n}', String(s.n)).replace('{total}', String(total))}`;
      return { kicker, title: first(s.title, getSession(s.n)?.title, pick(COURSE, lang)), line: first(s.question, getSession(s.n)?.question) || undefined };
    }
    case 'study': {
      if (!/^\d+$/.test(id)) return null;
      const l = getLesson(Number(id), lang);
      if (!l) return null;
      return { kicker: `${pick(TRACK_META[l.track].name, lang)} · ${pick(LESSON, lang)} ${l.trackPos}`, title: first(l.title, getLesson(l.n)?.title, pick(STUDY, lang)), line: first(l.question, getLesson(l.n)?.question) || undefined };
    }
    case 'questions': {
      const q = getQuestion(id, lang);
      if (!q) return null;
      return { kicker: pick(QUESTION, lang), title: first(q.title, getQuestion(id)?.title), line: first(q.short, getQuestion(id)?.short) || undefined };
    }
    case 'practices': {
      const p = getPractice(id, lang);
      if (!p) return null;
      return { kicker: pick(PRACTICE, lang), title: first(p.title, getPractice(id)?.title), line: first(p.short, getPractice(id)?.short) || undefined };
    }
    default:
      return null;
  }
}

/** Every card, in every language: the route's generateStaticParams. */
export function cardParams(): { lang: Lang; card: string[] }[] {
  const cards: string[][] = [
    ['home'],
    ...getSessions().map((s) => ['course', String(s.n)]),
    ...getLessons().map((l) => ['study', String(l.n)]),
    ...getQuestions('en').map((q) => ['questions', q.slug]),
    ...getPractices('en').map((p) => ['practices', p.slug]),
  ];
  return LANGS.flatMap((lang) => cards.map((card) => ({ lang, card })));
}

export const cardLang = (s: string): Lang | null => (isLang(s) ? s : null);
