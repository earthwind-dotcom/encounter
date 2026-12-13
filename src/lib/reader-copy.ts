import { pick, type Lang } from './i18n';
import { autosaveLabels } from './autosave-copy';
import type { ReaderLabels } from '@/components/lms/lesson-reader';

/** The lesson reader's own words (L4), for sessions and study lessons, in every language. */
export const READER = {
  railSession: { en: 'In this session', es: 'En esta sesión', pt: 'Nesta sessão' },
  railLesson: { en: 'In this lesson', es: 'En esta lección', pt: 'Nesta lição' },
  of: { en: '{i} of {n}', es: '{i} de {n}', pt: '{i} de {n}' },
  steps: { en: 'Steps', es: 'Pasos', pt: 'Passos' },
  skip: { en: 'Skip to the text', es: 'Ir al texto', pt: 'Ir para o texto' },
  passed: { en: 'read', es: 'leído', pt: 'lido' },
  here: { en: 'you are here', es: 'estás aquí', pt: 'você está aqui' },
  done: { en: 'done', es: 'hecho', pt: 'feito' },
  keys: {
    en: '<kbd>J</kbd> <kbd>K</kbd> or arrow keys move between steps',
    es: '<kbd>J</kbd> <kbd>K</kbd> o las flechas pasan de un paso a otro',
    pt: '<kbd>J</kbd> <kbd>K</kbd> ou as setas passam de um passo a outro',
  },
  next: { en: 'Next', es: 'Siguiente', pt: 'Próxima' },
  prev: { en: 'Previous', es: 'Anterior', pt: 'Anterior' },
  allSessions: { en: 'All sessions', es: 'Todas las sesiones', pt: 'Todas as sessões' },
  allLessons: { en: 'All lessons', es: 'Todas las lecciones', pt: 'Todas as lições' },
  notes: { en: 'Your notes', es: 'Tus notas', pt: 'Suas notas' },
  notesHintSession: {
    en: 'Write as you read: what stood out, what you’d ask. It saves as you type.',
    es: 'Escribe mientras lees: lo que te llamó la atención, lo que preguntarías. Se guarda mientras escribes.',
    pt: 'Escreva enquanto lê: o que chamou sua atenção, o que você perguntaria. Salva enquanto você escreve.',
  },
  notesHintLesson: {
    en: 'Notes on the lesson itself. Your work on your passage goes in the notebook at the end.',
    es: 'Notas sobre la lección. Tu trabajo con tu pasaje va en el cuaderno, al final.',
    pt: 'Notas sobre a lição. Seu trabalho com sua passagem vai no caderno, no fim.',
  },
  notesPrivate: { en: 'Private to you: stored on our server, never shared.', es: 'Privado: se guarda en nuestro servidor y nunca se comparte.', pt: 'Privado: fica no nosso servidor e nunca é compartilhado.' },
  openNotes: { en: 'Open beside the text', es: 'Abrir junto al texto', pt: 'Abrir ao lado do texto' },
  hideNotes: { en: 'Fold the notes away', es: 'Plegar las notas', pt: 'Recolher as notas' },
  close: { en: 'Close', es: 'Cerrar', pt: 'Fechar' },
  signInNotes: {
    en: 'Notes are private to you. A free account keeps them with the session, on any device.',
    es: 'Tus notas son privadas. Una cuenta gratis las guarda con la sesión, en cualquier dispositivo.',
    pt: 'Suas notas são privadas. Uma conta grátis as guarda com a sessão, em qualquer aparelho.',
  },
  signIn: { en: 'Create a free account', es: 'Crear una cuenta gratis', pt: 'Criar uma conta grátis' },
  notebook: { en: 'Go to your notebook for this lesson', es: 'Ir a tu cuaderno de esta lección', pt: 'Ir para o seu caderno desta lição' },
  read: { en: 'Read the text', es: 'Lee el texto', pt: 'Leia o texto' },
  practice: { en: 'This week’s practice', es: 'La práctica de esta semana', pt: 'A prática desta semana' },
  questions: { en: 'Questions it raises', es: 'Preguntas que abre', pt: 'Perguntas que levanta' },
  firstImpression: { en: 'Your first impression', es: 'Tu primera impresión', pt: 'Sua primeira impressão' },
  endSession: { en: 'Mark the session done', es: 'Marcar la sesión como hecha', pt: 'Marcar a sessão como feita' },
  endLesson: { en: 'Mark the lesson done', es: 'Marcar la lección como hecha', pt: 'Marcar a lição como feita' },
  doneSession: { en: 'Session done', es: 'Sesión hecha', pt: 'Sessão feita' },
  doneLesson: { en: 'Lesson done', es: 'Lección hecha', pt: 'Lição feita' },
} satisfies Record<string, Record<Lang, string>>;

export function readerLabels(lang: Lang, kind: 'session' | 'lesson'): ReaderLabels {
  const c = (k: keyof typeof READER) => pick(READER[k], lang);
  return {
    rail: c(kind === 'session' ? 'railSession' : 'railLesson'),
    of: c('of'),
    steps: c('steps'),
    skip: c('skip'),
    passed: c('passed'),
    here: c('here'),
    done: c('done'),
    keys: c('keys'),
    next: c('next'),
    prev: c('prev'),
    all: c(kind === 'session' ? 'allSessions' : 'allLessons'),
    notes: c('notes'),
    notesHint: c(kind === 'session' ? 'notesHintSession' : 'notesHintLesson'),
    notesPrivate: c('notesPrivate'),
    openNotes: c('openNotes'),
    hideNotes: c('hideNotes'),
    close: c('close'),
    signInNotes: c('signInNotes'),
    signIn: c('signIn'),
    notebook: kind === 'lesson' ? c('notebook') : undefined,
    autosave: autosaveLabels(lang),
  };
}
