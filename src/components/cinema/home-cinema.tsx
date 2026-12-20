import Image from 'next/image';
import Link from 'next/link';
import { ArrowDown, ArrowRight, MessageCircle } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { lhref, localizeLinks } from '@/lib/lang-url';
import { OFFER_HREF } from '@/lib/routes';
import { withBadges } from '@/lib/content';
import type { Photo } from '@/lib/photos';
import { PHOTOS } from '@/lib/photos';
import { CINEMA } from '@/lib/cinema-photos';
import type { OutlineModule } from '@/components/lms/types';
import { CinemaMotion } from './cinema-motion';

/**
 * The cinematic home page (concept, 2026-12-20): one scroll is one morning on the Sea of Galilee.
 * Dark before dawn, the sun up over the lake, then daylight to the end. The words are the live home
 * page's own; only the staging is new.
 *
 * Every scene is a plain, readable section first. The staging (tall tracks, sticky stages, scrubbed
 * values) lives in cinema-home.css under `scripting: enabled` and `prefers-reduced-motion:
 * no-preference`, so without JavaScript or with reduced motion the page simply stacks.
 * CinemaMotion writes --p (a scene's progress), --o / --q (an item's way in and out).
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

const Credit = ({ p, lang, className = '', note }: { p: Pick<Photo, 'place' | 'credit' | 'license' | 'href'>; lang: Lang; className?: string; note?: string }) => (
  <p className={`cin-credit ${className}`}>
    {p.place}. {pick(W.photo, lang)}: <a href={p.href} rel="noopener">{p.credit}</a>, {p.license}{note ? ` (${note})` : ''}
  </p>
);

/** Each sentence gets its own moment as the sky lightens: [in from, in to, out from, out to]. */
const BEATS = [[0.17, 0.23, 0.35, 0.39], [0.39, 0.44, 0.53, 0.57], [0.57, 0.61, 0.66, 0.69], [0.69, 0.73, 0.78, 0.81], [0.82, 0.88, 2, 3]] as const;

export function SunriseHero({ lang, badge, title, body, ctaQ, ctaC, stats }: { lang: Lang; badge: string; title: string; body: string; ctaQ: string; ctaC: string; stats: string }) {
  const sentences = body.split(/(?<=\.)\s+/);
  const tall = (n: string) => <source media="(max-aspect-ratio: 3/4)" srcSet={`/photos/cinema/${n}-tall.webp`} />;
  const src = (n: string) => ({ src: `/photos/cinema/${n}-2560.webp`, srcSet: `/photos/cinema/${n}-1600.webp 1600w, /photos/cinema/${n}-2560.webp 2560w`, sizes: 'max(100vw, 150vh)' });
  return (
    <section className="cin-scene cin-hero" data-scene data-hero data-under aria-labelledby="cin-h1">
      <div className="cin-stage">
        <div className="cin-plate" aria-hidden="true">
          {/* eslint-disable @next/next/no-img-element -- registered layers of one photograph, already sized and compressed */}
          <picture>{tall('arbel-before')}<img className="cin-l" {...src('arbel-before')} alt="" fetchPriority="high" /></picture>
          <img className="cin-burst" src="/photos/cinema/arbel-sun.webp" alt="" />
          <picture>{tall('arbel-risen')}<img className="cin-l cin-risen" {...src('arbel-risen')} alt="" fetchPriority="low" /></picture>
          <div className="cin-night" />
          <canvas className="cin-stars" />
          <canvas className="cin-stars cin-stars-b" />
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
            {sentences.map((s, i) => <p key={i} className={i === 0 ? 'cin-beat cin-beat-long' : 'cin-beat'} data-win={(BEATS[i] ?? BEATS[4]).join(',')} style={{ ['--n' as string]: s.split(' ').length }}>{s.split(' ').map((w, k) => <span key={k}><span className="cin-bw" style={{ ['--i' as string]: k }}>{w}</span> </span>)}</p>)}
          </div>
        </div>
        <div className="cin-foot">
          <p className="cin-stats">{stats}</p>
          <div className="cin-actions">
            <Link href={lhref(lang, '/questions')} className="btn">{ctaQ} <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link href={lhref(lang, '/course')} className="btn cin-ghost">{ctaC}</Link>
          </div>
          <p className="cin-hint" aria-hidden="true"><ArrowDown size={14} /> {pick(W.scroll, lang)}</p>
        </div>
        <Credit p={CINEMA.arbel} lang={lang} note={pick(W.edited, lang)} className="cin-credit-hero" />
      </div>
    </section>
  );
}

export interface Door { href: string; title: string; body: string; cta: string; photo: Photo; position?: string }

export function Doors({ lang, label, doors }: { lang: Lang; label: string; doors: Door[] }) {
  return (
    <section className="cin-scene cin-doors" data-scene data-doors data-under aria-labelledby="cin-ways" style={{ ['--n' as string]: doors.length }}>
      <div className="cin-stage">
        <div className="cin-doors-head">
          <h2 id="cin-ways" className="cin-kicker">{label}</h2>
          <div className="cin-dots" aria-hidden="true">{doors.map((d) => <i key={d.href} />)}</div>
        </div>
        <div className="cin-rail">
          {doors.map((d, i) => (
            <article key={d.href} className="cin-door" data-door={i}>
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
      </div>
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
          <p className="cin-lit" style={{ ['--n' as string]: words.length }}>
            {words.map((w, i) => <span key={i} style={{ ['--i' as string]: i }}>{w} </span>)}
          </p>
        </div>
        <div className="cin-answer-e">
          <p className="kicker">{evidence}</p>
          <ul>
            {standing.map((s, i) => (
              <li key={i} className="cin-claim glass-strong" data-in={`${0.44 + i * 0.17},${0.56 + i * 0.17}`}>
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
  return (
    <section className="cin-scene cin-course" data-scene data-enter data-under aria-labelledby="cin-c">
      <div className="cin-stage">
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
            {all.map((l, i) => { const x = (i + 0.5) / all.length; return <i key={l.id} style={{ left: `${x * 100}%`, top: `${(1 - x) ** 2 * 100}%`, ['--x' as string]: x }} />; })}
            <b />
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
      </div>
    </section>
  );
}

export function CodexScene({ lang, kicker, title, body, cta, cta2, steps }: { lang: Lang; kicker: string; title: string; body: string; cta: string; cta2: string; steps: { id: string; name: string; q: string; icon: React.ReactNode }[] }) {
  const p = PHOTOS.hero!;
  return (
    <section className="cin-scene cin-codex" data-scene data-under aria-labelledby="cin-r">
      <div className="cin-stage">
        <div className="cin-codex-frame"><Image src={p.src} alt={p.alt} fill sizes={TALL} className="object-cover" /><div className="cin-codex-shade" aria-hidden="true" /><div className="cin-lamp" aria-hidden="true" /></div>
        <div className="cin-codex-in shell">
          <div className="cin-codex-head">
            <p className="cin-kicker" data-in="0.12,0.24">{kicker}</p>
            <h2 id="cin-r" data-in="0.16,0.3">{title}</h2>
            <p data-in="0.26,0.38">{body}</p>
            <div className="cin-actions" data-in="0.32,0.44">
              <Link href={lhref(lang, '/study')} className="btn">{cta} <ArrowRight size={16} aria-hidden="true" /></Link>
              <Link href={lhref(lang, '/about/method')} className="btn cin-ghost">{cta2}</Link>
            </div>
          </div>
          <ol className="cin-steps">
            {steps.map((s, i) => (
              <li key={s.id} data-in={`${(0.46 + i * 0.1).toFixed(2)},${(0.58 + i * 0.1).toFixed(2)}`}>
                <span className="cin-step-top">{s.icon}<span aria-hidden="true">0{i + 1}</span></span>
                <strong>{s.name}</strong>
                <span>{s.q}</span>
              </li>
            ))}
          </ol>
        </div>
        <Credit p={{ ...p, place: p.plate ? `${p.plate.object[lang]}, ${p.place}` : p.place }} lang={lang} />
      </div>
    </section>
  );
}

export function FullDay({ lang, kicker, body, cta, talk }: { lang: Lang; kicker: string; body: string; cta: string; talk: string }) {
  return (
    <section className="cin-scene cin-day" data-scene data-day data-enter aria-labelledby="cin-i">
      <div className="cin-stage">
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
      </div>
    </section>
  );
}

/** The whole page: the scenes, the small sun in the corner, and the motion. */
export function CinemaHome({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <div className="cin-home">
      {children}
      <div className="cin-hud" aria-hidden="true">
        <span className="cin-arc"><svg viewBox="0 0 64 24"><path d="M2 22 Q32 2 62 2" /></svg><b /></span>
        {W.sky[lang].map((s, i) => <em key={s} data-sky={i}>{s}</em>)}
      </div>
      <CinemaMotion />
    </div>
  );
}
