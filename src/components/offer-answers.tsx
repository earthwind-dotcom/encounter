import Link from 'next/link';
import { ArrowRight, BookOpen, Compass, DoorOpen, Footprints, HelpCircle, Library, MessageCircle, Sunrise } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { CHECK_IN_HREF, FIRST_PRACTICES, STAGE_COPY } from '@/lib/stage-copy';
import { DOORS, type DoorId } from '@/lib/finish';
import { FOLLOW_HREF } from '@/lib/follow-copy';
import { lhref } from '@/lib/lang-url';

type T = Record<Lang, string>;

const A = {
  kicker: { en: 'Your answer', es: 'Tu respuesta', pt: 'Sua resposta' },
  title: { en: 'Yes, not yet, or no', es: 'Sí, todavía no, o no', pt: 'Sim, ainda não, ou não' },
  intro: {
    en: 'Each is an honest answer. Here is what each one can look like from here. Nothing on this page records which one you read.',
    es: 'Cada una es una respuesta honesta. Esto es lo que cada una puede significar desde aquí. Nada en esta página registra cuál leíste.',
    pt: 'Cada uma é uma resposta honesta. Veja o que cada uma pode significar a partir daqui. Nada nesta página registra qual você leu.',
  },
  notYet: {
    en: '“Not yet” is honest, and there is no clock on it. Questions get clearer when you try something, not only read about it: the practices are small and take minutes. And the questions you haven’t opened are still there.',
    es: '«Todavía no» es honesto, y no hay reloj. Las preguntas se aclaran cuando pruebas algo, no solo cuando lees: las prácticas son pequeñas y toman minutos. Y las preguntas que no has abierto siguen ahí.',
    pt: '“Ainda não” é honesto, e não há relógio. As perguntas ficam mais claras quando você experimenta algo, não só lê: as práticas são pequenas e levam minutos. E as perguntas que você ainda não abriu continuam ali.',
  },
  comeBack: { en: 'Come back any time. Everything here stays open.', es: 'Vuelve cuando quieras. Todo aquí sigue abierto.', pt: 'Volte quando quiser. Tudo aqui continua aberto.' },
  practices: { en: 'See the practices', es: 'Ver las prácticas', pt: 'Ver as práticas' },
  questions: { en: 'Browse the Hard Questions', es: 'Ver las preguntas difíciles', pt: 'Ver as perguntas difíceis' },
  library: { en: 'The Library stays open', es: 'La biblioteca sigue abierta', pt: 'A biblioteca continua aberta' },
  pray: { en: 'Tell him, in your own words', es: 'Díselo, con tus propias palabras', pt: 'Diga a ele, com suas próprias palavras' },
  prayBody: {
    en: 'There are no right words. If it helps, “If you want to pray” above has a short one to start from.',
    es: 'No hay palabras correctas. Si te ayuda, «Si quieres orar», más arriba, tiene una breve para empezar.',
    pt: 'Não há palavras certas. Se ajudar, “Se você quiser orar”, mais acima, tem uma curta para começar.',
  },
} satisfies Record<string, T>;

const ICON: Record<DoorId, React.ReactNode> = {
  yes: <Sunrise size={16} aria-hidden="true" />,
  'not-yet': <Compass size={16} aria-hidden="true" />,
  no: <DoorOpen size={16} aria-hidden="true" />,
};

/**
 * The three answers at the end of the offer, each its own anchored section (#yes, #not-yet, #no)
 * so the end-of-course doors land on the right one. Built from the stage panels' words
 * (src/lib/stage-copy.ts), so a yes, a not yet and a no read the same here as in the picker. Reading
 * one saves nothing and tells no one.
 */
export function OfferAnswers({ lang }: { lang: Lang }) {
  const p = (r: T) => pick(r, lang);
  const c = (k: keyof typeof STAGE_COPY) => pick(STAGE_COPY[k], lang);
  const head = (id: DoorId) => (
    <h3 id={`${id}-h`} className="flex items-center gap-3 text-title font-medium leading-snug">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]">{ICON[id]}</span>
      {p(DOORS[id].label)}
    </h3>
  );
  return (
    <section className="no-print mt-4 space-y-5" aria-labelledby="answers-h">
      <div className="border-t border-[var(--rule-strong)] pt-8">
        <p className="kicker kicker-accent">{p(A.kicker)}</p>
        <h2 id="answers-h" className="mt-2 text-heading font-medium leading-tight tracking-[-.012em]">{p(A.title)}</h2>
        <p className="dek mt-3 !text-ui">{p(A.intro)}</p>
      </div>

      <section id="yes" className="answer-section paper relative overflow-hidden !rounded-surface p-6 sm:p-8" aria-labelledby="yes-h">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-60 w-60 rounded-full bg-[radial-gradient(closest-side,var(--accent-glow),transparent)] blur-2xl" />
        <div className="relative">
          {head('yes')}
          <p className="mt-4 max-w-[58ch] text-body italic leading-relaxed">{c('readyWelcome')}</p>
          <h4 className="kicker mt-6 text-[var(--ink-soft)]">{c('nextTitle')}</h4>
          <ol className="mt-3 grid list-none gap-0 p-0">
            <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 border-t border-[var(--rule)] py-4 first:border-t-0 first:pt-1">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]"><BookOpen size={15} aria-hidden="true" /></span>
              <div className="min-w-0">
                <span className="block font-medium leading-snug">{p(A.pray)}</span>
                <span className="sans mt-1 block text-small leading-relaxed text-[var(--ink-soft)]">{p(A.prayBody)}</span>
              </div>
            </li>
            <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 border-t border-[var(--rule)] py-4">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]"><Footprints size={15} aria-hidden="true" /></span>
              <div className="min-w-0">
                <span className="block font-medium leading-snug">{c('stepPractice')}</span>
                <ul className="sans mt-1 grid list-none gap-1 p-0 text-small">
                  {FIRST_PRACTICES.map((x) => (
                    <li key={x.slug}><Link href={lhref(lang, `/practices/${x.slug}`)}>{pick(x.title, lang)}</Link></li>
                  ))}
                </ul>
              </div>
            </li>
            <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 border-t border-[var(--rule)] pt-4">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]"><MessageCircle size={15} aria-hidden="true" /></span>
              <div className="min-w-0">
                <span className="block font-medium leading-snug">{c('stepPerson')}</span>
                <Link href={lhref(lang, CHECK_IN_HREF)} className="btn btn-sm mt-2 max-w-full whitespace-normal text-left">{c('checkIn')}</Link>
                <span className="sans mt-2 block text-micro leading-relaxed text-[var(--faint)]">{c('checkInNote')}</span>
              </div>
            </li>
          </ol>
          <Link href={lhref(lang, FOLLOW_HREF)} className="btn btn-ghost mt-6 max-w-full whitespace-normal text-left" data-follow-link>
            <Sunrise size={15} aria-hidden="true" /> {c('stepNext')} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <section id="not-yet" className="answer-section paper !rounded-surface p-6 sm:p-8" aria-labelledby="not-yet-h">
        {head('not-yet')}
        <p className="mt-4 max-w-[60ch] text-body leading-relaxed">{p(A.notYet)}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href={lhref(lang, '/practices')} className="btn btn-ghost btn-sm"><Footprints size={14} aria-hidden="true" /> {p(A.practices)}</Link>
          <Link href={lhref(lang, '/questions')} className="btn btn-ghost btn-sm"><HelpCircle size={14} aria-hidden="true" /> {p(A.questions)}</Link>
        </div>
        <p className="sans mt-5 text-small text-[var(--ink-soft)]">{p(A.comeBack)}</p>
      </section>

      <section id="no" className="answer-section paper !rounded-surface p-6 sm:p-8" aria-labelledby="no-h">
        {head('no')}
        <p className="mt-4 max-w-[60ch] text-body leading-relaxed">{c('notForMe')}</p>
        <Link href={lhref(lang, '/library')} className="sans mt-5 inline-flex items-center gap-1.5 text-small font-medium">
          <Library size={14} aria-hidden="true" /> {p(A.library)} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </section>
    </section>
  );
}
