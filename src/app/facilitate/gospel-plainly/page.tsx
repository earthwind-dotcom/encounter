import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireFacilitator, requireMember } from '@/lib/session';
import { getFacilitatorDoc } from '@/lib/content';
import { getLang } from '@/lib/lang';
import { pick, t } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import { StaleNote } from '@/components/stale-note';
import { lhref, localizeLinks } from '@/lib/lang-url';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: pick({ en: 'The Gospel, Plainly (facilitators)', es: 'El evangelio, en claro (facilitadores)', pt: 'O evangelho, com clareza (facilitadores)' }, lang), robots: { index: false } };
}

/** The facilitators' presentation. The reader-facing version is /course/pathway/offer (public). */
export default async function GospelPlainly() {
  await requireMember('/facilitate/gospel-plainly');
  await requireFacilitator();
  const lang = await getLang();
  const doc = getFacilitatorDoc('gospel-plainly', lang);
  if (!doc) notFound();
  return (
    <div className="shell" lang={doc.lang}>
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: t('desk', lang) }} kicker={pick({ en: 'Guide', es: 'Guía', pt: 'Guia' }, lang)} title={doc.title} />
      {doc.stale && <StaleNote lang={lang} className="article mt-6" />}
      <div className="paper rise rise-1 mt-10 rounded-surface p-6 sm:p-10">
        <div className="prose" dangerouslySetInnerHTML={{ __html: localizeLinks(lang, doc.html) }} />
      </div>
    </div>
  );
}
