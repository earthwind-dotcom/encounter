import Link from 'next/link';
import { ArrowRight, MessageCircle, Play } from 'lucide-react';
import { pick, t, type Lang } from '@/lib/i18n';
import { getDb } from '@/lib/db';
import { completedKeys } from '@/lib/learner';
import { lastVisits, pickUp } from '@/lib/last-visited';
import { getSessions } from '@/lib/content';
import { getLessons } from '@/lib/study';
import { LangSwitch } from './lang-switch';
import { SettingsMenu, ThemeChoice, type SettingsLabels } from './settings-menu';
import { NavLinks } from './nav-links';
import { CommandPalette } from './command-palette';
import { OFFER_HREF, OFFER_NAME } from '@/lib/routes';
import { FOLLOW, FOLLOW_HREF, STAGE_NAMES, RHYTHM_HREF, THRESHOLD_HREF } from '@/lib/follow-copy';
import { ScrollChrome } from './scroll-chrome';
import { AccountMenu, type AccountMenuItem } from './account-menu';
import { LearnMenu, NotOnHome, ReaderBack, SignUpLink, TabBar, YouButton, type ContinueTarget, type LearnTrack, type ShellLabels, type YouLink } from './app-shell';
import { lhref } from '@/lib/lang-url';

/**
 * The brand mark: the favicon's "E" in Fraunces (the Understaffed wordmark's face), lit like the dawn
 * behind it. It stands on its own (the sign-in pages, a group's join page, the favicon). The header
 * and the footer show the name alone: the mark beside the name said the same thing twice (Irwin,
 * 2026-12-23).
 */
export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0 drop-shadow-[0_6px_14px_var(--accent-glow)]">
      <defs>
        <linearGradient id="mark-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d9794a" />
          <stop offset=".55" stopColor="#9a4a26" />
          <stop offset="1" stopColor="#6e3018" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#mark-g)" />
      <rect x=".75" y=".75" width="62.5" height="62.5" rx="15.25" fill="none" stroke="rgb(255 255 255 / .28)" strokeWidth="1.5" />
      <path d="M27.1 31H33.9Q35.5 31 36.3 30.3Q37 29.6 37.3 27.7Q37.4 27.3 37.6 27.1Q37.7 26.9 38 26.9Q38.6 26.9 38.7 27.6L40.8 35Q40.9 35.4 40.8 35.6Q40.7 35.8 40.4 35.9Q40.1 36 39.9 35.9Q39.6 35.9 39.4 35.6Q38.6 34.3 37.9 33.6Q37.2 33 36.5 32.7Q35.7 32.4 34.5 32.4H27.1ZM18.9 16.4Q18.9 16.1 19.1 16Q19.3 15.8 19.8 15.8H38.4Q39.1 15.8 39.6 15.6Q40.1 15.4 40.5 15.2Q40.9 15 41.3 15Q41.7 15 41.9 15.2Q42.1 15.5 42.3 16.1L44.2 23.5Q44.3 23.8 44.2 24.1Q44.1 24.3 43.8 24.4Q43.5 24.5 43.2 24.4Q42.9 24.3 42.7 23.9Q41.5 21.8 40.6 20.5Q39.6 19.2 38.7 18.5Q37.8 17.8 36.9 17.5Q35.9 17.3 34.8 17.3H29.1V45.1Q29.1 45.9 29.6 46.4Q30 46.8 31 46.8H35.3Q36.8 46.8 38 46.2Q39.3 45.5 40.6 43.8Q41.9 42 43.5 38.6Q43.7 38.2 43.9 38.1Q44.2 38 44.5 38Q44.8 38.1 45 38.3Q45.1 38.6 45 39L42.8 47.8Q42.7 48.5 42.4 48.7Q42.2 49 41.8 49Q41.4 49 41 48.8Q40.6 48.6 40.1 48.4Q39.6 48.3 38.8 48.3H19.8Q19.3 48.3 19.1 48.1Q18.9 47.9 18.9 47.6Q18.9 47.1 19.6 46.9L21.2 46.6Q21.7 46.5 21.9 46.2Q22.2 46 22.2 45.6V18.5Q22.2 18.1 21.9 17.8Q21.7 17.6 21.2 17.5L19.6 17.2Q18.9 17 18.9 16.4Z" fill="#fff7ef" />
    </svg>
  );
}

/**
 * The wordmark: "Encounter" in Fraunces 600 at optical size 72, the face and setting of the
 * Understaffed logo, outlined to a path (public/brand/encounter-wordmark.svg, OFL-fraunces.txt) so
 * it looks the same on every device. Painted through a CSS mask, so it takes the text color in
 * both themes. `height` is in px; the width follows the file's 9135:1506 box.
 */
export function Wordmark({ height = 18, className = '' }: { height?: number; className?: string }) {
  return <span data-wordmark="" aria-hidden="true" className={`wordmark ${className || 'inline-block'}`} style={{ height, width: Math.round((height * 9135) / 1506) }} />;
}

/** The app shell's own words. */
const S = {
  learn: { en: 'Learn', es: 'Aprender', pt: 'Aprender' },
  bible: { en: 'Bible', es: 'Biblia', pt: 'Bíblia' },
  questions: { en: 'Questions', es: 'Preguntas', pt: 'Perguntas' },
  you: { en: 'You', es: 'Tú', pt: 'Você' },
  continue: { en: 'Continue', es: 'Continuar', pt: 'Continuar' },
  start: { en: 'Start Session 1', es: 'Empezar la sesión 1', pt: 'Começar a sessão 1' },
  pickUp: { en: 'Pick up where you left off', es: 'Retoma donde lo dejaste', pt: 'Retome de onde parou' },
  next: { en: 'Up next', es: 'Lo siguiente', pt: 'A seguir' },
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  lesson: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
  of: { en: '{d} of {n}', es: '{d} de {n}', pt: '{d} de {n}' },
  study: { en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' },
  courseBlurb: { en: 'Trust the sources. Meet the person. {n} sessions.', es: 'Confía en las fuentes. Conoce a la persona. {n} sesiones.', pt: 'Confie nas fontes. Conheça a pessoa. {n} sessões.' },
  studyBlurb: { en: 'Read the Bible for yourself. {n} lessons, then six courses.', es: 'Lee la Biblia por tu cuenta. {n} lecciones y luego seis cursos.', pt: 'Leia a Bíblia por conta própria. {n} lições e depois seis cursos.' },
  practicesBlurb: { en: 'Things to try before you believe anything.', es: 'Cosas para probar antes de creer nada.', pt: 'Coisas para experimentar antes de acreditar em qualquer coisa.' },
  libraryBlurb: { en: 'The working, shown: reflections, roots and sources.', es: 'El trabajo, a la vista: reflexiones, raíces y fuentes.', pt: 'O trabalho, à mostra: reflexões, raízes e fontes.' },
  joinLede: {
    en: 'Encounter is free. A free account keeps your place, your notes and your progress, and opens every session.',
    es: 'Encounter es gratis. Una cuenta gratis guarda tu lugar, tus notas y tu avance, y abre todas las sesiones.',
    pt: 'O Encounter é grátis. Uma conta grátis guarda seu lugar, suas notas e seu progresso, e abre todas as sessões.',
  },
  backCourse: { en: 'Course', es: 'Curso', pt: 'Curso' },
  backStudy: { en: 'Lessons', es: 'Lecciones', pt: 'Lições' },
} satisfies Record<string, Record<Lang, string>>;

type HeaderUser = { id: number; name: string; email: string; role: string; step?: string };

/**
 * A member's place in the two courses, for the Learn menu and the Continue button. Progress counts
 * finished sessions and lessons only (never anything about faith). Never breaks the page: on a
 * database error the header simply shows no progress.
 */
async function memberPlace(user: HeaderUser, lang: Lang) {
  const sessions = getSessions(lang);
  const lessons = getLessons(lang);
  try {
    const [done, visits] = await Promise.all([completedKeys(user.id), lastVisits(await getDb(), user.id)]);
    const target = pickUp(visits.lesson, done, { course: sessions.length, study: lessons.map((l) => l.n) });
    let resume: ContinueTarget | null = null;
    if (target.mode === 'start') {
      resume = { href: '/course/1', label: pick(S.start, lang), detail: `${pick(S.session, lang)} 1: ${sessions[0]?.title ?? ''}` };
    } else if (target.mode === 'resume' || target.mode === 'next') {
      const item = target.track === 'course' ? sessions.find((x) => x.n === target.n) : lessons.find((x) => x.n === target.n);
      const kind = pick(target.track === 'course' ? S.session : S.lesson, lang);
      resume = {
        href: target.href,
        label: pick(S.continue, lang),
        // A study lesson's number is its id; readers see its place in the course.
        detail: `${kind} ${item && 'trackPos' in item ? item.trackPos : target.n}${item ? `: ${item.title}` : ''}`,
      };
    }
    return {
      resume,
      course: sessions.filter((x) => done.has(`course:${x.n}`)).length,
      study: lessons.filter((x) => x.track === 'basics' && done.has(`study:${x.n}`)).length,
    };
  } catch (err) {
    console.error('site-header: could not read progress', err);
    return { resume: null, course: null, study: null };
  }
}

/**
 * The app shell. Desktop (1024px and up): the name, Learn (a disclosure with the two courses and
 * their progress, plus Practices), Bible, Questions and Library; then search, theme and language,
 * Talk to someone, and Continue plus the avatar menu for members (Sign in and Create free account
 * for visitors). Phones: a slim top bar (the name, search, Talk, avatar or Sign in) and the bottom
 * tab bar from <TabBar>, which the lesson pages swap for their own bar. On a phone's lesson page the
 * way back to the course stands where the name was (globals.css, [data-home]).
 */
export async function SiteHeader({ lang, user }: { lang: Lang; user: HeaderUser | null }) {
  const c = (k: keyof typeof S) => pick(S[k], lang);
  const sessionsTotal = getSessions(lang).length;
  const lessonsTotal = getLessons(lang).filter((l) => l.track === 'basics').length;
  const place = user ? await memberPlace(user, lang) : null;
  const of = (d: number, n: number) => c('of').replace('{d}', String(d)).replace('{n}', String(n));
  const progress = (d: number | null | undefined, n: number) => (d === null || d === undefined ? undefined : { done: d, total: n, text: of(d, n) });

  const tracks: LearnTrack[] = [
    { key: 'course', href: '/course', title: t('navCourse', lang), blurb: c('courseBlurb').replace('{n}', String(sessionsTotal)), progress: progress(place?.course, sessionsTotal) },
    { key: 'study', href: '/study', title: c('study'), blurb: c('studyBlurb').replace('{n}', String(lessonsTotal)), progress: progress(place?.study, lessonsTotal) },
    { key: 'practices', href: '/practices', title: t('navPractices', lang), blurb: c('practicesBlurb') },
  ];
  // On phones Library has no tab of its own, so it rides in the Learn sheet.
  const phoneTracks: LearnTrack[] = [...tracks, { key: 'library', href: '/library', title: t('navLibrary', lang), blurb: c('libraryBlurb') }];
  const resume = place?.resume ?? null;

  const bible = { href: '/study/words', label: c('bible'), match: ['/study/words', '/study/families'] };
  const questions = { href: '/questions', label: t('navQuestions', lang) };
  const library = { href: '/library', label: t('navLibrary', lang) };
  const facilitator = !!user && (user.role === 'facilitator' || user.role === 'admin' || !!user.step);
  const talk = { href: '/talk', label: t('navTalk', lang) };

  const yours: AccountMenuItem[] = [
    { href: '/you', label: t('youPage', lang), icon: 'you' },
    { href: '/account', label: t('accountSettings', lang), icon: 'settings' },
    { href: '/study/notebook', label: t('notebook', lang), icon: 'notebook' },
    ...(facilitator ? [{ href: '/facilitate', label: t('desk', lang), icon: 'desk' } as const] : []),
    { href: talk.href, label: talk.label, icon: 'talk' },
  ];
  const youLinks: YouLink[] = user
    ? [
        { href: '/account', label: t('account', lang), icon: 'account' },
        { href: '/study/notebook', label: t('notebook', lang), icon: 'notebook' },
        ...(facilitator ? [{ href: '/facilitate', label: t('desk', lang), icon: 'desk' } as const] : []),
        { href: talk.href, label: talk.label, icon: 'talk' },
        { href: '/about', label: t('navAbout', lang), icon: 'about' },
      ]
    : [
        { href: talk.href, label: talk.label, icon: 'talk' },
        { href: '/about', label: t('navAbout', lang), icon: 'about' },
      ];

  // The palette: every section, the tools by the words people type for them ("greek", "journal").
  const paletteLinks = [
    ...(user ? [{ href: '/', label: t('navHome', lang) }] : []),
    { href: '/course', label: t('navCourse', lang) },
    { href: '/study', label: c('study') },
    questions,
    { href: '/practices', label: t('navPractices', lang) },
    library,
    { href: '/study/words', label: t('wordStudy', lang), keywords: 'bible word study greek hebrew strongs strong\'s lexicon original biblia bíblia griego hebreo grego hebraico palabras palavras' },
    { href: '/study/notebook', label: t('notebook', lang), keywords: 'notebook notes journal cuaderno notas caderno anotações' },
    ...(user ? [{ href: '/you', label: t('youPage', lang), keywords: 'you profile progress me export perfil progreso avance progresso yo tú você' }] : []),
    { href: OFFER_HREF, label: pick(OFFER_NAME, lang), keywords: 'offer invitation gospel follow jesus plain words invitación evangelio seguir convite seguir' },
    { href: FOLLOW_HREF, label: pick(FOLLOW.name, lang), keywords: 'after yes follow next steps new believer después sí seguir depois sim' },
    { href: RHYTHM_HREF, label: pick(STAGE_NAMES.rhythm, lang), keywords: 'rhythm stage 2 practice habits ritmo etapa práctica prática' },
    { href: THRESHOLD_HREF, label: pick(STAGE_NAMES.threshold, lang), keywords: 'threshold stage 3 baptism church join umbral bautismo iglesia limiar batismo igreja' },
    { href: '/about', label: t('navAbout', lang) },
    talk,
    user ? { href: '/account', label: t('accountSettings', lang) } : { href: '/signin', label: t('signIn', lang) },
    ...(facilitator ? [{ href: '/facilitate', label: t('desk', lang) }] : []),
  ];
  const settings: SettingsLabels = {
    settings: t('settings', lang),
    theme: t('theme', lang),
    language: t('language', lang),
    light: t('themeLight', lang),
    dark: t('themeDark', lang),
    system: t('themeSystem', lang),
  };
  const labels: ShellLabels = {
    learn: c('learn'),
    bible: c('bible'),
    questions: c('questions'),
    home: t('navHome', lang),
    you: c('you'),
    close: t('close', lang),
    // Its own landmark name, so it never reads as a second "Main" (globals hide one or the other).
    nav: t('menuNav', lang),
    signIn: t('signIn', lang),
    signUp: t('signUp', lang),
    signOut: t('signOut', lang),
    talk: talk.label,
    settings: t('settings', lang),
    joinLede: c('joinLede'),
    back: { course: c('backCourse'), study: c('backStudy') },
  };

  return (
    <>
      <header className="site-header no-print sticky top-0 z-40 pt-3">
        <ScrollChrome />
        <div className="shell">
          {/* One band: the bar, and on a lesson page a second row with the reader's place in it
              (filled by LessonReader through a portal; empty, it takes no room). */}
          <div className="header-glass glass-strong relative rounded-[28px]">
          <div className="header-row flex h-14 items-center gap-1 pl-2.5 pr-1.5 sm:gap-1.5 sm:pl-4 lg:pr-2">
            {/* The name alone, at every width (no mark beside it). Under 360px it is a size down and
                sits closer in, so Sign in still fits inside the bar; the size classes need "!" to beat
                the size Wordmark sets inline. */}
            <Link href={lhref(lang, '/')} data-home="" className="hit group mr-1 flex h-11 shrink-0 items-center rounded-full px-2 text-[var(--ink)] max-[359.98px]:px-1" aria-label={t('homeLabel', lang)}>
              <Wordmark height={18} className="inline-block max-[359.98px]:!h-4 max-[359.98px]:!w-[97px]" />
            </Link>
            <ReaderBack labels={labels.back} />

            <nav aria-label={t('mainNav', lang)} className="ml-2 hidden items-center gap-0.5 lg:flex xl:ml-3">
              <LearnMenu label={c('learn')} tracks={tracks} />
              <NavLinks links={[bible, questions, library]} />
            </nav>

            <div className="ml-auto flex items-center gap-0.5 sm:gap-1 lg:gap-1.5">
              <CommandPalette lang={lang} links={paletteLinks} signedIn={!!user} />
              <div className="hidden lg:block">
                <SettingsMenu lang={lang} labels={settings} />
              </div>
              {/* Talk is always one tap away: a quiet icon (with its words on wide screens), on every page. */}
              <Link href={lhref(lang, talk.href)} className="talk-btn btn btn-ghost btn-sm !h-11 !w-11 !p-0 lg:!h-9 lg:!w-9 xl:!w-auto xl:!px-3.5" aria-label={talk.label} title={talk.label}>
                <MessageCircle size={16} aria-hidden="true" /> <span className="hidden xl:inline">{talk.label}</span>
              </Link>
              {user ? (
                <>
                  {resume && (
                    <NotOnHome>
                      <Link href={lhref(lang, resume.href)} data-header-continue="" className="btn btn-sm ml-1 hidden whitespace-nowrap lg:inline-flex" title={resume.detail} aria-label={`${resume.label}: ${resume.detail}`}>
                        {resume.label === c('continue') ? <Play size={12} fill="currentColor" aria-hidden="true" /> : null}
                        {resume.label}
                        {resume.label === c('continue') ? null : <ArrowRight size={14} aria-hidden="true" />}
                      </Link>
                    </NotOnHome>
                  )}
                  <div className="hidden lg:block">
                    <AccountMenu name={user.name} email={user.email} items={yours} label={t('accountMenu', lang)} signOutLabel={t('signOut', lang)} />
                  </div>
                  <YouButton name={user.name} label={c('you')} />
                </>
              ) : (
                <>
                  <Link href={lhref(lang, '/signin')} className="hit sans inline-flex h-11 items-center whitespace-nowrap rounded-full px-2.5 text-small font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] lg:h-9">
                    {t('signIn', lang)}
                  </Link>
                  <SignUpLink className="btn btn-sm hidden whitespace-nowrap lg:inline-flex">
                    {t('signUp', lang)}
                  </SignUpLink>
                </>
              )}
            </div>
          </div>
          <div id="reader-band" />
          </div>
        </div>
      </header>
      <TabBar
        labels={labels}
        tracks={phoneTracks}
        resume={resume ? { ...resume, label: resume.label === c('continue') ? c('pickUp') : resume.label } : null}
        you={youLinks}
        member={user ? { name: user.name, email: user.email } : null}
        settings={
          <div className="flex flex-wrap items-start gap-3">
            <ThemeChoice labels={settings} />
            <LangSwitch lang={lang} />
          </div>
        }
      />
    </>
  );
}
