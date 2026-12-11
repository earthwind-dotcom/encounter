import Image from 'next/image';
import type { Photo } from '@/lib/photos';
import type { Lang } from '@/lib/i18n';

/**
 * A first-screen photo (the page's likely LCP): preloaded from the head and fetched at high
 * priority. Next 16 deprecates `priority`; `preload` alone adds the link but not fetchpriority.
 */
export const lcp = (on: boolean) => (on ? ({ preload: true, fetchPriority: 'high' } as const) : {});

/**
 * A photograph in a rounded frame, with its credit. Without a photo it shows the dawn light
 * instead, so a slot never looks broken.
 */
export function PhotoFrame({
  photo,
  className = '',
  priority = false,
  sizes = '100vw',
  position = '50% 50%',
  inLink = false,
  lang,
  quality,
  children,
}: {
  photo?: Photo;
  className?: string;
  priority?: boolean;
  /** 60 for a short banner strip under a shade, where 75 costs bytes nobody sees (next.config.ts qualities). */
  quality?: 60 | 75;
  sizes?: string;
  /** object-position, to keep the subject in a tight crop. */
  position?: string;
  /** Inside a link already: print the credit as text, since links can't nest. */
  inLink?: boolean;
  /** With a language, a photo that has a museum plate prints it as a label on the photo. */
  lang?: Lang;
  children?: React.ReactNode;
}) {
  return (
    <figure className={`photo-frame relative m-0 overflow-hidden ${className}`}>
      {photo ? (
        <Image src={photo.src} alt={photo.alt} fill {...lcp(priority)} quality={quality} sizes={sizes} className="photo-img object-cover" style={{ objectPosition: position }} />
      ) : (
        <div aria-hidden="true" className="photo-fallback absolute inset-0" />
      )}
      <div aria-hidden="true" className="photo-scrim absolute inset-0" />
      {children}
      {photo && lang && photo.plate ? (
        <figcaption className="plate-tag absolute left-4 top-4 z-[2] sm:left-5 sm:top-5">
          <span className="plate-object">{photo.plate.object[lang]}</span>
          <span>{photo.plate.tag[lang]}</span>
          <span className="plate-credit">
            {PHOTO_WORD[lang]}: {inLink ? photo.credit : <a href={photo.href} rel="noopener">{photo.credit}</a>}, {photo.license}
          </span>
        </figcaption>
      ) : photo && (
        <figcaption className="sans absolute right-4 top-3 z-[2] max-w-[calc(100%-2rem)] rounded-full bg-black/60 px-2.5 py-0.5 text-micro leading-snug text-white backdrop-blur-sm">
          {photo.place} ·{' '}
          {inLink ? photo.credit : <a href={photo.href} className="text-white underline decoration-white/60 underline-offset-2 hover:decoration-white" rel="noopener">{photo.credit}</a>}, {photo.license}
        </figcaption>
      )}
    </figure>
  );
}

const PHOTO_WORD = { en: 'Photo', es: 'Foto', pt: 'Foto' } as const;

/** The plate's words: what the object or place is, where and when it's from, and the credit. */
export function PlateCaption({ photo, lang, no, className = '' }: { photo: Photo; lang: Lang; no?: string; className?: string }) {
  return (
    <figcaption className={`plate-caption ${className}`}>
      {no && <span className="plate-no">{no}</span>}
      <span className="plate-object">{photo.plate ? photo.plate.object[lang] : photo.place}</span>
      {photo.plate && <span>{photo.plate.detail[lang]}</span>}
      <span className="plate-credit">
        {PHOTO_WORD[lang]}: <a href={photo.href} rel="noopener">{photo.credit}</a>, {photo.license}
      </span>
    </figcaption>
  );
}

/**
 * A photograph of a place or an object, captioned like a museum plate (object, place, date,
 * credit) under the image instead of a chip on top of it.
 */
export function Plate({
  photo,
  lang,
  no,
  ratio = '4 / 3',
  sizes = '100vw',
  position = '50% 50%',
  priority = false,
  className = '',
}: {
  photo: Photo;
  lang: Lang;
  no?: string;
  ratio?: string;
  sizes?: string;
  position?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <figure className={`plate ${className}`}>
      <div className="photo-frame relative overflow-hidden" style={{ aspectRatio: ratio }}>
        <Image src={photo.src} alt={photo.alt} fill {...lcp(priority)} sizes={sizes} className="photo-img object-cover" style={{ objectPosition: position }} />
      </div>
      <PlateCaption photo={photo} lang={lang} no={no} />
    </figure>
  );
}
