import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { t, type Lang } from '@/lib/i18n';
import { LangSwitch } from './lang-switch';
import { SettingsMenu, ThemeChoice, type SettingsLabels } from './settings-menu';
import { NavLinks } from './nav-links';
import { CommandPalette } from './command-palette';
import { MobileMenu } from './mobile-menu';
import { ScrollChrome } from './scroll-chrome';
import { AccountMenu, type AccountMenuItem } from './account-menu';

/** The brand mark: the favicon's "E", lit like the dawn behind it. */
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
      <path d="M20 16h24v6H27v7h15v6H27v7h17v6H20z" fill="#fff7ef" />
    </svg>
  );
}

export function SiteHeader({ lang, user }: { lang: Lang; user: { name: string; email: string; role: string } | null }) {
  const questions = { href: '/questions', label: t('navQuestions', lang) };
  const course = { href: '/course', label: t('navCourse', lang) };
  const study = { href: '/study', label: t('navStudy', lang) };
  const library = { href: '/library', label: t('navLibrary', lang) };
  const practices = { href: '/practices', label: t('navPractices', lang) };
  // Members start from their own home and the courses they are in; visitors from the questions.
  const home = { href: '/', label: t('navHome', lang) };
  // Practices sits in both: things to try before believing anything, for visitors and members alike.
  // A visitor's bar also carries Sign in and Create account, so on a laptop-width screen their
  // Library link waits for xl (it's mostly for members anyway; the phone menu always lists it).
  const links = user ? [home, course, study, questions, practices, library] : [questions, course, study, practices, { ...library, wideOnly: true }];
  const facilitator = !!user && (user.role === 'facilitator' || user.role === 'admin');
  const yours: AccountMenuItem[] = [
    { href: '/study/notebook', label: t('notebook', lang), icon: 'notebook' },
    { href: '/study/words', label: t('wordStudy', lang), icon: 'words' },
    ...(facilitator ? [{ href: '/facilitate', label: t('desk', lang), icon: 'desk' } as const] : []),
    { href: '/account', label: t('accountSettings', lang), icon: 'settings' },
  ];
  // About stays in the phone menu, the palette and the footer; the bar keeps room for the two CTAs.
  const about = { href: '/about', label: t('navAbout', lang) };
  const talk = { href: '/talk', label: t('navTalk', lang) };
  const account = user ? { href: '/account', label: t('accountSettings', lang) } : { href: '/signin', label: t('signIn', lang) };
  const join = user ? null : { href: '/signup?next=/course/1', label: t('signUp', lang) };
  const search = { href: '/search', label: t('search', lang) };
  // The tools carry the words people type for them ("greek", "strong's", "journal").
  const tools = [
    { href: '/study/words', label: t('wordStudy', lang), keywords: 'word study greek hebrew strongs strong\'s lexicon original griego hebreo grego hebraico palabras palavras' },
    { href: '/study/notebook', label: t('notebook', lang), keywords: 'notebook notes journal cuaderno notas caderno anotações' },
  ];
  const paletteLinks = [...links, ...tools, about, talk, account, ...(facilitator ? [{ href: '/facilitate', label: t('desk', lang) }] : [])];
  const settings: SettingsLabels = {
    settings: t('settings', lang),
    theme: t('theme', lang),
    language: t('language', lang),
    light: t('themeLight', lang),
    dark: t('themeDark', lang),
    system: t('themeSystem', lang),
  };

  return (
    <header className="site-header no-print sticky top-0 z-40 pt-3">
      <ScrollChrome />
      <div className="shell">
        <div className="glass-strong flex h-14 items-center gap-1.5 rounded-full pl-3 pr-2 sm:gap-2 sm:pl-4">
          <Link href="/" className="group mr-1 flex shrink-0 items-center gap-2.5 text-[var(--ink)]" aria-label={t('homeLabel', lang)}>
            <Mark />
            <span className="mono hidden text-micro font-medium tracking-[.3em] uppercase sm:inline lg:hidden xl:inline">Encounter</span>
          </Link>

          <nav aria-label={t('mainNav', lang)} className="ml-2 hidden items-center gap-0.5 lg:flex xl:ml-3">
            <NavLinks links={links} />
          </nav>

          <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
            <CommandPalette lang={lang} links={paletteLinks} signedIn={!!user} />
            <div className="hidden lg:block">
              <SettingsMenu lang={lang} labels={settings} />
            </div>
            {user ? (
              <div className="hidden lg:block">
                <AccountMenu name={user.name} email={user.email} items={yours} label={t('accountMenu', lang)} signOutLabel={t('signOut', lang)} />
              </div>
            ) : (
              <>
                <Link href="/signin" className="sans hidden whitespace-nowrap rounded-full px-2.5 py-1.5 text-small font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] lg:block">
                  {t('signIn', lang)}
                </Link>
                <Link href={join!.href} className="btn btn-sm whitespace-nowrap">
                  {join!.label}
                </Link>
              </>
            )}
            {/* Talk is always there, but quiet: a ghost pill (icon only until there's room for words). */}
            <Link href={talk.href} className="btn btn-ghost btn-sm !h-9 !w-9 !p-0 xl:!w-auto xl:!px-3.5" aria-label={talk.label} title={talk.label}>
              <MessageCircle size={15} aria-hidden="true" /> <span className="hidden xl:inline">{talk.label}</span>
            </Link>
            <MobileMenu
              links={[...links.filter((l) => l !== home), about]}
              yours={user ? { title: t('yours', lang), links: [home, ...yours.map(({ href, label }) => ({ href, label }))], signOut: t('signOut', lang) } : null}
              talk={talk}
              account={account}
              join={join}
              search={search}
              label={t('menu', lang)}
              closeLabel={t('close', lang)}
              navLabel={t('menuNav', lang)}
            >
              <div className="flex flex-wrap items-center gap-3">
                <ThemeChoice labels={settings} />
                <LangSwitch lang={lang} />
              </div>
            </MobileMenu>
          </div>
        </div>
      </div>
    </header>
  );
}
