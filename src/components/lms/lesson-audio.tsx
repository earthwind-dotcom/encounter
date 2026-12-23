'use client';

import { useEffect, useRef, useState } from 'react';
import { Gauge, Headphones } from 'lucide-react';
import { nextRate, position, resumeAt, resumeStorageKey } from './film-shape';

/**
 * A lesson's audio talk. Native controls, plus the two things a course needs: it resumes where you
 * stopped, and it reports when you've heard most of it so the page can offer "mark complete".
 * Like the film (./lesson-film.tsx), nothing is asked of the file's host until the reader presses play.
 */
export function LessonAudio({
  src,
  title,
  labels,
  onMostlyDone,
}: {
  src: string;
  title: string;
  labels: { speed: string; resumed: string; listen: string };
  onMostlyDone?: () => void;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [rate, setRate] = useState(1);
  const [resumed, setResumed] = useState(false);
  const key = resumeStorageKey(src);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let fired = false;
    const restore = () => {
      const at = resumeAt(position.read(key), el.duration);
      if (at !== null) {
        el.currentTime = at;
        setResumed(true);
      }
    };
    let last = 0;
    const tick = () => {
      if (Math.abs(el.currentTime - last) > 4) {
        last = el.currentTime;
        position.write(key, el.currentTime);
      }
      if (!fired && el.duration && el.currentTime / el.duration > 0.9) {
        fired = true;
        onMostlyDone?.();
      }
    };
    const ended = () => position.clear(key);
    el.addEventListener('loadedmetadata', restore);
    el.addEventListener('timeupdate', tick);
    el.addEventListener('ended', ended);
    if (el.readyState >= 1) restore();
    return () => {
      el.removeEventListener('loadedmetadata', restore);
      el.removeEventListener('timeupdate', tick);
      el.removeEventListener('ended', ended);
    };
  }, [key, onMostlyDone]);

  const cycle = () => {
    const next = nextRate(rate);
    setRate(next);
    if (ref.current) ref.current.playbackRate = next;
  };

  return (
    <figure className="paper no-print overflow-hidden !rounded-surface" data-lesson-audio="">
      <div className="flex items-center gap-4 p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-gradient-to-br from-[var(--accent)] to-[var(--gold)] text-[var(--on-accent)]">
          <Headphones size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="kicker">{labels.listen}</p>
          <audio ref={ref} className="mt-2 w-full" controls preload="none" src={src} aria-label={title} />
        </div>
      </div>
      <figcaption className="sans flex flex-wrap items-center gap-3 border-t border-[var(--rule)] px-5 py-3 text-micro text-[var(--ink-soft)]">
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {resumed && <span className="pill pill-accent">{labels.resumed}</span>}
        <button type="button" onClick={cycle} className="btn btn-ghost btn-sm" aria-label={`${labels.speed}: ${rate}×`}>
          <Gauge size={14} /> {rate}×
        </button>
      </figcaption>
    </figure>
  );
}
