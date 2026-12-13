import type { Lang } from './i18n';

/**
 * The words around the solo learner's depth blocks (critic panel F45, F98-F101, F104): "How sure
 * are historians?", saved reflections, "Go deeper", "Looking back", and the read / practised states.
 * Every string in English, Spanish and Portuguese.
 */
export const DEPTH = {
  // How sure are historians? (F101)
  checkKicker: { en: 'How sure are historians?', es: '¿Qué tan seguros están los historiadores?', pt: 'Quão seguros estão os historiadores?' },
  checkTitle: { en: 'Guess the label, then see ours', es: 'Adivina la etiqueta y luego mira la nuestra', pt: 'Adivinhe o rótulo e depois veja o nosso' },
  checkIntro: {
    en: 'Each claim below comes from this session. Pick the label you think fits. Nothing is scored, and nothing you pick is saved.',
    es: 'Cada afirmación viene de esta sesión. Elige la etiqueta que crees que le corresponde. No hay puntaje y no se guarda nada de lo que elijas.',
    pt: 'Cada afirmação vem desta sessão. Escolha o rótulo que você acha que combina. Não há pontuação, e nada do que você escolher é salvo.',
  },
  yourGuess: { en: 'Your guess', es: 'Tu respuesta', pt: 'Seu palpite' },
  claim: { en: 'Claim', es: 'Afirmación', pt: 'Afirmação' },
  same: { en: 'Same as ours.', es: 'Igual que la nuestra.', pt: 'Igual à nossa.' },
  differs: { en: 'You picked {label}. Ours:', es: 'Elegiste {label}. La nuestra:', pt: 'Você escolheu {label}. A nossa:' },
  ours: { en: 'Ours:', es: 'La nuestra:', pt: 'A nossa:' },
  why: { en: 'Why', es: 'Por qué', pt: 'Por quê' },
  again: { en: 'Clear my guesses', es: 'Borrar mis respuestas', pt: 'Apagar meus palpites' },
  labelsHelp: { en: 'What the five labels mean', es: 'Qué significan las cinco etiquetas', pt: 'O que significam os cinco rótulos' },
  meanConsensus: { en: 'Nearly all specialists, believing or not, agree.', es: 'Casi todos los especialistas, creyentes o no, están de acuerdo.', pt: 'Quase todos os especialistas, crentes ou não, concordam.' },
  meanMajority: { en: 'Most agree; a real minority dissents.', es: 'La mayoría está de acuerdo; una minoría real disiente.', pt: 'A maioria concorda; uma minoria real discorda.' },
  meanDebated: { en: 'The field is genuinely split.', es: 'Los especialistas están realmente divididos.', pt: 'Os especialistas estão realmente divididos.' },
  meanOurs: { en: 'Our judgment, offered as ours.', es: 'Nuestro juicio, presentado como nuestro.', pt: 'Nosso julgamento, apresentado como nosso.' },
  meanRejected: { en: 'A popular claim the evidence doesn’t support.', es: 'Una idea popular que la evidencia no respalda.', pt: 'Uma ideia popular que a evidência não sustenta.' },

  // Saved reflections (F99)
  reflectKicker: { en: 'Your reflection', es: 'Tu reflexión', pt: 'Sua reflexão' },
  reflectPrivate: { en: 'Private to you. Saved as you type.', es: 'Privado. Se guarda mientras escribes.', pt: 'Privado. Salva enquanto você escreve.' },
  reflectPlaceholder: { en: 'A sentence is enough.', es: 'Basta con una frase.', pt: 'Uma frase basta.' },
  reflectSignIn: {
    en: 'A free account keeps your answer here, private to you, so you can read it again at the end of the part.',
    es: 'Una cuenta gratis guarda tu respuesta aquí, privada, para que la vuelvas a leer al final de la parte.',
    pt: 'Uma conta grátis guarda sua resposta aqui, privada, para você reler no fim da parte.',
  },
  reflectSignInCta: { en: 'Save your answers free', es: 'Guarda tus respuestas gratis', pt: 'Salve suas respostas grátis' },

  // Go deeper (F45, F98)
  deeperKicker: { en: 'Go deeper', es: 'Para ir más a fondo', pt: 'Para ir mais fundo' },
  deeperLook: { en: 'What to look for', es: 'Qué buscar', pt: 'O que procurar' },
  deeperNote: {
    en: 'From this session’s own list of sources. Most libraries can get it for you.',
    es: 'De la lista de fuentes de esta sesión. La mayoría de las bibliotecas te lo pueden conseguir.',
    pt: 'Da lista de fontes desta sessão. A maioria das bibliotecas consegue para você.',
  },

  // Looking back (F100)
  lookKicker: { en: 'Looking back', es: 'Mirando atrás', pt: 'Olhando para trás' },
  lookTitle: { en: 'Part {part}, before you move on', es: 'Parte {part}, antes de seguir', pt: 'Parte {part}, antes de seguir' },
  lookYours: { en: 'In your own words', es: 'Con tus propias palabras', pt: 'Com suas próprias palavras' },
  lookYoursEmpty: {
    en: 'Your reflections from this part will gather here once you write them. No facilitator or group sees them.',
    es: 'Tus reflexiones de esta parte se reunirán aquí cuando las escribas. Ningún facilitador ni grupo las ve.',
    pt: 'Suas reflexões desta parte vão se reunir aqui quando você escrevê-las. Nenhum facilitador ou grupo as vê.',
  },
  lookSignedOut: {
    en: 'With a free account, the reflections you write in this part gather here, private to you.',
    es: 'Con una cuenta gratis, las reflexiones que escribas en esta parte se reúnen aquí, privadas.',
    pt: 'Com uma conta grátis, as reflexões que você escrever nesta parte se reúnem aqui, privadas.',
  },
  lookPrivate: { en: 'Private to you: no facilitator or group sees this.', es: 'Privado: ningún facilitador ni grupo ve esto.', pt: 'Privado: nenhum facilitador ou grupo vê isto.' },
  lookPractices: { en: 'Practices you tried', es: 'Prácticas que probaste', pt: 'Práticas que você experimentou' },
  lookNotTried: { en: 'Not tried yet', es: 'Sin probar todavía', pt: 'Ainda não experimentada' },
  dayOne: { en: '1 day', es: '1 día', pt: '1 dia' },
  dayMany: { en: '{n} days', es: '{n} días', pt: '{n} dias' },
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },

  // Read vs practised (F104)
  stateRead: { en: 'Reading done', es: 'Lectura hecha', pt: 'Leitura feita' },
  stateNotRead: { en: 'Reading not marked done', es: 'Lectura sin marcar', pt: 'Leitura não marcada' },
  statePractised: { en: 'Practice tried', es: 'Práctica probada', pt: 'Prática experimentada' },
  stateNotPractised: { en: 'Practice not tried yet', es: 'Práctica sin probar', pt: 'Prática ainda não experimentada' },
  practisedShort: { en: 'Practised', es: 'Practicada', pt: 'Praticada' },
} satisfies Record<string, Record<Lang, string>>;
