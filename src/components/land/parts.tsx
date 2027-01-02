import { placeName } from '@/lib/cinema-photos';
import type { Lang } from '@/lib/i18n';
import { LAND, type SceneName } from './scenes';

const PHOTO = { en: 'Photo', es: 'Foto', pt: 'Foto' } as const;
/** Cropped, and for two of them layered: the licenses ask that changes be said. */
const EDITED = { en: 'cropped', es: 'recortada', pt: 'recortada' } as const;
const GRADED = { en: 'cropped, colors adjusted', es: 'recortada, colores ajustados', pt: 'recortada, cores ajustadas' } as const;

type Box = { as?: 'div' | 'section' | 'aside' | 'nav'; r?: number; className?: string; children: React.ReactNode } & React.HTMLAttributes<HTMLElement>;

/** A pane cut from the landscape's own glass. The canvas is drawn by land.tsx; the frost stands in until then. */
export function Slab({ as: Tag = 'div', r = 28, className = '', children, ...rest }: Box) {
  return (
    <Tag className={`slab ${className}`} style={{ ['--r' as string]: `${r}px` }} data-pool="" data-drop="" data-r={r} {...rest}>
      <canvas aria-hidden="true" className="pool-c" />
      {children}
    </Tag>
  );
}

/** Drops on one strand of glass: every child with data-drop, joined to the next by a neck. */
export function Strand({ as: Tag = 'div', className = '', children, ...rest }: Box) {
  return (
    <Tag className={`strand ${className}`} data-pool="strand" {...rest}>
      <canvas aria-hidden="true" className="pool-c" />
      {children}
    </Tag>
  );
}

/** Where the scene is and who took the picture, like the label beside a case. */
export function SceneCredit({ scene, lang, className = '' }: { scene: SceneName; lang: Lang; className?: string }) {
  const c = LAND[scene].credit;
  return (
    <p className={`ld-credit ${className}`}>
      <span className="ld-place">{c.plate ? c.plate.object[lang] : placeName(c.place, lang)}</span>
      {c.plate && <span>{c.plate.tag[lang]}</span>}
      <span>
        {PHOTO[lang]}: <a href={c.href} rel="noopener">{c.credit}</a>, {c.license}, {(LAND[scene].day ? GRADED : EDITED)[lang]}
      </span>
    </p>
  );
}
