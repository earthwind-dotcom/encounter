import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireFacilitator, requireMember } from '@/lib/session';
import { getFacilitatorDoc } from '@/lib/content';
import { getLang } from '@/lib/lang';
import { pick, t } from '@/lib/i18n';
import Link from 'next/link';
import { Footprints, Printer } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { FIRST_NIGHT_HREF, FN } from '@/lib/first-night-copy';
import { StaleNote } from '@/components/stale-note';
import { lhref, localizeLinks } from '@/lib/lang-url';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: pick({ en: 'The group night kit (facilitators)', es: 'Kit para la noche de grupo (facilitadores)', pt: 'Kit da noite de grupo (facilitadores)' }, lang), robots: { index: false } };
}

/** How a small team runs one Encounter group night: shape, roles, room, honesty briefing, other nights. */
export default async function GroupKit() {
  await requireMember('/facilitate/group-kit');
  await requireFacilitator();
  const lang = await getLang();
  const doc = getFacilitatorDoc('group-kit', lang);
  if (!doc) notFound();
  return (
    <div className="shell" lang={doc.lang}>
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: t('desk', lang) }} kicker={pick({ en: 'Guide', es: 'Guía', pt: 'Guia' }, lang)} title={doc.title}>
        <Link href={lhref(lang, '/facilitate/group-kit/run-sheet')} className="btn btn-sm mt-6 min-h-11"><Printer size={14} aria-hidden="true" /> {pick({ en: 'Make a printable run sheet', es: 'Hacer una hoja imprimible', pt: 'Fazer um roteiro para imprimir' }, lang)}</Link>
        <Link href={lhref(lang, FIRST_NIGHT_HREF)} className="btn btn-ghost btn-sm ml-2 mt-6 min-h-11" data-first-night><Footprints size={14} aria-hidden="true" /> {pick(FN.kitLine, lang)}</Link>
      </PageHeader>
      {doc.stale && <StaleNote lang={lang} className="article mt-6" />}
      <div className="paper rise rise-1 mt-10 rounded-surface p-6 sm:p-10">
        <div className="prose" dangerouslySetInnerHTML={{ __html: localizeLinks(lang, doc.html) }} />
      </div>
    </div>
  );
}
