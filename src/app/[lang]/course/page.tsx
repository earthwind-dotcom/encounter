import type { Metadata } from 'next';
import Link from 'next/link';
import { ASK_ABOUT_GROUP } from '@/lib/join';
import { getLang } from '@/lib/lang';
import { getSessions, UNITS } from '@/lib/content';
import { getCurrentUser } from '@/lib/session';
import { completedKeys } from '@/lib/learner';
import { practisedSessions } from '@/lib/depth';
import { getDb } from '@/lib/db';
import { lastVisits, pickUp } from '@/lib/last-visited';
import { getLessons } from '@/lib/study';
import { currentIn, pathStates } from '@/lib/learner-home';
import { pick, sessionTime, t, type Lang } from '@/lib/i18n';
import { withCounts } from '@/lib/counts';
import { NotebookPen, Users } from 'lucide-react';
import { JoinPanel } from '@/components/member-gate';
import { CoursePath, PathHero, PathSummary, type PathPart } from '@/components/path/course-path';
import { canOpen } from '@/lib/access';
import { PHOTOS } from '@/lib/photos';
import { breadcrumbLd, courseLd, ldGraph, seo } from '@/lib/seo';
import { JsonLd } from '@/components/json-ld';
import { lhref } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

const DESCRIPTION: Record<Lang, string> = { en: '{Sessions} sessions from first curiosity to following Jesus: the sources, the person, the claim, and the life.', es: '{Sessions} sesiones, de la primera curiosidad a seguir a Jesús: las fuentes, la persona, la afirmación y la vida.', pt: '{Sessions} sessões, da primeira curiosidade a seguir Jesus: as fontes, a pessoa, a afirmação e a vida.' };

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick({ en: 'Come and See', es: 'Ven y ve', pt: 'Vem e vê' }, lang);
  const description = withCounts(pick(DESCRIPTION, lang), lang);
  return { title, description, ...seo('/course', lang, { title, description }) };
}

export default async function CoursePage() {
  const lang = await getLang();
  const sessions = getSessions(lang);
  const user = await getCurrentUser();
  const [done, visits, practised] = await Promise.all([
    user ? completedKeys(user.id) : Promise.resolve(new Set<string>()),
    user ? lastVisits(await getDb(), user.id) : Promise.resolve({} as Awaited<ReturnType<typeof lastVisits>>),
    user ? practisedSessions(user.id) : Promise.resolve(new Set<number>()),
  ]);
  const completed = sessions.filter((s) => done.has(`course:${s.n}`)).length;
  const total = sessions.length;

  // "Here" follows the member home's Continue card when it points into the course; visitors start at 1.
  const current = user ? currentIn(pickUp(visits.lesson, done, { course: total, study: getLessons(lang).map((l) => l.n) }), 'course') : null;
  const states = pathStates(sessions.map((s) => s.n), done, current, 'course');
  const visitorHere = sessions[0]?.n;

  const parts: PathPart[] = (Object.keys(UNITS) as (keyof typeof UNITS)[]).map((u) => ({
    id: u,
    badge: u,
    title: pick(UNITS[u], lang),
    question: pick(UNITS[u].q, lang),
    stops: sessions
      .filter((s) => s.unit === u)
      .map((s) => ({
        n: s.n,
        href: `/course/${s.n}`,
        title: s.title,
        question: s.question,
        state: user ? states[s.n] : s.n === visitorHere ? 'here' : 'ahead',
        practised: !!user && !!s.practice && practised.has(s.n),
        locked: !canOpen(`/course/${s.n}`, !!user),
        inEnglish: lang !== 'en' && !s.translated ? t('inEnglish', lang) : undefined,
        time: sessionTime(s.minutes, lang, !!s.practice),
        practice: s.practice
          ? {
              label: pick({ en: 'This week’s practice', es: 'La práctica de esta semana', pt: 'A prática desta semana' }, lang),
              text: s.practice,
              href: s.practiceSlug ? `/practices/${s.practiceSlug}` : undefined,
              linkLabel: pick({ en: 'The guided practice', es: 'La práctica guiada', pt: 'A prática guiada' }, lang),
              icon: 'sprout' as const,
            }
          : undefined,
      })),
  }));

  const progressLabel = `${completed} ${pick({ en: 'of', es: 'de', pt: 'de' }, lang)} ${total} ${pick({ en: 'sessions done', es: 'sesiones hechas', pt: 'sessões feitas' }, lang)}`;

  const courseName = pick({ en: 'Come and See', es: 'Ven y ve', pt: 'Vem e vê' }, lang);
  const ld = ldGraph(
    courseLd({
      path: '/course',
      name: `Encounter: ${courseName}`,
      description: withCounts(pick(DESCRIPTION, lang), lang),
      lang,
      parts: sessions.map((s) => ({ name: `${pick({ en: 'Session', es: 'Sesión', pt: 'Sessão' }, lang)} ${s.n}: ${s.title}`, path: `/course/${s.n}`, minutes: s.minutes })),
    }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: courseName, path: '/course' }], lang),
  );

  return (
    <div className="shell pb-16">
      <JsonLd data={ld} />
      <PathHero
        kicker={t('navCourse', lang)}
        title={pick({ en: 'Trust the sources. Meet the person. Weigh the claim. Start the life.', es: 'Confía en las fuentes. Conoce a la persona. Sopesa la afirmación. Empieza la vida.', pt: 'Confie nas fontes. Conheça a pessoa. Pese a afirmação. Comece a vida.' }, lang)}
        dek={withCounts(pick(
          {
            en: '{Sessions} sessions, each built around one honest question and one primary text, read directly. Real scholarship with its confidence labelled, a practice to try, questions to sit with, and a clear invitation. Work through it alone, with a friend, or in a group around a meal.',
            es: '{Sessions} sesiones, cada una construida alrededor de una pregunta honesta y un texto primario, leído directamente. Investigación real con su nivel de certeza indicado, una práctica, preguntas para quedarte con ellas y una invitación clara. Hazlo solo, con un amigo o en grupo alrededor de una comida.',
            pt: '{Sessions} sessões, cada uma construída em torno de uma pergunta honesta e um texto primário, lido diretamente. Pesquisa real com o grau de certeza indicado, uma prática, perguntas para pensar com calma e um convite claro. Faça sozinho, com um amigo ou em grupo ao redor de uma refeição.',
          },
          lang,
        ), lang)}
        dekShort={withCounts(pick({ en: '{Sessions} sessions, each built around one honest question and one primary text.', es: '{Sessions} sesiones, cada una alrededor de una pregunta honesta y un texto primario.', pt: '{Sessions} sessões, cada uma em torno de uma pergunta honesta e um texto primário.' }, lang), lang)}
        photo={PHOTOS.course}
        position="50% 55%"
        lang={lang}
        summary={
          <PathSummary
            member={!!user}
            done={completed}
            total={total}
            progressLabel={progressLabel}
            facts={
              user
                ? [pick({ en: 'Four parts, one session a week', es: 'Cuatro partes, una sesión por semana', pt: 'Quatro partes, uma sessão por semana' }, lang)]
                : [
                    `${sessions.length} ${pick({ en: 'sessions', es: 'sesiones', pt: 'sessões' }, lang)}`,
                    pick({ en: '4 parts', es: '4 partes', pt: '4 partes' }, lang),
                    pick({ en: 'One a week, at your pace', es: 'Una por semana, a tu ritmo', pt: 'Uma por semana, no seu ritmo' }, lang),
                    pick({ en: 'Free', es: 'Gratis', pt: 'Grátis' }, lang),
                  ]
            }
          />
        }
      />

      <div className="mt-8 grid gap-10 sm:mt-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12">
        <CoursePath
          kind="course"
          parts={parts}
          member={!!user}
          lang={lang}
          label={pick({ en: 'The course, session by session', es: 'El curso, sesión por sesión', pt: 'O curso, sessão por sessão' }, lang)}
          finish={{
            href: '/course/complete',
            title: pick({ en: 'Finish well', es: 'Termina bien', pt: 'Termine bem' }, lang),
            body: pick({ en: 'After session 13: look back over the sessions and the notes you kept, and choose your next step at your own pace.', es: 'Después de la sesión 13: mira atrás, a las sesiones y a las notas que guardaste, y elige tu siguiente paso a tu ritmo.', pt: 'Depois da sessão 13: olhe para trás, para as sessões e as notas que você guardou, e escolha seu próximo passo no seu ritmo.' }, lang),
          }}
        />

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {!user && (
            <JoinPanel
              lang={lang}
              next="/course/2"
              className="!p-5 sm:!p-6"
              title={pick({ en: 'The course is free. You just need an account.', es: 'El curso es gratis. Solo necesitas una cuenta.', pt: 'O curso é grátis. Você só precisa de uma conta.' }, lang)}
              body={pick({ en: 'Session 1 is open to anyone, so start there. A free account opens the other twelve and the full Library, and keeps your place and private notes. No mailing list.', es: 'La sesión 1 está abierta para todos, así que empieza ahí. Una cuenta gratis abre las otras doce y la biblioteca completa, y guarda dónde vas y tus notas privadas. Sin listas de correo.', pt: 'A sessão 1 é aberta a todos, então comece por ela. Uma conta grátis abre as outras doze e a biblioteca completa, e guarda onde você está e suas notas privadas. Sem lista de e-mails.' }, lang)}
            />
          )}
          <p className="paper sans flex items-start gap-3 p-5 text-ui leading-snug text-[var(--ink-soft)]">
            <Users size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent)]" />
            <span>
              {pick({ en: 'Want to do this with a group?', es: '¿Quieres hacerlo con un grupo?', pt: 'Quer fazer isso com um grupo?' }, lang)}{' '}
              <Link href={lhref(lang, ASK_ABOUT_GROUP)} className="font-medium">{pick({ en: 'Ask us.', es: 'Pregúntanos.', pt: 'Pergunte-nos.' }, lang)}</Link>
            </span>
          </p>
          <Link href={lhref(lang, '/study')} className="paper lift block rounded-surface p-5 text-[var(--ink)]">
            <p className="kicker kicker-accent flex items-center gap-2"><NotebookPen size={13} aria-hidden="true" /> {t('navStudy', lang)}</p>
            <p className="mt-2 text-body font-medium leading-snug">{pick({ en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' }, lang)}</p>
            <p className="sans mt-1 text-small leading-snug text-[var(--ink-soft)]">{pick({ en: 'Lessons on reading any passage carefully, with a notebook for your own study.', es: 'Lecciones para leer con cuidado cualquier pasaje, con un cuaderno para tu propio estudio.', pt: 'Lições para ler com cuidado qualquer passagem, com um caderno para seu estudo.' }, lang)}</p>
          </Link>
        </aside>
      </div>
    </div>
  );
}
