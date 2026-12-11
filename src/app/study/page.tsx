import type { Metadata } from 'next';
import Link from 'next/link';
import { Check, Compass, Eye, GraduationCap, HeartHandshake, Languages, NotebookPen, Play, Search } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { getCurrentUser } from '@/lib/session';
import { completedKeys } from '@/lib/learner';
import { getDb } from '@/lib/db';
import { EXAMPLE_PASSAGE, getLessons, lessonKey, STUDY_PARTS, studyModules, type StudyPart } from '@/lib/study';
import { currentStudy } from '@/lib/notebook';
import { pick, studyCoverage, t } from '@/lib/i18n';
import { canOpen, withLocks } from '@/lib/access';
import { IconTile, PageHeader, ProgressRing } from '@/components/ui';
import { JourneyTrack } from '@/components/lms/journey-track';
import { JoinPanel, LockMark } from '@/components/member-gate';
import { PhotoFrame } from '@/components/photo';
import { PHOTOS } from '@/lib/photos';
import { STUDY_COPY as C } from './copy';
import { seo } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(C.course, lang);
  const description = pick(
      { en: 'Fourteen lessons on reading any passage of the Bible carefully: observe, investigate, interpret, reflect. You study a passage of your own as you go.', es: 'Catorce lecciones para leer con cuidado cualquier pasaje de la Biblia: observar, investigar, interpretar, reflexionar. Estudias un pasaje propio mientras avanzas.', pt: 'Catorze lições para ler com cuidado qualquer passagem da Bíblia: observar, investigar, interpretar, refletir. Você estuda uma passagem sua enquanto avança.' },
      lang,
    );
  return { title, description, ...seo('/study', lang, { title, description }) };
}

const MOVES: { part: StudyPart; icon: React.ReactNode; line: Record<'en' | 'es' | 'pt', string> }[] = [
  { part: 'observe', icon: <Eye size={18} />, line: { en: 'See what is actually on the page before deciding what it means.', es: 'Ver lo que de verdad está en la página antes de decidir qué significa.', pt: 'Ver o que está de fato na página antes de decidir o que significa.' } },
  { part: 'investigate', icon: <Search size={18} />, line: { en: 'Kind of writing, structure, words, world: what the first readers knew.', es: 'Tipo de escrito, estructura, palabras, mundo: lo que sabían los primeros lectores.', pt: 'Tipo de texto, estrutura, palavras, mundo: o que os primeiros leitores sabiam.' } },
  { part: 'interpret', icon: <Compass size={18} />, line: { en: 'Say the passage’s point in your own words, and show your reasons.', es: 'Decir el punto del pasaje con tus palabras, y mostrar tus razones.', pt: 'Dizer o ponto da passagem com suas palavras, e mostrar suas razões.' } },
  { part: 'reflect', icon: <HeartHandshake size={18} />, line: { en: 'Let it ask its questions of you: about God, and about your life.', es: 'Dejar que te haga sus preguntas: sobre Dios y sobre tu vida.', pt: 'Deixar que ela faça perguntas a você: sobre Deus e sobre sua vida.' } },
];

export default async function StudyPage() {
  const lang = await getLang();
  const lessons = getLessons(lang);
  const user = await getCurrentUser();
  const [done, study] = await Promise.all([
    user ? completedKeys(user.id) : Promise.resolve(new Set<string>()),
    user ? currentStudy(await getDb(), user.id) : Promise.resolve(null),
  ]);
  const completed = lessons.filter((l) => done.has(lessonKey(l.n))).length;
  const next = lessons.find((l) => !done.has(lessonKey(l.n))) ?? lessons[0];
  const total = lessons.length;

  return (
    <div className="shell pb-16">
      <div className="grid items-end gap-8 lg:grid-cols-[1fr_auto]">
        <PageHeader
          kicker={pick({ en: `A ${total}-lesson course · Reading the Bible Well`, es: `Un curso de ${total} lecciones · Leer bien la Biblia`, pt: `Um curso de ${total} lições · Ler bem a Bíblia` }, lang)}
          title={pick({ en: 'Read it slowly. Read it whole. Let it read you.', es: 'Léela despacio. Léela entera. Deja que te lea.', pt: 'Leia devagar. Leia inteira. Deixe que ela leia você.' }, lang)}
          dek={pick(
            {
              en: `How to read any passage of the Bible on its own terms, the way careful readers have for centuries. Fourteen lessons in four steps walk through ${EXAMPLE_PASSAGE} as a worked example, then five more read a law, a story, a parable, a poem and a letter, and you do each step on a passage you choose, in a notebook that saves as you go. No Greek needed, no background assumed.`,
              es: `Cómo leer cualquier pasaje de la Biblia en sus propios términos, como lo han hecho los lectores cuidadosos por siglos. Catorce lecciones en cuatro pasos recorren Marcos 2:1–12 como ejemplo, y cinco más leen una ley, una historia, una parábola, un poema y una carta, y tú haces cada paso con un pasaje que eliges, en un cuaderno que se guarda solo. Sin griego, sin conocimientos previos.`,
              pt: `Como ler qualquer passagem da Bíblia nos termos dela, como leitores cuidadosos fazem há séculos. Catorze lições em quatro passos percorrem Marcos 2:1–12 como exemplo, e mais cinco leem uma lei, uma história, uma parábola, um poema e uma carta, e você faz cada passo com uma passagem que escolher, num caderno que salva sozinho. Sem grego, sem conhecimento prévio.`,
            },
            lang,
          )}
        />
        {next && (
          <Link href={`/study/${next.n}`} className="paper lift rise rise-2 flex items-center gap-5 rounded-surface p-5 text-[var(--ink)] lg:w-[360px]">
            {user ? <ProgressRing value={completed} total={total} size={84} /> : <IconTile className="!h-14 !w-14 !rounded-control"><Play size={22} /></IconTile>}
            <span className="min-w-0">
              <span className="kicker kicker-accent">{user && completed > 0 ? pick({ en: 'Continue', es: 'Continúa', pt: 'Continue' }, lang) : pick({ en: 'Begin', es: 'Empieza', pt: 'Comece' }, lang)}</span>
              <span className="mt-1 block text-body font-medium leading-snug">{pick(C.lesson, lang)} {next.n}: {next.title}</span>
            </span>
          </Link>
        )}
      </div>

      {!lessons.every((l) => l.translated) && (
        <p className="article rise mt-6 max-w-[var(--measure)]">
          <span className="xlate block">
            {studyCoverage(lessons.filter((l) => l.translated).length, total, lang)}
          </span>
        </p>
      )}

      <PhotoFrame photo={PHOTOS.study} position="50% 70%" className="rise rise-3 mt-12 h-[220px] !rounded-surface sm:h-[320px]" sizes="(min-width: 1280px) 1200px, 100vw" />
      <section className="glass-strong rise rise-3 relative z-[3] mx-2 -mt-24 !rounded-surface p-6 sm:mx-8 sm:-mt-28 sm:p-8" aria-labelledby="moves-h">
        <p className="kicker kicker-accent">{pick({ en: 'The method', es: 'El método', pt: 'O método' }, lang)}</p>
        <h2 id="moves-h" className="mt-1.5 max-w-[36ch] text-title font-medium leading-tight">
          {pick({ en: 'Four steps, always in this order. Each one keeps the next one honest.', es: 'Cuatro pasos, siempre en este orden. Cada uno pone a prueba al siguiente.', pt: 'Quatro passos, sempre nesta ordem. Cada um mantém o seguinte honesto.' }, lang)}
        </h2>
        <ol className="mt-6 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {MOVES.map((m, i) => (
            <li key={m.part} className="move-card relative rounded-surface border border-[var(--rule)] bg-[var(--glass-inner)] p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]">{m.icon}</span>
                <span className="mono text-micro text-[var(--faint)]">0{i + 1}</span>
              </div>
              <h3 className="mt-4 text-body font-medium">{pick(STUDY_PARTS[m.part], lang)}</h3>
              <p className="mt-1 text-ui leading-snug text-[var(--ink-soft)]">{pick(m.line, lang)}</p>
            </li>
          ))}
        </ol>
      </section>

      {!user && (
        <JoinPanel
          lang={lang}
          next="/study/2"
          className="mt-8"
          title={pick({ en: 'Free, like the rest of Encounter. You just need an account.', es: 'Gratis, como todo Encounter. Solo necesitas una cuenta.', pt: 'Grátis, como todo o Encounter. Você só precisa de uma conta.' }, lang)}
          body={pick({ en: 'Lesson 1 is open to anyone, so start there. The account opens every other lesson and keeps your place and your notebook, which is private to you: stored on our server, never shared. No mailing list.', es: 'La lección 1 está abierta para todos, así que empieza ahí. La cuenta abre todas las demás y guarda dónde vas y tu cuaderno, que es privado: se guarda en nuestro servidor y nunca se comparte. Sin listas de correo.', pt: 'A lição 1 é aberta a todos, então comece por ela. A conta abre todas as outras e guarda onde você está e seu caderno, que é privado: fica no nosso servidor e nunca é compartilhado. Sem lista de e-mails.' }, lang)}
        />
      )}

      {/* Phones: the tools come before the fourteen lessons, not after them. */}
      <section className="mt-8 lg:hidden" aria-labelledby="tools-h">
        <h2 id="tools-h" className="kicker mb-3">{pick({ en: 'Your tools', es: 'Tus herramientas', pt: 'Suas ferramentas' }, lang)}</h2>
        <div className="grid grid-cols-2 gap-3">
          <Link href={user ? '/study/words' : '/signup?next=/study/words'} className="paper lift flex min-h-[7.5rem] flex-col gap-2 rounded-surface p-4 text-[var(--ink)]">
            <span className="grid h-10 w-10 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><Languages size={18} /></span>
            <span className="text-ui font-medium leading-tight">{pick({ en: 'Word study', es: 'Estudio de palabras', pt: 'Estudo de palavras' }, lang)}</span>
            <span className="sans text-micro leading-snug text-[var(--ink-soft)]">{pick({ en: 'The Hebrew or Greek behind a word', es: 'El hebreo o el griego detrás de una palabra', pt: 'O hebraico ou o grego por trás de uma palavra' }, lang)}</span>
          </Link>
          <Link href={user ? '/study/notebook' : '/signup?next=/study/notebook'} className="paper lift flex min-h-[7.5rem] flex-col gap-2 rounded-surface p-4 text-[var(--ink)]">
            <span className="grid h-10 w-10 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><NotebookPen size={18} /></span>
            <span className="text-ui font-medium leading-tight">{pick(C.yourNotebook, lang)}</span>
            <span className="sans text-micro leading-snug text-[var(--ink-soft)]">
              {study
                ? `${study.passage} · ${study.filled} ${study.filled === 1 ? pick({ en: 'answer', es: 'respuesta', pt: 'resposta' }, lang) : pick({ en: 'answers', es: 'respuestas', pt: 'respostas' }, lang)}`
                : pick({ en: 'One passage, every step, in your words', es: 'Un pasaje, cada paso, con tus palabras', pt: 'Uma passagem, cada passo, com suas palavras' }, lang)}
            </span>
          </Link>
        </div>
      </section>

      <section className="paper rise mt-8 p-6 sm:p-8" aria-labelledby="map-h">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="kicker kicker-accent">{pick({ en: 'The lessons', es: 'Las lecciones', pt: 'As lições' }, lang)}</p>
            <h2 id="map-h" className="mt-1.5 text-title font-medium leading-tight">
              {user ? `${completed} ${pick(C.of, lang)} ${total} ${pick(C.lessons, lang)} ${pick(C.done, lang)}` : `${total} ${pick(C.lessons, lang)}`}
            </h2>
          </div>
        </div>
        <JourneyTrack modules={withLocks(studyModules(lang, done, lessons), !!user)} nextId={next ? lessonKey(next.n) : undefined} label={pick({ en: 'Course map', es: 'Mapa del curso', pt: 'Mapa do curso' }, lang)} lockedLabel={t('freeAccount', lang)} lang={lang} />
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          {(Object.keys(STUDY_PARTS) as StudyPart[]).map((p) => {
            const list = lessons.filter((l) => l.part === p);
            if (!list.length) return null;
            const partDone = list.filter((l) => done.has(lessonKey(l.n))).length;
            return (
              <section key={p} className="border-t border-[var(--rule-strong)] pb-4 pt-7" aria-labelledby={`part-${p}`}>
                <header className="flex flex-wrap items-start gap-4">
                  <span className="sans grid h-12 w-12 shrink-0 place-items-center rounded-control bg-gradient-to-br from-[var(--accent)] to-[var(--gold)] text-body font-semibold text-[var(--on-accent)] shadow-[0_8px_20px_-8px_var(--accent-glow)]">{STUDY_PARTS[p].badge}</span>
                  <div className="min-w-0 flex-1">
                    <p className="sans text-micro font-medium text-[var(--faint)]">{list.length} {list.length === 1 ? pick(C.lesson, lang).toLowerCase() : pick(C.lessons, lang)}</p>
                    <h2 id={`part-${p}`} className="mt-0.5 text-title font-medium leading-tight">{pick(STUDY_PARTS[p], lang)}</h2>
                    <p className="text-ui italic text-[var(--ink-soft)]">{pick(STUDY_PARTS[p].q, lang)}</p>
                  </div>
                  {user && <span className={`pill ${partDone === list.length ? 'pill-ok' : ''}`}>{partDone} / {list.length}</span>}
                </header>
                <ol className="relative mt-5 list-none p-0">
                  {list.map((l, i) => {
                    const isDone = done.has(lessonKey(l.n));
                    return (
                      <li key={l.n} className="relative">
                        {i < list.length - 1 && <span aria-hidden="true" className="absolute bottom-[-6px] left-[27px] top-12 w-px bg-[var(--rule-strong)]" />}
                        <Link href={`/study/${l.n}`} className="group grid grid-cols-[56px_1fr_auto] items-start gap-3 rounded-control py-3 pr-3 text-[var(--ink)] transition-colors hover:bg-[var(--glass-inner-hover)]">
                          <span className={`sans relative z-[1] mx-auto mt-0.5 grid h-9 w-9 place-items-center rounded-full border text-micro font-semibold ${isDone ? 'border-transparent bg-[var(--ok)] text-[var(--paper)]' : 'border-[var(--rule-strong)] bg-[var(--glass-strong)] text-[var(--accent)] group-hover:border-[var(--accent)]'}`}>
                            {isDone ? <Check size={16} /> : String(l.n).padStart(2, '0')}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent)]">
                              {l.title}
                              {lang !== 'en' && !l.translated && (
                                <>
                                  <span aria-hidden="true" title={t('inEnglish', lang)} className="lang-chip ml-2">EN</span>
                                  <span className="sr-only"> ({t('inEnglish', lang)})</span>
                                </>
                              )}
                            </span>
                            <span className="mt-0.5 block text-ui italic leading-snug text-[var(--ink-soft)]">{l.question}</span>
                            <span className="sans mt-1 block text-small text-[var(--faint)]">{l.step} · {l.minutes} {pick(C.minRead, lang)}{l.doTime ? ` · ${l.doTime} ${pick({ en: 'to do', es: 'para hacerla', pt: 'para fazer' }, lang)}` : ''}</span>
                          </span>
                          <span className="pt-1">{!canOpen(`/study/${l.n}`, !!user) ? <LockMark label={t('freeAccountNeeded', lang)} /> : !user && <span className="pill pill-accent">{pick({ en: 'Open', es: 'Abierta', pt: 'Aberta' }, lang)}</span>}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Link href={user ? '/study/notebook' : '/signup?next=/study/notebook'} className="paper lift hidden rounded-surface p-5 text-[var(--ink)] lg:block">
            <p className="kicker kicker-accent flex items-center gap-2"><NotebookPen size={13} /> {pick(C.yourNotebook, lang)}</p>
            <p className="mt-2 text-body font-medium leading-snug">{study ? study.passage : pick({ en: 'One passage, every step, in your words.', es: 'Un pasaje, cada paso, con tus palabras.', pt: 'Uma passagem, cada passo, com suas palavras.' }, lang)}</p>
            <p className="sans mt-1 text-small text-[var(--ink-soft)]">
              {study
                ? `${study.filled} ${study.filled === 1 ? pick({ en: 'answer so far', es: 'respuesta hasta ahora', pt: 'resposta até agora' }, lang) : pick({ en: 'answers so far', es: 'respuestas hasta ahora', pt: 'respostas até agora' }, lang)}`
                : pick({ en: 'By the end you have a full study you wrote yourself. Private to you.', es: 'Al final tienes un estudio completo escrito por ti. Privado.', pt: 'No fim você tem um estudo completo escrito por você. Privado.' }, lang)}
            </p>
          </Link>
          <Link href={user ? '/study/words' : '/signup?next=/study/words'} className="paper lift hidden items-start gap-3 rounded-surface p-5 text-[var(--ink)] lg:flex">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><Languages size={18} /></span>
            <span className="min-w-0">
              <span className="kicker kicker-accent block">{pick({ en: 'Word study', es: 'Estudio de palabras', pt: 'Estudo de palavras' }, lang)}</span>
              <span className="mt-1 block text-ui font-medium leading-snug">{pick({ en: 'Tap any word to see the Hebrew or Greek behind it.', es: 'Toca una palabra para ver el hebreo o el griego detrás.', pt: 'Toque numa palavra para ver o hebraico ou o grego por trás dela.' }, lang)}</span>
            </span>
          </Link>
          <section className="paper p-5" aria-labelledby="who-h">
            <h2 id="who-h" className="kicker">{pick({ en: 'Who it’s for', es: 'Para quién es', pt: 'Para quem é' }, lang)}</h2>
            <p className="mt-2 text-ui leading-relaxed text-[var(--ink-soft)]">
              {pick(
                {
                  en: 'Anyone who has read a verse and wondered what it really meant. It fits well after The Course, and it works for someone who has never opened a Bible. Do it alone, or with a friend comparing notebooks.',
                  es: 'Cualquiera que haya leído un versículo y se haya preguntado qué significaba de verdad. Encaja bien después de El curso, y sirve para quien nunca ha abierto una Biblia. Hazlo solo o con un amigo, comparando cuadernos.',
                  pt: 'Qualquer pessoa que já leu um versículo e se perguntou o que ele queria dizer de verdade. Encaixa bem depois de O curso, e serve para quem nunca abriu uma Bíblia. Faça sozinho ou com um amigo, comparando cadernos.',
                },
                lang,
              )}
            </p>
            <Link href="/course" className="sans mt-3 inline-block text-small font-medium">{pick({ en: 'The Course', es: 'El curso', pt: 'O curso' }, lang)} →</Link>
          </section>
          <section className="paper p-5" aria-labelledby="src-h">
            <h2 id="src-h" className="kicker flex items-center gap-2"><GraduationCap size={13} /> {pick({ en: 'Where the method comes from', es: 'De dónde viene el método', pt: 'De onde vem o método' }, lang)}</h2>
            <p className="mt-2 text-small leading-relaxed text-[var(--ink-soft)]">
              {pick(
                {
                  en: 'The steps follow a well-tested way of studying a passage, often called the inductive method, as taught at Life Pacific College. The lessons are written fresh, in plain words, for Encounter.',
                  es: 'Los pasos siguen una manera probada de estudiar un pasaje, a menudo llamada método inductivo, tal como se enseña en Life Pacific College. Las lecciones están escritas de nuevo, en palabras sencillas, para Encounter.',
                  pt: 'Os passos seguem uma forma testada de estudar uma passagem, muitas vezes chamada de método indutivo, como é ensinada na Life Pacific College. As lições foram escritas do zero, em palavras simples, para o Encounter.',
                },
                lang,
              )}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
