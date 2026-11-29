import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { t, type Lang } from '@/lib/i18n';
import { LangSwitch } from './lang-switch';
import { SettingsMenu, ThemeChoice, type SettingsLabels } from './settings-menu';
import { NavLinks } from './nav-links';
import { CommandPalette } from './command-palette';
import { MobileMenu } from './mobile-menu';
import { ScrollChrome } from './scroll-chrome';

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

function Initials({ name }: { name: string }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '·';
  return (
    <span className="sans grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[#a9532b] to-[#6e3018] text-[.75rem] font-semibold text-white shadow-[0_4px_12px_-4px_var(--accent-glow)]">
      {letters}
    </span>
  );
}

export function SiteHeader({ lang, user }: { lang: Lang; user: { name: string; role: string } | null }) {
  const links = [
    { href: '/questions', label: t('navQuestions', lang) },
    { href: '/course', label: t('navCourse', lang) },
    { href: '/study', label: t('navStudy', lang) },
    { href: '/library', label: t('navLibrary', lang) },
  ];
  // About stays in the phone menu, the palette and the footer; the bar keeps room for the two CTAs.
  const about = { href: '/about', label: t('navAbout', lang) };
  const talk = { href: '/talk', label: t('navTalk', lang) };
  const account = user ? { href: '/account', label: t('account', lang) } : { href: '/signin', label: t('signIn', lang) };
  const join = user ? null : { href: '/signup?next=/course/1', label: t('signUp', lang) };
  const search = { href: '/search', label: t('search', lang) };
  // The tools carry the words people type for them ("greek", "strong's", "journal").
  const tools = [
    { href: '/study/words', label: t('wordStudy', lang), keywords: 'word study greek hebrew strongs strong\'s lexicon original griego hebreo grego hebraico palabras palavras' },
    { href: '/study/notebook', label: t('notebook', lang), keywords: 'notebook notes journal cuaderno notas caderno anotações' },
  ];
  const paletteLinks = [...links, ...tools, about, talk, account, ...(user && user.role !== 'learner' ? [{ href: '/facilitate', label: t('desk', lang) }] : [])];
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
            <span className="mono hidden text-[.78rem] font-medium tracking-[.3em] uppercase sm:inline lg:hidden xl:inline">Encounter</span>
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
              <Link href="/account" className="hidden rounded-full p-0.5 transition-transform hover:scale-105 lg:block" title={`${user.name} · ${t('account', lang)}`}>
                {/* Accessible name "LT, Your account": it starts with the initials you can see. */}
                <Initials name={user.name} />
                <span className="sr-only">, {t('account', lang)}</span>
              </Link>
            ) : (
              <>
                <Link href="/signin" className="sans hidden whitespace-nowrap rounded-full px-2.5 py-1.5 text-[.88rem] font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] lg:block">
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
              links={[...links, about]}
              talk={talk}
              account={account}
              join={join}
              search={search}
              label={t('menu', lang)}
              closeLabel={t('close', lang)}
              navLabel={t('mainNav', lang)}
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
