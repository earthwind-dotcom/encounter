import { Compass, Lock } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { StagePicker } from '@/components/stage-picker';

const COPY = {
  kicker: { en: 'One private question, if you want it', es: 'Una pregunta privada, si quieres', pt: 'Uma pergunta privada, se quiser' },
  q: { en: 'Where are you with following Jesus?', es: '¿Dónde estás en cuanto a seguir a Jesús?', pt: 'Onde você está em relação a seguir Jesus?' },
  bodyHome: {
    en: 'You’ve finished Session 1. Some people find it helps to name where they are. It’s private to you (no facilitator or group sees it), there’s no wrong answer, and you can skip it or change it any time.',
    es: 'Terminaste la sesión 1. A algunas personas les ayuda ponerle nombre a dónde están. Es privado (ningún facilitador ni grupo lo ve), no hay respuesta equivocada, y puedes saltarlo o cambiarlo cuando quieras.',
    pt: 'Você terminou a sessão 1. Algumas pessoas acham útil dar nome a onde estão. É privado (nenhum facilitador ou grupo vê), não há resposta errada, e você pode pular ou mudar quando quiser.',
  },
  bodySession: {
    en: 'Some people find it helps to name where they are after this first session. It’s private to you (no facilitator or group sees it), there’s no wrong answer, and you can skip it or change it any time.',
    es: 'A algunas personas les ayuda ponerle nombre a dónde están después de esta primera sesión. Es privado (ningún facilitador ni grupo lo ve), no hay respuesta equivocada, y puedes saltarlo o cambiarlo cuando quieras.',
    pt: 'Algumas pessoas acham útil dar nome a onde estão depois desta primeira sessão. É privado (nenhum facilitador ou grupo vê), não há resposta errada, e você pode pular ou mudar quando quiser.',
  },
  open: { en: 'Answer privately', es: 'Responder en privado', pt: 'Responder em privado' },
} as const;

/**
 * The optional faith-status question, folded shut until someone opens it. Never required. Used on
 * the member home after Session 1 and on Session 1's end card; both save through setStage.
 */
export function StageAsk({ lang, context = 'home', className = '' }: { lang: Lang; context?: 'home' | 'session'; className?: string }) {
  const id = `stage-h-${context}`;
  return (
    // On the end card it sits inside that card, so it brings no box of its own.
    <section className={`${context === 'home' ? 'paper p-6 sm:p-8' : ''} relative overflow-hidden ${className}`} aria-labelledby={id}>
      <details className="group relative">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <span className="kicker kicker-accent flex items-center gap-2"><Compass size={14} aria-hidden="true" /> {pick(COPY.kicker, lang)}</span>
            <span id={id} className="mt-2 block text-title font-medium italic leading-snug">{pick(COPY.q, lang)}</span>
          </span>
          <span className="btn btn-ghost btn-sm group-open:hidden">{pick(COPY.open, lang)}</span>
        </summary>
        <p className="sans mt-4 max-w-[62ch] text-small leading-relaxed text-[var(--ink-soft)]">
          <Lock size={12} className="mr-1 inline -translate-y-px" aria-hidden="true" /> {pick(context === 'home' ? COPY.bodyHome : COPY.bodySession, lang)}
        </p>
        <StagePicker initial={null} lang={lang} />
      </details>
    </section>
  );
}
