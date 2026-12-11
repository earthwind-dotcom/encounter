import type { Lang } from './i18n';

/**
 * Plain-language parsing for the tap-a-word panel (F23, F63, F183). The Berean tables describe each
 * Hebrew and Greek word with a string like "Conjunctive waw | Verb - Qal - Consecutive imperfect -
 * third person masculine singular". For a reader with no Hebrew or Greek that is noise, and a few
 * strings carry bare codes ("cdc", "md"). This turns every string into two lines, in English, Spanish
 * and Portuguese:
 *
 *   plain      "and + he did it (simple action; told as the next event)"
 *   technical  "conjunction וְ (and) + verb, Qal, imperfect with waw consecutive, 3rd person, masculine, singular"
 *
 * It works on the smallest pieces of the strings ("atoms"), so a new combination still reads well.
 * tests/parsing-labels.test.ts fails on any atom in content/bible/parsing.json that isn't in ATOMS,
 * so new data can't leak a raw code. Codes the source never explains (a handful of words) say so
 * honestly rather than guessing.
 */

type L3 = Record<Lang, string>;
type Role = 'pos' | 'stem' | 'form' | 'tense' | 'mood' | 'voice' | 'person' | 'gender' | 'number' | 'state' | 'case' | 'degree' | 'kind' | 'prefix' | 'extra' | 'unknown' | 'skip';
type Feature = [Role, string];

/** Every atom the data uses, and what it sets. Keys are lower case; phrases are joined with "_". */
export const ATOMS: Record<string, Feature[]> = {
  // parts of speech
  verb: [['pos', 'verb']], noun: [['pos', 'noun']], adjective: [['pos', 'adjective']], pronoun: [['pos', 'pronoun']],
  preposition: [['pos', 'preposition']], adverb: [['pos', 'adverb']], conjunction: [['pos', 'conjunction']], particle: [['pos', 'particle']],
  interjection: [['pos', 'interjection']], number: [['pos', 'number']], interrogative: [['pos', 'interrogative']], article: [['prefix', 'article']],
  'personal_/_possessive_pronoun': [['pos', 'pronoun'], ['kind', 'personal']], 'personal_/_relative_pronoun': [['pos', 'pronoun'], ['kind', 'relative']],
  'personal_/_reciprocal_pronoun': [['pos', 'pronoun'], ['kind', 'reciprocal']], 'interrogative_/_indefinite_pronoun': [['pos', 'pronoun'], ['kind', 'interrogative']],
  demonstrative_pronoun: [['pos', 'pronoun'], ['kind', 'demonstrative']], reflexive_pronoun: [['pos', 'pronoun'], ['kind', 'reflexive']],
  proper: [['kind', 'proper']], relative: [['kind', 'relative']], ordinal: [['kind', 'ordinal']],
  // Hebrew prefixes and small words
  conjunctive_waw: [['prefix', 'waw']], 'preposition-b': [['prefix', 'b']], 'preposition-l': [['prefix', 'l']], 'preposition-m': [['prefix', 'm']], 'preposition-k': [['prefix', 'k']],
  direct_object_marker: [['pos', 'dom']], negative_particle: [['pos', 'negative']], intprtcl: [['pos', 'question']], indec: [['pos', 'indeclinable']],
  hebrew_word: [['pos', 'word']], punctuation: [['pos', 'punctuation']], paragogic_nun: [['extra', 'nun']], if_contextual: [['extra', 'contextual']],
  // Hebrew verb stems and forms
  qal: [['stem', 'qal']], nifal: [['stem', 'nifal']], piel: [['stem', 'piel']], pual: [['stem', 'pual']], hifil: [['stem', 'hifil']], hofal: [['stem', 'hofal']],
  hitpael: [['stem', 'hitpael']], nithpael: [['stem', 'nithpael']], qalpass: [['stem', 'qalpass']], qalpassparticiple: [['stem', 'qalpass'], ['form', 'passparticiple']],
  perfect: [['form', 'perfect']], imperfect: [['form', 'imperfect']], consecutive_imperfect: [['form', 'wayyiqtol']], conjunctive_perfect: [['form', 'weqatal']],
  conjunctive_imperfect: [['form', 'weyiqtol']], imperative: [['form', 'imperative']], jussive: [['form', 'jussive']], cohortative: [['form', 'cohortative']],
  participle: [['form', 'participle']], infinitive_construct: [['form', 'infconstruct']], infinitive_absolute: [['form', 'infabsolute']],
  // Greek tense, mood, voice (perfect, imperfect, imperative and participle are shared with Hebrew above)
  present: [['tense', 'present']], aorist: [['tense', 'aorist']], future: [['tense', 'future']], pluperfect: [['tense', 'pluperfect']],
  indicative: [['mood', 'indicative']], subjunctive: [['mood', 'subjunctive']], optative: [['mood', 'optative']], infinitive: [['mood', 'infinitive']],
  active: [['voice', 'active']], middle: [['voice', 'middle']], passive: [['voice', 'passive']], middle_or_passive: [['voice', 'middlepassive']],
  // person, gender, number, state, case, degree
  first: [['person', '1']], second: [['person', '2']], third: [['person', '3']], '1st': [['person', '1']], '2nd': [['person', '2']], '3rd': [['person', '3']], person: [['skip', '']],
  masculine: [['gender', 'm']], feminine: [['gender', 'f']], common: [['gender', 'c']], neuter: [['gender', 'n']], gmasculine: [['gender', 'm']],
  singular: [['number', 's']], plural: [['number', 'p']], dual: [['number', 'd']], singulard: [['number', 's'], ['state', 'determinate']],
  construct: [['state', 'construct']], determinate: [['state', 'determinate']],
  nominative: [['case', 'nom']], genitive: [['case', 'gen']], dative: [['case', 'dat']], accusative: [['case', 'acc']], vocative: [['case', 'voc']],
  comparative: [['degree', 'comparative']], superlative: [['degree', 'superlative']],
  // Short codes in a few strings: gender + number (+ state). "cdc" is common dual construct.
  cdc: [['gender', 'c'], ['number', 'd'], ['state', 'construct']], cd: [['gender', 'c'], ['number', 'd']], md: [['gender', 'm'], ['number', 'd']],
  fd: [['gender', 'f'], ['number', 'd']], mdd: [['gender', 'm'], ['number', 'd'], ['state', 'determinate']],
  // Codes the source never explains: said honestly, never guessed.
  mb: [['unknown', 'mb']], fc: [['unknown', 'fc']], pr: [['unknown', 'Pr']], pg: [['unknown', 'Pg']], pd: [['unknown', 'Pd']], pi: [['unknown', 'Pi']], pro: [['unknown', 'Pro']], v: [['unknown', 'V']],
};

const PHRASES = [
  'middle or passive', 'conjunctive waw', 'direct object marker', 'negative particle', 'paragogic nun', 'infinitive construct', 'infinitive absolute',
  'consecutive imperfect', 'conjunctive perfect', 'conjunctive imperfect', 'if contextual', 'personal / possessive pronoun', 'personal / relative pronoun',
  'personal / reciprocal pronoun', 'interrogative / indefinite pronoun', 'demonstrative pronoun', 'reflexive pronoun', 'hebrew word',
];

/** The atoms of one item ("Verb - Qal - Perfect - third person masculine singular"). */
export function atomsOf(item: string): string[] {
  let s = ` ${item.toLowerCase().replace(/ - /g, ' ')} `;
  for (const p of PHRASES) s = s.split(` ${p} `).join(` ${p.replace(/ /g, '_')} `);
  return s.split(/\s+/).filter(Boolean);
}

/** A parsing string cut into segments (" | ") and items (", "). */
const segmentsOf = (parsing: string) => parsing.split(' | ').map((seg) => seg.split(', ').filter(Boolean));

/** Every atom of a parsing string, for the test that no code goes unmapped. */
export const parsingAtoms = (parsing: string) => segmentsOf(parsing).flat().flatMap(atomsOf);

// ---------------------------------------------------------------- technical words

const TECH: Record<string, L3> = {
  'pos:verb': { en: 'verb', es: 'verbo', pt: 'verbo' },
  'pos:noun': { en: 'noun', es: 'sustantivo', pt: 'substantivo' },
  'pos:adjective': { en: 'adjective', es: 'adjetivo', pt: 'adjetivo' },
  'pos:pronoun': { en: 'pronoun', es: 'pronombre', pt: 'pronome' },
  'pos:preposition': { en: 'preposition', es: 'preposición', pt: 'preposição' },
  'pos:adverb': { en: 'adverb', es: 'adverbio', pt: 'advérbio' },
  'pos:conjunction': { en: 'conjunction', es: 'conjunción', pt: 'conjunção' },
  'pos:particle': { en: 'particle', es: 'partícula', pt: 'partícula' },
  'pos:interjection': { en: 'interjection', es: 'interjección', pt: 'interjeição' },
  'pos:number': { en: 'number', es: 'numeral', pt: 'numeral' },
  'pos:interrogative': { en: 'interrogative', es: 'interrogativo', pt: 'interrogativo' },
  'pos:dom': { en: 'direct object marker אֵת', es: 'marcador de objeto directo אֵת', pt: 'marcador de objeto direto אֵת' },
  'pos:negative': { en: 'negative particle', es: 'partícula negativa', pt: 'partícula negativa' },
  'pos:question': { en: 'interrogative particle', es: 'partícula interrogativa', pt: 'partícula interrogativa' },
  'pos:indeclinable': { en: 'indeclinable word', es: 'palabra indeclinable', pt: 'palavra indeclinável' },
  'pos:word': { en: 'Hebrew word', es: 'palabra hebrea', pt: 'palavra hebraica' },
  'pos:punctuation': { en: 'punctuation', es: 'puntuación', pt: 'pontuação' },
  'kind:personal': { en: 'personal or possessive', es: 'personal o posesivo', pt: 'pessoal ou possessivo' },
  'kind:relative': { en: 'relative', es: 'relativo', pt: 'relativo' },
  'kind:reciprocal': { en: 'reciprocal', es: 'recíproco', pt: 'recíproco' },
  'kind:interrogative': { en: 'interrogative or indefinite', es: 'interrogativo o indefinido', pt: 'interrogativo ou indefinido' },
  'kind:demonstrative': { en: 'demonstrative', es: 'demostrativo', pt: 'demonstrativo' },
  'kind:reflexive': { en: 'reflexive', es: 'reflexivo', pt: 'reflexivo' },
  'kind:proper': { en: 'proper name', es: 'nombre propio', pt: 'nome próprio' },
  'kind:ordinal': { en: 'ordinal', es: 'ordinal', pt: 'ordinal' },
  'prefix:waw': { en: 'conjunction וְ (and)', es: 'conjunción וְ (y)', pt: 'conjunção וְ (e)' },
  'prefix:article': { en: 'article הַ (the)', es: 'artículo הַ (el, la)', pt: 'artigo הַ (o, a)' },
  'prefix:b': { en: 'prefix בְּ (in, with)', es: 'prefijo בְּ (en, con)', pt: 'prefixo בְּ (em, com)' },
  'prefix:l': { en: 'prefix לְ (to, for)', es: 'prefijo לְ (a, para)', pt: 'prefixo לְ (a, para)' },
  'prefix:m': { en: 'prefix מִן (from)', es: 'prefijo מִן (de, desde)', pt: 'prefixo מִן (de, desde)' },
  'prefix:k': { en: 'prefix כְּ (like, as)', es: 'prefijo כְּ (como)', pt: 'prefixo כְּ (como)' },
  'extra:nun': { en: 'paragogic nun (an extra נ)', es: 'nun paragógica (una נ de más)', pt: 'nun paragógico (um נ a mais)' },
  'extra:contextual': { en: 'if the context fits', es: 'si el contexto lo permite', pt: 'se o contexto permitir' },
  'stem:qal': { en: 'Qal', es: 'Qal', pt: 'Qal' },
  'stem:nifal': { en: 'Nifal', es: 'Nifal', pt: 'Nifal' },
  'stem:piel': { en: 'Piel', es: 'Piel', pt: 'Piel' },
  'stem:pual': { en: 'Pual', es: 'Pual', pt: 'Pual' },
  'stem:hifil': { en: 'Hifil', es: 'Hifil', pt: 'Hifil' },
  'stem:hofal': { en: 'Hofal', es: 'Hofal', pt: 'Hofal' },
  'stem:hitpael': { en: 'Hitpael', es: 'Hitpael', pt: 'Hitpael' },
  'stem:nithpael': { en: 'Nithpael', es: 'Nithpael', pt: 'Nithpael' },
  'stem:qalpass': { en: 'Qal passive', es: 'Qal pasivo', pt: 'Qal passivo' },
  'form:perfect': { en: 'perfect', es: 'perfecto', pt: 'perfeito' },
  'form:imperfect': { en: 'imperfect', es: 'imperfecto', pt: 'imperfeito' },
  'form:wayyiqtol': { en: 'imperfect with waw consecutive', es: 'imperfecto con waw consecutiva', pt: 'imperfeito com waw consecutivo' },
  'form:weqatal': { en: 'perfect with waw', es: 'perfecto con waw', pt: 'perfeito com waw' },
  'form:weyiqtol': { en: 'imperfect with waw', es: 'imperfecto con waw', pt: 'imperfeito com waw' },
  'form:imperative': { en: 'imperative', es: 'imperativo', pt: 'imperativo' },
  'form:jussive': { en: 'jussive', es: 'yusivo', pt: 'jussivo' },
  'form:cohortative': { en: 'cohortative', es: 'cohortativo', pt: 'coortativo' },
  'form:participle': { en: 'participle', es: 'participio', pt: 'particípio' },
  'form:passparticiple': { en: 'passive participle', es: 'participio pasivo', pt: 'particípio passivo' },
  'form:infconstruct': { en: 'infinitive construct', es: 'infinitivo constructo', pt: 'infinitivo construto' },
  'form:infabsolute': { en: 'infinitive absolute', es: 'infinitivo absoluto', pt: 'infinitivo absoluto' },
  'tense:present': { en: 'present', es: 'presente', pt: 'presente' },
  'tense:aorist': { en: 'aorist', es: 'aoristo', pt: 'aoristo' },
  'tense:future': { en: 'future', es: 'futuro', pt: 'futuro' },
  'tense:pluperfect': { en: 'pluperfect', es: 'pluscuamperfecto', pt: 'mais-que-perfeito' },
  'mood:indicative': { en: 'indicative', es: 'indicativo', pt: 'indicativo' },
  'mood:subjunctive': { en: 'subjunctive', es: 'subjuntivo', pt: 'subjuntivo' },
  'mood:optative': { en: 'optative', es: 'optativo', pt: 'optativo' },
  'mood:infinitive': { en: 'infinitive', es: 'infinitivo', pt: 'infinitivo' },
  'voice:active': { en: 'active', es: 'activa', pt: 'ativa' },
  'voice:middle': { en: 'middle', es: 'media', pt: 'média' },
  'voice:passive': { en: 'passive', es: 'pasiva', pt: 'passiva' },
  'voice:middlepassive': { en: 'middle or passive', es: 'media o pasiva', pt: 'média ou passiva' },
  'person:1': { en: '1st person', es: '1.ª persona', pt: '1ª pessoa' },
  'person:2': { en: '2nd person', es: '2.ª persona', pt: '2ª pessoa' },
  'person:3': { en: '3rd person', es: '3.ª persona', pt: '3ª pessoa' },
  'gender:m': { en: 'masculine', es: 'masculino', pt: 'masculino' },
  'gender:f': { en: 'feminine', es: 'femenino', pt: 'feminino' },
  'gender:c': { en: 'common', es: 'común', pt: 'comum' },
  'gender:n': { en: 'neuter', es: 'neutro', pt: 'neutro' },
  'number:s': { en: 'singular', es: 'singular', pt: 'singular' },
  'number:p': { en: 'plural', es: 'plural', pt: 'plural' },
  'number:d': { en: 'dual', es: 'dual', pt: 'dual' },
  'state:construct': { en: 'construct', es: 'constructo', pt: 'construto' },
  'state:determinate': { en: 'determinate', es: 'determinado', pt: 'determinado' },
  'case:nom': { en: 'nominative', es: 'nominativo', pt: 'nominativo' },
  'case:gen': { en: 'genitive', es: 'genitivo', pt: 'genitivo' },
  'case:dat': { en: 'dative', es: 'dativo', pt: 'dativo' },
  'case:acc': { en: 'accusative', es: 'acusativo', pt: 'acusativo' },
  'case:voc': { en: 'vocative', es: 'vocativo', pt: 'vocativo' },
  'degree:comparative': { en: 'comparative', es: 'comparativo', pt: 'comparativo' },
  'degree:superlative': { en: 'superlative', es: 'superlativo', pt: 'superlativo' },
};
const UNKNOWN_TECH: L3 = { en: 'a code the source doesn’t explain ({code})', es: 'un código que la fuente no explica ({code})', pt: 'um código que a fonte não explica ({code})' };

// ---------------------------------------------------------------- plain words

const PREFIX_PLAIN: Record<string, L3> = {
  waw: { en: 'and', es: 'y', pt: 'e' },
  article: { en: 'the', es: 'el, la', pt: 'o, a' },
  b: { en: 'in or with', es: 'en o con', pt: 'em ou com' },
  l: { en: 'to or for', es: 'a o para', pt: 'a ou para' },
  m: { en: 'from', es: 'de o desde', pt: 'de ou desde' },
  k: { en: 'like or as', es: 'como', pt: 'como' },
};
const POS_PLAIN: Record<string, L3> = {
  noun: { en: 'a noun', es: 'un sustantivo', pt: 'um substantivo' },
  adjective: { en: 'a describing word', es: 'una palabra que describe', pt: 'uma palavra que descreve' },
  pronoun: { en: 'a pronoun', es: 'un pronombre', pt: 'um pronome' },
  number: { en: 'a number', es: 'un número', pt: 'um número' },
  preposition: { en: 'a small linking word (in, on, to)', es: 'una palabra de enlace (en, sobre, a)', pt: 'uma palavrinha de ligação (em, sobre, a)' },
  adverb: { en: 'a word that says how, when or where', es: 'una palabra que dice cómo, cuándo o dónde', pt: 'uma palavra que diz como, quando ou onde' },
  conjunction: { en: 'a joining word (and, but, because)', es: 'una palabra que une (y, pero, porque)', pt: 'uma palavra que liga (e, mas, porque)' },
  particle: { en: 'a small word', es: 'una palabra pequeña', pt: 'uma palavrinha' },
  interjection: { en: 'an exclamation (look!, oh!)', es: 'una exclamación (¡mira!, ¡ay!)', pt: 'uma exclamação (olhe!, ai!)' },
  interrogative: { en: 'a question word', es: 'una palabra de pregunta', pt: 'uma palavra de pergunta' },
  question: { en: 'a question marker', es: 'una marca de pregunta', pt: 'uma marca de pergunta' },
  dom: { en: 'marks the next word as the object (no English word)', es: 'marca la palabra siguiente como objeto (no se traduce)', pt: 'marca a palavra seguinte como objeto (não se traduz)' },
  negative: { en: 'not', es: 'no', pt: 'não' },
  indeclinable: { en: 'a word that never changes form', es: 'una palabra que nunca cambia de forma', pt: 'uma palavra que nunca muda de forma' },
  word: { en: 'a Hebrew word', es: 'una palabra hebrea', pt: 'uma palavra hebraica' },
  punctuation: { en: 'a punctuation mark', es: 'un signo de puntuación', pt: 'um sinal de pontuação' },
};
const KIND_PLAIN: Record<string, L3> = {
  proper: { en: 'a name', es: 'un nombre', pt: 'um nome' },
  relative: { en: 'who, which or that', es: 'que, quien o el cual', pt: 'que, quem ou o qual' },
  ordinal: { en: 'a number in order (first, second)', es: 'un número de orden (primero, segundo)', pt: 'um número de ordem (primeiro, segundo)' },
  demonstrative: { en: 'this or that', es: 'este o ese', pt: 'este ou esse' },
  reflexive: { en: 'oneself', es: 'sí mismo', pt: 'si mesmo' },
  reciprocal: { en: 'one another', es: 'unos a otros', pt: 'uns aos outros' },
  interrogative: { en: 'who? what? or someone', es: '¿quién? ¿qué? o alguien', pt: 'quem? o quê? ou alguém' },
};
const NUMBER_PLAIN: Record<string, L3> = {
  s: { en: 'one', es: 'uno', pt: 'um' },
  p: { en: 'more than one', es: 'más de uno', pt: 'mais de um' },
  d: { en: 'a pair', es: 'un par', pt: 'um par' },
};
const STATE_PLAIN: Record<string, L3> = {
  construct: { en: 'joined to the next word (“… of”)', es: 'unido a la palabra siguiente (“… de”)', pt: 'ligado à palavra seguinte (“… de”)' },
  determinate: { en: 'with “the”', es: 'con “el, la”', pt: 'com “o, a”' },
};
const CASE_PLAIN: Record<string, L3> = {
  nom: { en: 'the subject', es: 'el sujeto', pt: 'o sujeito' },
  gen: { en: '“of” or “whose”', es: '“de” o “cuyo”', pt: '“de” ou “cujo”' },
  dat: { en: '“to”, “for” or “with”', es: '“a”, “para” o “con”', pt: '“a”, “para” ou “com”' },
  acc: { en: 'the object', es: 'el objeto', pt: 'o objeto' },
  voc: { en: 'calling to someone', es: 'llamando a alguien', pt: 'chamando alguém' },
};
const DEGREE_PLAIN: Record<string, L3> = {
  comparative: { en: 'more …', es: 'más …', pt: 'mais …' },
  superlative: { en: 'most …', es: 'el más …', pt: 'o mais …' },
};
const EXTRA_PLAIN: Record<string, L3> = {
  nun: { en: 'an extra letter at the end, for sound or emphasis', es: 'una letra de más al final, por sonido o énfasis', pt: 'uma letra a mais no fim, por som ou ênfase' },
};
const UNKNOWN_PLAIN: L3 = { en: 'a small word the source doesn’t label', es: 'una palabra pequeña que la fuente no explica', pt: 'uma palavrinha que a fonte não explica' };

const STEM_PLAIN: Record<string, L3> = {
  qal: { en: 'simple action', es: 'acción simple', pt: 'ação simples' },
  qalpass: { en: 'simple action, done to the subject', es: 'acción simple, recibida', pt: 'ação simples, recebida' },
  nifal: { en: 'done to the subject, or to itself', es: 'recibida, o hecha a sí mismo', pt: 'recebida, ou feita a si mesmo' },
  piel: { en: 'intense, or making something so', es: 'intensa, o haciendo que algo sea así', pt: 'intensa, ou fazendo algo ficar assim' },
  pual: { en: 'made so, done to the subject', es: 'hecho así, recibida', pt: 'feito assim, recebida' },
  hifil: { en: 'causing it', es: 'causándolo', pt: 'causando isso' },
  hofal: { en: 'caused, done to the subject', es: 'causada, recibida', pt: 'causada, recebida' },
  hitpael: { en: 'to oneself, or back and forth', es: 'a sí mismo, o de ida y vuelta', pt: 'a si mesmo, ou de um para o outro' },
  nithpael: { en: 'to oneself, done to the subject', es: 'a sí mismo, recibida', pt: 'a si mesmo, recebida' },
};
const FORM_PLAIN: Record<string, L3> = {
  perfect: { en: 'completed', es: 'completada', pt: 'completada' },
  imperfect: { en: 'ongoing or still to come', es: 'en curso o por venir', pt: 'em curso ou por vir' },
  weyiqtol: { en: 'ongoing or still to come', es: 'en curso o por venir', pt: 'em curso ou por vir' },
  wayyiqtol: { en: 'told as the next event', es: 'contada como lo que pasó después', pt: 'contada como o que aconteceu depois' },
  weqatal: { en: 'the next step, often in the future', es: 'el siguiente paso, a menudo futuro', pt: 'o passo seguinte, muitas vezes futuro' },
  imperative: { en: 'a command', es: 'una orden', pt: 'uma ordem' },
  jussive: { en: 'a wish or mild command', es: 'un deseo u orden suave', pt: 'um desejo ou ordem suave' },
  cohortative: { en: 'resolve or invitation', es: 'decisión o invitación', pt: 'decisão ou convite' },
  participle: { en: 'an -ing word, ongoing', es: 'en curso, como gerundio', pt: 'em curso, como gerúndio' },
  passparticiple: { en: 'a done-to word', es: 'algo hecho a alguien', pt: 'algo feito a alguém' },
  infconstruct: { en: 'the verb as a noun', es: 'el verbo como sustantivo', pt: 'o verbo como substantivo' },
  infabsolute: { en: 'often for emphasis', es: 'a menudo para dar énfasis', pt: 'muitas vezes para dar ênfase' },
};
const TENSE_PLAIN: Record<string, L3> = {
  present: { en: 'ongoing', es: 'en curso', pt: 'em curso' },
  imperfect: { en: 'ongoing, in the past', es: 'en curso, en el pasado', pt: 'em curso, no passado' },
  aorist: { en: 'a simple event, seen as a whole', es: 'un hecho simple, visto entero', pt: 'um fato simples, visto por inteiro' },
  future: { en: 'still to come', es: 'por venir', pt: 'por vir' },
  perfect: { en: 'done, with lasting results', es: 'hecho, con resultados que duran', pt: 'feito, com resultados que duram' },
  pluperfect: { en: 'done, with results that lasted', es: 'hecho, con resultados que duraron', pt: 'feito, com resultados que duraram' },
};
const VOICE_PLAIN: Record<string, L3> = {
  middle: { en: 'for or to oneself', es: 'para o sobre sí mismo', pt: 'para ou sobre si mesmo' },
  passive: { en: 'done to the subject', es: 'recibida por el sujeto', pt: 'recebida pelo sujeito' },
  middlepassive: { en: 'for oneself, or done to the subject', es: 'para sí mismo, o recibida', pt: 'para si mesmo, ou recebida' },
};

// Person and number as an index: 0 I, 1 you, 2 he/she, 3 we, 4 you all, 5 they.
const pn = (person?: string, number?: string) => (person ? Number(person) - 1 + (number === 'p' ? 3 : 0) : -1);

const SUBJECT: Record<Lang, (i: number, g?: string) => string> = {
  en: (i, g) => ['I', 'you', g === 'f' ? 'she' : g === 'c' ? 'he or she' : 'he', 'we', 'you all', 'they'][i],
  es: (i, g) => ['yo', 'tú', g === 'f' ? 'ella' : g === 'c' ? 'él o ella' : 'él', 'nosotros', 'ustedes', g === 'f' ? 'ellas' : 'ellos'][i],
  pt: (i, g) => ['eu', 'você', g === 'f' ? 'ela' : g === 'c' ? 'ele ou ela' : 'ele', 'nós', 'vocês', g === 'f' ? 'elas' : 'eles'][i],
};
const OBJECT: Record<Lang, (i: number, g?: string) => string> = {
  en: (i, g) => ['me', 'you', g === 'f' ? 'her' : 'him', 'us', 'you all', 'them'][i],
  es: (i, g) => ['a mí', 'a ti', g === 'f' ? 'a ella' : 'a él', 'a nosotros', 'a ustedes', g === 'f' ? 'a ellas' : 'a ellos'][i],
  pt: (i, g) => ['a mim', 'a você', g === 'f' ? 'a ela' : 'a ele', 'a nós', 'a vocês', g === 'f' ? 'a elas' : 'a eles'][i],
};
const POSSESSIVE: Record<Lang, (i: number, g?: string) => string> = {
  en: (i, g) => ['my', 'your', g === 'f' ? 'her' : 'his', 'our', 'your (all of you)', 'their'][i],
  es: (i, g) => ['mi', 'tu', g === 'f' ? 'su (de ella)' : 'su (de él)', 'nuestro', 'su (de ustedes)', g === 'f' ? 'su (de ellas)' : 'su (de ellos)'][i],
  pt: (i, g) => ['meu', 'seu (de você)', g === 'f' ? 'dela' : 'dele', 'nosso', 'de vocês', g === 'f' ? 'delas' : 'deles'][i],
};

type VerbKey = 'did' | 'does' | 'will' | 'was' | 'has' | 'had' | 'might' | 'may' | 'let' | 'command' | 'doing' | 'done' | 'to' | 'emph';
/** "He did it", in each language, for each person. Spanish and Portuguese conjugate "hacerlo" / "fazer isso". */
const VERB: Record<Lang, Record<VerbKey, (i: number, s: string) => string>> = {
  en: {
    did: (_, s) => `${s} did it`,
    does: (i, s) => `${s} ${i === 2 ? 'does' : 'do'} it or will do it`,
    will: (_, s) => `${s} will do it`,
    was: (i, s) => `${s} ${i === 0 || i === 2 ? 'was' : 'were'} doing it`,
    has: (i, s) => `${s} ${i === 2 ? 'has' : 'have'} done it`,
    had: (_, s) => `${s} had done it`,
    might: (_, s) => `${s} might do it`,
    may: (_, s) => `may ${s} do it`,
    let: (i, s) => `let ${({ I: 'me', we: 'us', he: 'him', she: 'her', 'he or she': 'him or her', they: 'them' } as Record<string, string>)[s] ?? OBJECT.en(i)} do it`,
    command: (i) => (i === 4 ? 'do it, all of you!' : 'do it!'),
    doing: () => 'doing it',
    done: () => 'done to someone',
    to: () => 'to do it',
    emph: () => 'doing it',
  },
  es: {
    did: (i, s) => `${s} lo ${['hice', 'hiciste', 'hizo', 'hicimos', 'hicieron', 'hicieron'][i]}`,
    does: (i, s) => `${s} lo ${['hago o lo haré', 'haces o lo harás', 'hace o lo hará', 'hacemos o lo haremos', 'hacen o lo harán', 'hacen o lo harán'][i]}`,
    will: (i, s) => `${s} lo ${['haré', 'harás', 'hará', 'haremos', 'harán', 'harán'][i]}`,
    was: (i, s) => `${s} lo ${['hacía', 'hacías', 'hacía', 'hacíamos', 'hacían', 'hacían'][i]}`,
    has: (i, s) => `${s} lo ${['he', 'has', 'ha', 'hemos', 'han', 'han'][i]} hecho`,
    had: (i, s) => `${s} lo ${['había', 'habías', 'había', 'habíamos', 'habían', 'habían'][i]} hecho`,
    might: (i, s) => `${s} ${['podría', 'podrías', 'podría', 'podríamos', 'podrían', 'podrían'][i]} hacerlo`,
    may: (i, s) => `ojalá ${s} lo ${['haga', 'hagas', 'haga', 'hagamos', 'hagan', 'hagan'][i]}`,
    let: (i, s) => (i === 3 ? 'hagámoslo' : `que ${s} lo ${['haga', 'hagas', 'haga', 'hagamos', 'hagan', 'hagan'][i]}`),
    command: (i) => (i === 4 ? '¡háganlo!' : '¡hazlo!'),
    doing: () => 'haciéndolo',
    done: () => 'hecho a alguien',
    to: () => 'hacerlo',
    emph: () => 'haciéndolo',
  },
  pt: {
    did: (i, s) => `${s} ${['fiz', 'fez', 'fez', 'fizemos', 'fizeram', 'fizeram'][i]} isso`,
    does: (i, s) => `${s} ${['faço ou farei', 'faz ou fará', 'faz ou fará', 'fazemos ou faremos', 'fazem ou farão', 'fazem ou farão'][i]} isso`,
    will: (i, s) => `${s} ${['farei', 'fará', 'fará', 'faremos', 'farão', 'farão'][i]} isso`,
    was: (i, s) => `${s} ${['fazia', 'fazia', 'fazia', 'fazíamos', 'faziam', 'faziam'][i]} isso`,
    has: (i, s) => `${s} já ${['fiz', 'fez', 'fez', 'fizemos', 'fizeram', 'fizeram'][i]} isso`,
    had: (i, s) => `${s} ${['tinha', 'tinha', 'tinha', 'tínhamos', 'tinham', 'tinham'][i]} feito isso`,
    might: (i, s) => `${s} ${['poderia', 'poderia', 'poderia', 'poderíamos', 'poderiam', 'poderiam'][i]} fazer isso`,
    may: (i, s) => `tomara que ${s} ${['faça', 'faça', 'faça', 'façamos', 'façam', 'façam'][i]} isso`,
    let: (i, s) => (i === 3 ? 'façamos isso' : `que ${s} ${['faça', 'faça', 'faça', 'façamos', 'façam', 'façam'][i]} isso`),
    command: (i) => (i === 4 ? 'façam isso!' : 'faça isso!'),
    doing: () => 'fazendo isso',
    done: () => 'feito a alguém',
    to: () => 'fazer isso',
    emph: () => 'fazendo isso',
  },
};

interface Feats {
  pos?: string; stem?: string; form?: string; tense?: string; mood?: string; voice?: string; person?: string; gender?: string; number?: string;
  state?: string; case?: string; degree?: string; kinds: string[]; prefix?: string; extras: string[]; unknown: string[];
}
function featsOf(item: string): { feats: Feats; known: boolean } {
  const feats: Feats = { kinds: [], extras: [], unknown: [] };
  let known = true;
  for (const atom of atomsOf(item)) {
    const set = ATOMS[atom];
    if (!set) {
      known = false;
      feats.unknown.push(atom);
      continue;
    }
    for (const [role, value] of set) {
      if (role === 'skip') continue;
      if (role === 'kind') feats.kinds.push(value);
      else if (role === 'extra') feats.extras.push(value);
      else if (role === 'unknown') feats.unknown.push(value);
      else feats[role] = value;
    }
  }
  return { feats, known };
}

const isVerb = (f: Feats) => f.pos === 'verb' || !!(f.stem || f.tense || f.mood || (f.form && f.form !== 'participle'));
const isSuffix = (f: Feats) => !f.pos && !f.prefix && !isVerb(f) && !!(f.person || f.gender || f.number) && !f.case;

function verbPlain(f: Feats, lang: Lang): string {
  // A command with no person given is spoken to "you".
  const i = pn(f.person ?? (f.form === 'imperative' && !f.tense ? '2' : undefined), f.number);
  const s = i >= 0 ? SUBJECT[lang](i, f.gender) : '';
  const V = VERB[lang];
  const notes: string[] = [];
  let main: string;
  if (!f.tense && !f.mood) {
    // Hebrew: the form says how the action is seen, the stem what kind of action it is.
    const form = f.form ?? '';
    const at = i >= 0 ? i : 2;
    main =
      form === 'perfect' ? V.did(at, s)
      : form === 'imperfect' ? V.does(at, s)
      // The "and" of these forms is its own item before the verb ("Conjunctive waw"), so it isn't repeated here.
      : form === 'weyiqtol' ? V.does(at, s)
      : form === 'wayyiqtol' ? V.did(at, s)
      : form === 'weqatal' ? V.will(at, s)
      : form === 'imperative' ? V.command(at, s)
      : form === 'jussive' || form === 'cohortative' ? V.let(at, s)
      : form === 'participle' ? V.doing(at, s)
      : form === 'passparticiple' ? V.done(at, s)
      : form === 'infconstruct' ? V.to(at, s)
      : form === 'infabsolute' ? V.emph(at, s)
      : V.did(at, s);
    if (f.stem) notes.push(pickL(STEM_PLAIN[f.stem], lang));
    if (form && FORM_PLAIN[form]) notes.push(pickL(FORM_PLAIN[form], lang));
    if (f.extras.includes('contextual')) notes.push(pickL(TECH['extra:contextual'], lang));
  } else {
    // Greek: mood decides the sentence, tense how the action is viewed, voice who acts on whom.
    const at = i >= 0 ? i : 2;
    const mood = f.mood ?? (f.form === 'imperative' ? 'imperative' : f.form === 'participle' ? 'participle' : 'indicative');
    main =
      mood === 'imperative' ? (at === 2 || at === 5 ? V.let(at, s) : V.command(at, s))
      : mood === 'subjunctive' ? V.might(at, s)
      : mood === 'optative' ? V.may(at, s)
      : mood === 'participle' ? V.doing(at, s)
      : mood === 'infinitive' ? V.to(at, s)
      : f.tense === 'future' ? V.will(at, s)
      : f.tense === 'imperfect' || (f.form === 'imperfect' && !f.stem) ? V.was(at, s)
      : f.tense === 'perfect' || f.form === 'perfect' ? V.has(at, s)
      : f.tense === 'pluperfect' ? V.had(at, s)
      : f.tense === 'present' ? V.does(at, s)
      : V.did(at, s);
    const tense = f.tense ?? (f.form === 'perfect' ? 'perfect' : f.form === 'imperfect' ? 'imperfect' : undefined);
    if (tense && TENSE_PLAIN[tense]) notes.push(pickL(TENSE_PLAIN[tense], lang));
    if (f.voice && VOICE_PLAIN[f.voice]) notes.push(pickL(VOICE_PLAIN[f.voice], lang));
  }
  return notes.length ? `${main} (${notes.join('; ')})` : main;
}

function nominalPlain(f: Feats, lang: Lang): string {
  const parts: string[] = [];
  const kind = f.kinds.find((k) => KIND_PLAIN[k]);
  // A Greek personal pronoun reads best as the pronoun itself: "you", "his".
  if (f.pos === 'pronoun' && f.person) {
    const i = pn(f.person, f.number);
    parts.push(f.case === 'gen' ? POSSESSIVE[lang](i, f.gender) : f.case === 'nom' || !f.case ? SUBJECT[lang](i, f.gender) : OBJECT[lang](i, f.gender));
  } else if (f.pos === 'pronoun' && kind) parts.push(pickL(KIND_PLAIN[kind], lang));
  else if (kind === 'proper' || kind === 'ordinal') parts.push(pickL(KIND_PLAIN[kind], lang));
  else parts.push(pickL(POS_PLAIN[f.pos ?? 'noun'], lang));
  if (f.number && !(f.pos === 'pronoun' && f.person)) parts.push(pickL(NUMBER_PLAIN[f.number], lang));
  if (f.state) parts.push(pickL(STATE_PLAIN[f.state], lang));
  if (f.case && !(f.pos === 'pronoun' && f.person && f.case === 'gen')) parts.push(pickL(CASE_PLAIN[f.case], lang));
  if (f.degree) parts.push(pickL(DEGREE_PLAIN[f.degree], lang));
  return parts.join(', ');
}

function itemPlain(f: Feats, lang: Lang, after: Feats | null): string {
  if (f.unknown.length && !f.pos && !f.prefix && !isVerb(f)) return pickL(UNKNOWN_PLAIN, lang);
  if (f.prefix && !f.pos && !isVerb(f)) return pickL(PREFIX_PLAIN[f.prefix], lang);
  if (isVerb(f)) return verbPlain(f, lang);
  if (isSuffix(f)) {
    // A pronoun ending: "his" on a noun, "him" on a verb or a preposition.
    const i = pn(f.person ?? '3', f.number);
    return after && !isVerb(after) && ['noun', 'number', 'adjective'].includes(after.pos ?? '') ? POSSESSIVE[lang](i, f.gender) : OBJECT[lang](i, f.gender);
  }
  if (f.extras.includes('nun') && !f.pos) return pickL(EXTRA_PLAIN.nun, lang);
  if (['noun', 'adjective', 'pronoun', 'number'].includes(f.pos ?? '') || f.kinds.length) return nominalPlain(f, lang);
  if (f.pos && POS_PLAIN[f.pos]) return pickL(POS_PLAIN[f.pos], lang);
  return pickL(UNKNOWN_PLAIN, lang);
}

const ORDER: Role[] = ['prefix', 'pos', 'kind', 'stem', 'form', 'tense', 'mood', 'voice', 'person', 'gender', 'number', 'state', 'case', 'degree', 'extra'];
/** In Aramaic, the BSB's "determinate" is what grammars call the emphatic state: Aramaic's "the". */
const EMPHATIC: L3 = { en: 'emphatic state (“the”)', es: 'estado enfático (“el, la”)', pt: 'estado enfático (“o, a”)' };
function itemTech(f: Feats, lang: Lang, aramaic = false): string {
  const out: string[] = [];
  for (const role of ORDER) {
    const values = role === 'kind' ? f.kinds : role === 'extra' ? f.extras : f[role as keyof Feats] ? [f[role as keyof Feats] as string] : [];
    for (const v of values) {
      const t = aramaic && role === 'state' && v === 'determinate' ? EMPHATIC : TECH[`${role}:${v}`];
      if (t) out.push(pickL(t, lang));
    }
  }
  for (const code of f.unknown) out.push(pickL(UNKNOWN_TECH, lang).replace('{code}', `“${code}”`));
  return out.join(', ');
}

const pickL = (rec: L3 | undefined, lang: Lang) => rec?.[lang] ?? rec?.en ?? '';

export interface ParsingLabel {
  /** What the form does, in plain words: "and + he did it (simple action; told as the next event)". */
  plain: string;
  /** The grammar terms in full: "conjunction וְ (and) + verb, Qal, imperfect with waw consecutive, ...". */
  technical: string;
  /** A Greek aorist: show the one-line caution about reading too much into a tense. */
  aorist: boolean;
  /** Every atom was in the table (false means a raw code got through; the test keeps this true). */
  known: boolean;
}

/** Both lines for a parsing string, or null for an empty one. Aramaic's "determinate" (emphatic state) reads as "with the". */
export function describeParsing(parsing: string, lang: Lang, { aramaic = false }: { aramaic?: boolean } = {}): ParsingLabel | null {
  if (!parsing.trim()) return null;
  const segments = segmentsOf(parsing).map((items) => items.map(featsOf));
  let known = true;
  let aorist = false;
  // The word a pronoun ending hangs on: the last item before it that isn't itself an ending.
  let last: Feats | null = null;
  const plain: string[] = [];
  const technical: string[] = [];
  for (const items of segments) {
    const p: string[] = [];
    const t: string[] = [];
    for (const { feats, known: k } of items) {
      known &&= k;
      if (feats.tense === 'aorist') aorist = true;
      p.push(itemPlain(feats, lang, last));
      t.push(itemTech(feats, lang, aramaic));
      if (!isSuffix(feats)) last = feats;
    }
    plain.push(p.join(' + '));
    technical.push(t.join(' + '));
  }
  return { plain: plain.join(' + '), technical: technical.join(' + '), aorist, known };
}

/** The one-line caution shown with a Greek aorist (F23): tense is about view, not time. */
export const AORIST_TIP: L3 = {
  en: 'Greek tenses mark how an action is viewed more than when it happened. Don’t build a sermon on an aorist.',
  es: 'Los tiempos griegos marcan cómo se ve una acción más que cuándo pasó. No construyas un sermón sobre un aoristo.',
  pt: 'Os tempos gregos marcam como uma ação é vista mais do que quando aconteceu. Não construa um sermão sobre um aoristo.',
};
