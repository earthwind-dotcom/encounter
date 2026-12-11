import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, Footprints, HandHeart, MessageCircle, Sunrise, Waves } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { PHOTOS } from '@/lib/photos';
import { seo } from '@/lib/seo';
import { OFFER_HREF } from '@/lib/routes';
import { CHECK_IN_HREF, FIRST_PRACTICES, STAGE_COPY } from '@/lib/stage-copy';
import { FOLLOW, RHYTHM_HREF, STAGE_NAMES, THRESHOLD_HREF } from '@/lib/follow-copy';
import { getFollowPiece } from '@/lib/follow';
import { FollowSpread } from '@/components/follow/follow-parts';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick(FOLLOW.name, lang);
  const description = pick(FOLLOW.dek, lang);
  return { title, description, ...seo('/follow', lang, { title, description }) };
}

/**
 * After the yes: where the offer's "Yes" door, the stage panel's "ready" and "following" answers
 * and the finish pages send someone who has said yes or thinks they might (F39 F40 F170). Public,
 * and nothing on it is saved or counted: arriving here records nothing about anyone's faith.
 */
export default async function FollowPage() {
  const lang = await getLang();
  const p = (r: Record<'en' | 'es' | 'pt', string>) => pick(r, lang);
  const threshold = getFollowPiece('threshold', lang);
  const road = [
    { href: RHYTHM_HREF, no: 'I', icon: <Waves size={18} aria-hidden="true" />, stage: p(STAGE_NAMES.rhythm), title: p({ en: 'A rhythm to live in', es: 'Un ritmo para vivir', pt: 'Um ritmo para viver' }), body: p(FOLLOW.rhythmBody) },
    { href: THRESHOLD_HREF, no: 'II', icon: <Sunrise size={18} aria-hidden="true" />, stage: p(STAGE_NAMES.threshold), title: threshold?.title ?? '', body: p(FOLLOW.thresholdBody) },
  ];

  return (
    <div className="shell pb-16">
      <FollowSpread lang={lang} kicker={p(FOLLOW.name)} title={p(FOLLOW.title)} dek={p(FOLLOW.dek)} photo={PHOTOS.invite} position="50% 60%" />

      {/* Tonight: three small, optional things, the same three the stage panel offers. */}
      <section className="follow-tonight rise rise-2 mt-14 sm:mt-20" aria-labelledby="tonight-h">
        <p className="kicker kicker-accent">{p(FOLLOW.tonightKicker)}</p>
        <h2 id="tonight-h" className="mt-2 text-heading font-medium leading-tight tracking-[-.012em]">{p(FOLLOW.tonightTitle)}</h2>
        <ol className="mt-6 grid list-none gap-0 border-y border-[var(--rule-strong)] p-0 md:grid-cols-3">
          <li className="follow-step">
            <span className="follow-step-icon"><MessageCircle size={16} aria-hidden="true" /></span>
            <span className="block text-body font-medium leading-snug">{p(FOLLOW.pray)}</span>
            <span className="sans mt-2 block text-small leading-relaxed text-[var(--ink-soft)]">{p(FOLLOW.prayBody)}</span>
            <Link href={`${OFFER_HREF}#yes`} className="sans mt-3 inline-flex min-h-11 items-center gap-1.5 text-small font-medium">{p(FOLLOW.prayLink)} <ArrowRight size={14} aria-hidden="true" /></Link>
          </li>
          <li className="follow-step">
            <span className="follow-step-icon"><Footprints size={16} aria-hidden="true" /></span>
            <span className="block text-body font-medium leading-snug">{p(STAGE_COPY.stepPractice)}</span>
            <ul className="sans mt-2 grid list-none gap-0 p-0 text-small">
              {FIRST_PRACTICES.map((x) => (
                <li key={x.slug}><Link href={`/practices/${x.slug}`} className="inline-flex min-h-11 items-center">{pick(x.title, lang)}</Link></li>
              ))}
            </ul>
          </li>
          <li className="follow-step">
            <span className="follow-step-icon"><HandHeart size={16} aria-hidden="true" /></span>
            <span className="block text-body font-medium leading-snug">{p(STAGE_COPY.stepPerson)}</span>
            <Link href={CHECK_IN_HREF} className="btn btn-sm mt-3 max-w-full whitespace-normal text-left" data-check-in>{p(STAGE_COPY.checkIn)}</Link>
            <span className="sans mt-2 block text-micro leading-relaxed text-[var(--faint)]">{p(STAGE_COPY.checkInNote)}</span>
          </li>
        </ol>
      </section>

      {/* The road from here: the two stages, set like an edition's contents. */}
      <section className="mt-16 sm:mt-24" aria-labelledby="road-h">
        <p className="kicker kicker-accent">{p(FOLLOW.roadKicker)}</p>
        <h2 id="road-h" className="mt-2 text-heading font-medium leading-tight tracking-[-.012em]">{p(FOLLOW.roadTitle)}</h2>
        <p className="dek mt-3 !text-ui">{p(FOLLOW.roadBody)}</p>
        <ul className="mt-8 grid list-none gap-4 p-0 md:grid-cols-2">
          {road.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="follow-door paper lift group flex h-full flex-col gap-4 rounded-surface p-6 text-[var(--ink)] sm:p-8" data-follow-door={r.href}>
                <span className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]">{r.icon}</span>
                  <span aria-hidden="true" className="mono text-micro tracking-[.18em] text-[var(--faint)]">{r.no}</span>
                </span>
                <span className="kicker">{r.stage}</span>
                <span className="-mt-2 text-title font-medium leading-snug">{r.title}</span>
                <span className="sans text-small leading-relaxed text-[var(--ink-soft)]">{r.body}</span>
                <span className="sans mt-auto inline-flex items-center gap-1.5 pt-2 text-small font-medium text-[var(--accent-ink)]">
                  {p(FOLLOW.open)} <ArrowRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* A quiet way back: changing your mind is allowed. */}
      <section className="mt-16 border-t border-[var(--rule-strong)] pt-8 sm:mt-20" aria-labelledby="unsure-h">
        <h2 id="unsure-h" className="flex items-center gap-2 text-title font-medium leading-snug"><Compass size={18} aria-hidden="true" className="text-[var(--accent-ink)]" /> {p(FOLLOW.unsureTitle)}</h2>
        <p className="mt-3 max-w-[60ch] text-ui leading-relaxed text-[var(--ink-soft)]">{p(FOLLOW.unsureBody)}</p>
        <p className="sans mt-4 flex flex-wrap gap-x-6 gap-y-1 text-small font-medium">
          <Link href={`${OFFER_HREF}#not-yet`} className="inline-flex min-h-11 items-center gap-1.5">{p(FOLLOW.notYet)} <ArrowRight size={14} aria-hidden="true" /></Link>
          <Link href={OFFER_HREF} className="inline-flex min-h-11 items-center gap-1.5">{p(FOLLOW.offer)} <ArrowRight size={14} aria-hidden="true" /></Link>
        </p>
      </section>
    </div>
  );
}
