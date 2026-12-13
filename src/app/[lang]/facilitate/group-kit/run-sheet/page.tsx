import type { Metadata } from 'next';
import { requireGroupLeader, requireMember } from '@/lib/session';
import { parseRunOfShow, partCopy, tableQuestions } from '@/lib/group-night';
import { isClockTime, isIsoDate } from '@/lib/schedule';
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
      en: 'Pick the session and the start time. The parts and clock times come from that session’s own run of show in the leader’s guide. Write in who does what, then print one copy for each person on the team.',
      es: 'Elige la sesión y la hora de inicio. Las partes y los horarios salen del orden de la sesión en la guía para facilitar. Escribe quién hace qué y luego imprime una copia para cada persona del equipo.',
      pt: 'Escolha a sessão e o horário de início. As partes e os horários vêm do roteiro da própria sessão no guia de quem conduz. Escreva quem faz o quê e imprima uma cópia para cada pessoa da equipe.',
    }),
    print: p({ en: 'Print the sheet', es: 'Imprimir la hoja', pt: 'Imprimir o roteiro' }),
    session: p({ en: 'Session', es: 'Sesión', pt: 'Sessão' }),
    date: p({ en: 'Date', es: 'Fecha', pt: 'Data' }),
    place: p({ en: 'Place', es: 'Lugar', pt: 'Local' }),
    start: p({ en: 'Start time', es: 'Hora de inicio', pt: 'Horário de início' }),
    nightTitle: p({ en: 'Encounter group night', es: 'Noche de grupo de Encounter', pt: 'Noite de grupo do Encounter' }),
    passage: p({ en: 'Passage', es: 'Pasaje', pt: 'Passagem' }),
    min: 'min',
    question: p({ en: 'Tonight’s question', es: 'La pregunta de la noche', pt: 'A pergunta da noite' }),
    tableQs: p({ en: 'At the table', es: 'En la mesa', pt: 'Na mesa' }),
    total: p({ en: 'in all', es: 'en total', pt: 'no total' }),
    finish: p({ en: 'Finish', es: 'Fin', pt: 'Fim' }),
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
export default async function RunSheetPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireMember('/facilitate/group-kit/run-sheet');
  await requireGroupLeader('/facilitate/group-kit/run-sheet');
  const lang = await getLang();
  const sessions = getSessions(lang).map((s) => {
    const run = parseRunOfShow(s.facilitator);
    return {
      n: s.n,
      title: s.title,
      passage: s.passage,
      practice: s.practice,
      nextStep: s.nextStep,
      question: s.question,
      tableQuestions: tableQuestions(s.participant),
      parts: (run?.parts ?? []).map((part) => ({ ...partCopy(part, lang), mins: part.mins })),
      note: run?.note ?? '',
    };
  });
  // A group's Tonight card opens the sheet already set: ?n=4&date=2027-01-14&start=19:00&place=…
  const q = await searchParams;
  const n = Number(q.n);
  const preset = {
    n: sessions.some((s) => s.n === n) ? n : undefined,
    date: isIsoDate(q.date) ? q.date : undefined,
    start: isClockTime(q.start) ? q.start : undefined,
    place: typeof q.place === 'string' ? q.place.slice(0, 120) : undefined,
  };
  return (
    <div className="shell">
      <PageHeader className="no-print" crumb={{ href: lhref(lang, '/facilitate/group-kit'), label: pick(T.kit, lang) }} kicker={pick(T.kicker, lang)} title={pick(T.title, lang)} />
      <div className="rise rise-1 mt-8">
        <RunSheet sessions={sessions} copy={copyFor(lang)} preset={preset} lang={lang} />
      </div>
    </div>
  );
}
