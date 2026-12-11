'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { MessageCircle, RotateCcw } from 'lucide-react';
import { pick } from '@/lib/i18n';
import { useDocLang } from './doc-lang';
import { lhref } from '@/lib/lang-url';

export const STATE_COPY = {
  loading: { en: 'Loading', es: 'Cargando', pt: 'Carregando' },
  kicker: { en: 'Something broke', es: 'Algo falló', pt: 'Algo deu errado' },
  title: { en: 'Something broke on our end.', es: 'Algo falló de nuestro lado.', pt: 'Algo deu errado do nosso lado.' },
  body: {
    en: 'It’s not you, and nothing you wrote is lost: your notes save as you type. Try again, and if it keeps happening, tell us. A real person reads every message.',
    es: 'No es tu culpa, y no se perdió nada de lo que escribiste: tus notas se guardan mientras escribes. Intenta de nuevo y, si sigue pasando, avísanos. Una persona real lee cada mensaje.',
    pt: 'Não é você, e nada do que você escreveu se perdeu: suas notas salvam enquanto você digita. Tente de novo e, se continuar acontecendo, avise a gente. Uma pessoa real lê cada mensagem.',
  },
  retry: { en: 'Try again', es: 'Intentar de nuevo', pt: 'Tentar de novo' },
  talk: { en: 'Talk to someone', es: 'Habla con alguien', pt: 'Fale com alguém' },
  home: { en: 'Back to the start', es: 'Volver al inicio', pt: 'Voltar ao início' },
  code: { en: 'Error reference', es: 'Referencia del error', pt: 'Referência do erro' },
};

/** The words of the loading screen, for screen readers (the screen itself is a quiet skeleton). */
export function LoadingLabel() {
  const lang = useDocLang();
  return <span className="sr-only">{pick(STATE_COPY.loading, lang)}…</span>;
}

/** The branded error screen: the 404's tone, Try again, and a way to reach a person. */
export function ErrorPanel({ error, retry, plainLinks = false }: { error: Error & { digest?: string }; retry: () => void; plainLinks?: boolean }) {
  const lang = useDocLang();
  const c = (k: keyof typeof STATE_COPY) => pick(STATE_COPY[k], lang);
  useEffect(() => {
    console.error(error);
  }, [error]);
  // global-error replaces the root layout, so the router may not be there: plain links then.
  const A = plainLinks ? 'a' : Link;
  return (
    <div className="shell max-w-2xl pb-16 pt-16">
      <div className="paper rise relative overflow-hidden rounded-surface p-8 text-center sm:p-12" role="alert">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--dawn-2),transparent)] blur-2xl" />
        <p className="kicker kicker-accent relative">{c('kicker')}</p>
        <h1 className="relative mt-3 text-heading font-medium leading-tight">{c('title')}</h1>
        <p className="relative mx-auto mt-4 max-w-[46ch] text-ui leading-relaxed text-[var(--ink-soft)]">{c('body')}</p>
        <p className="relative mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn" onClick={() => retry()}>
            <RotateCcw size={16} aria-hidden="true" /> {c('retry')}
          </button>
          <A href={lhref(lang, '/talk')} className="btn btn-ghost">
            <MessageCircle size={16} aria-hidden="true" /> {c('talk')}
          </A>
        </p>
        <p className="sans relative mt-6 text-small">
          <A href={lhref(lang, '/')}>{c('home')}</A>
        </p>
        {error.digest && <p className="mono relative mt-6 text-micro text-[var(--ink-soft)]">{c('code')}: {error.digest}</p>}
      </div>
    </div>
  );
}
