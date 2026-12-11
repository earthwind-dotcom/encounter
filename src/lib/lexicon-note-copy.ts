import type { Lang } from './i18n';

/**
 * The words around a lexicon note (content/lexicon-notes.json, F25), shared by the server loader and
 * the tap-a-word panel. Each kind names a classic word-study mistake (lesson 8 teaches them).
 */
export type LexiconNoteKind = 'root' | 'totality' | 'anachronism' | 'distinction' | 'outdated';

export interface LexiconNote {
  kind: LexiconNoteKind;
  label: 'consensus' | 'strong majority' | 'debated' | 'our read' | 'rejected';
  verse: string;
  text: Record<Lang, string>;
}

export const NOTE_KINDS: Record<LexiconNoteKind, Record<Lang, string>> = {
  root: { en: 'Root fallacy', es: 'Falacia de la raíz', pt: 'Falácia da raiz' },
  totality: { en: 'Every meaning at once', es: 'Todos los sentidos a la vez', pt: 'Todos os sentidos de uma vez' },
  anachronism: { en: 'Reading a later meaning back in', es: 'Leer un sentido posterior hacia atrás', pt: 'Ler um sentido posterior para trás' },
  distinction: { en: 'A difference that isn’t there', es: 'Una diferencia que no está', pt: 'Uma diferença que não existe' },
  outdated: { en: 'An old dictionary’s wording', es: 'La redacción de un diccionario antiguo', pt: 'A redação de um dicionário antigo' },
};

/** One line under the kind: what the mistake is, in general. */
export const NOTE_KIND_HINT: Record<LexiconNoteKind, Record<Lang, string>> = {
  root: { en: 'A word’s parts or history don’t decide what it means in a sentence.', es: 'Las partes o la historia de una palabra no deciden lo que significa en una frase.', pt: 'As partes ou a história de uma palavra não decidem o que ela significa numa frase.' },
  totality: { en: 'A word’s range isn’t a menu where every meaning applies at once.', es: 'El rango de una palabra no es un menú donde todos los sentidos valen a la vez.', pt: 'A faixa de uma palavra não é um cardápio em que todos os sentidos valem ao mesmo tempo.' },
  anachronism: { en: 'Today’s meaning of a word isn’t what it meant then.', es: 'Lo que una palabra significa hoy no es lo que significaba entonces.', pt: 'O que uma palavra significa hoje não é o que significava então.' },
  distinction: { en: 'Two words can overlap more than a sermon says.', es: 'Dos palabras pueden coincidir más de lo que dice un sermón.', pt: 'Duas palavras podem coincidir mais do que diz um sermão.' },
  outdated: { en: 'The dictionary below is old; here is the modern view.', es: 'El diccionario de abajo es antiguo; esta es la visión actual.', pt: 'O dicionário abaixo é antigo; esta é a visão atual.' },
};
