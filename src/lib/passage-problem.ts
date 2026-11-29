import { pick, type Lang } from './i18n';
import type { PassageProblem } from './bible';

const NOT_FOUND = { en: 'We couldn’t read that passage. Write it like “John 1:1–14” or “Psalm 23”.', es: 'No pudimos leer ese pasaje. Escríbelo como “John 1:1–14” o “Psalm 23”.', pt: 'Não conseguimos ler essa passagem. Escreva como “John 1:1–14” ou “Psalm 23”.' };

/** A specific reason a passage didn't open, in the reader's language. */
export function problemText(p: PassageProblem | null, lang: Lang): string {
  if (p?.kind === 'book') {
    return p.suggestion
      ? pick({ en: `We don’t know a book called “${p.asked}”. Did you mean ${p.suggestion}?`, es: `No conocemos un libro llamado «${p.asked}». ¿Quisiste decir ${p.suggestion}?`, pt: `Não conhecemos um livro chamado “${p.asked}”. Você quis dizer ${p.suggestion}?` }, lang)
      : pick({ en: `We don’t know a book called “${p.asked}”. Book names are in English, like “John 1:1–14”.`, es: `No conocemos un libro llamado «${p.asked}». Los nombres de los libros van en inglés, como “John 1:1–14”.`, pt: `Não conhecemos um livro chamado “${p.asked}”. Os nomes dos livros ficam em inglês, como “John 1:1–14”.` }, lang);
  }
  if (p?.kind === 'chapter') {
    return pick({ en: `${p.book} has ${p.chapters} chapters. Try a chapter from 1 to ${p.chapters}.`, es: `${p.book} tiene ${p.chapters} capítulos. Prueba un capítulo del 1 al ${p.chapters}.`, pt: `${p.book} tem ${p.chapters} capítulos. Tente um capítulo de 1 a ${p.chapters}.` }, lang);
  }
  if (p?.kind === 'verse') {
    return pick({ en: `${p.book} ${p.chapter} has ${p.verses} verses.`, es: `${p.book} ${p.chapter} tiene ${p.verses} versículos.`, pt: `${p.book} ${p.chapter} tem ${p.verses} versículos.` }, lang);
  }
  return pick(NOT_FOUND, lang);
}
