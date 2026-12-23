'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, Play } from 'lucide-react';
import { youtubeEmbedUrl, youtubeWatchUrl } from './youtube';

export interface LessonYouTubeLabels {
  /** The word for what this is, beside its length: "Video". */
  kicker: string;
  /** The play button: "Play the video". */
  play: string;
  /** "min", after the length. */
  min: string;
  /** Under the film: where it plays from, and that nothing loads before play. */
  notice: string;
  /** The link to the same film on YouTube’s own site: "Watch on YouTube". */
  watchOn: string;
}

/**
 * A lesson's film, played from YouTube, on any screen (one landscape film; a phone turns to fill
 * its screen from the player's own full-screen button).
 *
 * Nothing is asked of YouTube until the reader presses play. Before that the page shows our own
 * poster, or the lesson's title on a plain field, with the play button in a bar under it, so
 * nothing sits on the poster's art. The press swaps in YouTube's privacy-enhanced player
 * (./youtube.ts), the one address the page's Content-Security-Policy lets a frame come from
 * (next.config.ts). scripts/check-video.mts watches both halves in a browser.
 */
export function LessonYouTube({
  id,
  poster,
  title,
  minutes,
  subtitles,
  lang,
  labels,
}: {
  id: string;
  /** A 16:9 picture on this site (/media/...), never one of YouTube's. */
  poster?: string;
  title: string;
  minutes?: number;
  /** Subtitles on from the start, in the page's language. */
  subtitles?: boolean;
  /** The page's language: the player's own words and its subtitles follow it. */
  lang: string;
  labels: LessonYouTubeLabels;
}) {
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  // The button the reader pressed is gone once the player is in: keep the keyboard on the film.
  useEffect(() => {
    if (playing) frame.current?.focus();
  }, [playing]);

  const meta = minutes ? `${labels.kicker} · ${minutes} ${labels.min}` : labels.kicker;
  const play = () => setPlaying(true);

  return (
    <figure className="paper no-print overflow-hidden !rounded-surface" data-lesson-video="youtube" data-playing={playing ? '' : undefined}>
      <div className="relative aspect-video bg-[#14111c]">
        {playing ? (
          <iframe
            ref={frame}
            className="absolute inset-0 h-full w-full border-0"
            src={youtubeEmbedUrl(id, lang, subtitles)}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            // YouTube refuses a player that arrives with no referrer; this sends our address and no page.
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          // The picture plays too, for a mouse or a thumb. The button a keyboard and a screen reader
          // meet is the one in the bar below, so the film is one stop, not two.
          <button type="button" tabIndex={-1} aria-hidden="true" onClick={play} data-poster="" className="group absolute inset-0 block h-full w-full cursor-pointer overflow-hidden text-left">
            {poster ? (
              <Image
                src={poster}
                alt=""
                fill
                sizes="(min-width: 1024px) 52rem, 100vw"
                className="object-cover transition-transform duration-700 ease-[var(--ease)] group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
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

      {/* The play button keeps its words on one line; on the narrowest phones the link drops to a row of its own. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
        {playing ? (
          <p className="flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-1">
            <span className="kicker">{meta}</span>
            <span className="sans truncate text-ui font-[550] leading-tight text-[var(--ink)]">{title}</span>
          </p>
        ) : (
          <button type="button" onClick={play} data-play="" className="group flex min-h-11 grow cursor-pointer items-center gap-3 text-left focus-visible:!rounded-control">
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
        <a href={youtubeWatchUrl(id)} target="_blank" rel="noopener" className="btn btn-ghost btn-sm min-h-11">
          {/* A phone has room for the one word beside the play button; the whole phrase is still the link's name. */}
          <span aria-hidden="true" className="sm:hidden">YouTube</span>
          <span className="max-sm:sr-only">{labels.watchOn}</span>
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>

      <figcaption className="sans border-t border-[var(--rule)] px-4 py-2.5 text-micro leading-relaxed text-[var(--ink-soft)] sm:px-5">{labels.notice}</figcaption>
    </figure>
  );
}
