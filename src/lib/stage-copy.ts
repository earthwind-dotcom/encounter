import type { Lang } from './i18n';
import type { JourneyStage } from './journey';

type T = Record<Lang, string>;

/**
 * Words for the private stage picker and the panel that answers each choice (docs/EDITORIAL.md:
 * plain, second person, never pressure, free to say no). Kept apart from the component so tests can
 * read them. The "not for me" and "taking space" panels hold no persuasion and no count: they say
 * thank you, say nothing changes, and leave the door open. Only "taking space" offers a person, and
 * only as an option.
 */
export const STAGE_OPTIONS: { id: JourneyStage; label: T; hint: T }[] = [
  {
    id: 'curious',
    label: { en: 'Curious', es: 'Con curiosidad', pt: 'Curioso' },
    hint: { en: 'I’m looking into this. No commitments.', es: 'Estoy investigando. Sin compromisos.', pt: 'Estou investigando. Sem compromisso.' },
  },
  {
    id: 'exploring',
    label: { en: 'Exploring', es: 'Explorando', pt: 'Explorando' },
    hint: {
      en: 'I’m taking Jesus seriously and working through my questions.',
      es: 'Estoy tomando a Jesús en serio y trabajando mis preguntas.',
      pt: 'Estou levando Jesus a sério e trabalhando minhas perguntas.',
    },
  },
  {
    id: 'ready',
    label: { en: 'Ready to start', es: 'Listo para empezar', pt: 'Pronto para começar' },
    hint: { en: 'I think I want to follow Jesus.', es: 'Creo que quiero seguir a Jesús.', pt: 'Acho que quero seguir Jesus.' },
  },
  {
    id: 'following',
    label: { en: 'Following', es: 'Siguiéndolo', pt: 'Seguindo' },
    hint: { en: 'I’ve started following him.', es: 'Ya empecé a seguirlo.', pt: 'Já comecei a segui-lo.' },
  },
  {
    id: 'taking_space',
    label: { en: 'Taking space', es: 'Tomando distancia', pt: 'Dando um tempo' },
    hint: {
      en: 'I used to follow him, and I’m stepping back for now.',
      es: 'Antes lo seguía, y por ahora me estoy apartando un poco.',
      pt: 'Eu já o seguia, e por agora estou me afastando um pouco.',
    },
  },
  {
    id: 'not_for_me',
    label: { en: 'Not for me, for now', es: 'No es para mí, por ahora', pt: 'Não é para mim, por enquanto' },
    hint: {
      en: 'I’ve looked, and my answer is no. That’s a real answer.',
      es: 'Ya lo miré, y mi respuesta es no. También es una respuesta.',
      pt: 'Eu olhei, e minha resposta é não. Também é uma resposta.',
    },
  },
];

/** The three practices offered to someone ready or following; titles must match content/practices. */
export const FIRST_PRACTICES: { slug: string; title: T }[] = [
  { slug: 'read-mark', title: { en: 'Read Mark in one sitting', es: 'Lee Marcos de una sentada', pt: 'Leia Marcos de uma vez só' } },
  { slug: 'breath-prayer', title: { en: 'One sentence, said on a breath', es: 'Una frase, dicha en una respiración', pt: 'Uma frase, dita numa respiração' } },
  { slug: 'honest-check-in', title: { en: 'Tell one person how you really are', es: 'Dile a una persona cómo estás de verdad', pt: 'Conte a uma pessoa como você está de verdade' } },
];

/** Where the opt-in button goes. Nothing is sent until the person writes and presses Send there. */
export const CHECK_IN_HREF = '/talk?topic=follow';

export const STAGE_COPY = {
  legend: { en: 'Where are you with following Jesus?', es: '¿Dónde estás en cuanto a seguir a Jesús?', pt: 'Onde você está em relação a seguir Jesus?' },
  saved: { en: 'Saved. No facilitator or group sees it; only you and the site’s admin.', es: 'Guardado. Ningún facilitador ni grupo lo ve; solo tú y el administrador del sitio.', pt: 'Salvo. Nenhum facilitador ou grupo vê; só você e o administrador do site.' },
  close: { en: 'Close', es: 'Cerrar', pt: 'Fechar' },
  rather: { en: 'I’d rather not say', es: 'Prefiero no decirlo', pt: 'Prefiro não dizer' },
  ratherHint: { en: '(this clears your answer)', es: '(esto borra tu respuesta)', pt: '(isso apaga sua resposta)' },
  cleared: {
    en: 'Your answer is cleared. Nothing about it is kept.',
    es: 'Tu respuesta se borró. No se guarda nada de ella.',
    pt: 'Sua resposta foi apagada. Nada dela fica guardado.',
  },

  curious: {
    en: 'Look around at your own pace. A good place to start is a question you’ve always wondered about.',
    es: 'Mira con calma, a tu ritmo. Un buen lugar para empezar es una pregunta que siempre te has hecho.',
    pt: 'Olhe com calma, no seu ritmo. Um bom lugar para começar é uma pergunta que você sempre se fez.',
  },
  curiousLink: { en: 'Browse the Hard Questions', es: 'Ver las preguntas difíciles', pt: 'Ver as perguntas difíceis' },
  exploring: {
    en: 'Questions get clearer when you try something, not only read about it. The practices are small and take minutes.',
    es: 'Las preguntas se aclaran cuando pruebas algo, no solo cuando lees. Las prácticas son pequeñas y toman minutos.',
    pt: 'As perguntas ficam mais claras quando você experimenta algo, não só lê. As práticas são pequenas e levam minutos.',
  },
  exploringLink: { en: 'See the practices', es: 'Ver las prácticas', pt: 'Ver as práticas' },

  readyWelcome: {
    en: 'That’s a big thing to say, and you don’t need it all worked out first. Following Jesus starts small: time with him, a few honest habits, and other people.',
    es: 'Eso es algo grande de decir, y no necesitas tenerlo todo resuelto primero. Seguir a Jesús empieza en pequeño: tiempo con él, algunos hábitos honestos y otras personas.',
    pt: 'Isso é algo grande de dizer, e você não precisa ter tudo resolvido antes. Seguir Jesus começa pequeno: tempo com ele, alguns hábitos honestos e outras pessoas.',
  },
  followingWelcome: {
    en: 'Welcome. You’ve started something real, and you don’t have to walk it alone. Here are a few next steps, whenever you want them.',
    es: 'Te damos la bienvenida. Empezaste algo real, y no tienes que recorrerlo sin compañía. Aquí tienes algunos pasos, cuando los quieras.',
    pt: 'Boas-vindas. Você começou algo real, e não precisa caminhar sem companhia. Aqui estão alguns próximos passos, quando você quiser.',
  },
  nextTitle: { en: 'What happens next, if you want it', es: 'Lo que sigue, si lo quieres', pt: 'O que vem depois, se você quiser' },
  stepRead: { en: 'Read what following Jesus means, in plain words', es: 'Lee qué significa seguir a Jesús, en palabras sencillas', pt: 'Leia o que significa seguir Jesus, em palavras simples' },
  stepNext: { en: 'See what comes after a yes, at your pace', es: 'Mira lo que sigue después del sí, a tu ritmo', pt: 'Veja o que vem depois do sim, no seu ritmo' },
  stepPractice: { en: 'Try one practice this week', es: 'Prueba una práctica esta semana', pt: 'Experimente uma prática esta semana' },
  stepPerson: { en: 'Have someone walk with you', es: 'Que alguien te acompañe', pt: 'Ter alguém caminhando com você' },
  checkIn: {
    en: 'I’d like a real person to check in with me',
    es: 'Me gustaría que una persona real me acompañe',
    pt: 'Gostaria que uma pessoa real me acompanhasse',
  },
  checkInNote: {
    en: 'This opens a short form. Nothing is sent, and nobody is told, until you write a message and press Send.',
    es: 'Esto abre un formulario corto. No se envía nada, ni se le avisa a nadie, hasta que escribas un mensaje y presiones Enviar.',
    pt: 'Isso abre um formulário curto. Nada é enviado, e ninguém fica sabendo, até você escrever uma mensagem e tocar em Enviar.',
  },

  notForMe: {
    en: 'Thank you for saying so honestly. “No” is a real answer, and you’re free to give it. Nothing changes: your account, your notes and everything here stay just as they are, and nobody will follow up with you about it. If you ever want to look again, the door is open. If not, that’s all right too.',
    es: 'Gracias por decirlo con honestidad. «No» también es una respuesta, y tienes toda la libertad de darla. Nada cambia: tu cuenta, tus notas y todo lo de aquí siguen igual, y nadie te va a buscar por esto. Si algún día quieres volver a mirar, la puerta está abierta. Y si no, también está bien.',
    pt: 'Obrigado por dizer isso com sinceridade. “Não” também é uma resposta, e você é livre para dá-la. Nada muda: sua conta, suas anotações e tudo aqui continuam como estão, e ninguém vai procurar você por causa disso. Se um dia quiser olhar de novo, a porta está aberta. E se não quiser, tudo bem também.',
  },
  takingSpace: {
    en: 'Thank you for being honest about where you are. Stepping back can be the honest thing to do, and you don’t have to explain why. Nothing changes about your account, and nobody will chase you about it. Everything here stays open to you, at your own pace.',
    es: 'Gracias por decir con sinceridad dónde estás. Tomar distancia puede ser lo más honesto, y no tienes que explicar por qué. Nada cambia en tu cuenta, y nadie te va a presionar por esto. Todo aquí sigue abierto para ti, a tu propio ritmo.',
    pt: 'Obrigado por dizer com sinceridade onde você está. Dar um tempo pode ser o mais honesto a fazer, e você não precisa explicar por quê. Nada muda na sua conta, e ninguém vai pressionar você por isso. Tudo aqui continua aberto para você, no seu ritmo.',
  },
  takingSpaceTalk: {
    en: 'If you ever want to talk it through, a real person is here. Only if you want to.',
    es: 'Si algún día quieres platicarlo, hay una persona real aquí. Solo si tú quieres.',
    pt: 'Se um dia quiser conversar sobre isso, há uma pessoa real aqui. Só se você quiser.',
  },
  talk: { en: 'Talk to someone', es: 'Habla con alguien', pt: 'Fale com alguém' },
} satisfies Record<string, T>;
