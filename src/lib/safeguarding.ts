import type { Lang } from './i18n';

/**
 * Keeping people safe (F122): the words for /safeguarding and the facilitator card on /facilitate.
 * Pure, so the page, the desk and the tests share it.
 *
 * Every "who can read what" answer here must match the code. The Talk inbox is admin-only
 * (`canReadTalk` in src/lib/auth.ts, PR #36), so TALK_READ_BY is 'admins'. tests/safeguarding.test.ts
 * reads auth.ts and fails if the two disagree, so this page can't silently go stale.
 */
export type TalkReaders = 'facilitators' | 'admins';
export const TALK_READ_BY: TalkReaders = 'admins';

type L = Record<Lang, string>;

export const SAFEGUARDING_PATH = '/safeguarding';

/** The link label used in the footer, on Talk, on Privacy and on the join page. */
export const SAFE_LINK: L = { en: 'Keeping people safe', es: 'Cómo cuidamos a las personas', pt: 'Como cuidamos das pessoas' };

export const HEAD = {
  kicker: SAFE_LINK,
  title: {
    en: 'How Encounter keeps people safe.',
    es: 'Cómo Encounter cuida a las personas.',
    pt: 'Como o Encounter cuida das pessoas.',
  },
  dek: {
    en: 'People bring real pain here, sometimes pain caused by a church. This page says plainly who can see what you share, what happens if someone tells us about harm, and how to raise a concern about a leader.',
    es: 'La gente trae aquí dolor real, a veces un dolor causado por una iglesia. Esta página dice con claridad quién puede ver lo que compartes, qué pasa si alguien nos cuenta de un daño y cómo plantear una preocupación sobre alguien que dirige.',
    pt: 'As pessoas trazem aqui dores reais, às vezes causadas por uma igreja. Esta página diz com clareza quem pode ver o que você compartilha, o que acontece se alguém nos contar sobre um dano e como levantar uma preocupação sobre quem conduz.',
  },
} satisfies Record<string, L>;

export const NOW = {
  title: { en: 'If you’re in danger right now', es: 'Si estás en peligro ahora mismo', pt: 'Se você está em perigo agora' },
  body: {
    en: 'Don’t wait for a reply from us. Call your local emergency number. The Talk page lists crisis lines for where you are.',
    es: 'No esperes nuestra respuesta. Llama a tu número local de emergencias. La página Habla con alguien tiene líneas de crisis para donde estás.',
    pt: 'Não espere nossa resposta. Ligue para o número de emergência local. A página Fale com alguém traz linhas de crise para onde você está.',
  },
  link: { en: 'Crisis lines on the Talk page', es: 'Líneas de crisis en Habla con alguien', pt: 'Linhas de crise em Fale com alguém' },
} satisfies Record<string, L>;

export const SECTIONS = {
  who: { en: 'Who can read what', es: 'Quién puede leer qué', pt: 'Quem pode ler o quê' },
  harm: { en: 'If someone tells us about harm', es: 'Si alguien nos cuenta de un daño', pt: 'Se alguém nos contar sobre um dano' },
  leader: { en: 'A concern about a leader', es: 'Una preocupación sobre quien dirige', pt: 'Uma preocupação sobre quem conduz' },
  care: { en: 'The care person', es: 'La persona de cuidado', pt: 'A pessoa de cuidado' },
  young: { en: 'Young people', es: 'Jóvenes', pt: 'Jovens' },
  leaders: { en: 'If you lead a group', es: 'Si diriges un grupo', pt: 'Se você conduz um grupo' },
} satisfies Record<string, L>;

export const ON_THIS_PAGE: L = { en: 'On this page', es: 'En esta página', pt: 'Nesta página' };

// ---------- who can read what ----------

export type Access = 'yes' | 'no' | 'total';
export const COLUMNS = {
  you: { en: 'You', es: 'Tú', pt: 'Você' },
  leader: { en: 'Your group’s leader', es: 'Quien dirige tu grupo', pt: 'Quem conduz seu grupo' },
  facilitators: { en: 'Other facilitators', es: 'Otros facilitadores', pt: 'Outros facilitadores' },
  admins: { en: 'Encounter admins', es: 'Administradores de Encounter', pt: 'Administradores do Encounter' },
} satisfies Record<string, L>;
export type Column = keyof typeof COLUMNS;

export const ACCESS: Record<Access, L> = {
  yes: { en: 'Can see', es: 'Puede ver', pt: 'Pode ver' },
  no: { en: 'Can’t see', es: 'No puede ver', pt: 'Não pode ver' },
  total: { en: 'A total count only', es: 'Solo un conteo total', pt: 'Só uma contagem total' },
};

export interface Row {
  key: string;
  what: L;
  note?: L;
  cells: Record<Column, Access>;
}

/** The matrix, from the code: privacy page, cohorts.ts `cohortProgress`, the /facilitate desk. */
export function accessRows(talk: TalkReaders = TALK_READ_BY): Row[] {
  const facTalk: Access = talk === 'facilitators' ? 'yes' : 'no';
  return [
    {
      key: 'notes',
      what: { en: 'Your notes and reflections', es: 'Tus notas y reflexiones', pt: 'Suas notas e reflexões' },
      note: { en: 'Nobody else can open them in the app.', es: 'Nadie más puede abrirlas en la aplicación.', pt: 'Ninguém mais pode abri-las no aplicativo.' },
      cells: { you: 'yes', leader: 'no', facilitators: 'no', admins: 'no' },
    },
    {
      key: 'stage',
      what: { en: 'Where you are with following Jesus', es: 'Dónde estás en cuanto a seguir a Jesús', pt: 'Onde você está em relação a seguir Jesus' },
      note: { en: 'Only if you choose to say. Never shown by name.', es: 'Solo si decides decirlo. Nunca se muestra con tu nombre.', pt: 'Só se você quiser dizer. Nunca aparece com seu nome.' },
      cells: { you: 'yes', leader: talk === 'facilitators' ? 'total' : 'no', facilitators: talk === 'facilitators' ? 'total' : 'no', admins: 'total' },
    },
    {
      key: 'group',
      what: { en: 'Your name and the sessions you’ve marked done, in a group', es: 'Tu nombre y las sesiones que marcaste como hechas, en un grupo', pt: 'Seu nome e as sessões que você marcou como feitas, em um grupo' },
      note: { en: 'Only in groups you chose to join.', es: 'Solo en los grupos a los que decidiste unirte.', pt: 'Só nos grupos em que você decidiu entrar.' },
      cells: { you: 'yes', leader: 'yes', facilitators: 'no', admins: 'yes' },
    },
    {
      key: 'forum',
      what: { en: 'What you post in your group’s forum', es: 'Lo que publicas en el foro de tu grupo', pt: 'O que você publica no fórum do seu grupo' },
      note: {
        en: 'Everyone in the group can read it too, with your name. Only admins see reports.',
        es: 'También lo pueden leer todos en el grupo, con tu nombre. Solo los administradores ven los reportes.',
        pt: 'Todos no grupo também podem ler, com seu nome. Só os administradores veem as denúncias.',
      },
      cells: { you: 'yes', leader: 'yes', facilitators: 'no', admins: 'yes' },
    },
    {
      key: 'talk',
      what: { en: 'A message you send through Talk', es: 'Un mensaje que envías por Habla con alguien', pt: 'Uma mensagem que você envia por Fale com alguém' },
      note:
        talk === 'facilitators'
          ? {
              en: 'Today the message inbox is open to everyone with the facilitator role, and group leaders have that role. We’re changing this so only admins read Talk.',
              es: 'Hoy la bandeja de mensajes está abierta a todos los que tienen el rol de facilitador, y quienes dirigen grupos tienen ese rol. Lo estamos cambiando para que solo los administradores lean estos mensajes.',
              pt: 'Hoje a caixa de mensagens está aberta a todos com o papel de facilitador, e quem conduz grupos tem esse papel. Estamos mudando isso para que só os administradores leiam essas mensagens.',
            }
          : {
              en: 'Only admins read Talk, never group leaders.',
              es: 'Solo los administradores leen estos mensajes, nunca quienes dirigen grupos.',
              pt: 'Só os administradores leem essas mensagens, nunca quem conduz grupos.',
            },
      cells: { you: 'yes', leader: facTalk, facilitators: facTalk, admins: 'yes' },
    },
    {
      key: 'email',
      what: { en: 'Your account email', es: 'El correo de tu cuenta', pt: 'O e-mail da sua conta' },
      cells: { you: 'yes', leader: 'no', facilitators: 'no', admins: 'yes' },
    },
  ];
}

export const WHO = {
  intro: {
    en: 'There are three roles in the app. Everyone starts as a learner. A facilitator can start and lead groups and read the leaders’ guides. An admin can also change anyone’s role. Only an admin can make someone a facilitator.',
    es: 'Hay tres roles en la aplicación. Todos empiezan como participantes. Un facilitador puede crear y dirigir grupos y leer las guías para quienes dirigen. Un administrador además puede cambiar el rol de cualquiera. Solo un administrador puede hacer facilitador a alguien.',
    pt: 'Há três papéis no aplicativo. Todos começam como participantes. Um facilitador pode criar e conduzir grupos e ler os guias de quem conduz. Um administrador também pode mudar o papel de qualquer pessoa. Só um administrador pode tornar alguém facilitador.',
  },
  privacy: {
    en: 'The full privacy notice',
    es: 'El aviso de privacidad completo',
    pt: 'O aviso de privacidade completo',
  },
  thing: { en: 'What', es: 'Qué', pt: 'O quê' },
} satisfies Record<string, L>;

// ---------- disclosures ----------

/** What we do when someone tells us about harm or risk. The steps a pastor reviews (PR body). */
export const HARM_STEPS: { title: L; body: L }[] = [
  {
    title: { en: 'We listen', es: 'Escuchamos', pt: 'Escutamos' },
    body: {
      en: 'We believe you’re telling us something that matters. We don’t argue, and we don’t question you like an investigator. That’s not our job, and it can make things worse.',
      es: 'Creemos que nos estás contando algo importante. No discutimos ni te interrogamos como un investigador. Ese no es nuestro trabajo, y puede empeorar las cosas.',
      pt: 'Acreditamos que você está nos contando algo importante. Não discutimos nem interrogamos você como um investigador. Esse não é o nosso papel, e pode piorar as coisas.',
    },
  },
  {
    title: { en: 'We don’t promise secrecy', es: 'No prometemos guardar el secreto', pt: 'Não prometemos segredo' },
    body: {
      en: 'We keep what you tell us private. But if someone is in danger, or the law requires it, we can’t keep it to ourselves, and we’ll tell you that honestly.',
      es: 'Mantenemos en privado lo que nos cuentas. Pero si alguien está en peligro, o la ley lo exige, no podemos guardárnoslo, y te lo diremos con honestidad.',
      pt: 'Mantemos em sigilo o que você nos conta. Mas se alguém está em perigo, ou a lei exige, não podemos guardar só para nós, e vamos dizer isso a você com honestidade.',
    },
  },
  {
    title: { en: 'We write it down', es: 'Lo anotamos', pt: 'Anotamos' },
    body: {
      en: 'Your own words, with the date, kept privately. Not our opinion of what happened.',
      es: 'Tus propias palabras, con la fecha, guardadas en privado. No nuestra opinión de lo que pasó.',
      pt: 'Suas próprias palavras, com a data, guardadas em sigilo. Não a nossa opinião sobre o que aconteceu.',
    },
  },
  {
    title: { en: 'We point you to real help first', es: 'Primero te llevamos a ayuda real', pt: 'Primeiro indicamos ajuda de verdade' },
    body: {
      en: 'Emergency services if anyone is in danger, then people trained for what you’re facing. We aren’t a crisis service or counselors.',
      es: 'Servicios de emergencia si alguien está en peligro, y después personas preparadas para lo que estás viviendo. No somos un servicio de crisis ni consejeros.',
      pt: 'Serviços de emergência se alguém estiver em perigo, e depois pessoas preparadas para o que você está enfrentando. Não somos um serviço de crise nem conselheiros.',
    },
  },
  {
    title: { en: 'We tell the right person', es: 'Le avisamos a la persona correcta', pt: 'Avisamos a pessoa certa' },
    body: {
      en: 'The care person for the group, or the safeguarding lead of the church hosting it. Never the person you’re worried about.',
      es: 'A la persona de cuidado del grupo, o a quien se encarga de la protección en la iglesia que lo hospeda. Nunca a la persona que te preocupa.',
      pt: 'A pessoa de cuidado do grupo, ou o responsável pela proteção na igreja que o recebe. Nunca a pessoa que preocupa você.',
    },
  },
];

export const REPORTING = {
  title: { en: 'Reporting', es: 'Denuncias', pt: 'Denúncias' },
  body: {
    en: 'We follow the law where we live and the policies of the church hosting a group. In many places some people, often including pastors, must report the abuse of a child or of a vulnerable adult. Those rules differ from place to place, so we don’t make promises here that the law might not let us keep.',
    es: 'Seguimos la ley del lugar donde vivimos y las políticas de la iglesia que hospeda un grupo. En muchos lugares algunas personas, a menudo incluidos los pastores, tienen la obligación de denunciar el abuso de un menor o de un adulto vulnerable. Esas reglas cambian de un lugar a otro, así que aquí no hacemos promesas que la ley tal vez no nos deje cumplir.',
    pt: 'Seguimos a lei do lugar onde vivemos e as políticas da igreja que recebe um grupo. Em muitos lugares algumas pessoas, muitas vezes incluindo pastores, têm a obrigação de denunciar o abuso de uma criança ou de um adulto vulnerável. Essas regras mudam de lugar para lugar, então não fazemos aqui promessas que a lei talvez não nos deixe cumprir.',
  },
} satisfies Record<string, L>;

// ---------- a concern about a leader ----------

export const LEADER = {
  intro: {
    en: 'If a leader, a facilitator, or anyone at a church hosting a group has hurt you or worries you, you deserve to be heard by someone who isn’t them.',
    es: 'Si alguien que dirige, un facilitador o cualquier persona de una iglesia que hospeda un grupo te hizo daño o te preocupa, mereces que te escuche alguien que no sea esa persona.',
    pt: 'Se quem conduz, um facilitador ou qualquer pessoa de uma igreja que recebe um grupo machucou ou preocupa você, você merece ser ouvido por alguém que não seja essa pessoa.',
  },
} satisfies Record<string, L>;

export function leaderRoutes(talk: TalkReaders = TALK_READ_BY): { title: L; body: L; href?: string }[] {
  return [
    {
      title: { en: 'Tell us', es: 'Avísanos', pt: 'Avise-nos' },
      body:
        talk === 'facilitators'
          ? {
              en: 'Write through Talk and choose “Something painful”. Today facilitators can also see that inbox, so if the person you’re worried about leads a group, use one of the other routes below instead.',
              es: 'Escribe por Habla con alguien y elige «Algo doloroso». Hoy los facilitadores también pueden ver esa bandeja, así que si la persona que te preocupa dirige un grupo, mejor usa otra de las opciones de abajo.',
              pt: 'Escreva por Fale com alguém e escolha “Algo doloroso”. Hoje os facilitadores também podem ver essa caixa, então se a pessoa que preocupa você conduz um grupo, use uma das outras opções abaixo.',
            }
          : {
              en: 'Write through Talk and choose “Something painful”. Only Encounter’s admins read it, never group leaders.',
              es: 'Escribe por Habla con alguien y elige «Algo doloroso». Solo lo leen los administradores de Encounter, nunca quienes dirigen grupos.',
              pt: 'Escreva por Fale com alguém e escolha “Algo doloroso”. Só os administradores do Encounter leem, nunca quem conduz grupos.',
            },
      href: '/talk?topic=hurt',
    },
    {
      title: { en: 'Report a forum post', es: 'Reporta una publicación del foro', pt: 'Denuncie uma publicação do fórum' },
      body: {
        en: 'If it happened in your group’s forum, use Report under the post. Only Encounter’s admins see it. The leaders aren’t told.',
        es: 'Si pasó en el foro de tu grupo, usa Reportar debajo de la publicación. Solo lo ven los administradores de Encounter. A quienes dirigen no se les avisa.',
        pt: 'Se aconteceu no fórum do seu grupo, use Denunciar abaixo da publicação. Só os administradores do Encounter veem. Quem conduz não fica sabendo.',
      },
    },
    {
      title: { en: 'Go around the leader', es: 'Busca a alguien por encima de quien dirige', pt: 'Procure alguém acima de quem conduz' },
      body: {
        en: 'Tell the pastor or the safeguarding lead of the church hosting the group. If the concern is about church staff, go to someone they don’t answer to: the church’s board or elders, or the wider body the church belongs to.',
        es: 'Díselo al pastor o a quien se encarga de la protección en la iglesia que hospeda el grupo. Si la preocupación es sobre alguien del personal de la iglesia, acude a alguien a quien esa persona no le rinda cuentas: la junta o los ancianos de la iglesia, o la organización más amplia a la que pertenece la iglesia.',
        pt: 'Conte ao pastor ou ao responsável pela proteção na igreja que recebe o grupo. Se a preocupação é sobre alguém da equipe da igreja, procure alguém a quem essa pessoa não preste contas: a diretoria ou os presbíteros da igreja, ou a organização mais ampla à qual a igreja pertence.',
      },
    },
    {
      title: { en: 'Go outside', es: 'Acude afuera', pt: 'Procure ajuda de fora' },
      body: {
        en: 'If it’s a crime, or anyone is in danger, you can go straight to the police or your local services. You don’t need anyone’s permission, ours included.',
        es: 'Si es un delito, o alguien está en peligro, puedes acudir directamente a la policía o a los servicios de tu localidad. No necesitas el permiso de nadie, tampoco el nuestro.',
        pt: 'Se for um crime, ou se alguém estiver em perigo, você pode ir direto à polícia ou aos serviços locais. Você não precisa da permissão de ninguém, nem da nossa.',
      },
    },
    {
      title: { en: 'Step away', es: 'Apártate', pt: 'Afaste-se' },
      body: {
        en: 'You can leave a group at any time from your page. The leader isn’t told why.',
        es: 'Puedes salir de un grupo cuando quieras desde tu página. A quien dirige no se le dice por qué.',
        pt: 'Você pode sair de um grupo quando quiser pela sua página. Quem conduz não fica sabendo o motivo.',
      },
      href: '/you',
    },
  ];
}

// ---------- the care person ----------

export const CARE = {
  intro: {
    en: 'Every group should have a care person: someone who isn’t leading the table, named before the first night, whom anyone can go to.',
    es: 'Cada grupo debería tener una persona de cuidado: alguien que no dirige la mesa, nombrado antes de la primera noche, a quien cualquiera puede acudir.',
    pt: 'Cada grupo deveria ter uma pessoa de cuidado: alguém que não conduz a mesa, escolhido antes da primeira noite, a quem qualquer um pode recorrer.',
  },
  does: { en: 'What they do', es: 'Lo que hace', pt: 'O que faz' },
  doesnt: { en: 'What they don’t do', es: 'Lo que no hace', pt: 'O que não faz' },
  status: {
    en: 'The care person is someone your group names, not a setting in the app. They don’t sign in to read anyone’s messages: only Encounter’s admins read Talk.',
    es: 'La persona de cuidado es alguien que tu grupo nombra, no una opción en la aplicación. No entra a leer los mensajes de nadie: solo los administradores de Encounter leen Habla con alguien.',
    pt: 'A pessoa de cuidado é alguém que o seu grupo escolhe, não uma opção no aplicativo. Ela não entra para ler as mensagens de ninguém: só os administradores do Encounter leem Fale com alguém.',
  },
} satisfies Record<string, L>;

export const CARE_DOES: L[] = [
  { en: 'Is someone other than the leader, so there’s always a second door.', es: 'Es alguien distinto de quien dirige, así siempre hay una segunda puerta.', pt: 'É alguém diferente de quem conduz, então sempre há uma segunda porta.' },
  { en: 'Knows the local emergency and crisis numbers, and the church’s safeguarding policy.', es: 'Conoce los números locales de emergencia y de crisis, y la política de protección de la iglesia.', pt: 'Conhece os números locais de emergência e de crise, e a política de proteção da igreja.' },
  { en: 'Talks privately with anyone who isn’t safe, straight away.', es: 'Habla en privado, de inmediato, con quien no está a salvo.', pt: 'Conversa em particular, na mesma hora, com quem não está em segurança.' },
  { en: 'Keeps a short, dated record of what was said and what was done.', es: 'Guarda un registro breve y con fecha de lo que se dijo y lo que se hizo.', pt: 'Guarda um registro curto e datado do que foi dito e do que foi feito.' },
  { en: 'Passes concerns to the church’s safeguarding lead, or around them when they’re the concern.', es: 'Pasa las preocupaciones a quien se encarga de la protección en la iglesia, o por encima de esa persona cuando la preocupación es sobre ella.', pt: 'Leva as preocupações ao responsável pela proteção na igreja, ou a alguém acima dele quando a preocupação é sobre ele.' },
];

export const CARE_DOESNT: L[] = [
  { en: 'Investigate, or decide who’s telling the truth.', es: 'Investigar, ni decidir quién dice la verdad.', pt: 'Investigar, nem decidir quem está dizendo a verdade.' },
  { en: 'Counsel or treat anyone. They connect people with those who can.', es: 'Dar consejería ni tratamiento. Conecta a las personas con quienes sí pueden.', pt: 'Aconselhar ou tratar ninguém. Liga as pessoas a quem pode fazer isso.' },
  { en: 'Read anyone’s notes. Nobody can.', es: 'Leer las notas de nadie. Nadie puede.', pt: 'Ler as notas de ninguém. Ninguém pode.' },
];

// ---------- young people ----------

export const YOUNG = {
  body: {
    en: 'Encounter groups are for adults. If someone under 18 wants to come, the hosting church’s policy for young people applies: a parent or guardian knows and agrees, and two adults the church has checked are always in the room. A group’s forum follows the same rule: it’s for adults, and the same policy applies there.',
    es: 'Los grupos de Encounter son para adultos. Si alguien menor de 18 años quiere venir, se aplica la política de la iglesia anfitriona para jóvenes: su madre, padre o tutor lo sabe y está de acuerdo, y siempre hay en el lugar dos adultos que la iglesia ha verificado. El foro de un grupo sigue la misma regla: es para adultos, y ahí se aplica la misma política.',
    pt: 'Os grupos do Encounter são para adultos. Se alguém com menos de 18 anos quiser vir, vale a política da igreja anfitriã para jovens: a mãe, o pai ou o responsável sabe e concorda, e sempre há no local dois adultos que a igreja verificou. O fórum de um grupo segue a mesma regra: é para adultos, e a mesma política vale ali.',
  },
} satisfies Record<string, L>;

// ---------- leaders ----------

export const LEADERS = {
  body: {
    en: 'Before you lead, your church checks you under its own policy, and you name a care person who isn’t you. The group night kit has a short version of this page for the table.',
    es: 'Antes de dirigir, tu iglesia te verifica según su propia política, y nombras una persona de cuidado que no seas tú. El kit para la noche de grupo tiene una versión breve de esta página para la mesa.',
    pt: 'Antes de conduzir, sua igreja verifica você segundo a política dela, e você escolhe uma pessoa de cuidado que não seja você. O kit da noite de grupo tem uma versão curta desta página para a mesa.',
  },
  link: { en: 'The group night kit', es: 'El kit para la noche de grupo', pt: 'O kit da noite de grupo' },
} satisfies Record<string, L>;

// ---------- the facilitator card on /facilitate ----------

export const DESK = {
  kicker: { en: 'Keeping people safe', es: 'Cuidar a las personas', pt: 'Cuidar das pessoas' },
  title: { en: 'If someone tells you about harm', es: 'Si alguien te cuenta de un daño', pt: 'Se alguém contar a você sobre um dano' },
  more: { en: 'The full page', es: 'La página completa', pt: 'A página completa' },
  kit: { en: 'In the group night kit', es: 'En el kit para la noche de grupo', pt: 'No kit da noite de grupo' },
} satisfies Record<string, L>;

export const DESK_STEPS: L[] = [
  {
    en: 'Danger now: call emergency services first.',
    es: 'Peligro ahora: primero llama a los servicios de emergencia.',
    pt: 'Perigo agora: primeiro ligue para os serviços de emergência.',
  },
  {
    en: 'Listen. Don’t investigate, and don’t promise to keep it secret.',
    es: 'Escucha. No investigues, y no prometas guardar el secreto.',
    pt: 'Escute. Não investigue, e não prometa guardar segredo.',
  },
  {
    en: 'Write down their words, with the date. Keep it private.',
    es: 'Anota sus palabras, con la fecha. Guárdalo en privado.',
    pt: 'Anote as palavras da pessoa, com a data. Guarde em sigilo.',
  },
  {
    en: 'Tell your care person and the church’s safeguarding lead that night. If staff are the concern, go around them.',
    es: 'Avísale esa misma noche a tu persona de cuidado y a quien se encarga de la protección en la iglesia. Si la preocupación es sobre el personal, busca a alguien por encima.',
    pt: 'Avise naquela mesma noite a sua pessoa de cuidado e o responsável pela proteção na igreja. Se a preocupação é sobre a equipe, procure alguém acima.',
  },
  {
    en: 'Follow the law where you live and your church’s policy on reporting.',
    es: 'Sigue la ley de donde vives y la política de tu iglesia sobre denuncias.',
    pt: 'Siga a lei de onde você vive e a política da sua igreja sobre denúncias.',
  },
];
