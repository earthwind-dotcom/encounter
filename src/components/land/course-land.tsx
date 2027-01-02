import Link from 'next/link';
import { ArrowRight, Check, Flag } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';
import { OpenStop, partCount, Stop, type PathPart } from '@/components/path/course-path';
import { Land } from './land';
import { SceneCredit, Slab, Strand } from './parts';
import type { SceneName } from './scenes';

const L = {
  part: { en: 'Part', es: 'Parte', pt: 'Parte' },
  begin: { en: 'Begin', es: 'Empieza', pt: 'Comece' },
  continue: { en: 'Continue', es: 'Continúa', pt: 'Continue' },
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  sessions: { en: 'sessions', es: 'sesiones', pt: 'sessões' },
  finishKicker: { en: 'The end of the path', es: 'El final del camino', pt: 'O fim do caminho' },
  finished: { en: 'You walked the whole path', es: 'Recorriste todo el camino', pt: 'Você percorreu todo o caminho' },
} satisfies Record<string, Record<Lang, string>>;

/** Each part stands in a place from its own story: a synagogue where the texts were read, the hillside, the city, a boat at sunrise. */
const PLACE: Record<string, SceneName> = { A: 'synagogue', B: 'hillside', C: 'walls', D: 'boat' };

/**
 * The course cover: the four sentences of the title are its four parts, and each part is a place you walk into. The sessions
 * are the same stops as on any course path (course-path.tsx), set in glass.
 */
export function CourseLand({ lang, kicker, title, dek, dekShort, parts, member, done, total, progressLabel, facts, label, finish, children }: {
  lang: Lang; kicker: string; title: string; dek: string; dekShort: string; parts: PathPart[]; member: boolean; done: number; total: number;
  progressLabel: string; facts: string[]; label: string; finish: { href: string; title: string; body: string }; children: React.ReactNode;
}) {
  const all = parts.flatMap((p) => p.stops);
  const started = all.some((s) => s.state === 'done');
  const here = all.find((s) => s.state === 'here');
  const firstLocked = member ? undefined : all.find((s) => s.locked)?.n;
  const allDone = member && done === total;
  const lines = title.split(/(?<=\.)\s+/);
  return (
    <Land scenes={['lake', ...parts.map((p) => PLACE[p.id])]} className="ld-course">
      <header data-scene="lake" className="ld-on ld-cover shell">
        <p className="kicker">{kicker}</p>
        <div className="ld-lines" style={{ ['--n' as string]: parts.length }}>
        <h1>
          {lines.map((line, i) => {
            const p = parts[i];
            const state = !p || !member ? 'open' : p.stops.every((s) => s.state === 'done') ? 'done' : p.stops.some((s) => s.state === 'here') ? 'here' : 'ahead';
            return (
              <span key={line} data-state={state} style={{ ['--i' as string]: i }}>
                {line}
                {state === 'done' && <Check aria-hidden="true" strokeWidth={2} />}{' '}
              </span>
            );
          })}
        </h1>
        {/* Each sentence with its sessions, the whole course on one screen. The same sessions are listed by name further down. */}
        {parts.map((p, i) => (
          <Strand key={p.id} className="ld-beads" style={{ ['--i' as string]: i }}>
            {p.stops.map((s) => (
              <Link
                key={s.n} href={lhref(lang, s.href)} prefetch={false} data-drop="" data-r="40" data-state={member ? s.state : 'open'} data-signal={member && s.state === 'done' ? 0.84 : s.state === 'here' ? 1 : 0}
                className="drop" data-name={s.title} aria-label={`${pick(L.session, lang)} ${s.n}: ${s.title}`}
              >
                <span aria-hidden="true">{s.n}</span>
              </Link>
            ))}
          </Strand>
        ))}
        </div>
        <div className="ld-cover-foot">
          <p className="ld-dek"><span className="sm:hidden">{dekShort}</span><span className="max-sm:hidden">{dek}</span></p>
          <div className="ld-go">
            {here && (
              <Link href={lhref(lang, here.href)} className="btn !px-7 !py-3.5">
                {member && started ? pick(L.continue, lang) : pick(L.begin, lang)}<span className="sr-only">: {pick(L.session, lang)} {here.n}, {here.title}</span> <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}
            {allDone && (
              <Link href={lhref(lang, finish.href)} className="btn !px-7 !py-3.5">{finish.title} <ArrowRight size={16} aria-hidden="true" /></Link>
            )}
            <p className="sans">
              {member && <b>{progressLabel}</b>}
              {facts.join(' · ')}
            </p>
          </div>
        </div>
        <SceneCredit scene="lake" lang={lang} />
      </header>

      <nav aria-label={label} className="course-path">
        <ol className="m-0 list-none p-0">
          {parts.map((part, pi) => {
            const doneN = part.stops.filter((s) => s.state === 'done').length;
            return (
              <li key={part.id} data-scene={PLACE[part.id]} data-part={part.id} className={`path-part ld-part shell ${pi % 2 ? 'is-flipped' : ''}`}>
                <div className="ld-on ld-part-head">
                  <p className="sans">{pick(L.part, lang)} {part.badge} · <span className="path-count">{member ? partCount(doneN, part.stops.length, lang) : `${part.stops.length} ${pick(L.sessions, lang)}`}</span></p>
                  <h2 id={`part-${part.id}`}>{part.title}</h2>
                  <p className="ld-ask">{part.question}</p>
                  <SceneCredit scene={PLACE[part.id]} lang={lang} />
                </div>
                <Strand className="ld-stops">
                  <ol aria-labelledby={`part-${part.id}`}>
                    {part.stops.map((s) =>
                      s.state === 'here' ? (
                        <OpenStop key={s.n} stop={s} kind="course" member={member} started={started} lang={lang} drop={{ 'data-drop': '', 'data-r': 30, 'data-signal': 0.14 }} />
                      ) : (
                        <Stop key={s.n} stop={s} kind="course" member={member} lang={lang} quiet={s.n !== firstLocked} drop={{ 'data-drop': '', 'data-r': 28, 'data-steady': member && s.state === 'done' ? -0.12 : 0 }} />
                      ),
                    )}
                  </ol>
                </Strand>
              </li>
            );
          })}
          <li className="path-finish shell">
            <Slab className="ld-finish">
              <Link href={lhref(lang, finish.href)} className={`path-finish-card group ${allDone ? 'is-ready' : ''}`}>
                <Flag size={22} aria-hidden="true" className="text-[var(--accent)]" />
                <span>
                  <span className="kicker kicker-accent block">{allDone ? pick(L.finished, lang) : pick(L.finishKicker, lang)}</span>
                  <span className="mt-1.5 block text-heading font-medium leading-tight">{finish.title}</span>
                  <span className="sans mt-1.5 block text-ui leading-snug text-[var(--ink-soft)]">{finish.body}</span>
                </span>
                <ArrowRight size={20} aria-hidden="true" className="shrink-0 text-[var(--accent)] transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Slab>
          </li>
        </ol>
      </nav>
      <div className="ld-more shell">
        <Slab>{children}</Slab>
      </div>
    </Land>
  );
}
