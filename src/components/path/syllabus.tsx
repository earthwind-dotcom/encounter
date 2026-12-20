import { BookMarked, BookOpen, FileText, NotebookPen, Target, Users } from 'lucide-react';
import { bibEntry, citeLine, titlesOf } from '@/lib/bibliography';
import { pick, type Lang } from '@/lib/i18n';
import { getLessons, MOVES, STUDY_PARTS, type Lesson } from '@/lib/study';
import type { KindTrack } from '@/lib/study-tracks';
import { PAPER_CRITERIA, SYLLABUS } from '@/lib/syllabus';

const S = {
  kicker: { en: 'Syllabus', es: 'Programa', pt: 'Programa' },
  title: { en: 'What you’ll do, week by week', es: 'Lo que harás, semana a semana', pt: 'O que você vai fazer, semana a semana' },
  dek: {
    en: 'Written like a college course in reading the Bible closely. Encounter gives no credit and no grades: the standard is here so you can hold yourself to it.',
    es: 'Escrito como un curso universitario de lectura atenta de la Biblia. Encounter no da créditos ni notas: el nivel está aquí para que te midas con él.',
    pt: 'Escrito como um curso universitário de leitura atenta da Bíblia. O Encounter não dá créditos nem notas: o nível está aqui para você se medir por ele.',
  },
  objectives: { en: 'By the end you can', es: 'Al terminar podrás', pt: 'No fim, você vai conseguir' },
  weeks: { en: 'The weeks', es: 'Las semanas', pt: 'As semanas' },
  week: { en: 'Week', es: 'Semana', pt: 'Semana' },
  passage: { en: 'Passage in the lesson', es: 'Pasaje de la lección', pt: 'Passagem da lição' },
  write: { en: 'You write', es: 'Tú escribes', pt: 'Você escreve' },
  time: { en: 'On your own', es: 'Por tu cuenta', pt: 'Por sua conta' },
  all: { en: 'All four steps', es: 'Los cuatro pasos', pt: 'Os quatro passos' },
  paperWeek: { en: 'After', es: 'Después', pt: 'Depois' },
  paperRow: { en: 'Your passage paper', es: 'Tu trabajo sobre el pasaje', pt: 'Seu trabalho sobre a passagem' },
  yours: { en: 'The passage you chose', es: 'El pasaje que elegiste', pt: 'A passagem que você escolheu' },
  words: { en: '1,500 to 2,000 words', es: 'De 1500 a 2000 palabras', pt: 'De 1.500 a 2.000 palavras' },
  books: { en: 'Books', es: 'Libros', pt: 'Livros' },
  booksNote: { en: 'The lessons and the Bible text are free and enough to finish. These are the books the lessons lean on; a library will often have them.', es: 'Las lecciones y el texto bíblico son gratis y bastan para terminar. Estos son los libros en los que se apoyan las lecciones; una biblioteca suele tenerlos.', pt: 'As lições e o texto bíblico são grátis e bastam para terminar. Estes são os livros em que as lições se apoiam; uma biblioteca costuma tê-los.' },
  main: { en: 'Read alongside', es: 'Para leer a la par', pt: 'Para ler junto' },
  also: { en: 'To go further', es: 'Para profundizar', pt: 'Para ir mais longe' },
  citedOne: { en: 'Cited in lesson', es: 'Citado en la lección', pt: 'Citado na lição' },
  citedMany: { en: 'Cited in lessons', es: 'Citado en las lecciones', pt: 'Citado nas lições' },
  and: { en: 'and', es: 'y', pt: 'e' },
  work: { en: 'The work', es: 'El trabajo', pt: 'O trabalho' },
  notebook: { en: 'Your notebook', es: 'Tu cuaderno', pt: 'Seu caderno' },
  notebookP: { en: 'One passage of your own, carried through every step. It is private to you, and you can print it.', es: 'Un pasaje tuyo, llevado por todos los pasos. Es privado, y puedes imprimirlo.', pt: 'Uma passagem sua, levada por todos os passos. É privado, e você pode imprimir.' },
  table: { en: 'The table', es: 'La mesa', pt: 'A mesa' },
  tableP: { en: 'Each meeting, bring one thing you saw and one question you can’t answer. Share only what you want to.', es: 'A cada reunión lleva algo que viste y una pregunta que no puedes responder. Comparte solo lo que quieras.', pt: 'A cada encontro, leve algo que você viu e uma pergunta que não sabe responder. Compartilhe só o que quiser.' },
  paperP: { en: 'After the last lesson, turn your notebook into a paper on your passage. Trade it with someone in the group and read theirs by the same marks.', es: 'Después de la última lección, convierte tu cuaderno en un trabajo sobre tu pasaje. Intercámbialo con alguien del grupo y lee el suyo con los mismos criterios.', pt: 'Depois da última lição, transforme seu caderno num trabalho sobre sua passagem. Troque com alguém do grupo e leia o dele com os mesmos critérios.' },
  criteria: { en: 'How to read a paper', es: 'Cómo leer un trabajo', pt: 'Como ler um trabalho' },
  mark: { en: 'Look for', es: 'Busca', pt: 'Procure' },
  solid: { en: 'Solid work', es: 'Trabajo sólido', pt: 'Trabalho sólido' },
  strong: { en: 'Strong work also', es: 'Un trabajo fuerte además', pt: 'Um trabalho forte também' },
} as const;

const flat = (s: string) => s.replace(/[’‘]/g, "'").replace(/\s+/g, ' ');

/** The lessons of a course that cite a work, by their number in the course. Read from the English text. */
export function citedIn(ref: string, lessons: readonly Pick<Lesson, 'body' | 'trackPos'>[]): number[] {
  const e = bibEntry(ref);
  if (!e) throw new Error(`Unknown bibliography key "${ref}" (src/lib/syllabus.ts)`);
  return lessons.filter((l) => titlesOf(e).some((t) => flat(l.body).includes(`*${flat(t)}`))).map((l) => l.trackPos);
}

/** The syllabus on each of the six courses' pages: objectives, weeks, books and the work (src/lib/syllabus.ts). */
export function CourseSyllabus({ track, lang }: { track: KindTrack; lang: Lang }) {
  const c = <K extends keyof typeof S>(k: K) => pick(S[k], lang);
  const syl = SYLLABUS[track];
  const lessons = getLessons(lang).filter((l) => l.track === track);
  const en = getLessons('en').filter((l) => l.track === track);
  const list = new Intl.ListFormat(lang, { type: 'conjunction' });
  const book = (ref: string) => {
    const at = citedIn(ref, en);
    return (
      <>
        <span className="block leading-snug">{citeLine({ ref }, lang).split('*').map((x, i) => (i % 2 ? <cite key={i}>{x}</cite> : x))}</span>
        <span className="sans mt-1 block text-micro text-[var(--ink-soft)]">{at.length > 1 ? c('citedMany') : c('citedOne')} {list.format(at.map(String))}</span>
      </>
    );
  };
  const work = [
    { icon: NotebookPen, name: c('notebook'), text: c('notebookP') },
    { icon: Users, name: c('table'), text: c('tableP') },
    { icon: FileText, name: c('paperRow'), text: `${c('paperP')} ${pick(syl.paper, lang)}` },
  ];

  return (
    <section id="syllabus" aria-labelledby="syllabus-h" className="mt-16 scroll-mt-24" data-syllabus={track}>
      <p className="kicker kicker-accent m-0">{c('kicker')}</p>
      <h2 id="syllabus-h" className="m-0 mt-2 text-heading leading-tight">{c('title')}</h2>
      <p className="m-0 mt-3 max-w-[60ch] leading-relaxed text-[var(--ink-soft)]">{c('dek')}</p>

      <div className="paper mt-7 p-5 sm:p-8">
        <h3 className="m-0 flex items-center gap-2.5 text-title"><Target size={19} className="shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />{c('objectives')}</h3>
        <ol className="m-0 mt-5 grid list-none gap-x-10 gap-y-6 p-0 md:grid-cols-2">
          {syl.objectives.map((o, i) => (
            <li key={MOVES[i]} className="border-t border-[var(--rule)] pt-4">
              <p className="kicker m-0">{pick(STUDY_PARTS[MOVES[i]], lang)}</p>
              <p className="m-0 mt-1.5 leading-relaxed">{pick(o, lang)}</p>
            </li>
          ))}
        </ol>
      </div>

      <h3 className="m-0 mt-12 text-title">{c('weeks')}</h3>
      <table className="syllabus-table mt-4">
        <thead>
          <tr>{[c('week'), c('passage'), c('write'), c('time')].map((h) => <th key={h} scope="col">{h}</th>)}</tr>
        </thead>
        <tbody>
          {lessons.map((l) => (
            <tr key={l.n}>
              <th scope="row"><span className="sr-only">{c('week')} </span><span className="syllabus-n">{l.trackPos}</span><span className="kicker">{l.move ? pick(STUDY_PARTS[l.move], lang) : c('all')}</span></th>
              <td data-label={c('passage')}>{l.example}</td>
              <td data-label={c('write')}>{l.step}</td>
              <td data-label={c('time')} className="sans text-small text-[var(--ink-soft)]">{l.minutes} min + {l.doTime}</td>
            </tr>
          ))}
          <tr>
            <th scope="row"><span className="syllabus-n" aria-hidden="true"><FileText size={17} /></span><span className="kicker">{c('paperWeek')}</span></th>
            <td data-label={c('passage')}>{c('yours')}</td>
            <td data-label={c('write')}>{c('paperRow')}</td>
            <td data-label={c('time')} className="sans text-small text-[var(--ink-soft)]">{c('words')}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
        <div>
          <h3 className="m-0 text-title">{c('books')}</h3>
          <p className="sans m-0 mt-2 text-small leading-relaxed text-[var(--ink-soft)]">{c('booksNote')}</p>
          <div className="well mt-5 p-5">
            <p className="kicker kicker-accent m-0 flex items-center gap-2"><BookMarked size={15} aria-hidden="true" />{c('main')}</p>
            <p className="m-0 mt-2.5 text-ui">{book(syl.mainBook)}</p>
          </div>
          <p className="kicker m-0 mt-6 flex items-center gap-2"><BookOpen size={15} aria-hidden="true" />{c('also')}</p>
          <ul className="m-0 mt-3 list-none space-y-4 p-0 text-ui">
            {syl.alsoBooks.map((b) => <li key={b}>{book(b)}</li>)}
          </ul>
        </div>

        <div>
          <h3 className="m-0 text-title">{c('work')}</h3>
          <ul className="m-0 mt-4 list-none space-y-5 p-0">
            {work.map(({ icon: Icon, name, text }) => (
              <li key={name} className="flex gap-4">
                <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-[10px] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--accent-ink)]"><Icon size={17} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="m-0 font-medium">{name}</p>
                  <p className="m-0 mt-1 text-ui leading-relaxed text-[var(--ink-soft)]">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <h4 className="m-0 mt-8 text-ui font-medium">{c('criteria')}</h4>
          <table className="syllabus-table syllabus-criteria mt-3">
            <thead>
              <tr>{[c('mark'), c('solid'), c('strong')].map((h) => <th key={h} scope="col">{h}</th>)}</tr>
            </thead>
            <tbody>
              {PAPER_CRITERIA.map((p) => (
                <tr key={p.name.en}>
                  <th scope="row">{pick(p.name, lang)}</th>
                  <td data-label={c('solid')}>{pick(p.solid, lang)}</td>
                  <td data-label={c('strong')}>{pick(p.strong, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
