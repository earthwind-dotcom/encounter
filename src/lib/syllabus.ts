import type { Lang } from './i18n';
import type { KindTrack } from './study-tracks';

/**
 * The syllabus of each of the six kinds-of-writing courses: what a reader can do at the end, the
 * books, and the final passage paper. The weeks themselves come from the lessons (src/lib/study.ts),
 * so a new lesson shows up here by itself.
 *
 * Two rules, kept by tests/syllabus.test.ts: every book is one a lesson of that course already cites
 * (the page says which lessons), and nothing here makes a claim about the Bible. Objectives name
 * skills; what a passage means is argued in the lessons, with their labels and sources.
 */
type L = Record<Lang, string>;

export interface Syllabus {
  /** One for each of the four steps, in order: observe, investigate, interpret, reflect. */
  objectives: readonly [L, L, L, L];
  /** bibliography.json id of the one book to read alongside. */
  mainBook: string;
  alsoBooks: readonly string[];
  /** What the final paper has to show for this kind of writing, beyond the shared criteria. */
  paper: L;
}

export const SYLLABUS: Record<KindTrack, Syllabus> = {
  law: {
    objectives: [
      { en: 'Map a law: what comes before it, who it is about, whether it is a command or a case, and the reasons it gives.', es: 'Trazar el mapa de una ley: qué viene antes, de quién habla, si es un mandato o un caso, y las razones que da.', pt: 'Mapear uma lei: o que vem antes, de quem ela fala, se é uma ordem ou um caso, e as razões que ela dá.' },
      { en: 'Set a biblical law beside other ancient law collections and say fairly what is alike and what is different.', es: 'Poner una ley bíblica junto a otras colecciones de leyes antiguas y decir con justicia en qué se parecen y en qué no.', pt: 'Colocar uma lei bíblica ao lado de outras coleções de leis antigas e dizer com justiça o que é parecido e o que é diferente.' },
      { en: 'State the value under a rule, and show from the text how you got there.', es: 'Decir qué valor hay debajo de una regla, y mostrar con el texto cómo llegaste ahí.', pt: 'Dizer que valor está por baixo de uma regra, e mostrar no texto como você chegou lá.' },
      { en: 'Carry that value into your own life without turning the law into a checklist or throwing it away.', es: 'Llevar ese valor a tu propia vida sin convertir la ley en una lista ni tirarla.', pt: 'Levar esse valor para a sua vida sem transformar a lei numa lista nem jogá-la fora.' },
    ],
    mainBook: 'wright-2004-ot-ethics',
    alsoBooks: ['fee-stuart-2014-how-to-read', 'roth-1997-law-collections', 'walton-2000-ivp-background'],
    paper: { en: 'Compare your law with at least one other ancient law, and keep the rule and the value under it apart.', es: 'Compara tu ley con al menos otra ley antigua, y distingue la regla del valor que tiene debajo.', pt: 'Compare sua lei com pelo menos outra lei antiga, e separe a regra do valor que está por baixo dela.' },
  },
  story: {
    objectives: [
      { en: 'Divide a story into scenes, and track who speaks, what repeats and where the narrator comments.', es: 'Dividir una historia en escenas, y seguir quién habla, qué se repite y dónde opina el narrador.', pt: 'Dividir uma história em cenas, e acompanhar quem fala, o que se repete e onde o narrador comenta.' },
      { en: 'Tell the time of the events from the time of the telling, and find what the first listeners already knew.', es: 'Distinguir el tiempo de los hechos del tiempo en que se cuentan, y averiguar lo que los primeros oyentes ya sabían.', pt: 'Distinguir o tempo dos fatos do tempo em que são contados, e descobrir o que os primeiros ouvintes já sabiam.' },
      { en: 'Trace the plot to its turn, and say what the story shows without saying it.', es: 'Seguir la trama hasta su giro, y decir lo que la historia muestra sin decirlo.', pt: 'Seguir a trama até a virada, e dizer o que a história mostra sem dizer.' },
      { en: 'Find where you stand in a story without making every character an example to copy.', es: 'Encontrar dónde estás tú en una historia sin hacer de cada personaje un ejemplo que imitar.', pt: 'Encontrar onde você está numa história sem fazer de cada personagem um exemplo a imitar.' },
    ],
    mainBook: 'alter-1981-narrative',
    alsoBooks: ['sternberg-1985-poetics', 'fee-stuart-2014-how-to-read', 'walton-2000-ivp-background'],
    paper: { en: 'Build your case on how the story is told (scenes, speech, repeats, silences), not only on what happens in it.', es: 'Apoya tu argumento en cómo se cuenta la historia (escenas, diálogos, repeticiones, silencios), no solo en lo que pasa.', pt: 'Apoie seu argumento em como a história é contada (cenas, falas, repetições, silêncios), não só no que acontece.' },
  },
  parable: {
    objectives: [
      { en: 'Find who a parable was told to and why, and where it breaks the rules of its own world.', es: 'Averiguar a quién se le contó una parábola y por qué, y dónde rompe las reglas de su propio mundo.', pt: 'Descobrir a quem uma parábola foi contada e por quê, e onde ela quebra as regras do seu próprio mundo.' },
      { en: 'Describe the everyday world of the story, and what its characters were to the first hearers.', es: 'Describir el mundo cotidiano de la historia, y lo que sus personajes eran para los primeros oyentes.', pt: 'Descrever o mundo cotidiano da história, e o que seus personagens eram para os primeiros ouvintes.' },
      { en: 'State its point in one or two sentences, and explain why you did not read each detail as a code.', es: 'Decir su punto en una o dos frases, y explicar por qué no leíste cada detalle como un código.', pt: 'Dizer seu ponto em uma ou duas frases, e explicar por que você não leu cada detalhe como um código.' },
      { en: 'Say where the parable catches you, and what you will do about it.', es: 'Decir dónde te atrapa la parábola, y qué vas a hacer al respecto.', pt: 'Dizer onde a parábola pega você, e o que você vai fazer a respeito.' },
    ],
    mainBook: 'snodgrass-2008-stories',
    alsoBooks: ['bailey-1992-finding-the-lost', 'bailey-2008-middle-eastern-eyes', 'blomberg-2012-parables'],
    paper: { en: 'Start from the hearers, and weigh at least one reading that finds more in the details than you do.', es: 'Empieza por los oyentes, y sopesa al menos una lectura que encuentre en los detalles más que tú.', pt: 'Comece pelos ouvintes, e pese pelo menos uma leitura que encontre mais nos detalhes do que você.' },
  },
  poetry: {
    objectives: [
      { en: 'Show how paired lines echo, sharpen or answer each other, and mark where a poem turns.', es: 'Mostrar cómo los versos en pareja hacen eco, afinan o se responden, y marcar dónde gira un poema.', pt: 'Mostrar como versos em par ecoam, afiam ou respondem um ao outro, e marcar onde um poema vira.' },
      { en: 'Say what kind of poem it is and how it may have been used, and tell what is known from what is guessed.', es: 'Decir qué clase de poema es y cómo pudo usarse, y distinguir lo que se sabe de lo que se supone.', pt: 'Dizer que tipo de poema é e como pode ter sido usado, e separar o que se sabe do que se supõe.' },
      { en: 'Explain what the main pictures claim, and put the poem’s movement in one or two sentences.', es: 'Explicar lo que afirman las imágenes principales, y poner el movimiento del poema en una o dos frases.', pt: 'Explicar o que as imagens principais afirmam, e pôr o movimento do poema em uma ou duas frases.' },
      { en: 'Write a prayer of your own in the shape of the poem.', es: 'Escribir una oración tuya con la forma del poema.', pt: 'Escrever uma oração sua na forma do poema.' },
    ],
    mainBook: 'alter-1985-poetry',
    alsoBooks: ['brueggemann-1984-psalms', 'lewis-1958-reflections-psalms', 'walton-2000-ivp-background'],
    paper: { en: 'Work line by line before you summarize, and treat the pictures as part of the argument, not as decoration.', es: 'Trabaja verso por verso antes de resumir, y trata las imágenes como parte del argumento, no como adorno.', pt: 'Trabalhe verso por verso antes de resumir, e trate as imagens como parte do argumento, não como enfeite.' },
  },
  prophecy: {
    objectives: [
      { en: 'Work out who is speaking, to whom and when, and set out a vision in the order it is seen.', es: 'Averiguar quién habla, a quién y cuándo, y ordenar una visión tal como se va viendo.', pt: 'Descobrir quem fala, para quem e quando, e organizar uma visão na ordem em que é vista.' },
      { en: 'Place a prophecy or a vision in the crisis it was spoken into, and name who needed to hear it.', es: 'Situar una profecía o una visión en la crisis en que se dio, y nombrar a quién le hacía falta oírla.', pt: 'Situar uma profecia ou uma visão na crise em que foi dada, e dizer quem precisava ouvi-la.' },
      { en: 'Read a prophecy at home first, then say what later readers, the New Testament among them, saw in it.', es: 'Leer primero una profecía en su propio contexto, y luego decir qué vieron en ella lectores posteriores, entre ellos el Nuevo Testamento.', pt: 'Ler primeiro uma profecia no seu próprio contexto, e depois dizer o que leitores posteriores viram nela, entre eles o Novo Testamento.' },
      { en: 'Hear a prophet’s charge as if you were in the crowd, before you aim it at anyone else.', es: 'Oír la acusación de un profeta como si estuvieras entre la gente, antes de apuntarla a otros.', pt: 'Ouvir a acusação de um profeta como se você estivesse na multidão, antes de apontá-la para outros.' },
    ],
    mainBook: 'fee-stuart-2014-how-to-read',
    alsoBooks: ['heschel-1962-prophets', 'collins-2016-apocalyptic-imagination', 'bauckham-1993-theology-revelation'],
    paper: { en: 'Say what the passage meant to its first hearers before you say anything about now, and label what is debated.', es: 'Di lo que el pasaje significó para sus primeros oyentes antes de decir nada sobre hoy, y marca lo que se debate.', pt: 'Diga o que a passagem significou para seus primeiros ouvintes antes de dizer algo sobre hoje, e marque o que é debatido.' },
  },
  letter: {
    objectives: [
      { en: 'Trace the argument of a paragraph, and name the question it is answering.', es: 'Seguir el argumento de un párrafo, y nombrar la pregunta a la que responde.', pt: 'Seguir o argumento de um parágrafo, e nomear a pergunta que ele responde.' },
      { en: 'Describe the city and the readers behind a letter, and say what we only hear one side of.', es: 'Describir la ciudad y los lectores detrás de una carta, y decir de qué solo oímos una parte.', pt: 'Descrever a cidade e os leitores por trás de uma carta, e dizer do que só ouvimos um lado.' },
      { en: 'Explain a passage from its place in the whole letter, not as a verse on its own.', es: 'Explicar un pasaje por su lugar en toda la carta, no como un versículo suelto.', pt: 'Explicar uma passagem pelo seu lugar na carta inteira, não como um versículo solto.' },
      { en: 'Tell what belonged to the first readers from what carries over to you, and give your reasons.', es: 'Distinguir lo que era de los primeros lectores de lo que llega hasta ti, y dar tus razones.', pt: 'Distinguir o que era dos primeiros leitores do que chega até você, e dar suas razões.' },
    ],
    mainBook: 'richards-2004-letter-writing',
    alsoBooks: ['moo-1996-romans', 'fee-2014-1-corinthians', 'fee-1995-philippians'],
    paper: { en: 'Include an outline of the whole letter, and show how your passage depends on what comes before it.', es: 'Incluye un bosquejo de toda la carta, y muestra cómo tu pasaje depende de lo que viene antes.', pt: 'Inclua um esboço da carta inteira, e mostre como sua passagem depende do que vem antes.' },
  },
};

/** How a passage paper is read, the same in every course: what solid work does, and what strong work adds. */
export const PAPER_CRITERIA: readonly { name: L; solid: L; strong: L }[] = [
  {
    name: { en: 'Observation', es: 'Observación', pt: 'Observação' },
    solid: { en: 'Points to what the text says, with verses.', es: 'Señala lo que dice el texto, con versículos.', pt: 'Aponta o que o texto diz, com versículos.' },
    strong: { en: 'Notices patterns a first reading misses, and uses them.', es: 'Nota patrones que una primera lectura pasa por alto, y los usa.', pt: 'Percebe padrões que uma primeira leitura não vê, e os usa.' },
  },
  {
    name: { en: 'Context', es: 'Contexto', pt: 'Contexto' },
    solid: { en: 'Places the passage in its world and its book.', es: 'Sitúa el pasaje en su mundo y en su libro.', pt: 'Situa a passagem no seu mundo e no seu livro.' },
    strong: { en: 'Shows what changes in the reading because of it.', es: 'Muestra qué cambia en la lectura gracias a eso.', pt: 'Mostra o que muda na leitura por causa disso.' },
  },
  {
    name: { en: 'Meaning', es: 'Sentido', pt: 'Sentido' },
    solid: { en: 'States the point clearly and argues for it from the text.', es: 'Dice el punto con claridad y lo defiende con el texto.', pt: 'Diz o ponto com clareza e o defende com o texto.' },
    strong: { en: 'Gives another reading its best case, then answers it.', es: 'Presenta otra lectura en su mejor versión, y luego le responde.', pt: 'Apresenta outra leitura na sua melhor forma, e depois responde.' },
  },
  {
    name: { en: 'Sources', es: 'Fuentes', pt: 'Fontes' },
    solid: { en: 'Uses two sources or more, and says where each idea came from.', es: 'Usa dos fuentes o más, y dice de dónde viene cada idea.', pt: 'Usa duas fontes ou mais, e diz de onde vem cada ideia.' },
    strong: { en: 'Weighs them against each other and says how sure it is.', es: 'Las compara entre sí y dice con cuánta seguridad afirma.', pt: 'Compara umas com as outras e diz com quanta certeza afirma.' },
  },
  {
    name: { en: 'Response', es: 'Respuesta', pt: 'Resposta' },
    solid: { en: 'Moves from then to now without skipping a step.', es: 'Pasa del ayer al hoy sin saltarse ningún paso.', pt: 'Passa do ontem para o hoje sem pular nenhum passo.' },
    strong: { en: 'Is honest, specific and small enough to do.', es: 'Es honesta, concreta y lo bastante pequeña para hacerla.', pt: 'É honesta, concreta e pequena o bastante para ser feita.' },
  },
];
