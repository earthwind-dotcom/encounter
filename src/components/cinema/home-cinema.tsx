import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowRight, MessageCircle } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { lhref, localizeLinks } from '@/lib/lang-url';
import { OFFER_HREF } from '@/lib/routes';
import { withBadges } from '@/lib/content';
import type { Photo } from '@/lib/photos';
import { PHOTOS } from '@/lib/photos';
import { CINEMA, placeName } from '@/lib/cinema-photos';
import type { OutlineModule } from '@/components/lms/types';
import { CinemaMotion } from './cinema-motion';

/**
 * The cinematic home page (concept, 2026-12-20): one scroll is one morning on the Sea of Galilee.
 * Dark before dawn, the sun up over the lake, then daylight to the end. The words are the live home
 * page's own; only the staging is new.
 *
 * Every scene is a plain, readable section first. The staging (tall tracks, sticky stages, motion
 * tied to the scroll) lives in cinema-home.css under `scripting: enabled` and `prefers-reduced-motion:
 * no-preference`, so without JavaScript or with reduced motion the page simply stacks.
 *
 * The motion is CSS scroll-driven animation. What this file gives it is timing: `win(a, b)` puts
 * --a and --b on an item, the stretch of its scene's story (0 to 1) over which it moves.
 */
const W = {
  scroll: { en: 'Scroll for the sunrise', es: 'Desliza para ver el amanecer', pt: 'Role para ver o amanhecer' },
  photo: { en: 'Photo', es: 'Foto', pt: 'Foto' },
  edited: { en: 'two frames, twelve minutes apart, combined and graded', es: 'dos tomas, con doce minutos de diferencia, combinadas y editadas', pt: 'duas fotos, com doze minutos de diferença, combinadas e editadas' },
  sky: {
    en: ['Before dawn', 'First light', 'Sunrise', 'Morning', 'Full day'],
    es: ['Antes del alba', 'Primera luz', 'Amanecer', 'Mañana', 'Pleno día'],
    pt: ['Antes da aurora', 'Primeira luz', 'Nascer do sol', 'Manhã', 'Dia pleno'],
  },
};

/** A wide photo filling a tall phone is drawn about 1.5 screens high across, so 100vw would ask for a soft one. */
const TALL = '(max-aspect-ratio: 3/4) 75vh, max(110vw, 160vh)';

const Credit = ({ p, lang, className = '', note, plate }: { p: Pick<Photo, 'place' | 'credit' | 'license' | 'href'>; lang: Lang; className?: string; note?: string; plate?: string }) => (
  <p className={`cin-credit ${className}`}>
    {plate ? `${plate}, ` : ''}{placeName(p.place, lang)}. {pick(W.photo, lang)}: <a href={p.href} rel="noopener">{p.credit}</a>, {p.license}{note ? ` (${note})` : ''}
  </p>
);

/** The stretch of a scene's story over which an item moves, for the CSS (see cinema-home.css, "the engine"). */
const win = (a: number, b: number) => ({ '--a': +a.toFixed(4), '--b': +b.toFixed(4) }) as React.CSSProperties;

/**
 * A scene's stage. `open`: it arrives inside a rounded wrapper (a window that opens, or round shoulders
 * that square off). `lift`: its last screen is a hand-off, when all of it rises a little under the next
 * scene. On the stacked page the wrappers take no part in the layout (display: contents).
 */
function Stage({ open, lift, className = '', children }: { open?: boolean; lift?: boolean; className?: string; children: React.ReactNode }) {
  const inner = lift ? <div className="cin-lift">{children}</div> : children;
  return <div className={`cin-stage ${className}`.trim()}>{open ? <div className="cin-open"><div className="cin-open-in">{inner}</div></div> : inner}</div>;
}

/** Touch screens: the points of a scene's story where one flick of the thumb comes to rest (0 is its start, 1 its end). */
const Rests = ({ at }: { at: number[] }) => <>{at.map((v) => <i key={v} className="cin-rest" aria-hidden="true" style={{ ['--at' as string]: +v.toFixed(4) }} />)}</>;

/** Each sentence gets its own moment as the sky lightens: [in from, in to, out from, out to]. */
const BEATS = [[0.17, 0.23, 0.35, 0.39], [0.39, 0.44, 0.53, 0.57], [0.57, 0.61, 0.66, 0.69], [0.69, 0.73, 0.78, 0.81], [0.82, 0.88, 2, 3]] as const;
/** The title, then each sentence while it is whole on the screen (spaced as evenly as the beats allow), then the risen sun. */
const HERO_RESTS = [0, 0.27, 0.45, 0.615, 0.775, 1];

export function SunriseHero({ lang, badge, title, body, ctaQ, ctaC, stats }: { lang: Lang; badge: string; title: string; body: string; ctaQ: string; ctaC: string; stats: string }) {
  const sentences = body.split(/(?<=\.)\s+/);
  const tall = (n: string) => <source media="(max-aspect-ratio: 3/4)" srcSet={`/photos/cinema/${n}-tall.webp`} />;
  const src = (n: string) => ({ src: `/photos/cinema/${n}-2560.webp`, srcSet: `/photos/cinema/${n}-1600.webp 1600w, /photos/cinema/${n}-2560.webp 2560w`, sizes: 'max(100vw, 150vh)' });
  return (
    <section className="cin-scene cin-hero" data-scene data-hero data-under aria-labelledby="cin-h1">
      <Stage lift>
        <div className="cin-plate" aria-hidden="true">
          {/* eslint-disable @next/next/no-img-element -- registered layers of one photograph, already sized and compressed */}
          <picture>{tall('arbel-before')}<img className="cin-l" {...src('arbel-before')} alt="" fetchPriority="high" /></picture>
          <img className="cin-burst" src="/photos/cinema/arbel-sun.webp" alt="" />
          <picture>{tall('arbel-risen')}<img className="cin-l cin-risen" {...src('arbel-risen')} alt="" fetchPriority="low" /></picture>
          <div className="cin-night" />
          <div className="cin-stars"><canvas /><canvas className="cin-stars-b" /></div>
          <div className="cin-glow" />
          <div className="cin-bloom" />
          <div className="cin-mist" />
          <canvas className="cin-water" />
          <div className="cin-rocks">
            <picture>{tall('arbel-rocks')}<img className="cin-l" {...src('arbel-rocks')} alt="" /></picture>
            <div className="cin-l cin-rocks-night" />
          </div>
          {/* eslint-enable @next/next/no-img-element */}
        </div>
        <div className="cin-veil" aria-hidden="true" />
        <div className="cin-floor" aria-hidden="true" />
        <div className="cin-sky">
          <div className="cin-title">
            <p className="cin-kicker">{badge}</p>
            <h1 id="cin-h1">
              {title.split(' ').map((w, i) => <span key={i}><span className="cin-w" style={{ ['--i' as string]: i }}>{w}</span> </span>)}
            </h1>
          </div>
          <div className="cin-beats">
            {sentences.map((s, i) => {
              // The words arrive one after another across the first stretch, each taking five words' worth of it; the sentence leaves over the second.
              const [a, b, c, d] = BEATS[i] ?? BEATS[4];
              const words = s.split(' ');
              const at = (k: number) => a + ((b - a) * k) / (words.length + 5);
              return (
                <p key={i} className={i === 0 ? 'cin-beat cin-beat-long' : 'cin-beat'} style={win(c, d)}>
                  {words.map((w, k) => <span key={k}><span className="cin-bw" style={win(at(k), at(k + 5))}>{w}</span> </span>)}
                </p>
              );
            })}
          </div>
        </div>
        <div className="cin-foot">
          <p className="cin-stats">{stats}</p>
          <div className="cin-actions">
            <Link href={lhref(lang, '/questions')} className="btn">{ctaQ} <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link href={lhref(lang, '/course')} className="btn cin-ghost">{ctaC}</Link>
            {/* The scroll cue, in the empty sky above the buttons. A press goes to the first rest (cinema-motion.tsx);
                hidden from the keyboard and screen readers, who have the page itself. */}
            <div className="cin-hint" data-cue aria-hidden="true">
              <i className="cin-cue" />
              <span>{pick(W.scroll, lang)}</span>
              <ArrowDown size={18} />
            </div>
          </div>
        </div>
        <Credit p={CINEMA.arbel} lang={lang} note={pick(W.edited, lang)} className="cin-credit-hero" />
      </Stage>
      <Rests at={HERO_RESTS} />
    </section>
  );
}

export interface Door { href: string; title: string; body: string; cta: string; photo: Photo; position?: string }

export function Doors({ lang, label, doors }: { lang: Lang; label: string; doors: Door[] }) {
  const last = Math.max(1, doors.length - 1);
  // Door j gives way to door j + 1 over the middle of its share of the story; before and after, a door rests.
  const turn = (j: number) => [0.06 + ((j + 0.22) * 0.88) / last, 0.06 + ((j + 0.78) * 0.88) / last] as const;
  // The first door has already arrived (the CSS skips that half of its animation, and the last door's leaving).
  const arrives = (i: number) => (i > 0 ? turn(i - 1) : ([-2, -1] as const));
  // A door's whole stretch: from the start of the turn that brings it to the end of the turn that takes it away.
  const stay = (i: number) => win(turn(i - 1)[0], turn(i)[1]);
  return (
    <section className="cin-scene cin-doors" data-scene data-doors data-under aria-labelledby="cin-ways">
      <Stage open lift>
        <div className="cin-doors-head">
          <h2 id="cin-ways" className="cin-kicker">{label}</h2>
          <div className="cin-dots" aria-hidden="true">{doors.map((d, i) => <i key={d.href} style={win(...arrives(i))} />)}</div>
        </div>
        <div className="cin-rail">
          {doors.map((d, i) => (
            <article key={d.href} className="cin-door" data-door={i} style={stay(i)}>
              <div className="cin-door-media"><Image src={d.photo.src} alt={d.photo.alt} fill sizes={TALL} className="object-cover" style={{ objectPosition: d.position }} /></div>
              <div className="cin-door-in">
                <p className="cin-num" aria-hidden="true">0{i + 1}</p>
                <h3>{d.title}</h3>
                <p>{d.body}</p>
                <Link href={lhref(lang, d.href)} className="btn">{d.cta} <ArrowRight size={16} aria-hidden="true" /></Link>
              </div>
              <Credit p={d.photo} lang={lang} />
            </article>
          ))}
        </div>
      </Stage>
      <Rests at={doors.map((_, i) => (i === 0 ? 0 : i === last ? 1 : 0.06 + (i * 0.88) / last))} />
    </section>
  );
}

export function AnswerScene({ lang, kicker, title, short, evidence, standing, href, cta }: { lang: Lang; kicker: string; title: string; short: string; evidence: string; standing: { label: string; claim: string }[]; href: string; cta: string }) {
  const words = short.split(/\s+/);
  return (
    <section className="cin-scene cin-answer" data-scene data-day aria-labelledby="cin-a">
      <div className="cin-stage shell">
        <div className="cin-answer-q">
          <p className="kicker kicker-accent">{kicker}</p>
          <h2 id="cin-a">{title}</h2>
          <p className="cin-lit">
            {words.map((w, i) => <span key={i} style={win((i + 2.5) / (2.4 * words.length), (i + 5) / (2.4 * words.length))}>{w} </span>)}
          </p>
        </div>
        <div className="cin-answer-e">
          <p className="kicker">{evidence}</p>
          <ul>
            {standing.map((s, i) => (
              <li key={i} className="cin-claim glass-strong" data-in="" style={win(0.44 + i * 0.17, 0.56 + i * 0.17)}>
                <span dangerouslySetInnerHTML={{ __html: localizeLinks(lang, withBadges(`[${s.label}]`, lang)) }} />
                <p>{s.claim}</p>
              </li>
            ))}
          </ul>
          <Link href={lhref(lang, href)} className="btn">{cta} <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
}

export function CourseScene({ lang, kicker, title, body, cta, modules, part }: { lang: Lang; kicker: string; title: string; body: string; cta: string; modules: OutlineModule[]; part: string }) {
  const all = modules.flatMap((m) => m.lessons);
  /** Where in the story the sun is over a point x (0 to 1) of its path: it crosses between 6% and 92%. */
  const sun = (x: number) => 0.06 + 0.86 * x;
  // Rests: the heading, the block once it has settled (a phone shows one part at a time), the middle of each later part, the end.
  const mids = modules.slice(1, -1).map((m) => sun((all.indexOf(m.lessons[0]) + m.lessons.length / 2) / all.length)).filter((p) => p > 0.3);
  return (
    <section className="cin-scene cin-course" data-scene data-enter data-under aria-labelledby="cin-c">
      <Stage open lift>
        <div className="cin-fill cin-boat"><Image src={CINEMA.boat.src} alt={CINEMA.boat.alt} fill sizes={TALL} className="object-cover" /></div>
        <div className="cin-fill cin-course-shade" aria-hidden="true" />
        <div className="cin-course-in shell">
          <div className="cin-course-head">
            <div>
              <p className="cin-kicker">{kicker}</p>
              <h2 id="cin-c">{title}</h2>
            </div>
            <div>
              <p>{body}</p>
              <Link href={lhref(lang, '/course')} className="btn">{cta} <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>
          </div>
          <div className="cin-path" aria-hidden="true">
            <svg viewBox="0 0 1000 200" preserveAspectRatio="none"><path className="cin-path-bg" d="M0 200 Q500 0 1000 0" /></svg>
            <div className="cin-path-lit"><svg viewBox="0 0 1000 200" preserveAspectRatio="none"><path d="M0 200 Q500 0 1000 0" /></svg></div>
            {all.map((l, i) => { const x = (i + 0.5) / all.length; return <i key={l.id} style={{ left: `${x * 100}%`, top: `${(1 - x) ** 2 * 100}%`, ...win(sun(x), sun(x + 1 / 60)) }} />; })}
            <span className="cin-sun-x"><span className="cin-sun-y"><b /></span></span>
          </div>
          <ol className="cin-parts">
            {modules.map((m) => {
              const from = all.indexOf(m.lessons[0]) / all.length; const to = from + m.lessons.length / all.length;
              return (
                <li key={m.id} className="cin-part" data-range={`${from.toFixed(3)},${to.toFixed(3)}`} style={{ flexGrow: m.lessons.length + 3 }}>
                  <p className="cin-kicker">{part} {m.badge}</p>
                  <h3>{m.title}</h3>
                  <ol>
                    {m.lessons.map((l) => <li key={l.id} data-at={((all.indexOf(l) + 0.5) / all.length).toFixed(3)}><Link href={lhref(lang, l.href)}><span>{String(l.n).padStart(2, '0')}</span> {l.title}</Link></li>)}
                  </ol>
                </li>
              );
            })}
          </ol>
        </div>
        <Credit p={CINEMA.boat} lang={lang} />
      </Stage>
      <Rests at={[0, 0.21, ...mids, 1]} />
    </section>
  );
}

export function CodexScene({ lang, kicker, title, body, cta, cta2, steps }: { lang: Lang; kicker: string; title: string; body: string; cta: string; cta2: string; steps: { id: string; name: string; q: string; icon: React.ReactNode }[] }) {
  const p = PHOTOS.hero!;
  return (
    <section className="cin-scene cin-codex" data-scene data-under aria-labelledby="cin-r">
      <Stage open lift>
        <div className="cin-codex-frame"><div className="cin-codex-frame-in"><Image src={p.src} alt={p.alt} fill sizes={TALL} className="object-cover" /><div className="cin-codex-shade" aria-hidden="true" /><div className="cin-lamp" aria-hidden="true" /></div></div>
        <div className="cin-codex-in shell">
          <div className="cin-codex-head">
            <p className="cin-kicker" data-in="" style={win(0.12, 0.24)}>{kicker}</p>
            <h2 id="cin-r" data-in="" style={win(0.16, 0.3)}>{title}</h2>
            <p data-in="" style={win(0.26, 0.38)}>{body}</p>
            <div className="cin-actions" data-in="" style={win(0.32, 0.44)}>
              <Link href={lhref(lang, '/study')} className="btn">{cta} <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link href={lhref(lang, '/about/method')} className="btn cin-ghost">{cta2}</Link>
            </div>
          </div>
          <ol className="cin-steps">
            {steps.map((s, i) => (
              <li key={s.id} data-in="" style={win(0.46 + i * 0.1, 0.58 + i * 0.1)}>
                <span className="cin-step-top">{s.icon}<span aria-hidden="true">0{i + 1}</span></span>
                <strong>{s.name}</strong>
                <span>{s.q}</span>
              </li>
            ))}
          </ol>
        </div>
        <Credit p={p} lang={lang} plate={p.plate?.object[lang]} />
      </Stage>
      <Rests at={[0, 0.44, 1]} />
    </section>
  );
}

export function FullDay({ lang, kicker, body, cta, talk }: { lang: Lang; kicker: string; body: string; cta: string; talk: string }) {
  return (
    <section className="cin-scene cin-day" data-scene data-day data-enter aria-labelledby="cin-i">
      <Stage open>
        {/* eslint-disable-next-line @next/next/no-img-element -- a panorama panned by scroll; two fixed sizes */}
        <img className="cin-pano" src="/photos/cinema/beatitudes-3840.webp" srcSet="/photos/cinema/beatitudes-2600.webp 2600w, /photos/cinema/beatitudes-3840.webp 3840w" sizes="308vh" loading="lazy" alt="The whole Sea of Galilee in full daylight from the Mount of Beatitudes, with fields and purple bougainvillea in front" />
        <div className="cin-invite glass-strong">
          <h2 id="cin-i" className="kicker kicker-accent">{kicker}</h2>
          <p>{body}</p>
          <div className="cin-actions">
            <Link href={lhref(lang, OFFER_HREF)} className="btn">{cta}</Link>
            <Link href={lhref(lang, '/talk')} className="btn btn-ghost"><MessageCircle size={16} aria-hidden="true" /> {talk}</Link>
          </div>
        </div>
        <Credit p={CINEMA.day} lang={lang} />
      </Stage>
      <Rests at={[0, 0.5, 1]} />
    </section>
  );
}

/** The whole page: the scenes, the small sun in the corner, and the motion. */
export function CinemaHome({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <div className="cin-home">
      {children}
      <div className="cin-hud" aria-hidden="true">
        <span className="cin-arc"><svg viewBox="0 0 64 24"><path d="M2 22 Q32 2 62 2" /></svg><span className="cin-arc-x"><b /></span></span>
        {W.sky[lang].map((s, i) => <em key={s} data-sky={i}>{s}</em>)}
      </div>
      <CinemaMotion />
    </div>
  );
}
