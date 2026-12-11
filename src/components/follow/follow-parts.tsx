import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import { Plate } from '@/components/photo';
import { ReflectionField } from '@/components/reflection-field';
import { JoinPanel } from '@/components/member-gate';
import type { Photo } from '@/lib/photos';
import { pick, type Lang } from '@/lib/i18n';
import { autosaveLabels } from '@/lib/autosave-copy';
import { PIECE } from '@/lib/follow-copy';
import { lhref } from '@/lib/lang-url';

/**
 * The opening spread of an "After the yes" page, like the first spread of a printed edition: the
 * words on the left, a photograph captioned as a museum plate on the right (stacked on phones).
 */
export function FollowSpread({
  lang,
  crumb,
  kicker,
  title,
  dek,
  photo,
  position = '50% 50%',
  children,
}: {
  lang: Lang;
  crumb?: { href: string; label: string };
  kicker: string;
  title: React.ReactNode;
  dek: React.ReactNode;
  photo?: Photo;
  position?: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="follow-spread grid items-end gap-8 pt-10 sm:pt-14 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,.88fr)] lg:gap-14" aria-labelledby="follow-h">
      <div className="rise min-w-0 lg:pb-4">
        <p className="kicker flex flex-wrap items-center gap-2">
          {crumb && (
            <>
              <Link href={lhref(lang, crumb.href)} className="kicker kicker-accent hover:text-[var(--ink)]">{crumb.label}</Link>
              <span aria-hidden="true" className="text-[var(--rule-strong)]">/</span>
            </>
          )}
          <span className={crumb ? '' : 'kicker-accent'}>{kicker}</span>
        </p>
        <h1 id="follow-h" className="page-title mt-5 max-w-[17ch]">{title}</h1>
        <div className="dek mt-6">{dek}</div>
        {children}
      </div>
      {photo && <Plate photo={photo} lang={lang} priority ratio="5 / 4" position={position} sizes="(min-width: 1024px) 460px, 100vw" className="rise rise-1" />}
    </section>
  );
}

/**
 * One private notebook field for an "After the yes" page. Signed in: it saves itself to the
 * notebook under `itemKey`. Signed out: the free-account panel, so nothing is lost by typing.
 */
export function FollowNotebook({
  lang,
  userId,
  itemKey,
  initial,
  label,
  hint,
  placeholder,
  next,
  joinBody,
}: {
  lang: Lang;
  userId: number | null;
  itemKey: string;
  initial: string;
  label: string;
  hint: string;
  placeholder: string;
  next: string;
  joinBody: string;
}) {
  if (userId === null) return <JoinPanel lang={lang} next={next} title={pick(PIECE.joinTitle, lang)} body={joinBody} />;
  return (
    <div className="paper notebook-sheet relative !rounded-surface p-5 pl-8 sm:p-8 sm:pl-14">
      <ReflectionField itemKey={itemKey} userId={userId} initial={initial} label={label} hint={hint} placeholder={placeholder} privacy={pick(PIECE.privacy, lang)} autosave={autosaveLabels(lang)} />
    </div>
  );
}

/** "Talk it through with a real person", with the promise that nothing is sent until Send. */
export function FollowTalk({ lang, href }: { lang: Lang; href: string }) {
  return (
    <p className="sans flex flex-wrap items-center gap-x-4 gap-y-2 text-small leading-relaxed text-[var(--ink-soft)]">
      <Link href={lhref(lang, href)} className="btn btn-ghost btn-sm"><MessageCircle size={14} aria-hidden="true" /> {pick(PIECE.talk, lang)}</Link>
      <span className="max-w-[46ch]">{pick(PIECE.talkNote, lang)}</span>
    </p>
  );
}
