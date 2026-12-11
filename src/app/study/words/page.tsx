import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Languages, NotebookPen, Search } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { requireMember } from '@/lib/session';
import { getDb } from '@/lib/db';
import { currentStudy, normalizePassage } from '@/lib/notebook';
import { diagnosePassage, localizeRef } from '@/lib/bible';
import { problemText } from '@/lib/passage-problem';
import { RefInput } from '@/components/word-study/ref-input';
import { EXAMPLE_PASSAGE } from '@/lib/study';
import { pick } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import { WordReader } from '@/components/word-study/word-reader';
import { STUDY_COPY as C } from '../copy';
import { readerLabels, readerPassage } from '../word-reader-data';
import { lhref } from '@/lib/lang-url';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: `${pick(W.kicker, lang)} · ${pick(C.course, lang)}`, robots: { index: false, follow: true } };
}

const W = {
  kicker: { en: 'Word study', es: 'Estudio de palabras', pt: 'Estudo de palavras' },
  title: { en: 'Under the English.', es: 'Debajo del inglés.', pt: 'Por baixo do inglês.' },
  dek: {
    en: 'Open any passage and tap a word. You’ll see the Hebrew or Greek word behind it, its range of meaning, and every verse that uses it, so you can see the range for yourself before anyone tells you what it means.',
    es: 'Abre cualquier pasaje y toca una palabra. Verás la palabra hebrea o griega detrás, su rango de significado y cada versículo que la usa, para que veas el rango por ti mismo antes de que alguien te diga qué significa.',
    pt: 'Abra qualquer passagem e toque numa palavra. Você vai ver a palavra hebraica ou grega por trás dela, sua faixa de significado e cada versículo que a usa, para ver essa faixa por conta própria antes que alguém diga o que ela significa.',
  },
  label: { en: 'Passage', es: 'Pasaje', pt: 'Passagem' },
  go: { en: 'Open', es: 'Abrir', pt: 'Abrir' },
  try: { en: 'Try', es: 'Prueba', pt: 'Experimente' },
  method: { en: 'How to use it well', es: 'Cómo usarlo bien', pt: 'Como usar bem' },
  methodBody: {
    en: 'Lesson 8 walks through a word study step by step: find the word, see its range, read it in use, then decide what it means here. The tool does the looking up; the deciding is yours.',
    es: 'La lección 8 recorre un estudio de palabra paso a paso: encuentra la palabra, ve su rango, léela en uso y luego decide qué significa aquí. La herramienta busca; decidir te toca a ti.',
    pt: 'A lição 8 percorre um estudo de palavra passo a passo: encontre a palavra, veja sua faixa, leia-a em uso e depois decida o que ela significa aqui. A ferramenta busca; decidir cabe a você.',
  },
  families: { en: 'Word families', es: 'Familias de palabras', pt: 'Famílias de palavras' },
  familiesBody: { en: 'Three short pages on words English splits up or flattens: compassion, flesh, and righteous and justified.', es: 'Tres páginas breves sobre palabras que el inglés separa o aplana: compasión, carne, y justo y justificado.', pt: 'Três páginas curtas sobre palavras que o inglês separa ou achata: compaixão, carne, e justo e justificado.' },
  familiesLink: { en: 'Read the word families', es: 'Leer las familias de palabras', pt: 'Ler as famílias de palavras' },
  lesson: { en: 'Lesson 8: Study one word properly', es: 'Lección 8: Estudia bien una palabra', pt: 'Lição 8: Estude bem uma palavra' },
  notebook: { en: 'Saved words go into your notebook’s word study, for', es: 'Las palabras guardadas van al estudio de palabra de tu cuaderno, para', pt: 'As palavras salvas vão para o estudo de palavras do seu caderno, para' },
};

/** Examples to try; book names are shown in the reader's language. */
const TRY = ['John 1:1–14', 'Psalm 23', 'Genesis 1:1–5', 'Mark 2:1–12'];

export default async function WordStudyPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const user = await requireMember('/study/words');
  const lang = await getLang();
  const study = await currentStudy(await getDb(), user.id);
  const asked = normalizePassage((await searchParams).ref ?? '');
  // "Psalm 23" with no verses means the whole chapter; parseRefs reads that.
  const passage = readerPassage(asked || study?.passage || EXAMPLE_PASSAGE, asked || undefined, lang);
  const missing = !!asked && !passage;
  const problem = missing ? problemText(diagnosePassage(asked, lang), lang) : '';
  const tries = TRY.map((t) => localizeRef(t, lang));

  return (
    <div className="shell pb-24 pt-10">
      <PageHeader
        crumb={{ href: lhref(lang, '/study'), label: pick(C.course, lang) }}
        kicker={<span className="inline-flex items-center gap-2"><Languages size={14} /> {pick(W.kicker, lang)}</span>}
        title={pick(W.title, lang)}
        dek={pick(W.dek, lang)}
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          <form action="/study/words" method="get" className="paper flex flex-wrap items-end gap-3 rounded-surface p-4 sm:p-5" role="search">
            <label className="min-w-[14rem] flex-1">
              <span className="kicker mb-1.5 block">{pick(W.label, lang)}</span>
              <RefInput defaultValue={asked || passage?.label || ''} invalid={missing} errorId="ref-error" label={pick(W.label, lang)} placeholder={tries[0]} />
            </label>
            <button type="submit" className="btn"><Search size={15} /> {pick(W.go, lang)}</button>
            {missing && <p id="ref-error" role="alert" className="sans m-0 w-full text-small font-medium text-[var(--danger)]">{problem}</p>}
            <p className="sans m-0 flex w-full flex-wrap items-center gap-x-3 text-micro text-[var(--ink-soft)]">
              {pick(W.try, lang)}:
              {tries.map((t) => <Link key={t} href={lhref(lang, `/study/words?ref=${encodeURIComponent(t)}`)} className="inline-flex min-h-11 items-center font-medium">{t}</Link>)}
            </p>
          </form>
          {passage && (
            <WordReader
              passages={[passage]}
              labels={readerLabels(lang, { title: pick(C.readText, lang), readAll: pick(C.readAll, lang), fold: pick(C.fold, lang) })}
              defaultMode="study"
              studyId={study?.id ?? null}
              startHref="/study/notebook"
            />
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <section className="paper p-5">
            <p className="kicker">{pick(W.method, lang)}</p>
            <p className="mt-2 text-ui leading-relaxed text-[var(--ink-soft)]">{pick(W.methodBody, lang)}</p>
            <Link href={lhref(lang, '/study/8')} className="hit sans mt-3 inline-flex items-center gap-1.5 text-small font-medium">{pick(W.lesson, lang)} <ArrowRight size={14} /></Link>
          </section>
          <section className="paper p-5">
            <p className="kicker">{pick(W.families, lang)}</p>
            <p className="mt-2 text-ui leading-relaxed text-[var(--ink-soft)]">{pick(W.familiesBody, lang)}</p>
            <Link href={lhref(lang, '/study/families')} className="hit sans mt-3 inline-flex items-center gap-1.5 text-small font-medium">{pick(W.familiesLink, lang)} <ArrowRight size={14} /></Link>
          </section>
          {study && (
            <Link href={lhref(lang, '/study/notebook')} className="paper lift flex items-center gap-3 rounded-surface p-4 text-[var(--ink)]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><NotebookPen size={18} /></span>
              <span className="min-w-0 text-small leading-snug text-[var(--ink-soft)]">{pick(W.notebook, lang)} <strong className="font-medium text-[var(--ink)]">{study.passage}</strong></span>
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
