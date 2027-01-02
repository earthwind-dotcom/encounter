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

/** The deed of each license the scenes use. */
const DEED: Record<string, string> = {
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
};
const FREE = { en: 'Public domain', es: 'Dominio público', pt: 'Domínio público' } as const;
/** A recolored photo is a new version of it, and a share-alike license asks for the same license on that. */
const SAME = { en: 'our version under the same license', es: 'nuestra versión, con la misma licencia', pt: 'nossa versão, com a mesma licença' } as const;
/** The work's own title, as its page on Wikimedia Commons has it. */
const titleOf = (href: string) => decodeURIComponent(href.split('File:')[1] ?? '').replace(/_/g, ' ').replace(/\.\w+$/, '');

/** Where the scene is, who took the picture and under which license, like the label beside a case. */
export function SceneCredit({ scene, lang, className = '' }: { scene: SceneName; lang: Lang; className?: string }) {
  const { credit: c, day } = LAND[scene];
  const deed = DEED[c.license];
  return (
    <p className={`ld-credit ${className}`}>
      <span className="ld-place">{c.plate ? c.plate.object[lang] : placeName(c.place, lang)}</span>
      {c.plate && <span>{c.plate.tag[lang]}</span>}
      <span>
        {PHOTO[lang]}: <a href={c.href} rel="noopener" title={titleOf(c.href)}>{c.credit}</a>, {deed ? <a href={deed} rel="license noopener">{c.license}</a> : c.license === 'Public domain' ? FREE[lang] : c.license}, {(day ? GRADED : EDITED)[lang]}
        {day && c.license.includes('SA') && <>; {SAME[lang]}</>}
      </span>
    </p>
  );
}
