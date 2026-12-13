import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Lock, NotebookPen, PenLine } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { requireMember } from '@/lib/session';
import { getDb } from '@/lib/db';
import { allFields, getLessons, STUDY_PARTS, type StudyPart } from '@/lib/study';
import { getEntries, getStudy, listStudies, SUGGESTED_PASSAGES } from '@/lib/notebook';
import { getPassage, localizeRef, parseRefs } from '@/lib/bible';
import { pick } from '@/lib/i18n';
import { PageHeader, ProgressRing } from '@/components/ui';
import { PassageReader } from '@/components/lms/passage-reader';
import { PrintButton } from '@/components/lms/print-button';
import { PassagePicker } from '@/components/notebook/passage-picker';
import { StudySwitcher } from '@/components/notebook/study-switcher';
import { STUDY_COPY as C } from '../copy';
import { describeItem } from '@/lib/describe-item';
import { lhref } from '@/lib/lang-url';
import { LeaveQuickly, LeaveQuicklyNote } from '@/components/leave-quickly';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: `${pick(N.notebook, lang)} · ${pick(C.course, lang)}`, robots: { index: false, follow: true } };
}

const N = {
  notebook: { en: 'Your notebook', es: 'Tu cuaderno', pt: 'Seu caderno' },
  title: { en: 'Your study, in one place.', es: 'Tu estudio, en un solo lugar.', pt: 'Seu estudo, num só lugar.' },
  dek: {
    en: 'Everything you’ve written in the lessons, in order. When every step is filled in, this is a full study of your passage, by you. Print it, or bring it to someone and talk it through.',
    es: 'Todo lo que escribiste en las lecciones, en orden. Cuando cada paso esté lleno, esto es un estudio completo de tu pasaje, hecho por ti. Imprímelo o llévalo a alguien para conversarlo.',
    pt: 'Tudo o que você escreveu nas lições, em ordem. Quando cada passo estiver preenchido, isto é um estudo completo da sua passagem, feito por você. Imprima ou leve a alguém para conversar.',
  },
  empty: { en: 'Not written yet.', es: 'Todavía sin escribir.', pt: 'Ainda não escrito.' },
  write: { en: 'Write it', es: 'Escribirlo', pt: 'Escrever' },
  edit: { en: 'Edit', es: 'Editar', pt: 'Editar' },
  steps: { en: 'steps written', es: 'pasos escritos', pt: 'passos escritos' },
  print: { en: 'Print my study', es: 'Imprimir mi estudio', pt: 'Imprimir meu estudo' },
  others: { en: 'Your studies', es: 'Tus estudios', pt: 'Seus estudos' },
  newStudy: { en: 'Start another passage', es: 'Empezar otro pasaje', pt: 'Começar outra passagem' },
  newHint: {
    en: 'Finished one? The steps work on any passage. A new notebook starts empty; your other studies stay here.',
    es: '¿Terminaste uno? Los pasos sirven para cualquier pasaje. Un cuaderno nuevo empieza vacío; tus otros estudios se quedan aquí.',
    pt: 'Terminou um? Os passos servem para qualquer passagem. Um caderno novo começa vazio; seus outros estudos ficam aqui.',
  },
  private: { en: 'Private to you. No facilitator or group sees your notebook. Stored on our server, never shared.', es: 'Privado. Ningún facilitador ni grupo ve tu cuaderno. Se guarda en nuestro servidor y nunca se comparte.', pt: 'Privado. Nenhum facilitador ou grupo vê seu caderno. Fica no nosso servidor e nunca é compartilhado.' },
  begin: { en: 'Begin with lesson 1', es: 'Empieza con la lección 1', pt: 'Comece pela lição 1' },
  passage: { en: 'Your passage', es: 'Tu pasaje', pt: 'Sua passagem' },
  pageNotes: { en: 'Notes on pages', es: 'Notas en páginas', pt: 'Notas em páginas' },
  pageNotesHint: {
    en: 'What you’ve written under a session, a hard question or an article, newest first.',
    es: 'Lo que escribiste debajo de una sesión, una pregunta difícil o un artículo, lo más reciente primero.',
    pt: 'O que você escreveu sob uma sessão, uma pergunta difícil ou um artigo, o mais recente primeiro.',
  },
};

export default async function NotebookPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const user = await requireMember('/study/notebook');
  const lang = await getLang();
  const db = await getDb();
  const [studies, notes] = await Promise.all([
    listStudies(db, user.id),
    db.query<{ item_key: string; body: string; updated_at: string }>(
      'SELECT item_key, body, updated_at::text FROM notes WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 50',
      [user.id],
    ),
  ]);
  const asked = Number((await searchParams).s);
  const study = (asked && (await getStudy(db, user.id, asked))) || studies[0] || null;
  const entries = study ? await getEntries(db, user.id, study.id) : {};
  const lessons = getLessons(lang);
  const fields = allFields(lang);
  const filledSteps = lessons.filter((l) => l.notebook.length && l.notebook.some((f) => entries[f.id]?.trim())).length;
  const totalSteps = lessons.filter((l) => l.notebook.length).length;
  const ref = study ? parseRefs(study.passage)[0] : null;
  const verses = ref ? getPassage(ref, 80) : [];
  const picker = (
    <PassagePicker
      suggestions={SUGGESTED_PASSAGES.map((p) => ({ ref: localizeRef(p.ref, lang), title: pick(p.title, lang) }))}
      labels={{ suggested: pick(C.suggested, lang), other: pick(C.other, lang), placeholder: pick(C.placeholder, lang), start: pick(C.start, lang), invalid: pick(C.invalid, lang), recommended: pick(C.recommended, lang) }}
    />
  );

  return (
    <div className="shell pb-16">
      <div className="grid items-end gap-8 lg:grid-cols-[1fr_auto]">
        <PageHeader kicker={`${pick(C.course, lang)} · ${pick(C.yourNotebook, lang)}`} title={study ? study.passage : pick(N.title, lang)} dek={pick(N.dek, lang)} />
        {study && (
          <div className="paper rise rise-2 no-print flex items-center gap-5 rounded-surface p-5 lg:w-[340px]">
            <ProgressRing value={filledSteps} total={totalSteps} size={84} />
            <div className="min-w-0">
              <p className="kicker kicker-accent">{filledSteps} {pick(C.of, lang)} {totalSteps} {pick(N.steps, lang)}</p>
              <p className="mt-2"><PrintButton label={pick(N.print, lang)} /></p>
            </div>
          </div>
        )}
      </div>

      <p className="sans no-print mt-6 inline-flex items-center gap-2 text-small text-[var(--faint)]"><Lock size={13} /> {pick(N.private, lang)}</p>
      <LeaveQuickly lang={lang} />

      {!study ? (
        <section className="paper mt-8 !rounded-surface p-6 sm:p-8">
          <h2 className="text-title font-medium">{pick(C.pickFirst, lang)}</h2>
          <p className="mb-6 mt-2 max-w-[62ch] leading-relaxed text-[var(--ink-soft)]">{pick(C.pickWhy, lang)}</p>
          {picker}
          <p className="mt-6"><Link href={lhref(lang, '/study/1')} className="hit sans inline-flex items-center gap-1.5 text-small font-medium">{pick(N.begin, lang)} <ArrowRight size={14} /></Link></p>
        </section>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-6">
            {verses.length > 0 && (
              <PassageReader passages={[{ label: study.passage, verses }]} labels={{ title: pick(N.passage, lang), translation: 'World English Bible', readAll: pick(C.readAll, lang), fold: pick(C.fold, lang) }} />
            )}
            {(Object.keys(STUDY_PARTS) as StudyPart[]).map((part) => {
              const inPart = lessons.filter((l) => l.part === part && l.notebook.length);
              if (!inPart.length) return null;
              return (
                <section key={part} className="paper notebook-sheet !rounded-surface p-5 pl-8 sm:p-8 sm:pl-14" aria-labelledby={`nb-${part}`}>
                  <p className="kicker kicker-accent">{STUDY_PARTS[part].badge} · {pick(STUDY_PARTS[part], lang)}</p>
                  <h2 id={`nb-${part}`} className="sr-only">{pick(STUDY_PARTS[part], lang)}</h2>
                  <div className="mt-4 space-y-8">
                    {inPart.map((l) => (
                      <div key={l.n} className="notebook-entry">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--rule)] pb-2">
                          <h3 className="text-body font-medium leading-snug">{l.step}</h3>
                          <Link href={lhref(lang, `/study/${l.n}#notebook`)} className="sans no-print inline-flex items-center gap-1 text-micro font-medium">
                            <PenLine size={13} /> {l.notebook.some((f) => entries[f.id]?.trim()) ? pick(N.edit, lang) : pick(N.write, lang)}
                          </Link>
                        </div>
                        <dl className="mt-3 space-y-4">
                          {fields.filter((f) => f.lesson.n === l.n).map((f) => (
                            <div key={f.id}>
                              <dt className="sans text-micro font-semibold text-[var(--ink-soft)]">{f.label}</dt>
                              <dd className={`m-0 mt-1 text-ui leading-relaxed ${entries[f.id]?.trim() ? `notebook-answer ${f.kind === 'outline' ? 'is-outline' : ''}` : 'italic text-[var(--faint)]'}`}>
                                {entries[f.id]?.trim() || pick(N.empty, lang)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          <aside className="no-print space-y-4 lg:sticky lg:top-24 lg:self-start">
            <section className="paper p-5" aria-labelledby="studies-h">
              <h2 id="studies-h" className="kicker flex items-center gap-2"><NotebookPen size={13} /> {pick(N.others, lang)}</h2>
              <StudySwitcher
                currentId={study.id}
                studies={studies.map((s) => ({ id: s.id, passage: s.passage, filled: s.filled }))}
                labels={{ open: pick({ en: 'Open', es: 'Abrir', pt: 'Abrir' }, lang), current: pick({ en: 'Open now', es: 'Abierto', pt: 'Aberto' }, lang), remove: pick({ en: 'Delete', es: 'Borrar', pt: 'Apagar' }, lang), confirm: pick({ en: 'Delete this study for good?', es: '¿Borrar este estudio para siempre?', pt: 'Apagar este estudo para sempre?' }, lang), yes: pick({ en: 'Delete', es: 'Borrar', pt: 'Apagar' }, lang), no: pick({ en: 'Keep', es: 'Conservar', pt: 'Manter' }, lang), answer: pick({ en: 'answer', es: 'respuesta', pt: 'resposta' }, lang), answers: pick({ en: 'answers', es: 'respuestas', pt: 'respostas' }, lang) }}
              />
            </section>
            <details className="paper group p-5">
              <summary className="sans cursor-pointer list-none font-medium text-[var(--accent)]">{pick(N.newStudy, lang)}</summary>
              <p className="sans mt-3 text-small leading-snug text-[var(--ink-soft)]">{pick(N.newHint, lang)}</p>
              <div className="mt-4">{picker}</div>
            </details>
          </aside>
        </div>
      )}
      {notes.length > 0 && (
        <section id="notes" className="mt-14 scroll-mt-28 border-t border-[var(--rule-strong)] pt-8" aria-labelledby="notes-h">
          <h2 id="notes-h" className="flex items-center gap-2.5 text-title font-medium"><PenLine size={18} className="text-[var(--accent)]" aria-hidden="true" /> {pick(N.pageNotes, lang)}</h2>
          <p className="sans mt-1.5 text-small text-[var(--ink-soft)]">{pick(N.pageNotesHint, lang)}</p>
          <ul className="mt-6 grid list-none gap-3 p-0 md:grid-cols-2">
            {notes.map((n) => {
              const d = describeItem(n.item_key, lang);
              return (
                <li key={n.item_key}>
                  <Link href={lhref(lang, d.href)} className="well lift block h-full p-4 text-[var(--ink)] hover:!bg-[var(--glass-hover)]">
                    <span className="block font-medium leading-snug">{d.title}</span>
                    <span className="mt-1.5 line-clamp-3 block whitespace-pre-line text-ui text-[var(--ink-soft)]">{n.body}</span>
                    <span className="sans mt-3 block text-micro text-[var(--faint)]">
                      {new Date(n.updated_at).toLocaleDateString({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang], { dateStyle: 'medium' })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <LeaveQuicklyNote lang={lang} className="mt-14 max-w-[var(--measure)]" />
    </div>
  );
}
