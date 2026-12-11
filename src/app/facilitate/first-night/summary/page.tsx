import type { Metadata } from 'next';
import { requireFacilitator, requireMember } from '@/lib/session';
import { getLang } from '@/lib/lang';
import { pick, t } from '@/lib/i18n';
import { getFirstNight } from '@/lib/first-night';
import { FIRST_NIGHT_HREF, FIRST_NIGHT_SUMMARY_HREF, FN } from '@/lib/first-night-copy';
import { PageHeader } from '@/components/ui';
import { PrintButton } from '@/components/lms/print-button';
import { lhref } from '@/lib/lang-url';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: `${pick(FN.summaryTitle, lang)} (${t('desk', lang)})`, robots: { index: false } };
}

/** The shape of the night, as in the group night kit and the run sheet. */
const SHAPE = [
  { mins: 20, name: { en: 'Gather', es: 'Reunirse', pt: 'Acolher' }, what: { en: 'Welcome, food, names, one easy question.', es: 'Bienvenida, comida, nombres, una pregunta fácil.', pt: 'Boas-vindas, comida, nomes, uma pergunta fácil.' } },
  { mins: 35, name: { en: 'Word', es: 'Palabra', pt: 'Palavra' }, what: { en: 'Passage aloud, the talk, three to five minutes of silence, two or three questions.', es: 'Pasaje en voz alta, la charla, de tres a cinco minutos de silencio, dos o tres preguntas.', pt: 'Passagem em voz alta, a palestra, de três a cinco minutos de silêncio, duas ou três perguntas.' } },
  { mins: 25, name: { en: 'Table', es: 'Mesa', pt: 'Mesa' }, what: { en: 'Groups of three or four, the harder questions or the practice.', es: 'Grupos de tres o cuatro, las preguntas más difíciles o la práctica.', pt: 'Grupos de três ou quatro, as perguntas mais difíceis ou a prática.' } },
  { mins: 10, name: { en: 'Sending', es: 'Envío', pt: 'Envio' }, what: { en: 'The practice in one sentence, one small next step, finish on time.', es: 'La práctica en una frase, un pequeño paso siguiente, terminar a tiempo.', pt: 'A prática em uma frase, um pequeno próximo passo, terminar no horário.' } },
];

/**
 * Before your first night on one printed page (F125): the shape of the night, every piece's
 * checklist, and what to do if someone isn't safe. Light paper and dark ink whatever the theme.
 */
export default async function FirstNightSummary() {
  await requireMember(FIRST_NIGHT_SUMMARY_HREF);
  await requireFacilitator();
  const lang = await getLang();
  const pieces = getFirstNight(lang);

  return (
    <div className="shell pb-16">
      <PageHeader crumb={{ href: lhref(lang, FIRST_NIGHT_HREF), label: pick(FN.name, lang) }} kicker={pick(FN.summaryLink, lang)} title={pick(FN.summaryTitle, lang)} dek={pick(FN.summaryBody, lang)} className="no-print">
        <div className="mt-6">
          <PrintButton label={pick(FN.print, lang)} className="btn btn-sm min-h-11" />
        </div>
      </PageHeader>

      <section className="leader-sheet mt-10" aria-label={pick(FN.summaryTitle, lang)} data-summary>
        <div className="leader-sheet-head">
          <p className="kicker kicker-accent">{pick(FN.name, lang)}</p>
          <p className="leader-sheet-title">{pick(FN.summaryTitle, lang)}</p>
        </div>

        <h2 className="leader-sheet-h">{pick(FN.shape, lang)}</h2>
        <ol className="leader-shape">
          {SHAPE.map((s) => (
            <li key={s.mins + s.name.en}>
              <span className="leader-shape-name">{pick(s.name, lang)} <span className="mono">{s.mins} {pick(FN.minutes, lang)}</span></span>
              <span className="leader-shape-what">{pick(s.what, lang)}</span>
            </li>
          ))}
        </ol>

        <div className="leader-sheet-grid">
          {pieces.map((p, i) => (
            <section key={p.slug} className="leader-sheet-piece" lang={p.lang}>
              <h2 className="leader-sheet-h"><span className="mono" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span> {p.title}</h2>
              <ul>
                {p.checklist.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </section>
          ))}
        </div>

        <aside className="leader-sheet-safe" aria-labelledby="sheet-safe-h">
          <h2 id="sheet-safe-h" className="leader-sheet-h">{pick(FN.safeTitle, lang)}</h2>
          <p>{pick(FN.safeBody, lang)}</p>
        </aside>
      </section>
    </div>
  );
}
