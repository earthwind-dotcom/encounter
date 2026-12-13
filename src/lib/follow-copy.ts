import type { Lang } from './i18n';

type T = Record<Lang, string>;

/**
 * After the yes (critic panel F39 F40 F170): /follow, where someone who has said yes, or thinks
 * they might, lands; Stage 2 "Rhythm" (/follow/rhythm), a hub built from the existing practices and
 * Hard Questions; Stage 3 "Threshold" (/follow/threshold), what baptism and joining a church
 * involve. All public. Nothing here records a yes, counts one, or sets a date (ROADMAP P3, P12).
 *
 * Pure and dependency-free: pages, the stage panel, the finish pages and tests share it.
 */
export const FOLLOW_HREF = '/follow';
export const RHYTHM_HREF = '/follow/rhythm';
/** The new-follower track (F41 F35): /follow/first-weeks/<slug>, listed on /follow#first-weeks. */
export const FIRST_WEEKS_BASE = '/follow/first-weeks';
export const firstWeeksHref = (slug: string) => `${FIRST_WEEKS_BASE}/${slug}`;
export const THRESHOLD_HREF = '/follow/threshold';

/** Private notebook keys (the `notes` table, the same store as a session's notes). */
export const THRESHOLD_KEY = 'follow:threshold';
export const SERVE_KEY = 'follow:serve';

/** The Hard Questions people most often carry into following, in the order Rhythm lists them. */
export const OPEN_QUESTIONS = ['doubt', 'unanswered-prayer', 'suffering', 'church-hurt-me', 'other-religions', 'following-day-to-day'] as const;
/** Practices Rhythm offers for "keep one for two weeks" (reading and rest have their own movements). */
export const RHYTHM_READ = 'read-mark';
export const RHYTHM_REST = ['sabbath-hour', 'lament'] as const;

/** The stage names, the same wherever they appear (PR #58 uses them in the gospel guide). */
export const STAGE_NAMES = {
  rhythm: { en: 'Stage 2: Rhythm', es: 'Etapa 2: Ritmo', pt: 'Etapa 2: Ritmo' },
  threshold: { en: 'Stage 3: Threshold', es: 'Etapa 3: Umbral', pt: 'Etapa 3: Limiar' },
} satisfies Record<string, T>;

/** The /follow hub. */
export const FOLLOW = {
  name: { en: 'After the yes', es: 'Después del sí', pt: 'Depois do sim' },
  title: { en: 'What comes next, at your pace.', es: 'Lo que sigue, a tu ritmo.', pt: 'O que vem depois, no seu ritmo.' },
  dek: {
    en: 'If you’ve said yes to Jesus, or think you might, this is what the next part can look like. Nothing here is a test, a deadline or a scoreboard. Nobody is counting, and nothing on this page records that you came.',
    es: 'Si le dijiste que sí a Jesús, o crees que podrías, así puede verse lo que sigue. Nada aquí es un examen, una fecha límite ni un marcador. Nadie lleva la cuenta, y nada en esta página registra que viniste.',
    pt: 'Se você disse sim a Jesus, ou acha que talvez diga, é assim que a próxima parte pode ser. Nada aqui é prova, prazo ou placar. Ninguém está contando, e nada nesta página registra que você veio.',
  },
  tonightKicker: { en: 'Tonight, if you like', es: 'Esta noche, si quieres', pt: 'Hoje à noite, se quiser' },
  tonightTitle: { en: 'Three small things', es: 'Tres cosas pequeñas', pt: 'Três coisas pequenas' },
  pray: { en: 'Tell him, in your own words', es: 'Díselo, con tus propias palabras', pt: 'Diga a ele, com suas próprias palavras' },
  prayBody: {
    en: 'There are no right words and no right place. Out loud, in your head, or written down. If it helps, the offer has a short prayer to start from.',
    es: 'No hay palabras correctas ni un lugar correcto. En voz alta, en tu mente o por escrito. Si te ayuda, la invitación tiene una oración breve para empezar.',
    pt: 'Não há palavras certas nem lugar certo. Em voz alta, na sua cabeça ou por escrito. Se ajudar, o convite tem uma oração curta para começar.',
  },
  prayLink: { en: 'The prayer, in plain words', es: 'La oración, en palabras sencillas', pt: 'A oração, em palavras simples' },
  roadKicker: { en: 'The road from here', es: 'El camino desde aquí', pt: 'O caminho daqui' },
  roadTitle: { en: 'Two places to live for a while', es: 'Dos lugares para quedarte un tiempo', pt: 'Dois lugares para ficar um tempo' },
  roadBody: {
    en: 'Take them in any order, or one without the other. The door goes both ways, and nobody keeps a list.',
    es: 'En el orden que quieras, o uno sin el otro. La puerta abre en los dos sentidos, y nadie lleva una lista.',
    pt: 'Na ordem que quiser, ou um sem o outro. A porta abre para os dois lados, e ninguém mantém uma lista.',
  },
  rhythmBody: {
    en: 'A way of living to settle into: read a Gospel slowly, keep one practice, rest, serve someone, and keep your questions.',
    es: 'Una manera de vivir para acomodarte: leer un evangelio despacio, sostener una práctica, descansar, servir a alguien y conservar tus preguntas.',
    pt: 'Um jeito de viver para se acomodar: ler um evangelho devagar, manter uma prática, descansar, servir alguém e guardar suas perguntas.',
  },
  thresholdBody: {
    en: 'What following asks and what it doesn’t, what baptism and joining a church involve, and what stays the same. Read it before you decide anything.',
    es: 'Lo que pide seguirlo y lo que no, lo que implican el bautismo y unirse a una iglesia, y lo que sigue igual. Léelo antes de decidir nada.',
    pt: 'O que segui-lo pede e o que não pede, o que o batismo e entrar numa igreja envolvem, e o que continua igual. Leia antes de decidir qualquer coisa.',
  },
  open: { en: 'Open', es: 'Abrir', pt: 'Abrir' },
  unsureTitle: { en: 'Not sure after all?', es: '¿Ya no estás tan seguro?', pt: 'Não tem mais tanta certeza?' },
  unsureBody: {
    en: 'Changing your mind is allowed, and so is “not yet”. Nothing you read here was saved as an answer.',
    es: 'Cambiar de opinión está permitido, y «todavía no» también. Nada de lo que leíste aquí se guardó como respuesta.',
    pt: 'Mudar de ideia é permitido, e “ainda não” também. Nada do que você leu aqui foi salvo como resposta.',
  },
  notYet: { en: 'What “not yet” can look like', es: 'Cómo puede verse «todavía no»', pt: 'Como pode ser o “ainda não”' },
  offer: { en: 'Read the offer again, in plain words', es: 'Vuelve a leer la invitación, en palabras sencillas', pt: 'Leia o convite de novo, em palavras simples' },
} satisfies Record<string, T>;

/** Stage 2: Rhythm. Six movements, any order, no graduation. */
export const RHYTHM = {
  title: { en: 'A rhythm to live in, not a course to finish.', es: 'Un ritmo para vivir, no un curso para terminar.', pt: 'Um ritmo para viver, não um curso para terminar.' },
  dek: {
    en: 'Half as much reading, twice as much practice. Six movements you can take in any order, at any speed. Stay as long as it helps.',
    es: 'La mitad de lectura y el doble de práctica. Seis movimientos que puedes tomar en cualquier orden, a cualquier velocidad. Quédate el tiempo que te ayude.',
    pt: 'Metade da leitura, o dobro da prática. Seis movimentos que você pode fazer em qualquer ordem, em qualquer velocidade. Fique pelo tempo que ajudar.',
  },
  movement: { en: 'Movement', es: 'Movimiento', pt: 'Movimento' },
  readTitle: { en: 'Read a whole Gospel, slowly', es: 'Lee un evangelio entero, despacio', pt: 'Leia um evangelho inteiro, devagar' },
  readBody: {
    en: 'Start with Mark, the shortest. Read it once from beginning to end, the way it was first heard. Then go back through it about two chapters at a sitting, until you can open the text and read it without a guide over your shoulder.',
    es: 'Empieza por Marcos, el más corto. Léelo una vez de principio a fin, como se escuchó al principio. Luego recórrelo de nuevo, unos dos capítulos cada vez, hasta que puedas abrir el texto y leerlo sin un guía a tu lado.',
    pt: 'Comece por Marcos, o mais curto. Leia uma vez do começo ao fim, do jeito que foi ouvido no início. Depois volte, uns dois capítulos de cada vez, até conseguir abrir o texto e ler sem um guia ao seu lado.',
  },
  readOpen: { en: 'Open Mark 1 in the reader', es: 'Abre Marcos 1 en el lector', pt: 'Abra Marcos 1 no leitor' },
  practiceTitle: { en: 'Keep one practice for two weeks', es: 'Sostén una práctica durante dos semanas', pt: 'Mantenha uma prática por duas semanas' },
  practiceBody: {
    en: 'Pick one. Try it for a fortnight, then notice honestly what broke and what held. Keep it, or try another. One at a time is plenty.',
    es: 'Elige una. Pruébala durante dos semanas y luego fíjate con honestidad en qué se rompió y qué se sostuvo. Quédate con ella o prueba otra. Una a la vez es suficiente.',
    pt: 'Escolha uma. Experimente por duas semanas e depois repare com honestidade no que quebrou e no que se manteve. Fique com ela ou tente outra. Uma de cada vez é suficiente.',
  },
  practiceAside: {
    en: 'Each practice has an “I did it today” box. It keeps your days, private to you, and nothing else.',
    es: 'Cada práctica tiene una casilla «Lo hice hoy». Guarda tus días, solo para ti, y nada más.',
    pt: 'Cada prática tem um botão “Fiz hoje”. Ele guarda seus dias, só para você, e mais nada.',
  },
  restTitle: { en: 'Rest, and honest prayer', es: 'Descanso, y oración honesta', pt: 'Descanso, e oração honesta' },
  restBody: {
    en: 'Two old practices for the weeks that are full or heavy: an hour set apart from work, and a prayer that says plainly what’s wrong.',
    es: 'Dos prácticas antiguas para las semanas llenas o pesadas: una hora apartada del trabajo, y una oración que dice con claridad lo que está mal.',
    pt: 'Duas práticas antigas para as semanas cheias ou pesadas: uma hora separada do trabalho, e uma oração que diz com clareza o que está errado.',
  },
  serveTitle: { en: 'One act of service', es: 'Un acto de servicio', pt: 'Um ato de serviço' },
  serveBody: {
    en: 'Choose one thing to do for someone else this month, something small and real. Not a project, and not to be seen. Afterwards, write down what it showed you.',
    es: 'Elige una cosa para hacer por otra persona este mes, algo pequeño y real. No un proyecto, ni para que te vean. Después, escribe lo que te mostró.',
    pt: 'Escolha uma coisa para fazer por outra pessoa este mês, algo pequeno e real. Não um projeto, nem para ser visto. Depois, escreva o que isso mostrou a você.',
  },
  serveLabel: { en: 'What did it show you?', es: '¿Qué te mostró?', pt: 'O que isso mostrou a você?' },
  serveHint: {
    en: 'What you did, what it stirred up, and whether you met God in it or didn’t. Both are worth writing down.',
    es: 'Lo que hiciste, lo que removió en ti, y si encontraste a Dios en eso o no. Las dos cosas vale la pena escribirlas.',
    pt: 'O que você fez, o que isso mexeu em você, e se você encontrou Deus nisso ou não. As duas coisas valem ser escritas.',
  },
  servePlaceholder: { en: 'This month I…', es: 'Este mes yo…', pt: 'Este mês eu…' },
  questionsTitle: { en: 'The questions still open', es: 'Las preguntas todavía abiertas', pt: 'As perguntas ainda abertas' },
  questionsBody: {
    en: 'Saying yes doesn’t close your questions, and it isn’t meant to. These are the ones people most often carry with them. Both sides, how sure anyone can be, and no pretending.',
    es: 'Decir que sí no cierra tus preguntas, ni tiene por qué. Estas son las que la gente lleva consigo más a menudo. Los dos lados, qué tan seguro se puede estar, y sin fingir.',
    pt: 'Dizer sim não fecha suas perguntas, nem precisa. Estas são as que as pessoas mais carregam consigo. Os dois lados, quanta certeza é possível ter, e sem fingir.',
  },
  questionsAside: {
    en: 'Every answer labels how sure anyone can be, with five labels and only five:',
    es: 'Cada respuesta indica qué tan seguro se puede estar, con cinco etiquetas y solo cinco:',
    pt: 'Cada resposta indica quanta certeza é possível ter, com cinco rótulos e só cinco:',
  },
  whereTitle: { en: 'Where are you now?', es: '¿Dónde estás ahora?', pt: 'Onde você está agora?' },
  whereBody: {
    en: 'Every so often, stop and ask. Your answer is private, you can change it or clear it any time, and “not for me” is a real answer.',
    es: 'De vez en cuando, detente y pregúntate. Tu respuesta es privada, puedes cambiarla o borrarla cuando quieras, y «no es para mí» también es una respuesta.',
    pt: 'De vez em quando, pare e pergunte. Sua resposta é privada, você pode mudar ou apagar quando quiser, e “não é para mim” também é uma resposta.',
  },
  whereAside: {
    en: 'Nobody else sees your answer, not a facilitator and not a group. It is never counted or shared.',
    es: 'Nadie más ve tu respuesta, ni un facilitador ni un grupo. Nunca se cuenta ni se comparte.',
    pt: 'Ninguém mais vê sua resposta, nem um facilitador nem um grupo. Ela nunca é contada nem compartilhada.',
  },
  whereLink: { en: 'Answer privately', es: 'Responde en privado', pt: 'Responda em particular' },
  endTitle: { en: 'No graduation', es: 'Sin graduación', pt: 'Sem formatura' },
  endBody: {
    en: 'You move on to Stage 3 when you choose to, stay here as long as it’s useful, or step out. The door goes both ways, and nobody keeps a list.',
    es: 'Pasas a la Etapa 3 cuando tú lo decides, te quedas aquí el tiempo que te sirva, o te sales. La puerta abre en los dos sentidos, y nadie lleva una lista.',
    pt: 'Você passa para a Etapa 3 quando escolher, fica aqui pelo tempo que for útil, ou sai. A porta abre para os dois lados, e ninguém mantém uma lista.',
  },
  thresholdLink: { en: 'Read Stage 3: Threshold', es: 'Lee la Etapa 3: Umbral', pt: 'Leia a Etapa 3: Limiar' },
} satisfies Record<string, T>;

/** The first weeks: four short pieces at the consensus level, each with a practice and a notebook field. */
export const FIRST = {
  name: { en: 'The first weeks', es: 'Las primeras semanas', pt: 'As primeiras semanas' },
  title: { en: 'Four short pieces for the first weeks', es: 'Cuatro textos breves para las primeras semanas', pt: 'Quatro textos curtos para as primeiras semanas' },
  body: {
    en: 'What Christians broadly share, not one church’s view: the Creed, the Table, finding a healthy church, and doubt after a yes. Each takes a few minutes, ends with one small thing to try, and leaves the rest to the church you join.',
    es: 'Lo que los cristianos comparten en general, no la postura de una sola iglesia: el Credo, la Mesa, encontrar una iglesia sana y la duda después del sí. Cada uno toma unos minutos, termina con una cosa pequeña para probar y deja lo demás a la iglesia a la que te unas.',
    pt: 'O que os cristãos compartilham em geral, não a visão de uma só igreja: o Credo, a Mesa, encontrar uma igreja saudável e a dúvida depois do sim. Cada um leva alguns minutos, termina com uma coisa pequena para experimentar e deixa o resto para a igreja em que você entrar.',
  },
  any: { en: 'Read them in any order.', es: 'Léelos en el orden que quieras.', pt: 'Leia na ordem que quiser.' },
  next: { en: 'Next in the first weeks', es: 'Lo siguiente en las primeras semanas', pt: 'O próximo nas primeiras semanas' },
  first: { en: 'Back to the first piece', es: 'Volver al primer texto', pt: 'Voltar ao primeiro texto' },
} satisfies Record<string, T>;

/** Words shared by the Threshold page (and the pieces that follow it). */
export const PIECE = {
  notebook: { en: 'In your notebook', es: 'En tu cuaderno', pt: 'No seu caderno' },
  privacy: { en: 'Private to you. Saved as you type, stored on our server, never shared.', es: 'Privado. Se guarda mientras escribes, en nuestro servidor, y nunca se comparte.', pt: 'Privado. Salva enquanto você escreve, no nosso servidor, e nunca é compartilhado.' },
  joinBody: {
    en: 'With a free account, what you write here is kept in your notebook, private to you.',
    es: 'Con una cuenta gratis, lo que escribas aquí se guarda en tu cuaderno, solo para ti.',
    pt: 'Com uma conta grátis, o que você escrever aqui fica guardado no seu caderno, só para você.',
  },
  joinTitle: { en: 'Want to keep what you write? It’s free.', es: '¿Quieres guardar lo que escribes? Es gratis.', pt: 'Quer guardar o que escreve? É grátis.' },
  talk: { en: 'Talk it through with a real person', es: 'Háblalo con una persona real', pt: 'Converse com uma pessoa real' },
  talkNote: {
    en: 'Nothing is sent, and nobody is told, until you write a message and press Send.',
    es: 'No se envía nada, ni se le avisa a nadie, hasta que escribas un mensaje y presiones Enviar.',
    pt: 'Nada é enviado, e ninguém fica sabendo, até você escrever uma mensagem e tocar em Enviar.',
  },
  tryThis: { en: 'Try this', es: 'Prueba esto', pt: 'Experimente' },
  sources: { en: 'Where this comes from', es: 'De dónde viene esto', pt: 'De onde vem isto' },
  back: { en: 'Back to After the yes', es: 'Volver a Después del sí', pt: 'Voltar para Depois do sim' },
} satisfies Record<string, T>;
