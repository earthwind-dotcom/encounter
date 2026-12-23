'use client';

import { useEffect, useRef, useState } from 'react';
import { getImageProps } from 'next/image';
import { Gauge, Play, RotateCw } from 'lucide-react';
import { UPRIGHT_PHONE, nextRate, pickShape, position, resumeAt, resumeStorageKey, type FilmShape } from './film-shape';

export interface LessonFilmLabels {
  /** The word for what this is, beside its length: "Video". */
  kicker: string;
  /** The play button: "Play the video". */
  play: string;
  /** "min", after the length. */
  min: string;
  speed: string;
  resumed: string;
  captions: string;
  /** When the file does not arrive, and the button beside it. */
  failed: string;
  retry: string;
}

const POSTER_SIZES = '(min-width: 1024px) 52rem, 100vw';

/** Safari on a phone says so itself when its own full-screen player has the film. */
type PhoneVideo = HTMLVideoElement & { webkitDisplayingFullscreen?: boolean };

/**
 * A lesson's film, in the site's own player.
 *
 * Before play the page shows the film's poster, or the lesson's title on a plain field, with the
 * play button in a bar under it, so nothing sits on the poster's art. Nothing is asked of the
 * film's host until the reader presses play (the privacy page says so; scripts/check-video.mts
 * watches it in a browser).
 *
 * A film may have a tall cut of the same length. A phone held upright plays it, in a tall frame;
 * every other screen plays the wide one. Turn the phone and the other cut takes over at the same
 * moment. After play: the browser's own controls (keyboard, captions, full screen, AirPlay), the
 * place you stopped, and a speed button.
 */
export function LessonFilm({
  src,
  tall,
  poster,
  tallPoster,
  captions,
  captionsLang = 'en',
  title,
  minutes,
  labels,
  onMostlyDone,
}: {
  /** The wide (16:9) cut. */
  src: string;
  /** The tall (9:16) cut, the same length as the wide one. */
  tall?: string;
  /** A 16:9 picture on this site. */
  poster?: string;
  /** A 9:16 picture on this site, for the tall cut. */
  tallPoster?: string;
  /** WebVTT captions on this site. One file serves both cuts. */
  captions?: string;
  captionsLang?: string;
  title: string;
  minutes?: number;
  labels: LessonFilmLabels;
  onMostlyDone?: () => void;
}) {
  const ref = useRef<PhoneVideo>(null);
  const figure = useRef<HTMLElement>(null);
  /** The cut that is loaded; null until the reader presses play. The file's address is set by hand, never by React, so a re-render cannot restart the film. */
  const [shape, setShape] = useState<FilmShape | null>(null);
  const [rate, setRate] = useState(1);
  const [resumed, setResumed] = useState(false);
  const [failed, setFailed] = useState(false);
  /** While one cut hands over to the other: where the film was, and whether it was running. */
  const carry = useRef<{ at: number; playing: boolean } | null>(null);
  const saved = useRef(0);
  const mostly = useRef(false);
  const started = shape !== null;
  const key = resumeStorageKey(src);

  const play = (v: HTMLVideoElement) => void v.play().catch(() => {}); // refused: the controls are there to press

  const start = () => {
    const v = ref.current;
    if (!v) return;
    const first = pickShape(Boolean(tall), window.matchMedia(UPRIGHT_PHONE).matches);
    v.src = first === 'tall' && tall ? tall : src;
    play(v); // inside the press itself, which is what a phone asks before it plays sound
    setFailed(false);
    setShape(first);
    // The whole frame, clear of the site's bar (the figure's scroll margin), if part of it is off screen.
    figure.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  // The button the reader pressed is gone once the film is in: keep the keyboard on the film.
  useEffect(() => {
    if (started) ref.current?.focus({ preventScroll: true });
  }, [started]);

  // Turn the phone, and the other cut takes over at the same moment.
  useEffect(() => {
    const v = ref.current;
    if (!shape || !tall || !v) return;
    const upright = window.matchMedia(UPRIGHT_PHONE);
    const sync = () => {
      const next = pickShape(true, upright.matches);
      if (next === shape) return;
      // Full screen is the device's own player: change cuts once the reader is back on the page.
      if (document.fullscreenElement || v.webkitDisplayingFullscreen) return;
      const playing = !v.paused && !v.ended;
      carry.current = { at: v.currentTime, playing };
      v.src = next === 'tall' ? tall : src;
      if (playing) play(v);
      setShape(next);
    };
    upright.addEventListener('change', sync);
    document.addEventListener('fullscreenchange', sync);
    v.addEventListener('webkitendfullscreen', sync);
    return () => {
      upright.removeEventListener('change', sync);
      document.removeEventListener('fullscreenchange', sync);
      v.removeEventListener('webkitendfullscreen', sync);
    };
  }, [shape, tall, src]);

  const onLoadedMetadata = () => {
    const v = ref.current;
    if (!v) return;
    const handed = carry.current;
    carry.current = null;
    if (handed) {
      v.currentTime = Math.min(handed.at, Math.max(0, v.duration - 0.25));
      return;
    }
    const at = resumeAt(position.read(key), v.duration);
    if (at !== null) {
      v.currentTime = at;
      setResumed(true);
    }
  };

  const onTimeUpdate = () => {
    const v = ref.current;
    if (!v || carry.current) return; // mid-handover the clock reads zero: not a place to remember
    if (Math.abs(v.currentTime - saved.current) > 4) {
      saved.current = v.currentTime;
      position.write(key, v.currentTime);
    }
    if (!mostly.current && v.duration && v.currentTime / v.duration > 0.9) {
      mostly.current = true;
      onMostlyDone?.();
    }
  };

  const cycle = () => {
    const next = nextRate(rate);
    setRate(next);
    const v = ref.current;
    if (v) v.defaultPlaybackRate = v.playbackRate = next; // the default too: a new cut starts at the default
  };

  const retry = () => {
    const v = ref.current;
    if (!v) return;
    setFailed(false);
    v.load();
    play(v);
  };

  const meta = minutes ? `${labels.kicker} · ${minutes} ${labels.min}` : labels.kicker;

  return (
    <figure ref={figure} className="paper no-print scroll-mb-4 scroll-mt-32 overflow-hidden !rounded-surface" data-lesson-film="" data-shape={shape ?? undefined} data-has-tall={tall ? '' : undefined}>
      {/*
        The frame is wide, except on a phone held upright when the film has a tall cut. CSS decides, so
        the page never jumps. It is never taller than the screen has room for, under the site's bar: a
        short screen (a phone on its side, a small phone held upright) gets a narrower frame on a dark field.
      */}
      <div className="flex justify-center bg-[#14111c]">
        <div
          className={`relative aspect-video w-full max-w-[max(16rem,calc((100svh-6rem)*16/9))] ${tall ? 'portrait:max-sm:aspect-[9/16] portrait:max-sm:max-w-[max(12rem,calc((100svh-11rem)*9/16))]' : ''}`}
          data-stage=""
        >
          <video
            ref={ref}
            className="absolute inset-0 h-full w-full bg-black object-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]"
            controls={started}
            playsInline
            preload="none"
            tabIndex={started ? 0 : -1}
            aria-hidden={started ? undefined : true}
            aria-label={title}
            onLoadedMetadata={onLoadedMetadata}
            onTimeUpdate={onTimeUpdate}
            onEnded={() => position.clear(key)}
            onError={() => setFailed(true)}
            onPlaying={() => setFailed(false)}
          >
            {captions && <track kind="captions" src={captions} srcLang={captionsLang} label={labels.captions} default />}
          </video>
          {!started && (
            // The picture plays too, for a mouse or a thumb. The button a keyboard and a screen reader
            // meet is the one in the bar below, so the film is one stop, not two.
            <button type="button" tabIndex={-1} aria-hidden="true" onClick={start} data-poster="" className="group absolute inset-0 z-10 block h-full w-full cursor-pointer overflow-hidden text-left">
              {poster ? (
                <Poster wide={poster} tall={tall ? tallPoster : undefined} />
              ) : (
                // No poster yet: first light over a night field, and the title set in the page's serif.
                <>
                  <span
                    className="absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(120% 85% at 50% 118%, color-mix(in srgb, var(--gold) 55%, #f2a56f) 0%, #b4552b 22%, #5a2a3a 48%, #241a33 72%, #14111c 100%)',
                    }}
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/45 to-transparent p-4 pt-16 sm:p-7 sm:pt-24">
                    <span className="block max-w-[22ch] text-title font-medium leading-[1.15] tracking-[-.01em] text-[#fffaf4] [text-wrap:balance] sm:text-heading">{title}</span>
                  </span>
                </>
              )}
              {/* Under a pointer only: a mark that the picture plays. It comes and goes, so it never hides the art. */}
              <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 scale-90 place-items-center rounded-full bg-black/35 text-[#fffaf4] opacity-0 shadow-[0_18px_44px_-16px_rgb(0_0_0/.8)] ring-1 ring-white/40 backdrop-blur-md transition duration-300 ease-[var(--ease)] group-hover:scale-100 group-hover:opacity-100 motion-reduce:scale-100 motion-reduce:transition-opacity sm:h-20 sm:w-20">
                <Play size={26} fill="currentColor" strokeWidth={0} className="translate-x-[2px]" />
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
        {started ? (
          <>
            <p className="flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-1">
              <span className="kicker">{meta}</span>
              <span className="sans truncate text-ui font-[550] leading-tight text-[var(--ink)]">{title}</span>
            </p>
            {/* A phone has no room beside the title: there the note takes a row of its own, under the rest. */}
            {resumed && !failed && (
              <span className="max-sm:order-last max-sm:basis-full" data-resumed="">
                <span className="pill pill-accent">{labels.resumed}</span>
              </span>
            )}
            <button type="button" onClick={cycle} data-speed="" className="btn btn-ghost btn-sm min-h-11" aria-label={`${labels.speed}: ${rate}×`}>
              <Gauge size={14} aria-hidden="true" /> {rate}×
            </button>
          </>
        ) : (
          <button type="button" onClick={start} data-play="" className="group flex min-h-11 grow cursor-pointer items-center gap-3 text-left focus-visible:!rounded-control">
            <span
              aria-hidden="true"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent)_88%,white),var(--accent))] text-[var(--on-accent)] shadow-[0_1px_0_rgb(255_255_255/.25)_inset,0_8px_22px_-10px_var(--accent-glow)] transition duration-200 ease-[var(--ease)] group-hover:scale-[1.08] group-hover:shadow-[0_1px_0_rgb(255_255_255/.25)_inset,0_12px_28px_-8px_var(--accent-glow)] group-active:scale-95 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            >
              <Play size={18} fill="currentColor" strokeWidth={0} className="translate-x-[1px]" />
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="sans whitespace-nowrap text-ui font-[550] leading-tight text-[var(--ink)] transition-colors group-hover:text-[var(--accent-ink)]">
                {labels.play}
                <span className="sr-only">: {title}.</span>
              </span>
              <span className="kicker whitespace-nowrap">{meta}</span>
            </span>
          </button>
        )}
        {failed && (
          <div role="alert" data-film-failed="" className="sans flex basis-full flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--rule)] pt-3 text-ui text-[var(--ink)]">
            <span className="min-w-0 flex-1 basis-56">{labels.failed}</span>
            <button type="button" onClick={retry} className="btn btn-ghost btn-sm min-h-11">
              <RotateCw size={14} aria-hidden="true" /> {labels.retry}
            </button>
          </div>
        )}
      </div>
    </figure>
  );
}

/** The poster: the wide picture, or the tall one on a phone held upright. Both come through the site's image optimizer. */
function Poster({ wide, tall }: { wide: string; tall?: string }) {
  const common = { alt: '', fill: true, sizes: POSTER_SIZES, loading: 'eager' } as const;
  const { props: img } = getImageProps({ ...common, src: wide });
  const tallSet = tall ? getImageProps({ ...common, src: tall }).props.srcSet : undefined;
  return (
    <picture>
      {tallSet && <source media={UPRIGHT_PHONE} srcSet={tallSet} sizes={POSTER_SIZES} />}
      {/* getImageProps is next/image without its wrapper, which a <picture> needs. */}
      <img {...img} alt="" className="object-cover transition-transform duration-700 ease-[var(--ease)] group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100" />
    </picture>
  );
}
