import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';

/**
 * Who writes Encounter, in plain words. The facts are Irwin's own (given 2026-11-29); nothing
 * here is inferred. One photo file (/photos/irwin.jpg) so a new headshot is a single swap.
 */
export const AUTHOR = {
  name: 'Irwin Ortega',
  photo: '/photos/irwin.jpg',
  kicker: { en: 'Who’s behind this', es: 'Quién está detrás', pt: 'Quem está por trás' },
  aboutKicker: { en: 'Who makes this', es: 'Quién hace esto', pt: 'Quem faz isto' },
  role: { en: 'Writes Encounter and reads every message', es: 'Escribe Encounter y lee cada mensaje', pt: 'Escreve o Encounter e lê cada mensagem' },
  story: {
    en: 'I grew up Catholic and became a Christian at 21. I trained in Bible exposition at Life Pacific University, an interdenominational school with Foursquare roots, and Foursquare is the tradition I write from today.',
    es: 'Crecí católico y me hice cristiano a los 21 años. Me formé en exposición bíblica en Life Pacific University, una universidad interdenominacional con raíces en la Iglesia Cuadrangular, y la Cuadrangular es la tradición desde la que escribo hoy.',
    pt: 'Cresci católico e me tornei cristão aos 21 anos. Estudei exposição bíblica na Life Pacific University, uma universidade interdenominacional com raízes na Igreja do Evangelho Quadrangular, e a Quadrangular é a tradição a partir da qual escrevo hoje.',
  },
  honest: {
    en: 'That’s the whole of it, said plainly so you can weigh it. The scholarship here isn’t mine: it’s named on every page, and where scholars disagree, the disagreement is printed.',
    es: 'Eso es todo, dicho con claridad para que puedas sopesarlo. La investigación de aquí no es mía: se nombra en cada página, y donde los especialistas no coinciden, el desacuerdo se publica.',
    pt: 'É só isso, dito com clareza para que você possa pesar. A pesquisa daqui não é minha: ela é citada em cada página, e onde os estudiosos discordam, a discordância é publicada.',
  },
  write: { en: 'Write to Irwin', es: 'Escríbele a Irwin', pt: 'Escreva para o Irwin' },
  more: { en: 'What Encounter is', es: 'Qué es Encounter', pt: 'O que é o Encounter' },
} as const;

function Portrait({ size }: { size: number }) {
  return (
    <span className="relative block shrink-0 overflow-hidden rounded-full ring-1 ring-[var(--rule-strong)]" style={{ width: size, height: size }}>
      <Image src={AUTHOR.photo} alt={AUTHOR.name} fill sizes={`${size}px`} className="object-cover" style={{ objectPosition: '50% 28%' }} />
    </span>
  );
}

/** The home page band near the closing invitation: photo, name, one line of background, the tradition. */
export function AuthorStrip({ lang }: { lang: Lang }) {
  return (
    <section className="shell mt-24" aria-labelledby="author-h">
      <div className="grid items-start gap-7 border-t border-[var(--rule-strong)] pt-8 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center md:gap-10">
        <Portrait size={112} />
        <div className="min-w-0">
          <p className="kicker kicker-accent">{pick(AUTHOR.kicker, lang)}</p>
          <h2 id="author-h" className="mt-2 text-heading font-medium leading-tight tracking-[-.012em]">{AUTHOR.name}</h2>
          <p className="mt-3 max-w-[62ch] text-body leading-relaxed text-[var(--ink-soft)]">{pick(AUTHOR.story, lang)}</p>
        </div>
        <div className="flex flex-wrap gap-3 md:flex-col md:items-stretch">
          <Link href={lhref(lang, '/talk')} className="btn btn-ghost"><MessageCircle size={16} aria-hidden="true" /> {pick(AUTHOR.write, lang)}</Link>
          <Link href={lhref(lang, '/about/what')} className="hit sans group inline-flex items-center justify-center gap-1.5 text-small font-medium text-[var(--accent-ink)]">
            {pick(AUTHOR.more, lang)} <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** The top of /about/what: who makes this, before anything else. */
export function AuthorIntro({ lang }: { lang: Lang }) {
  return (
    <section className="rise grid gap-6 border-b border-[var(--rule)] pb-9 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-8" aria-labelledby="who-h">
      <Portrait size={96} />
      <div className="min-w-0">
        <p className="kicker kicker-accent">{pick(AUTHOR.aboutKicker, lang)}</p>
        <h2 id="who-h" className="mt-2 text-title font-medium leading-tight">
          {AUTHOR.name} <span className="sans block pt-1 text-small font-normal text-[var(--ink-soft)]">{pick(AUTHOR.role, lang)}</span>
        </h2>
        <p className="mt-4 text-body leading-relaxed">{pick(AUTHOR.story, lang)}</p>
        <p className="mt-3 text-ui leading-relaxed text-[var(--ink-soft)]">{pick(AUTHOR.honest, lang)}</p>
      </div>
    </section>
  );
}
