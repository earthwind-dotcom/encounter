import type { Metadata } from 'next';
import { requireFacilitator, requireMember } from '@/lib/session';
import { getSessions } from '@/lib/content';
import { getLang } from '@/lib/lang';
import { pick, type Lang } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import { RunSheet, type SheetCopy } from './run-sheet';
import { lhref } from '@/lib/lang-url';

const T = {
  title: { en: 'Group night run sheet', es: 'Hoja de la noche de grupo', pt: 'Roteiro da noite de grupo' },
  kit: { en: 'Group night kit', es: 'Kit de la noche de grupo', pt: 'Kit da noite de grupo' },
  kicker: { en: 'Print one per night', es: 'Imprime una por noche', pt: 'Imprima uma por noite' },
};

function copyFor(lang: Lang): SheetCopy {
  const p = (o: { en: string; es: string; pt: string }) => pick(o, lang);
  return {
    intro: p({
      en: 'Pick the session and the start time. The clock times follow the kit’s shape. Write in who does what, then print one copy for each person on the team.',
      es: 'Elige la sesión y la hora de inicio. Los horarios siguen la forma del kit. Escribe quién hace qué y luego imprime una copia para cada persona del equipo.',
      pt: 'Escolha a sessão e o horário de início. Os horários seguem o formato do kit. Escreva quem faz o quê e imprima uma cópia para cada pessoa da equipe.',
    }),
    print: p({ en: 'Print the sheet', es: 'Imprimir la hoja', pt: 'Imprimir o roteiro' }),
    session: p({ en: 'Session', es: 'Sesión', pt: 'Sessão' }),
    date: p({ en: 'Date', es: 'Fecha', pt: 'Data' }),
    place: p({ en: 'Place', es: 'Lugar', pt: 'Local' }),
    start: p({ en: 'Start time', es: 'Hora de inicio', pt: 'Horário de início' }),
    nightTitle: p({ en: 'Encounter group night', es: 'Noche de grupo de Encounter', pt: 'Noite de grupo do Encounter' }),
    passage: p({ en: 'Passage', es: 'Pasaje', pt: 'Passagem' }),
    min: 'min',
    parts: [
      { mins: 20, name: p({ en: 'Gather', es: 'Reunirse', pt: 'Acolher' }), what: p({ en: 'Welcome at the door, food or drinks, names. One easy question for everyone.', es: 'Bienvenida en la puerta, comida o bebida, nombres. Una pregunta fácil para todos.', pt: 'Boas-vindas na porta, comida ou bebida, nomes. Uma pergunta fácil para todos.' }) },
      { mins: 35, name: p({ en: 'Word', es: 'Palabra', pt: 'Palavra' }), what: p({ en: 'Read the passage aloud. The session talk. Three to five minutes of silence. Two or three of the session’s questions.', es: 'Leer el pasaje en voz alta. La charla de la sesión. De tres a cinco minutos de silencio. Dos o tres preguntas de la sesión.', pt: 'Ler a passagem em voz alta. A palestra da sessão. De três a cinco minutos de silêncio. Duas ou três perguntas da sessão.' }) },
      { mins: 25, name: p({ en: 'Table', es: 'Mesa', pt: 'Mesa' }), what: p({ en: 'Groups of three or four. The harder questions, or the practice for the week.', es: 'Grupos de tres o cuatro. Las preguntas más difíciles, o la práctica de la semana.', pt: 'Grupos de três ou quatro. As perguntas mais difíceis, ou a prática da semana.' }) },
      { mins: 10, name: p({ en: 'Sending', es: 'Envío', pt: 'Envio' }), what: p({ en: 'The practice in one sentence. One small next step. Thank people and finish on time.', es: 'La práctica en una frase. Un pequeño paso siguiente. Dar las gracias y terminar a tiempo.', pt: 'A prática em uma frase. Um pequeno próximo passo. Agradecer e terminar no horário.' }) },
    ],
    practice: p({ en: 'This week’s practice', es: 'La práctica de la semana', pt: 'A prática da semana' }),
    nextStep: p({ en: 'One small next step', es: 'Un pequeño paso siguiente', pt: 'Um pequeno próximo passo' }),
    rolesTitle: p({ en: 'Who does what', es: 'Quién hace qué', pt: 'Quem faz o quê' }),
    roles: [
      p({ en: 'Host', es: 'Anfitrión', pt: 'Anfitrião' }),
      p({ en: 'Reader', es: 'Lector', pt: 'Leitor' }),
      p({ en: 'Discussion lead', es: 'Guía de conversación', pt: 'Guia da conversa' }),
      p({ en: 'Time and quiet', es: 'Tiempo y silencio', pt: 'Tempo e silêncio' }),
      p({ en: 'Tech and room', es: 'Técnica y sala', pt: 'Técnica e sala' }),
    ],
    checklistTitle: p({ en: 'Thirty minutes before', es: 'Treinta minutos antes', pt: 'Trinta minutos antes' }),
    checklist: [
      p({ en: 'Lights comfortable, chairs in a rough circle', es: 'Luz cómoda, sillas en un círculo aproximado', pt: 'Luz confortável, cadeiras em um círculo' }),
      p({ en: 'Talk tested from the back of the room, captions on', es: 'Charla probada desde el fondo de la sala, subtítulos activados', pt: 'Palestra testada do fundo da sala, legendas ligadas' }),
      p({ en: 'Passage on a slide or paper, large print', es: 'Pasaje en una diapositiva o papel, letra grande', pt: 'Passagem em um slide ou papel, letra grande' }),
      p({ en: 'Food out, including gluten, dairy and meat free', es: 'Comida servida, incluida sin gluten, lácteos ni carne', pt: 'Comida servida, incluindo sem glúten, laticínios e carne' }),
      p({ en: 'Team phones on silent', es: 'Teléfonos del equipo en silencio', pt: 'Celulares da equipe no silencioso' }),
      p({ en: 'Agreed who speaks at each change of part', es: 'Acordado quién habla en cada cambio de parte', pt: 'Combinado quem fala em cada mudança de parte' }),
    ],
    followTitle: p({ en: 'Follow-up', es: 'Seguimiento', pt: 'Acompanhamento' }),
    followHint: p({
      en: 'Anyone who asked to talk more, and how they asked to be contacted. One person answers within two days.',
      es: 'Quien pidió hablar más, y cómo pidió que lo contactaran. Una persona responde en dos días.',
      pt: 'Quem pediu para conversar mais, e como pediu para ser contatado. Uma pessoa responde em até dois dias.',
    }),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: pick(T.title, lang), robots: { index: false } };
}

/** A printable one-page plan for one group night, built from the group night kit. */
export default async function RunSheetPage() {
  await requireMember('/facilitate/group-kit/run-sheet');
  await requireFacilitator();
  const lang = await getLang();
  const sessions = getSessions(lang).map((s) => ({ n: s.n, title: s.title, passage: s.passage, practice: s.practice, nextStep: s.nextStep }));
  return (
    <div className="shell">
      <PageHeader className="no-print" crumb={{ href: lhref(lang, '/facilitate/group-kit'), label: pick(T.kit, lang) }} kicker={pick(T.kicker, lang)} title={pick(T.title, lang)} />
      <div className="rise rise-1 mt-8">
        <RunSheet sessions={sessions} copy={copyFor(lang)} />
      </div>
    </div>
  );
}
