import Link from 'next/link';
import { headers } from 'next/headers';
import { JoinNotFoundPanel } from '@/components/join-not-found';
import { MISSING_HEADER } from '@/lib/not-found-route';
import { getLang } from '@/lib/lang';
import { pick, t } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';

export default async function NotFound() {
  const lang = await getLang();
  // The proxy sends unknown join codes here so the page is drawn on the server (not-found-route.ts).
  if ((await headers()).get(MISSING_HEADER) === 'join') return <JoinNotFoundPanel lang={lang} />;
  return (
    <div className="shell max-w-2xl pt-16">
      <div className="paper rise rounded-surface p-8 text-center sm:p-12">
        <p className="sans bg-gradient-to-br from-[var(--accent)] to-[var(--gold)] bg-clip-text text-display font-semibold leading-none tracking-[-.04em] text-transparent">404</p>
        <p className="kicker kicker-accent mt-6">{pick({ en: 'Not found', es: 'No encontrado', pt: 'Não encontrado' }, lang)}</p>
        <h1 className="mt-3 text-heading font-medium leading-tight">
          {pick({ en: 'That page isn’t here.', es: 'Esa página no está aquí.', pt: 'Essa página não está aqui.' }, lang)}
        </h1>
        <p className="mt-3 text-[var(--ink-soft)]">
          {pick(
            {
              en: 'If you followed a link from the old Marginalia site, everything moved into the',
              es: 'Si seguiste un enlace del antiguo sitio Marginalia, todo se mudó a la',
              pt: 'Se você seguiu um link do antigo site Marginalia, tudo foi para a',
            },
            lang,
          )}{' '}
          <Link href={lhref(lang, '/library')}>{t('navLibrary', lang)}</Link>.
        </p>
        <p className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={lhref(lang, '/search')} className="btn btn-ghost">{t('search', lang)}</Link>
          <Link href={lhref(lang, '/')} className="btn">{pick({ en: 'Back to the start', es: 'Volver al inicio', pt: 'Voltar ao início' }, lang)}</Link>
        </p>
      </div>
    </div>
  );
}
