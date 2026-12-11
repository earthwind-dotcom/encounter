import type { Lang } from './i18n';

/**
 * A group night, read from the session's own files: the leader's guide's "Run of show" line (the
 * timed parts of the night) and the participant page's "Questions to sit with". The run sheet and
 * the Tonight card use these instead of a fixed shape (F119): Session 9 has a ten-minute invitation,
 * Session 12 a long practice, and the sheet now says so.
 */

export type PartKey = 'meal' | 'question' | 'text' | 'brief' | 'invitation' | 'practice' | 'table' | 'close';

export interface RunPart {
  key: PartKey | null;
  /** The name as the guide wrote it ("Brief", "Explicación"). */
  name: string;
  mins: number;
}

export interface RunOfShow {
  parts: RunPart[];
  total: number;
  /** The guide's own aside, e.g. "(Invitation longer this week.)", without the brackets. */
  note: string;
}

/** The names each language's guides use for each part. Portuguese reads the English guide. */
const NAMES: Record<PartKey, string[]> = {
  meal: ['meal', 'comida'],
  question: ['question', 'pregunta'],
  text: ['text', 'texto'],
  brief: ['brief', 'explicación', 'explicacion'],
  invitation: ['invitation', 'invitación', 'invitacion'],
  practice: ['practice', 'práctica', 'practica'],
  table: ['table', 'mesa'],
  close: ['close', 'cierre'],
};

export const PART_COPY: Record<PartKey, { name: Record<Lang, string>; what: Record<Lang, string> }> = {
  meal: {
    name: { en: 'Meal', es: 'Comida', pt: 'Refeição' },
    what: {
      en: 'Welcome at the door, food, names. One easy question for everyone, nothing to do with faith.',
      es: 'Bienvenida en la puerta, comida, nombres. Una pregunta fácil para todos, nada que ver con la fe.',
      pt: 'Boas-vindas na porta, comida, nomes. Uma pergunta fácil para todos, nada a ver com fé.',
    },
  },
  question: {
    name: { en: 'Question', es: 'Pregunta', pt: 'Pergunta' },
    what: { en: 'Put tonight’s question to the room. Don’t answer it yet.', es: 'Plantea la pregunta de esta noche. No la respondas todavía.', pt: 'Apresente a pergunta da noite. Não responda ainda.' },
  },
  text: {
    name: { en: 'Text', es: 'Texto', pt: 'Texto' },
    what: { en: 'Read the passage aloud, slowly. Then a few minutes of silence.', es: 'Lee el pasaje en voz alta, despacio. Luego unos minutos de silencio.', pt: 'Leia a passagem em voz alta, devagar. Depois alguns minutos de silêncio.' },
  },
  brief: {
    name: { en: 'Brief', es: 'Explicación', pt: 'Explicação' },
    what: { en: 'The talk, or the brief from the leader’s guide, in your own words.', es: 'La charla, o la explicación de la guía, con tus propias palabras.', pt: 'A palestra, ou a explicação do guia, com suas próprias palavras.' },
  },
  invitation: {
    name: { en: 'Invitation', es: 'Invitación', pt: 'Convite' },
    what: { en: 'Name the invitation plainly, as the guide says. No hands raised, no spotlight.', es: 'Nombra la invitación con sencillez, como dice la guía. Sin manos levantadas, sin señalar a nadie.', pt: 'Diga o convite com simplicidade, como o guia orienta. Sem mãos levantadas, sem holofote.' },
  },
  practice: {
    name: { en: 'Practice', es: 'Práctica', pt: 'Prática' },
    what: { en: 'Introduce this week’s practice and try a little of it together.', es: 'Presenta la práctica de la semana y prueben un poco juntos.', pt: 'Apresente a prática da semana e experimentem um pouco juntos.' },
  },
  table: {
    name: { en: 'Table', es: 'Mesa', pt: 'Mesa' },
    what: { en: 'Groups of three or four with the questions below. Listen more than you talk.', es: 'Grupos de tres o cuatro con las preguntas de abajo. Escucha más de lo que hablas.', pt: 'Grupos de três ou quatro com as perguntas abaixo. Ouça mais do que fala.' },
  },
  close: {
    name: { en: 'Close', es: 'Cierre', pt: 'Encerramento' },
    what: { en: 'The practice in one sentence, one small next step. Thank people and finish on time.', es: 'La práctica en una frase, un pequeño paso siguiente. Da las gracias y termina a tiempo.', pt: 'A prática em uma frase, um pequeno próximo passo. Agradeça e termine no horário.' },
  },
};

const keyFor = (name: string): PartKey | null => {
  const n = name.trim().toLowerCase();
  return (Object.keys(NAMES) as PartKey[]).find((k) => NAMES[k].includes(n)) ?? null;
};

/** The "Run of show." (or "Orden de la sesión.") paragraph of a leader's guide, as timed parts. */
export function parseRunOfShow(facilitatorMd: string): RunOfShow | null {
  const lines = facilitatorMd.split('\n');
  const start = lines.findIndex((l) => /^\*\*(Run of show|Orden de la sesión|Roteiro da sessão)\.\*\*/i.test(l.trim()));
  if (start < 0) return null;
  const para: string[] = [];
  for (let i = start; i < lines.length && lines[i].trim(); i++) para.push(lines[i].trim());
  let text = para.join(' ').replace(/^\*\*[^*]+\*\*\s*/, '');
  let note = '';
  const aside = text.match(/\*?\(([^)]*)\)\*?\s*$/);
  if (aside) {
    note = aside[1].trim();
    text = text.slice(0, aside.index).trim();
  }
  const parts: RunPart[] = [];
  for (const chunk of text.replace(/\.\s*$/, '').split('·')) {
    const m = chunk.trim().match(/^(.+?)\s+(\d+)$/);
    if (!m) continue;
    parts.push({ key: keyFor(m[1]), name: m[1].trim(), mins: Number(m[2]) });
  }
  if (!parts.length) return null;
  return { parts, total: parts.reduce((s, p) => s + p.mins, 0), note };
}

/** A part's name and what happens in it, in the reader's language. Unknown parts keep the guide's own name. */
export function partCopy(p: RunPart, lang: Lang): { name: string; what: string } {
  if (!p.key) return { name: p.name, what: '' };
  return { name: PART_COPY[p.key].name[lang], what: PART_COPY[p.key].what[lang] };
}

const plain = (s: string) =>
  s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\[[^\]]*\]\*/g, '')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** The numbered "Questions to sit with" on the participant page, as plain sentences. */
export function tableQuestions(participantMd: string): string[] {
  const lines = participantMd.split('\n');
  const start = lines.findIndex((l) => /^\*\*(Questions to sit with|Preguntas para[^*]*|Perguntas para[^*]*)\*\*/i.test(l.trim()));
  if (start < 0) return [];
  const out: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i].trim();
    if (/^\*\*/.test(l) || /^<!--/.test(l)) break;
    const m = l.match(/^\d+\.\s+(.*)$/);
    if (m) out.push(m[1]);
    else if (l && out.length && !/^\*/.test(l)) out[out.length - 1] += ` ${l}`;
    else if (!l && out.length) break;
  }
  return out.map(plain).filter(Boolean);
}
