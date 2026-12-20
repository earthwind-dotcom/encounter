import type { UiCopy, UiText } from './i18n';
import type { Move, StudyPart } from './study';

/**
 * A short note for the leader of a group running On Its Own Terms or one of the six, one per part.
 * Plain and pastoral, and it says nothing the lessons don't: how to hold the room for that part.
 * Shown on the group's "this week" page above the lesson. Portuguese is not yet reviewed by a
 * native speaker.
 */
export const RBW_LEADER_NOTES: Record<StudyPart, UiText> = {
  start: {
    en: 'Some people arrive sure they already know what the Bible says, and some arrive wary of it. Both are welcome here. Let each person say what they bring to the text without anyone correcting them, and help everyone pick a short passage of their own to carry through the course. If someone can’t choose, the lesson suggests Mark 4:35–41.',
    es: 'Algunas personas llegan seguras de que ya saben lo que dice la Biblia, y otras llegan con desconfianza. Las dos son bienvenidas. Deja que cada quien diga lo que trae al texto sin que nadie lo corrija, y ayuda a que cada persona elija un pasaje corto propio para llevar durante el curso. Si alguien no sabe cuál, la lección sugiere Marcos 4:35–41.',
    pt: 'Algumas pessoas chegam certas de que já sabem o que a Bíblia diz, e outras chegam desconfiadas. As duas são bem-vindas. Deixe cada pessoa dizer o que traz para o texto sem que ninguém a corrija, e ajude cada uma a escolher uma passagem curta para levar pelo curso. Se alguém não souber qual, a lição sugere Marcos 4:35–41.',
  },
  observe: {
    en: 'This part is only about what is on the page. People will want to jump to what it means; gently bring them back to “where do you see that?” A quiet observation from someone new is worth as much as a clever one. Ask for verse numbers, not opinions.',
    es: 'Esta parte trata solo de lo que está en la página. La gente va a querer saltar a lo que significa; con suavidad, vuelve a «¿dónde ves eso?». Una observación tranquila de alguien nuevo vale tanto como una ingeniosa. Pide números de versículo, no opiniones.',
    pt: 'Esta parte é só sobre o que está na página. As pessoas vão querer pular para o que significa; com delicadeza, volte a “onde você vê isso?”. Uma observação tranquila de alguém novo vale tanto quanto uma esperta. Peça números de versículo, não opiniões.',
  },
  investigate: {
    en: 'Now the group asks what the first readers knew that we don’t. Some people will have found more than others; that’s fine, so let them share sources, not win arguments. When nobody knows, say so plainly and write the question down for next week.',
    es: 'Ahora el grupo pregunta qué sabían los primeros lectores que nosotros no sabemos. Algunas personas habrán encontrado más que otras; está bien, que compartan fuentes, no que ganen discusiones. Cuando nadie sepa, dilo con sencillez y apunta la pregunta para la próxima semana.',
    pt: 'Agora o grupo pergunta o que os primeiros leitores sabiam e nós não sabemos. Algumas pessoas terão encontrado mais que outras; tudo bem, que compartilhem fontes, não que vençam discussões. Quando ninguém souber, diga isso com simplicidade e anote a pergunta para a próxima semana.',
  },
  interpret: {
    en: 'This is where people put it together and say what the passage is saying. Expect real disagreement, and let it stand. The question that keeps it honest is “what’s your evidence?” You don’t need the group to land on one answer tonight.',
    es: 'Aquí la gente lo junta todo y dice qué está diciendo el pasaje. Espera desacuerdos reales, y déjalos estar. La pregunta que lo mantiene honesto es «¿cuál es tu evidencia?». No hace falta que el grupo llegue a una sola respuesta esta noche.',
    pt: 'Aqui as pessoas juntam tudo e dizem o que a passagem está dizendo. Espere discordâncias reais, e deixe que existam. A pergunta que mantém tudo honesto é “qual é a sua evidência?”. O grupo não precisa chegar a uma única resposta hoje.',
  },
  reflect: {
    en: 'Only now does the group ask what the passage might ask of them. Keep it personal and voluntary: nobody has to share, and nobody is told what they should feel. Thank people for what they say, and don’t fix it.',
    es: 'Solo ahora el grupo pregunta qué podría pedirles el pasaje. Mantenlo personal y voluntario: nadie tiene que compartir, y a nadie se le dice qué debería sentir. Agradece lo que digan, y no lo corrijas.',
    pt: 'Só agora o grupo pergunta o que a passagem pode pedir deles. Mantenha isso pessoal e voluntário: ninguém precisa compartilhar, e ninguém ouve o que deveria sentir. Agradeça o que disserem, e não tente consertar.',
  },
  law: {
    en: 'Old laws can stir up hard feelings, especially for anyone who grew up with rules used as a weapon. Start where the lessons start, with the rescue that comes before the rules. Let people name what troubles them in a law without rushing to defend it.',
    es: 'Las leyes antiguas pueden despertar sentimientos difíciles, sobre todo en quien creció con reglas usadas como arma. Empieza donde empiezan las lecciones, con el rescate que viene antes de las reglas. Deja que la gente diga lo que le inquieta de una ley sin apresurarte a defenderla.',
    pt: 'Leis antigas podem despertar sentimentos difíceis, principalmente em quem cresceu com regras usadas como arma. Comece onde as lições começam, com o resgate que vem antes das regras. Deixe as pessoas dizerem o que as incomoda numa lei sem correr para defendê-la.',
  },
  story: {
    en: 'Biblical stories rarely spell out the moral, and some of them are dark. Resist giving the lesson for the group. Ask what the writer shows, who speaks and who stays silent, and let people notice it themselves. If a story touches someone’s own pain, slow down.',
    es: 'Las historias bíblicas casi nunca dicen la moraleja, y algunas son oscuras. No des tú la lección al grupo. Pregunta qué muestra el escritor, quién habla y quién calla, y deja que la gente lo note por sí misma. Si una historia toca el dolor de alguien, ve más despacio.',
    pt: 'As histórias bíblicas quase nunca dizem a moral, e algumas são sombrias. Não entregue a lição ao grupo. Pergunte o que o escritor mostra, quem fala e quem fica calado, e deixe as pessoas perceberem por si mesmas. Se uma história tocar a dor de alguém, vá mais devagar.',
  },
  parable: {
    en: 'A parable usually lands on the people who were in the room. Before anyone decodes the details, ask who Jesus was talking to. Expect someone to feel the sting personally; that’s what parables do. Let it land without piling on.',
    es: 'Una parábola suele caer sobre la gente que estaba presente. Antes de descifrar los detalles, pregunta a quién le hablaba Jesús. Espera que alguien sienta el aguijón en carne propia; eso hacen las parábolas. Deja que llegue sin cargar más.',
    pt: 'Uma parábola costuma cair sobre as pessoas que estavam presentes. Antes de decifrar os detalhes, pergunte com quem Jesus estava falando. Espere que alguém sinta a ferroada pessoalmente; é isso que as parábolas fazem. Deixe que chegue sem pesar a mão.',
  },
  poetry: {
    en: 'These are prayers and songs, some of them angry or grieving. Read the poem aloud, slowly, more than once. Give people permission to sit with a lament without tidying it up. Some of these lines may say what someone in the room hasn’t been able to.',
    es: 'Son oraciones y canciones, algunas con enojo o con duelo. Lean el poema en voz alta, despacio, más de una vez. Da permiso para quedarse en un lamento sin arreglarlo. Algunas de estas líneas quizá digan lo que alguien del grupo no ha podido decir.',
    pt: 'São orações e canções, algumas com raiva ou luto. Leiam o poema em voz alta, devagar, mais de uma vez. Dê permissão para ficar num lamento sem arrumá-lo. Algumas destas linhas talvez digam o que alguém do grupo não conseguiu dizer.',
  },
  prophecy: {
    en: 'People may arrive expecting predictions and charts. The lessons read the prophets as messengers to their own people and time, so start with who is being warned, and why. Keep the conversation on the passage, not on the news, and let the charge land on the group’s own week.',
    es: 'Puede que la gente llegue esperando predicciones y gráficos. Las lecciones leen a los profetas como mensajeros para su propio pueblo y su tiempo, así que empieza por a quién se advierte, y por qué. Mantén la conversación en el pasaje, no en las noticias, y deja que la acusación llegue a la semana de cada quien.',
    pt: 'As pessoas podem chegar esperando previsões e gráficos. As lições leem os profetas como mensageiros para o seu próprio povo e tempo, então comece por quem está sendo advertido, e por quê. Mantenha a conversa na passagem, não no noticiário, e deixe a acusação chegar à semana de cada um.',
  },
  letter: {
    en: 'A letter is one side of a conversation. Help the group work out the question the writer was answering before anyone applies it. People often come with strong views about a famous verse; welcome them, and keep coming back to what the first readers were asking.',
    es: 'Una carta es un lado de una conversación. Ayuda al grupo a descubrir qué pregunta estaba respondiendo el autor antes de aplicarla. Muchas veces la gente trae opiniones fuertes sobre un versículo famoso; recíbelas, y vuelve una y otra vez a lo que preguntaban los primeros lectores.',
    pt: 'Uma carta é um lado de uma conversa. Ajude o grupo a descobrir que pergunta o autor estava respondendo antes de aplicá-la. Muitas vezes as pessoas trazem opiniões fortes sobre um versículo famoso; acolha-as, e volte sempre ao que os primeiros leitores perguntavam.',
  },
};

/** The four steps' names, as the lessons say them (STUDY_PARTS has the same words). */
export const MOVE_NAMES: Record<Move, UiText> = {
  observe: { en: 'Observe', es: 'Observar', pt: 'Observar' },
  investigate: { en: 'Investigate', es: 'Investigar', pt: 'Investigar' },
  interpret: { en: 'Interpret', es: 'Interpretar', pt: 'Interpretar' },
  reflect: { en: 'Reflect', es: 'Reflexionar', pt: 'Refletir' },
};

/** Copy for the group pages that changes with the course. */
export const GROUP_COURSE_COPY = {
  courseLabel: { en: 'Course', es: 'Curso', pt: 'Curso' },
  chooseCourse: { en: 'What will the group work through?', es: '¿Qué va a trabajar el grupo?', pt: 'O que o grupo vai estudar?' },
  theSix: { en: 'Six courses, one for each kind of writing', es: 'Seis cursos, uno por cada tipo de escrito', pt: 'Seis cursos, um para cada tipo de texto' },
  change: { en: 'Change course', es: 'Cambiar de curso', pt: 'Mudar de curso' },
  changeHint: {
    en: 'Switching keeps everyone’s own progress. Your grid and your register start fresh for the new course, and the old ones are here if you switch back. Set a new start date after you switch.',
    es: 'Al cambiar, cada persona conserva su propio avance. Tu cuadro y tu lista empiezan de nuevo con el otro curso, y los de antes siguen aquí si vuelves. Después de cambiar, pon una nueva fecha de inicio.',
    pt: 'Ao mudar, cada pessoa mantém o próprio progresso. Seu quadro e sua lista começam do zero no novo curso, e os antigos continuam aqui se você voltar. Depois de mudar, defina uma nova data de início.',
  },
  save: { en: 'Save', es: 'Guardar', pt: 'Salvar' },
  thisWeek: { en: 'This week', es: 'Esta semana', pt: 'Esta semana' },
  planWeek: { en: 'Plan this week', es: 'Preparar esta semana', pt: 'Preparar esta semana' },
} as const satisfies UiCopy;
