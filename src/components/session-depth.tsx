import Link from 'next/link';
import { BookMarked, Lock, LogIn, NotebookPen, Sprout, Undo2 } from 'lucide-react';
import { CONF_PREFIX, CONFIDENCE, pick, type Lang } from '@/lib/i18n';
import { DEPTH } from '@/lib/depth-copy';
import { autosaveLabels } from '@/lib/autosave-copy';
import type { Lookback } from '@/lib/depth';
import type { CheckClaim } from '@/lib/lesson-blocks';
import { ReflectionField } from './reflection-field';
import { ConfidenceCheck, type ConfidenceCheckLabels } from './lms/confidence-check';
import { lhref, localizeLinks } from '@/lib/lang-url';

/**
 * The solo learner's depth blocks on a session page (critic panel F45, F98-F101), placed where the
 * session's Markdown puts them (src/lib/lesson-blocks.ts). Server components, except the check.
 */

export function checkLabels(lang: Lang): ConfidenceCheckLabels {
  const c = (k: keyof typeof DEPTH) => pick(DEPTH[k], lang);
  return {
    kicker: c('checkKicker'),
    title: c('checkTitle'),
    intro: c('checkIntro'),
    yourGuess: c('yourGuess'),
    claim: c('claim'),
    same: c('same'),
    differs: c('differs'),
    why: c('why'),
    again: c('again'),
    labelsHelp: c('labelsHelp'),
    confPrefix: CONF_PREFIX[lang],
    names: {
      consensus: pick(CONFIDENCE.consensus, lang),
      'strong majority': pick(CONFIDENCE['strong majority'], lang),
      debated: pick(CONFIDENCE.debated, lang),
      'our read': pick(CONFIDENCE['our read'], lang),
      rejected: pick(CONFIDENCE.rejected, lang),
    },
    meanings: {
      consensus: c('meanConsensus'),
      'strong majority': c('meanMajority'),
      debated: c('meanDebated'),
      'our read': c('meanOurs'),
      rejected: c('meanRejected'),
    },
  };
}

export function SessionCheck({ id, claims, lang, textLang }: { id: string; claims: CheckClaim[]; lang: Lang; textLang: Lang }) {
  return <ConfidenceCheck id={id} claims={claims} labels={checkLabels(lang)} textLang={textLang !== lang ? textLang : undefined} />;
}

/** One reflection prompt, saved privately as the member types (the same autosave as the notes). */
export function SessionReflect({
  id,
  itemKey,
  prompt,
  hint,
  userId,
  initial,
  lang,
  textLang,
  returnTo,
}: {
  id: string;
  itemKey: string;
  prompt: string;
  hint: string;
  userId: number | null;
  initial: string;
  lang: Lang;
  textLang: Lang;
  returnTo: string;
}) {
  const plain = (html: string) => html.replace(/<[^>]+>/g, '');
  return (
    <section id={id} className="depth-card reflect-card notebook-sheet scroll-mt-36" aria-label={pick(DEPTH.reflectKicker, lang)} data-reflect-card="">
      <p className="kicker kicker-accent mb-3 flex items-center gap-2"><NotebookPen size={14} aria-hidden="true" /> {pick(DEPTH.reflectKicker, lang)}</p>
      {userId !== null ? (
        <div lang={textLang !== lang ? textLang : undefined}>
          <ReflectionField
            itemKey={itemKey}
            userId={userId}
            initial={initial}
            label={plain(prompt)}
            hint={hint ? plain(hint) : undefined}
            placeholder={pick(DEPTH.reflectPlaceholder, lang)}
            privacy={pick(DEPTH.reflectPrivate, lang)}
            autosave={autosaveLabels(lang)}
            rows={3}
          />
        </div>
      ) : (
        <>
          <p className="text-title font-medium italic leading-snug" lang={textLang !== lang ? textLang : undefined} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, prompt) }} />
          <p className="sans mt-2 max-w-[60ch] text-small leading-relaxed text-[var(--ink-soft)]">{pick(DEPTH.reflectSignIn, lang)}</p>
          <Link href={lhref(lang, `/signup?next=${encodeURIComponent(`${returnTo}#${id}`)}`)} className="btn btn-ghost btn-sm mt-4"><LogIn size={14} aria-hidden="true" /> {pick(DEPTH.reflectSignInCta, lang)}</Link>
        </>
      )}
    </section>
  );
}

/** "Go deeper": one reading from the session's own Sources, with what to look for (F45, F98). */
export function GoDeeper({ id, cite, html, lang, textLang }: { id: string; cite: string; html: string; lang: Lang; textLang: Lang }) {
  return (
    <aside id={id} className="depth-card deeper-card scroll-mt-36" aria-labelledby={`${id}-h`} data-deeper="">
      <div className="deeper-spine" aria-hidden="true"><BookMarked size={18} /></div>
      <div className="min-w-0">
        <p className="kicker kicker-accent">{pick(DEPTH.deeperKicker, lang)}</p>
        <h3 id={`${id}-h`} className="deeper-cite" lang={textLang !== lang ? textLang : undefined} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, cite) }} />
        <p className="sans deeper-look">{pick(DEPTH.deeperLook, lang)}</p>
        <div className="deeper-body" lang={textLang !== lang ? textLang : undefined} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, html) }} />
        <p className="sans deeper-note">{pick(DEPTH.deeperNote, lang)}</p>
      </div>
    </aside>
  );
}

const days = (n: number, lang: Lang) => (n === 1 ? pick(DEPTH.dayOne, lang) : pick(DEPTH.dayMany, lang).replace('{n}', String(n)));

/** "Looking back" at the end of a part (F100): a short recap, then the member's own words and practices. */
export function LookingBack({ part, partTitle, html, data, signedIn, lang, textLang }: { part: string; partTitle: string; html: string; data: Lookback | null; signedIn: boolean; lang: Lang; textLang: Lang }) {
  const other = textLang !== lang ? textLang : undefined;
  return (
    <section id="lookback" className="depth-card lookback-card scroll-mt-36" aria-labelledby="lookback-h" data-lookback={part}>
      <div aria-hidden="true" className="lookback-glow" />
      <p className="kicker kicker-accent relative flex items-center gap-2"><Undo2 size={14} aria-hidden="true" /> {pick(DEPTH.lookKicker, lang)}</p>
      <h3 id="lookback-h" className="depth-title relative">{pick(DEPTH.lookTitle, lang).replace('{part}', `${part}`)}<span className="lookback-part"> · {partTitle}</span></h3>
      <div className="lookback-body relative" lang={other} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, html) }} />

      <div className="relative mt-6 grid gap-6 border-t border-[var(--rule)] pt-5">
        <div className="min-w-0">
          <p className="kicker flex items-center gap-2"><NotebookPen size={13} aria-hidden="true" /> {pick(DEPTH.lookYours, lang)}</p>
          {!signedIn ? (
            <p className="sans mt-2 text-small leading-relaxed text-[var(--ink-soft)]">{pick(DEPTH.lookSignedOut, lang)}</p>
          ) : data && data.reflections.length ? (
            <ul className="lookback-notes">
              {data.reflections.map((r, i) => (
                <li key={i}>
                  <p className="sans m-0 text-micro text-[var(--faint)]">
                    <Link href={lhref(lang, `/course/${r.n}`)} className="font-medium">{pick(DEPTH.session, lang)} {r.n}</Link>
                    <span aria-hidden="true"> · </span>
                    <span lang={other} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, r.prompt) }} />
                  </p>
                  <blockquote className="lookback-quote">{r.body}</blockquote>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sans mt-2 text-small leading-relaxed text-[var(--ink-soft)]">{pick(DEPTH.lookYoursEmpty, lang)}</p>
          )}
          {signedIn && data && data.reflections.length > 0 && (
            <p className="sans mt-3 flex items-center gap-1.5 text-micro text-[var(--faint)]"><Lock size={12} aria-hidden="true" /> {pick(DEPTH.lookPrivate, lang)}</p>
          )}
        </div>
        {signedIn && data && data.practices.length > 0 && (
          <div className="min-w-0">
            <p className="kicker flex items-center gap-2 !text-[var(--ok)]"><Sprout size={13} aria-hidden="true" /> {pick(DEPTH.lookPractices, lang)}</p>
            <ul className="lookback-practices">
              {data.practices.map((p) => (
                <li key={p.n} data-tried={p.days > 0 ? '' : undefined}>
                  <span className="mono lookback-n">{String(p.n).padStart(2, '0')}</span>
                  <span className="min-w-0 flex-1 text-small leading-snug" lang={other}>{p.practice}</span>
                  <span className={`sans shrink-0 text-micro ${p.days ? 'font-medium text-[var(--ok)]' : 'text-[var(--faint)]'}`}>{p.days ? days(p.days, lang) : pick(DEPTH.lookNotTried, lang)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
