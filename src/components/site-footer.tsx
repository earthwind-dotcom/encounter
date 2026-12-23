import Link from 'next/link';
import { pick, t, type Lang } from '@/lib/i18n';
import { Wordmark } from './site-header';
import { SignUpLink } from './app-shell';
import { OFFER_HREF, OFFER_NAME } from '@/lib/routes';
import { FOLLOW, FOLLOW_HREF } from '@/lib/follow-copy';
import { lhref } from '@/lib/lang-url';
import { SAFE_LINK, SAFEGUARDING_PATH } from '@/lib/safeguarding';

export function SiteFooter({ lang, signedIn }: { lang: Lang; signedIn: boolean }) {
  const cols: { title: string; links: [string, string][] }[] = [
    {
      title: pick({ en: 'Explore', es: 'Explora', pt: 'Explore' }, lang),
      links: [
        ['/questions', t('navQuestions', lang)],
        ['/course', t('navCourse', lang)],
        ['/study', pick({ en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' }, lang)],
        ['/study/words', t('wordStudy', lang)],
        ['/practices', pick({ en: 'Practices', es: 'Prácticas', pt: 'Práticas' }, lang)],
        [OFFER_HREF, pick(OFFER_NAME, lang)],
        [FOLLOW_HREF, pick(FOLLOW.name, lang)],
        ['/library', t('navLibrary', lang)],
        ['/search', t('search', lang)],
      ],
    },
    {
      title: pick({ en: 'The work', es: 'El trabajo', pt: 'O trabalho' }, lang),
      links: [
        ['/about', t('navAbout', lang)],
        ['/about/method', pick({ en: 'How the work is done', es: 'Cómo se hace el trabajo', pt: 'Como o trabalho é feito' }, lang)],
      ],
    },
    {
      title: pick({ en: 'People', es: 'Personas', pt: 'Pessoas' }, lang),
      links: [
        ['/talk', t('navTalk', lang)],
        ...(signedIn
          ? ([['/you', t('youPage', lang)], ['/study/notebook', t('notebook', lang)], ['/account', t('accountSettings', lang)]] as [string, string][])
          : ([['/signin', t('signIn', lang)], ['/signup', t('signUp', lang)]] as [string, string][])),
        ['/privacy', pick({ en: 'Privacy', es: 'Privacidad', pt: 'Privacidade' }, lang)],
        [SAFEGUARDING_PATH, pick(SAFE_LINK, lang)],
      ],
    },
  ];
  return (
    <footer className="shell mt-28 pb-6">
      <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-[var(--rule-strong)] pt-10 md:grid-cols-[1.4fr_repeat(3,1fr)] md:gap-10">
        <div className="col-span-2 md:col-span-1">
          {/* The name alone, as in the header: no mark beside it. */}
          <div className="flex items-center">
            <Wordmark height={20} />
            <span className="sr-only">Encounter</span>
          </div>
          <p className="mt-4 max-w-sm text-ui italic leading-relaxed text-[var(--ink-soft)]">{t('footerNote', lang)}</p>
        </div>
        {cols.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="kicker">{col.title}</p>
            <ul className="sans mt-2 list-none p-0 text-ui">
              {col.links.map(([href, label]) => (
                <li key={href}>
                  {href === '/signup' ? (
                    <SignUpLink className="tap-row text-[var(--ink-soft)] hover:text-[var(--accent)]">{label}</SignUpLink>
                  ) : (
                    <Link href={lhref(lang, href)} className="tap-row text-[var(--ink-soft)] hover:text-[var(--accent)]">{label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="sans mt-5 px-2 text-center text-micro text-[var(--faint)]">
        {pick({ en: 'Free, always. No ads, no trackers.', es: 'Gratis, siempre. Sin anuncios ni rastreadores.', pt: 'Grátis, sempre. Sem anúncios nem rastreadores.' }, lang)}
      </p>
    </footer>
  );
}
