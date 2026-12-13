import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import type { Lang } from './i18n';

/**
 * The share card: what a link to Encounter looks like in iMessage, WhatsApp, Instagram DMs,
 * Facebook, X, Slack and email. One design for every page: the Sea of Galilee at dawn (the
 * photo already used on the site, credited on the card as CC BY 2.0 requires), a warm shade on
 * the left so the words always read, the wordmark, and a Newsreader headline.
 *
 * Fonts and the photo are vendored in /assets/og (Newsreader and Geist are OFL; WOFF because
 * the renderer can't read WOFF2) so a build never depends on a font CDN being up.
 * Cards are rendered once at build time and cached, one per page and language (src/lib/og-cards.ts).
 *
 * The renderer draws a PNG, about 820 KB for a photo card: over WhatsApp's preview limit (about
 * 300 KB), so the thumbnail was often dropped. Each card is re-encoded as a JPEG (F199), around a
 * sixth of the size with the same look; tests/og-cards.test.ts keeps every card under 150 KB.
 */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = 'image/jpeg';
/** JPEG quality for the cards: high enough that the headline edges stay clean. */
export const OG_QUALITY = 85;
/** Unfurlers refetch cards often: a day, then a week stale-while-revalidate (next.config.ts sets the same for /og). */
export const OG_CACHE = 'public, max-age=86400, stale-while-revalidate=604800';

const ASSETS = path.join(process.cwd(), 'assets/og');
const load = (f: string) => readFile(path.join(ASSETS, f));

const MARK =
  'data:image/svg+xml;base64,' +
  Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#9a4a26"/><path d="M27.1 31H33.9Q35.5 31 36.3 30.3Q37 29.6 37.3 27.7Q37.4 27.3 37.6 27.1Q37.7 26.9 38 26.9Q38.6 26.9 38.7 27.6L40.8 35Q40.9 35.4 40.8 35.6Q40.7 35.8 40.4 35.9Q40.1 36 39.9 35.9Q39.6 35.9 39.4 35.6Q38.6 34.3 37.9 33.6Q37.2 33 36.5 32.7Q35.7 32.4 34.5 32.4H27.1ZM18.9 16.4Q18.9 16.1 19.1 16Q19.3 15.8 19.8 15.8H38.4Q39.1 15.8 39.6 15.6Q40.1 15.4 40.5 15.2Q40.9 15 41.3 15Q41.7 15 41.9 15.2Q42.1 15.5 42.3 16.1L44.2 23.5Q44.3 23.8 44.2 24.1Q44.1 24.3 43.8 24.4Q43.5 24.5 43.2 24.4Q42.9 24.3 42.7 23.9Q41.5 21.8 40.6 20.5Q39.6 19.2 38.7 18.5Q37.8 17.8 36.9 17.5Q35.9 17.3 34.8 17.3H29.1V45.1Q29.1 45.9 29.6 46.4Q30 46.8 31 46.8H35.3Q36.8 46.8 38 46.2Q39.3 45.5 40.6 43.8Q41.9 42 43.5 38.6Q43.7 38.2 43.9 38.1Q44.2 38 44.5 38Q44.8 38.1 45 38.3Q45.1 38.6 45 39L42.8 47.8Q42.7 48.5 42.4 48.7Q42.2 49 41.8 49Q41.4 49 41 48.8Q40.6 48.6 40.1 48.4Q39.6 48.3 38.8 48.3H19.8Q19.3 48.3 19.1 48.1Q18.9 47.9 18.9 47.6Q18.9 47.1 19.6 46.9L21.2 46.6Q21.7 46.5 21.9 46.2Q22.2 46 22.2 45.6V18.5Q22.2 18.1 21.9 17.8Q21.7 17.6 21.2 17.5L19.6 17.2Q18.9 17 18.9 16.4Z" fill="#fbf4ea"/></svg>',
  ).toString('base64');

const CREAM = '#fbf4ea';
const PEACH = '#f2b98f';
const SHADE = '22, 14, 9';

export interface CardText {
  /** Small capitals above the headline: what kind of page this is. */
  kicker: string;
  /** The headline. Wrap a word in *asterisks* to set it in italic. */
  title: string;
  /** One line under the headline. Trimmed to fit. */
  line?: string;
  /** The card's language: the photo credit and the address follow it. Default English. */
  lang?: Lang;
}

/** The photo credit printed on every card (CC BY 2.0 asks for it), in the card's language. */
export const CARD_CREDIT: Record<Lang, string> = {
  en: 'Sea of Galilee at dawn · Photo: Grant Barclay, CC BY 2.0',
  es: 'Mar de Galilea al amanecer · Foto: Grant Barclay, CC BY 2.0',
  pt: 'Mar da Galileia ao amanhecer · Foto: Grant Barclay, CC BY 2.0',
};

/** The address in the pill: the language's edition, so a Spanish card says where it leads. */
export const cardAddress = (lang: Lang = 'en') => `encounter.understaffed.tech${lang === 'en' ? '' : `/${lang}`}`;

/** Headline size steps down as the title gets longer, so a long question still fits in three lines. */
function titleSize(t: string) {
  const n = t.length;
  if (n <= 42) return 70;
  if (n <= 64) return 60;
  if (n <= 90) return 52;
  return 44;
}

function clip(s: string, max: number) {
  const flat = s.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:.\s]+$/, '') + '…';
}

/**
 * "You know *Jesus*" as one span per word, starred words in italic. The renderer lays out
 * flex children and drops the spaces between them, so each word carries its own gap.
 */
function headline(title: string, size: number) {
  return title.split(/\s+/).filter(Boolean).map((word, i) => {
    const m = word.match(/^\*([^*]+)\*(.*)$/);
    return (
      <span key={i} style={{ display: 'flex', marginRight: size * 0.24 }}>
        {m ? <span style={{ fontStyle: 'italic', fontWeight: 400, color: PEACH }}>{m[1]}</span> : word}
        {m && m[2] ? <span>{m[2]}</span> : null}
      </span>
    );
  });
}

/** Typographer's quotes: the site prints ’ and “ ”, so the card does too. */
const curly = (s: string) => s.replace(/(\w)'/g, '$1\u2019').replace(/'/g, '\u2018').replace(/"(\S)/g, '\u201c$1').replace(/"/g, '\u201d');

/** The card as a JPEG response. */
export async function shareCard(text: CardText): Promise<Response> {
  const png = Buffer.from(await (await renderCard(text)).arrayBuffer());
  const { default: sharp } = await import('sharp');
  const jpeg = await sharp(png).jpeg({ quality: OG_QUALITY, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': OG_TYPE, 'Cache-Control': OG_CACHE } });
}

/** The card as the renderer draws it (PNG). */
export async function renderCard({ kicker, title: rawTitle, line: rawLine, lang = 'en' }: CardText) {
  const title = curly(rawTitle);
  const line = rawLine ? curly(rawLine) : undefined;
  const [photo, serif, serifItalic, sans, sansBold] = await Promise.all([
    load('galilee.jpg'),
    load('newsreader-500-normal.woff'),
    load('newsreader-400-italic.woff'),
    load('geist-sans-500-normal.woff'),
    load('geist-sans-600-normal.woff'),
  ]);
  const bg = `data:image/jpeg;base64,${photo.toString('base64')}`;
  const size = titleSize(title.replace(/\*/g, ''));

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative', background: '#1a120d', fontFamily: 'Geist' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={bg} width={1200} height={630} alt="" style={{ position: 'absolute', top: 0, left: 0, width: 1200, height: 630 }} />
        {/* Warm shade: dense behind the words, clear over the sun and the boat. */}
        <div
          style={{
            position: 'absolute',
            top: 0, left: 0, width: 1200, height: 630,
            display: 'flex',
            backgroundImage: `linear-gradient(90deg, rgba(${SHADE}, 0.86) 0%, rgba(${SHADE}, 0.66) 40%, rgba(${SHADE}, 0.16) 70%, rgba(${SHADE}, 0) 100%)`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 0, left: 0, width: 1200, height: 630,
            display: 'flex',
            backgroundImage: `linear-gradient(0deg, rgba(${SHADE}, 0.55) 0%, rgba(${SHADE}, 0) 30%), radial-gradient(circle at 64% 22%, rgba(245, 165, 105, 0.34) 0%, rgba(240, 160, 100, 0) 38%)`,
          }}
        />

        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: '56px 72px 52px' }}>
          {/* Wordmark */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={MARK} width={46} height={46} alt="" />
            <div style={{ fontFamily: 'Newsreader', fontWeight: 500, fontSize: 34, color: CREAM, letterSpacing: -0.5 }}>Encounter</div>
          </div>

          {/* Kicker + headline */}
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 780 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
              <div style={{ width: 36, height: 2, background: PEACH }} />
              <div style={{ fontSize: 19, fontWeight: 600, letterSpacing: 3.2, textTransform: 'uppercase', color: PEACH }}>{kicker}</div>
            </div>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                fontFamily: 'Newsreader',
                fontWeight: 500,
                fontSize: size,
                lineHeight: 1.06,
                letterSpacing: -size * 0.018,
                color: CREAM,
                textShadow: '0 2px 24px rgba(0,0,0,0.35)',
              }}
            >
              {headline(title, size)}
            </div>
            {line ? (
              <div style={{ marginTop: 22, fontSize: 25, lineHeight: 1.4, color: 'rgba(251, 244, 234, 0.82)', maxWidth: 720 }}>{clip(line, title.length > 60 ? 84 : 118)}</div>
            ) : null}
          </div>

          {/* Footer */}
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 21, fontWeight: 500, color: CREAM }}>
              <div style={{ display: 'flex', padding: '9px 18px', borderRadius: 999, border: '1.5px solid rgba(251, 244, 234, 0.38)', background: 'rgba(251, 244, 234, 0.1)' }}>
                {cardAddress(lang)}
              </div>
            </div>
            <div style={{ fontSize: 13, color: 'rgba(251, 244, 234, 0.62)', letterSpacing: 0.2 }}>{CARD_CREDIT[lang]}</div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: 'Newsreader', data: serif, weight: 500, style: 'normal' },
        { name: 'Newsreader', data: serifItalic, weight: 400, style: 'italic' },
        { name: 'Geist', data: sans, weight: 500, style: 'normal' },
        { name: 'Geist', data: sansBold, weight: 600, style: 'normal' },
      ],
    },
  );
}
