import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass, Eye, GraduationCap, HeartHandshake, Languages, NotebookPen, Search } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { getCurrentUser } from '@/lib/session';
import { completedKeys } from '@/lib/learner';
import { getDb } from '@/lib/db';
import { EXAMPLE_PASSAGE, getLessons, isKindPart, isWholeStepPart, lessonKey, MOVES as STEP_ORDER, STUDY_PARTS, type StudyPart } from '@/lib/study';
import { getSessions } from '@/lib/content';
import { lastVisits, pickUp } from '@/lib/last-visited';
import { currentIn, pathStates } from '@/lib/learner-home';
import { currentStudy } from '@/lib/notebook';
import { numberWord, pick, studyCoverage, t, type Lang } from '@/lib/i18n';
import { withCounts } from '@/lib/counts';
import { canOpen } from '@/lib/access';
import { JoinPanel } from '@/components/member-gate';
import { CoursePath, PathHero, PathSummary, type PathPart } from '@/components/path/course-path';
import { PHOTOS } from '@/lib/photos';
import { STUDY_COPY as C } from './copy';
import { breadcrumbLd, courseLd, ldGraph, seo } from '@/lib/seo';
import { JsonLd } from '@/components/json-ld';
import { lhref } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

const DESCRIPTION: Record<Lang, string> = { en: '{Lessons} lessons on reading any passage of the Bible carefully: observe, investigate, interpret, reflect. You study a passage of your own as you go.', es: '{Lessons} lecciones para leer con cuidado cualquier pasaje de la Biblia: observar, investigar, interpretar, reflexionar. Estudias un pasaje propio mientras avanzas.', pt: '{Lessons} lições para ler com cuidado qualquer passagem da Bíblia: observar, investigar, interpretar, refletir. Você estuda uma passagem sua enquanto avança.' };

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(C.course, lang);
  const description = withCounts(pick(
      DESCRIPTION,
      lang,
    ), lang);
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
  const db = user ? await getDb() : null;
  const [done, study, visits] = await Promise.all([
    user ? completedKeys(user.id) : Promise.resolve(new Set<string>()),
    user && db ? currentStudy(db, user.id) : Promise.resolve(null),
    user && db ? lastVisits(db, user.id) : Promise.resolve({} as Awaited<ReturnType<typeof lastVisits>>),
  ]);
  const completed = lessons.filter((l) => done.has(lessonKey(l.n))).length;
  const total = lessons.length;

  // "Here" follows the member home's Continue card when it points into this course; visitors start at 1.
  const current = user ? currentIn(pickUp(visits.lesson, done, { course: getSessions(lang).length, study: lessons.map((l) => l.n) }), 'study') : null;
  const states = pathStates(lessons.map((l) => l.n), done, current, 'study');
  const visitorHere = lessons[0]?.n;

  const parts: PathPart[] = (Object.keys(STUDY_PARTS) as StudyPart[])
    .map((p) => ({
      id: p,
      badge: STUDY_PARTS[p].badge,
      title: pick(STUDY_PARTS[p], lang),
      question: pick(STUDY_PARTS[p].q, lang),
      stops: lessons
        .filter((l) => l.part === p)
        .map((l) => ({
          n: l.n,
          href: `/study/${l.n}`,
          title: l.title,
          question: l.question,
          state: user ? states[l.n] : l.n === visitorHere ? ('here' as const) : ('ahead' as const),
          locked: !canOpen(`/study/${l.n}`, !!user),
          inEnglish: lang !== 'en' && !l.translated ? t('inEnglish', lang) : undefined,
          num: l.pos,
          tag: l.move ? `${pick(C.step, lang)} ${STEP_ORDER.indexOf(l.move) + 1} · ${pick(STUDY_PARTS[l.move], lang)}` : isWholeStepPart(l.part) ? pick(C.allSteps, lang) : undefined,
          time: `${l.minutes} ${pick(C.minRead, lang)}`,
          practice: l.step
            ? {
                label: pick({ en: 'Your notebook step', es: 'Tu paso en el cuaderno', pt: 'Seu passo no caderno' }, lang),
                text: l.doTime ? `${l.step} · ${l.doTime}` : l.step,
                href: user ? '/study/notebook' : undefined,
                linkLabel: pick(C.yourNotebook, lang),
                icon: 'notebook' as const,
              }
            : undefined,
        })),
    }))
    .filter((p) => p.stops.length);

  // The hero's counts come from the content: the method lessons (Parts 0 to 4) and the kinds-of-writing lessons (Parts 5 to 10).
  const kindsN = lessons.filter((l) => isKindPart(l.part)).length;
  const methodN = total - kindsN;
  const word = (n: number, capital = false) => numberWord(n, lang, { feminine: true, capital });

  const progressLabel = `${completed} ${pick(C.of, lang)} ${total} ${pick(C.lessons, lang)} ${pick(C.done, lang)}`;

  const ld = ldGraph(
    courseLd({
      path: '/study',
      name: `Encounter: ${pick(C.course, lang)}`,
      description: withCounts(pick(DESCRIPTION, lang), lang),
      lang,
      parts: lessons.map((l) => ({ name: `${pick(C.lesson, lang)} ${l.pos}: ${l.title}`, path: `/study/${l.n}`, minutes: l.minutes })),
    }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: pick(C.course, lang), path: '/study' }], lang),
  );

  return (
    <div className="shell pb-16">
      <JsonLd data={ld} />
      <PathHero
        kicker={pick({ en: `A ${total}-lesson course · Reading the Bible Well`, es: `Un curso de ${total} lecciones · Leer bien la Biblia`, pt: `Um curso de ${total} lições · Ler bem a Bíblia` }, lang)}
        title={pick({ en: 'Read it slowly. Read it whole. Let it read you.', es: 'Léela despacio. Léela entera. Deja que te lea.', pt: 'Leia devagar. Leia inteira. Deixe que ela leia você.' }, lang)}
        dek={pick(
          {
            en: `How to read any passage of the Bible on its own terms, the way careful readers have for centuries. ${word(methodN, true)} lessons teach four steps, observe, investigate, interpret and reflect, with ${EXAMPLE_PASSAGE} as the worked example. Then ${word(kindsN)} more walk the same four steps through the kinds of writing: law, story, parable, poetry, prophecy and apocalyptic, and letters. You do each step on a passage you choose, in a notebook that saves as you go. No Greek needed, no background assumed.`,
            es: `Cómo leer cualquier pasaje de la Biblia en sus propios términos, como lo han hecho los lectores cuidadosos por siglos. ${word(methodN, true)} lecciones enseñan cuatro pasos, observar, investigar, interpretar y reflexionar, con Marcos 2:1–12 como ejemplo. Luego ${word(kindsN)} más recorren los mismos cuatro pasos en los tipos de escrito: la ley, la historia, la parábola, la poesía, la profecía y lo apocalíptico, y las cartas. Tú haces cada paso con un pasaje que eliges, en un cuaderno que se guarda solo. Sin griego, sin conocimientos previos.`,
            pt: `Como ler qualquer passagem da Bíblia nos termos dela, como leitores cuidadosos fazem há séculos. ${word(methodN, true)} lições ensinam quatro passos, observar, investigar, interpretar e refletir, com Marcos 2:1–12 como exemplo. Depois mais ${word(kindsN)} percorrem os mesmos quatro passos nos tipos de texto: a lei, a história, a parábola, a poesia, a profecia e o apocalíptico, e as cartas. Você faz cada passo com uma passagem que escolher, num caderno que salva sozinho. Sem grego, sem conhecimento prévio.`,
          },
          lang,
        )}
        dekShort={pick({ en: 'How to read any passage on its own terms, one step at a time, on a passage you choose.', es: 'Cómo leer cualquier pasaje en sus propios términos, paso a paso, con un pasaje que eliges.', pt: 'Como ler qualquer passagem nos termos dela, passo a passo, com uma passagem que você escolhe.' }, lang)}
        photo={PHOTOS.study}
        position="50% 70%"
        lang={lang}
        summary={
          <PathSummary
            member={!!user}
            done={completed}
            total={total}
            progressLabel={progressLabel}
            facts={
              user
                ? [study ? `${pick(C.yourNotebook, lang)}: ${study.passage}` : pick({ en: 'One passage of your own, every step', es: 'Un pasaje propio, cada paso', pt: 'Uma passagem sua, cada passo' }, lang)]
                : [
                    `${total} ${pick(C.lessons, lang)}`,
                    pick({ en: 'Four steps, then seven kinds of writing', es: 'Cuatro pasos y siete tipos de escrito', pt: 'Quatro passos e sete tipos de texto' }, lang),
                    pick({ en: 'No Greek needed', es: 'Sin griego', pt: 'Sem grego' }, lang),
                    pick({ en: 'Free', es: 'Gratis', pt: 'Grátis' }, lang),
                  ]
            }
          />
        }
      />

      <div className="mt-8 grid gap-10 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12">
        <CoursePath
          kind="study"
          parts={parts}
          member={!!user}
          lang={lang}
          label={pick({ en: 'Reading the Bible Well, lesson by lesson', es: 'Leer bien la Biblia, lección por lección', pt: 'Ler bem a Bíblia, lição por lição' }, lang)}
          finish={{
            href: '/study/complete',
            title: pick({ en: 'Finish well', es: 'Termina bien', pt: 'Termine bem' }, lang),
            body: pick({ en: 'After the last lesson: your whole study in one place, written by you, and where to read next.', es: 'Después de la última lección: todo tu estudio en un lugar, escrito por ti, y qué leer después.', pt: 'Depois da última lição: todo o seu estudo num só lugar, escrito por você, e o que ler depois.' }, lang),
          }}
        />

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {/* Which lessons are still English (the path marks them EN): beside the path, not above it, so the first stop stays in the first screen. */}
          {!lessons.every((l) => l.translated) && (
            <p className="article m-0">
              <span className="xlate block !mt-0">{studyCoverage(lessons.filter((l) => l.translated).length, total, lang)}</span>
            </p>
          )}
          {!user && (
            <JoinPanel
              lang={lang}
              next="/study/2"
              className="!p-5 sm:!p-6"
              title={pick({ en: 'Free, like the rest of Encounter. You just need an account.', es: 'Gratis, como todo Encounter. Solo necesitas una cuenta.', pt: 'Grátis, como todo o Encounter. Você só precisa de uma conta.' }, lang)}
              body={pick({ en: 'Lesson 1 is open to anyone, so start there. The account opens every other lesson and keeps your place and your notebook, which only you can see. No mailing list.', es: 'La lección 1 está abierta para todos, así que empieza ahí. La cuenta abre todas las demás y guarda dónde vas y tu cuaderno, que solo tú puedes ver. Sin listas de correo.', pt: 'A lição 1 é aberta a todos, então comece por ela. A conta abre todas as outras e guarda onde você está e seu caderno, que só você vê. Sem lista de e-mails.' }, lang)}
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <Link href={lhref(lang, user ? '/study/notebook' : '/signup?next=/study/notebook')} className="paper lift block rounded-surface p-5 text-[var(--ink)]">
              <p className="kicker kicker-accent flex items-center gap-2"><NotebookPen size={13} aria-hidden="true" /> {pick(C.yourNotebook, lang)}</p>
              <p className="mt-2 text-body font-medium leading-snug">{study ? study.passage : pick({ en: 'One passage, every step, in your words.', es: 'Un pasaje, cada paso, con tus palabras.', pt: 'Uma passagem, cada passo, com suas palavras.' }, lang)}</p>
              <p className="sans mt-1 text-small text-[var(--ink-soft)]">
                {study
                  ? `${study.filled} ${study.filled === 1 ? pick({ en: 'answer so far', es: 'respuesta hasta ahora', pt: 'resposta até agora' }, lang) : pick({ en: 'answers so far', es: 'respuestas hasta ahora', pt: 'respostas até agora' }, lang)}`
                  : pick({ en: 'By the end you have a full study you wrote yourself. Private to you.', es: 'Al final tienes un estudio completo escrito por ti. Privado.', pt: 'No fim você tem um estudo completo escrito por você. Só você vê.' }, lang)}
              </p>
            </Link>
            <Link href={lhref(lang, user ? '/study/words' : '/signup?next=/study/words')} className="paper lift flex items-start gap-3 rounded-surface p-5 text-[var(--ink)]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><Languages size={18} aria-hidden="true" /></span>
              <span className="min-w-0">
                <span className="kicker kicker-accent block">{pick({ en: 'Word study', es: 'Estudio de palabras', pt: 'Estudo de palavras' }, lang)}</span>
                <span className="mt-1 block text-ui font-medium leading-snug">{pick({ en: 'Tap any word to see the Hebrew or Greek behind it.', es: 'Toca una palabra para ver el hebreo o el griego detrás.', pt: 'Toque numa palavra para ver o hebraico ou o grego por trás dela.' }, lang)}</span>
              </span>
            </Link>
          </div>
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
            <Link href={lhref(lang, '/course')} className="hit sans mt-3 inline-block text-small font-medium">{pick({ en: 'The Course', es: 'El curso', pt: 'O curso' }, lang)} →</Link>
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

      <section className="glass-strong rise mt-14 !rounded-surface p-6 sm:p-8" aria-labelledby="moves-h">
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
    </div>
  );
}
