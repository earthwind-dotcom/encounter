import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { requireGroupLeader } from '@/lib/session';
import { getDb } from '@/lib/db';
import { cohortInvite, cohortsForFacilitator } from '@/lib/cohorts';
import { groupPrivacy, joinUrl, shortJoinUrl } from '@/lib/join';
import { siteUrl } from '@/lib/site';
import { getLang } from '@/lib/lang';
import { pick, type Lang } from '@/lib/i18n';
import { QrCode } from '@/components/qr-code';
import { PrintButton } from '@/components/lms/print-button';
import { lhref } from '@/lib/lang-url';

/**
 * The printable table card for one group: its name, a QR code of the join link, the short link and
 * code to type, and what the leader can and can't see. On paper, four cards to a page with cut lines.
 */

const C = {
  title: { en: 'Table card', es: 'Tarjeta de mesa', pt: 'Cartão de mesa' },
  back: { en: 'Back to groups', es: 'Volver a los grupos', pt: 'Voltar aos grupos' },
  print: { en: 'Print the cards', es: 'Imprimir las tarjetas', pt: 'Imprimir os cartões' },
  how: {
    en: 'Prints four cards to a page. Cut on the dashed lines and set one at each end of the table.',
    es: 'Imprime cuatro tarjetas por hoja. Corta por las líneas punteadas y pon una en cada extremo de la mesa.',
    pt: 'Imprime quatro cartões por folha. Corte nas linhas tracejadas e coloque um em cada ponta da mesa.',
  },
  kicker: { en: 'Join our table', es: 'Únete a nuestra mesa', pt: 'Venha para a nossa mesa' },
  ledBy: { en: 'Led by', es: 'Dirige', pt: 'Conduzido por' },
  scan: { en: 'Scan with your phone’s camera, or type', es: 'Escanea con la cámara de tu teléfono, o escribe', pt: 'Escaneie com a câmera do celular, ou digite' },
  code: { en: 'Group code', es: 'Código del grupo', pt: 'Código do grupo' },
  sees: { en: 'What your leader sees', es: 'Lo que ve quien dirige', pt: 'O que quem conduz vê' },
  qr: { en: 'QR code for the join link', es: 'Código QR del enlace para unirse', pt: 'Código QR do link para entrar' },
} satisfies Record<string, Record<Lang, string>>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(C.title, await getLang()), robots: { index: false } };
}

export default async function TableCard({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireGroupLeader();
  const { id } = await params;
  const db = await getDb();
  // Only a group this facilitator leads (or any, for an admin), and only while it is open.
  const cohort = (await cohortsForFacilitator(db, me)).find((c) => String(c.id) === id && !c.archived);
  const invite = cohort ? await cohortInvite(db, cohort.code) : null;
  if (!invite) notFound();
  const lang = await getLang();
  const tx = (k: keyof typeof C) => pick(C[k], lang);
  const url = joinUrl(siteUrl(), invite.code);
  const short = shortJoinUrl(siteUrl(), invite.code);

  const card = (key: number) => (
    <article key={key} className="table-card" aria-hidden={key > 0 ? true : undefined}>
      <div className="flex items-center gap-2">
        <svg width="22" height="22" viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
          {/* A flat mark: the site header's gradient mark is hidden on paper, and its gradient with it. */}
          <rect width="64" height="64" rx="16" fill="#9a4a26" />
          <path d="M27.1 31H33.9Q35.5 31 36.3 30.3Q37 29.6 37.3 27.7Q37.4 27.3 37.6 27.1Q37.7 26.9 38 26.9Q38.6 26.9 38.7 27.6L40.8 35Q40.9 35.4 40.8 35.6Q40.7 35.8 40.4 35.9Q40.1 36 39.9 35.9Q39.6 35.9 39.4 35.6Q38.6 34.3 37.9 33.6Q37.2 33 36.5 32.7Q35.7 32.4 34.5 32.4H27.1ZM18.9 16.4Q18.9 16.1 19.1 16Q19.3 15.8 19.8 15.8H38.4Q39.1 15.8 39.6 15.6Q40.1 15.4 40.5 15.2Q40.9 15 41.3 15Q41.7 15 41.9 15.2Q42.1 15.5 42.3 16.1L44.2 23.5Q44.3 23.8 44.2 24.1Q44.1 24.3 43.8 24.4Q43.5 24.5 43.2 24.4Q42.9 24.3 42.7 23.9Q41.5 21.8 40.6 20.5Q39.6 19.2 38.7 18.5Q37.8 17.8 36.9 17.5Q35.9 17.3 34.8 17.3H29.1V45.1Q29.1 45.9 29.6 46.4Q30 46.8 31 46.8H35.3Q36.8 46.8 38 46.2Q39.3 45.5 40.6 43.8Q41.9 42 43.5 38.6Q43.7 38.2 43.9 38.1Q44.2 38 44.5 38Q44.8 38.1 45 38.3Q45.1 38.6 45 39L42.8 47.8Q42.7 48.5 42.4 48.7Q42.2 49 41.8 49Q41.4 49 41 48.8Q40.6 48.6 40.1 48.4Q39.6 48.3 38.8 48.3H19.8Q19.3 48.3 19.1 48.1Q18.9 47.9 18.9 47.6Q18.9 47.1 19.6 46.9L21.2 46.6Q21.7 46.5 21.9 46.2Q22.2 46 22.2 45.6V18.5Q22.2 18.1 21.9 17.8Q21.7 17.6 21.2 17.5L19.6 17.2Q18.9 17 18.9 16.4Z" fill="#fff7ef" />
        </svg>
        <span className="mono text-[.68rem] font-medium tracking-[.28em] text-[var(--ink-soft)]">ENCOUNTER</span>
      </div>
      <p className="kicker kicker-accent mt-5">{tx('kicker')}</p>
      <h2 className="table-card-name mt-1.5">{invite.name}</h2>
      {invite.leader && <p className="sans mt-1 text-small text-[var(--ink-soft)]">{tx('ledBy')} {invite.leader}</p>}
      <QrCode value={url} label={`${tx('qr')}: ${invite.name}`} className="table-card-qr mx-auto mt-4" />
      <p className="sans mt-3 text-center text-micro text-[var(--ink-soft)]">{tx('scan')}</p>
      <p className="mono mt-0.5 break-all text-center text-small font-medium text-[var(--ink)]">{short}</p>
      <p className="sans mt-1 text-center text-micro text-[var(--ink-soft)]">
        {tx('code')} <span className="mono font-semibold tracking-[.22em] text-[var(--accent-ink)]">{invite.code}</span>
      </p>
      <div className="table-card-privacy mt-4">
        <p className="sans flex items-center gap-1.5 text-micro font-semibold text-[var(--ink)]"><ShieldCheck size={13} aria-hidden="true" className="text-[var(--ok)]" /> {tx('sees')}</p>
        <p className="mt-1 text-[.78rem] leading-snug text-[var(--ink-soft)]">{groupPrivacy(invite.course, lang)}</p>
      </div>
    </article>
  );

  return (
    <div className="shell pt-8 sm:pt-12">
      <div className="no-print mx-auto flex max-w-[420px] flex-col gap-4">
        <Link href={lhref(lang, '/facilitate/groups')} className="sans inline-flex items-center gap-1.5 self-start text-small font-medium"><ArrowLeft size={15} aria-hidden="true" /> {tx('back')}</Link>
        <h1 className="text-heading font-medium leading-tight">{tx('title')}</h1>
        <p className="sans -mt-2 text-small text-[var(--ink-soft)]">{tx('how')}</p>
        <PrintButton label={tx('print')} className="btn self-start" />
      </div>
      <div className="table-card-sheet mt-8">{[0, 1, 2, 3].map(card)}</div>
    </div>
  );
}
