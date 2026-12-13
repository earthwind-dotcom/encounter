import type { Lang, Plural } from './i18n';

type T = Record<Lang, string>;

/**
 * Finishing well: the words and keys for /course/complete, /study/complete, Session 1's first
 * impression and Session 13's "Then and now". Kept apart from the pages so tests can read them.
 *
 * Rules (docs/EDITORIAL.md, ROADMAP P3): progress counts finished sessions, lessons, notes and
 * practice days, never answers about faith. The three doors only link to the matching section of
 * the offer page; choosing one saves nothing and tells no one.
 */

/** Notes kept under fixed keys (the `notes` table, the same store as a session's own notes). */
export const FIRST_IMPRESSION_KEY = 'course:first-impression';
export const COURSE_CHANGED_KEY = 'course:changed';
export const STUDY_CHANGED_KEY = 'study:changed';

/** The anchored sections of the offer page the three doors open. */
export const OFFER_HREF = '/course/pathway/offer';
export const DOOR_IDS = ['yes', 'not-yet', 'no'] as const;
export type DoorId = (typeof DOOR_IDS)[number];
export const doorHref = (id: DoorId) => `${OFFER_HREF}#${id}`;

/** "1 session" / "13 sessions", and the other counted words on the finish pages. */
export const SESSION_WORD: Plural = { en: { one: 'session', other: 'sessions' }, es: { one: 'sesión', other: 'sesiones' }, pt: { one: 'sessão', other: 'sessões' } };
export const LESSON_WORD: Plural = { en: { one: 'lesson', other: 'lessons' }, es: { one: 'lección', other: 'lecciones' }, pt: { one: 'lição', other: 'lições' } };

/** Words shared by both finish pages. */
export const FINISH = {
  privacy: { en: 'Private to you. Saved as you type, stored on our server, never shared.', es: 'Privado. Se guarda mientras escribes, en nuestro servidor, y nunca se comparte.', pt: 'Privado. Salva enquanto você escreve, no nosso servidor, e nunca é compartilhado.' },
  changedLabel: { en: 'Has anything changed?', es: '¿Ha cambiado algo?', pt: 'Algo mudou?' },
  doorsKicker: { en: 'Three honest answers', es: 'Tres respuestas honestas', pt: 'Três respostas honestas' },
  doorsTitle: { en: 'Where does this leave you?', es: '¿Dónde te deja esto?', pt: 'Onde isso deixa você?' },
  doorsBody: {
    en: 'Each of these is a real answer. Pick the one that’s true today. Nothing is saved when you choose, nobody is told, and you can come back to the others any time.',
    es: 'Cada una es una respuesta real. Elige la que sea verdad hoy. No se guarda nada al elegir, no se le avisa a nadie, y puedes volver a las otras cuando quieras.',
    pt: 'Cada uma é uma resposta real. Escolha a que for verdade hoje. Nada é salvo quando você escolhe, ninguém fica sabendo, e você pode voltar às outras quando quiser.',
  },
  alreadyYes: { en: 'Already said yes, today or long ago? What comes next, at your pace:', es: '¿Ya dijiste que sí, hoy o hace tiempo? Lo que sigue, a tu ritmo:', pt: 'Já disse sim, hoje ou há muito tempo? O que vem depois, no seu ritmo:' },
  keepGoing: { en: 'Or keep going', es: 'O sigue adelante', pt: 'Ou continue' },
  home: { en: 'Back to your home', es: 'Volver a tu inicio', pt: 'Voltar ao seu início' },
  notFinished: { en: 'A few are still open:', es: 'Aún quedan algunas abiertas:', pt: 'Algumas ainda estão abertas:' },
  pickUp: { en: 'Pick up', es: 'Retomar', pt: 'Retomar' },
  group: { en: 'Do it with a group', es: 'Hazlo con un grupo', pt: 'Faça com um grupo' },
  talk: { en: 'Talk to a real person', es: 'Habla con una persona real', pt: 'Fale com uma pessoa real' },
} satisfies Record<string, T>;

export const DOORS: Record<DoorId, { label: T; body: T }> = {
  yes: {
    label: { en: 'Yes, I want to start', es: 'Sí, quiero empezar', pt: 'Sim, quero começar' },
    body: {
      en: 'What following Jesus looks like from here, in plain words, and a few small first steps.',
      es: 'Cómo se ve seguir a Jesús desde aquí, en palabras sencillas, y algunos primeros pasos pequeños.',
      pt: 'Como é seguir Jesus a partir daqui, em palavras simples, e alguns primeiros passos pequenos.',
    },
  },
  'not-yet': {
    label: { en: 'Not yet', es: 'Todavía no', pt: 'Ainda não' },
    body: {
      en: 'Room to keep looking: practices to try and questions still open. Come back any time.',
      es: 'Espacio para seguir buscando: prácticas para probar y preguntas todavía abiertas. Vuelve cuando quieras.',
      pt: 'Espaço para continuar olhando: práticas para experimentar e perguntas ainda abertas. Volte quando quiser.',
    },
  },
  no: {
    label: { en: 'No, but thanks', es: 'No, pero gracias', pt: 'Não, mas obrigado' },
    body: {
      en: 'A real answer, and you’re free to give it. Everything here stays open to you.',
      es: 'Una respuesta real, y tienes toda la libertad de darla. Todo aquí sigue abierto para ti.',
      pt: 'Uma resposta real, e você é livre para dá-la. Tudo aqui continua aberto para você.',
    },
  },
};

/** /course/complete */
export const COURSE_FINISH = {
  kicker: { en: 'The course · the end', es: 'El curso · el final', pt: 'O curso · o fim' },
  title: { en: 'You walked the {sessions} sessions.', es: 'Recorriste las {sessions} sesiones.', pt: 'Você percorreu as {sessions} sessões.' },
  titlePartial: { en: 'You reached the end of the course.', es: 'Llegaste al final del curso.', pt: 'Você chegou ao fim do curso.' },
  dek: {
    en: 'From a first impression of Mark 1 to a question about the church. Whatever you make of it, you read it for yourself, at your own pace. That is worth stopping for.',
    es: 'Desde una primera impresión de Marcos 1 hasta una pregunta sobre la iglesia. Pienses lo que pienses, lo leíste por tu cuenta, a tu ritmo. Eso merece una pausa.',
    pt: 'De uma primeira impressão de Marcos 1 até uma pergunta sobre a igreja. Seja o que for que você pense, você leu por conta própria, no seu ritmo. Isso merece uma pausa.',
  },
  walked: { en: 'Sessions walked', es: 'Sesiones recorridas', pt: 'Sessões percorridas' },
  notes: { en: 'Notes you wrote', es: 'Notas que escribiste', pt: 'Notas que você escreveu' },
  practice: { en: 'Days you tried a practice', es: 'Días que probaste una práctica', pt: 'Dias em que você experimentou uma prática' },
  of: { en: 'of', es: 'de', pt: 'de' },
  changedHint: {
    en: 'Not about the right answer. About you: what you think of Jesus, of the Gospels, of yourself, compared with Session 1. A sentence is enough.',
    es: 'No se trata de la respuesta correcta. Se trata de ti: lo que piensas de Jesús, de los evangelios, de ti mismo, comparado con la sesión 1. Una frase basta.',
    pt: 'Não é sobre a resposta certa. É sobre você: o que você pensa de Jesus, dos evangelhos, de si mesmo, comparado com a sessão 1. Uma frase basta.',
  },
  placeholder: { en: 'When I started, I thought… Now…', es: 'Cuando empecé, pensaba… Ahora…', pt: 'Quando comecei, eu pensava… Agora…' },
  firstKicker: { en: 'You wrote in Session 1', es: 'Escribiste en la sesión 1', pt: 'Você escreveu na sessão 1' },
  study: { en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' },
  studyBody: { en: 'Read any passage for yourself, with a notebook that keeps your work.', es: 'Lee cualquier pasaje por tu cuenta, con un cuaderno que guarda tu trabajo.', pt: 'Leia qualquer passagem por conta própria, com um caderno que guarda seu trabalho.' },
} satisfies Record<string, T>;

/** /study/complete */
export const STUDY_FINISH = {
  kicker: { en: 'Reading the Bible Well · the end', es: 'Leer bien la Biblia · el final', pt: 'Ler bem a Bíblia · o fim' },
  title: { en: 'You learned to read it for yourself.', es: 'Aprendiste a leerla por tu cuenta.', pt: 'Você aprendeu a ler por conta própria.' },
  titlePartial: { en: 'You reached the end of the course.', es: 'Llegaste al final del curso.', pt: 'Você chegou ao fim do curso.' },
  dek: {
    en: 'Slow reading, the world behind the text, the words underneath, the kinds of writing. The steps are yours now, for any passage you open.',
    es: 'Leer despacio, el mundo detrás del texto, las palabras de fondo, los tipos de escritura. Los pasos ya son tuyos, para cualquier pasaje que abras.',
    pt: 'Ler devagar, o mundo por trás do texto, as palavras por baixo, os tipos de escrita. Os passos agora são seus, para qualquer passagem que você abrir.',
  },
  walked: { en: 'Lessons done', es: 'Lecciones hechas', pt: 'Lições feitas' },
  answers: { en: 'Notebook answers', es: 'Respuestas en el cuaderno', pt: 'Respostas no caderno' },
  passages: { en: 'Passages studied', es: 'Pasajes estudiados', pt: 'Passagens estudadas' },
  of: { en: 'of', es: 'de', pt: 'de' },
  changedHint: {
    en: 'In how you read, or in what you found when you did. A sentence is enough.',
    es: 'En cómo lees, o en lo que encontraste al hacerlo. Una frase basta.',
    pt: 'Em como você lê, ou no que encontrou ao ler. Uma frase basta.',
  },
  placeholder: { en: 'I used to read the Bible… Now…', es: 'Antes leía la Biblia… Ahora…', pt: 'Eu lia a Bíblia… Agora…' },
  notebook: { en: 'Read your whole study', es: 'Lee todo tu estudio', pt: 'Leia todo o seu estudo' },
  notebookBody: { en: 'Every answer you wrote, on one page, ready to print.', es: 'Todas tus respuestas, en una página, lista para imprimir.', pt: 'Todas as suas respostas, numa página, pronta para imprimir.' },
  course: { en: 'The Course', es: 'El curso', pt: 'O curso' },
  courseBody: { en: '{Sessions} sessions, each one honest question and one text to read for yourself.', es: '{Sessions} sesiones, cada una con una pregunta honesta y un texto para leer por tu cuenta.', pt: '{Sessions} sessões, cada uma com uma pergunta honesta e um texto para ler por conta própria.' },
} satisfies Record<string, T>;

/** Session 1's first impression, and Session 13's look back at it. */
export const IMPRESSION = {
  kicker: { en: 'Keep it', es: 'Guárdala', pt: 'Guarde' },
  label: { en: 'Write your first impression here', es: 'Escribe aquí tu primera impresión', pt: 'Escreva aqui sua primeira impressão' },
  hint: {
    en: 'After reading Mark 1 as if for the first time: three or four honest sentences, good or bad. You’ll come back to it in Session 13.',
    es: 'Después de leer Marcos 1 como si fuera la primera vez: tres o cuatro frases honestas, buenas o malas. Volverás a ella en la sesión 13.',
    pt: 'Depois de ler Marcos 1 como se fosse a primeira vez: três ou quatro frases honestas, boas ou ruins. Você vai voltar a ela na sessão 13.',
  },
  placeholder: { en: 'Reading Mark 1, I noticed…', es: 'Al leer Marcos 1, noté…', pt: 'Lendo Marcos 1, eu percebi…' },
  signIn: {
    en: 'With a free account, your first impression is kept here, private to you, and Session 13 shows it back to you.',
    es: 'Con una cuenta gratis, tu primera impresión se guarda aquí, privada, y la sesión 13 te la muestra de nuevo.',
    pt: 'Com uma conta grátis, sua primeira impressão fica guardada aqui, privada, e a sessão 13 mostra de novo para você.',
  },
  thenKicker: { en: 'Then and now', es: 'Antes y ahora', pt: 'Antes e agora' },
  thenTitle: { en: 'What you wrote in Session 1', es: 'Lo que escribiste en la sesión 1', pt: 'O que você escreveu na sessão 1' },
  thenPrompt: { en: 'Read what you wrote in Session 1. What moved, and what didn’t?', es: 'Lee lo que escribiste en la sesión 1. ¿Qué se movió y qué no?', pt: 'Leia o que você escreveu na sessão 1. O que mudou, e o que não mudou?' },
  thenEmpty: {
    en: 'In Session 1 you were asked to write a first impression of Mark 1. There’s nothing saved from then, and that’s fine. If you like, read Mark 1 again tonight and notice what you see now.',
    es: 'En la sesión 1 se te pidió escribir una primera impresión de Marcos 1. No hay nada guardado de entonces, y está bien. Si quieres, vuelve a leer Marcos 1 esta noche y fíjate en lo que ves ahora.',
    pt: 'Na sessão 1 você foi convidado a escrever uma primeira impressão de Marcos 1. Não há nada salvo daquela vez, e tudo bem. Se quiser, leia Marcos 1 de novo hoje à noite e repare no que você vê agora.',
  },
  thenPrivate: { en: 'Private to you: no facilitator or group sees this.', es: 'Privado: ningún facilitador ni grupo ve esto.', pt: 'Privado: nenhum facilitador ou grupo vê isto.' },
  openSession1: { en: 'Open Session 1', es: 'Abrir la sesión 1', pt: 'Abrir a sessão 1' },
} satisfies Record<string, T>;

/** What to show in "Then and now": the first impression, or Session 1's own notes if that's where it went. */
export function firstImpression(notes: Partial<Record<string, string>>): string {
  return (notes[FIRST_IMPRESSION_KEY] ?? '').trim() || (notes['course:1'] ?? '').trim();
}

/** The phone bar's centre button words (LessonComplete `nextStep` / `finish`). */
export const BAR = {
  nextStep: { en: 'Next step', es: 'Siguiente paso', pt: 'Próximo passo' },
  finish: { en: 'Finish', es: 'Terminar', pt: 'Concluir' },
} satisfies Record<string, T>;
