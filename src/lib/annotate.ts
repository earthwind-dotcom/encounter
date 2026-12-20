/**
 * The annotated edition: small transforms that get rendered reading text ready for its margin.
 * Every input is our own rendered content (Markdown we wrote, or the imported Marginalia
 * articles), never user input.
 */
import { CONFIDENCE, confInnerHtml, type Lang } from './i18n';

// The badge holds its label and the hidden "Confidence:" prefix and full stop (F177). Its note stops at the
// note's own end: a note that could run on would carry the sentences after it into the margin.
const BADGE = String.raw`<span class="conf"[^>]*>(?:[^<]|<span class="sr-only">[^<]*<\/span>)*<\/span>(?:<span class="conf-note">(?:(?!<\/?(?:span|p|li)\b)[\s\S])*<\/span>)?`;

/**
 * A confidence label that closes a paragraph or list item ("... from the 50s. [consensus]") moves
 * to the start of that block, wrapped as a margin label. On wide screens the label floats into the
 * margin beside its claim; on phones it reads first, inline, so you know how sure the claim is
 * before you read it. Labels in the middle of a sentence stay where they are.
 */
export function marginLabels(html: string): string {
  const re = new RegExp(String.raw`<(p|li)>((?:(?!<\/?(?:p|li)\b)[\s\S])*?)\s*(${BADGE})\s*<\/\1>`, 'g');
  return html.replace(re, (whole, tag: string, text: string, badge: string) => {
    // A block that is nothing but a label has no claim to sit beside.
    if (!text.replace(/<[^>]+>/g, '').trim()) return whole;
    return `<${tag}><span class="margin-label">${badge}</span>${text.replace(/\s+$/, '')}</${tag}>`;
  });
}

/**
 * The guide's "Kind of writing" line (an italic paragraph of its own, "*Kind of writing: a headline.
 * ...*") becomes a gloss: in the margin beside the text it describes on wide screens, a small ruled
 * aside inline on phones (critic panel F137). The label keeps the guide's own words and language.
 */
export function marginGlosses(html: string): string {
  return html.replace(/<p><em>((?:Kind|Kinds) of writing|Tipos? de escrito|Tipos? de texto|Gêneros?(?: literários?)?):\s*([\s\S]*?)<\/em><\/p>/g, (_w, k: string, body: string) =>
    `<p class="margin-gloss"><span class="gloss-k">${k}</span>${body.trim()}</p>`,
  );
}

const KEYS = Object.keys(CONFIDENCE) as (keyof typeof CONFIDENCE)[];
const LEGACY_LABEL = /\s*\[(consensus|strong majority|debated|our read|rejected)\]\s*/i;

/**
 * The imported articles list where their claims stand in a research line written as plain text:
 * "quotes Ps 37:11 [consensus] · praus is not “weak” [consensus]". This turns each claim into a
 * labelled item with the real label badge, in the language of the block it sits in.
 */
export function annotateStanding(html: string): string {
  let lang: Lang = 'en';
  return html.replace(/<div class="l-(en|es|pt)">|<span class="wide"><k>([^<]*)<\/k>([\s\S]*?)<\/span>(?=\s*(?:<span|<\/div>))/g, (whole, l: string | undefined, k: string, body: string) => {
    if (l) {
      lang = l as Lang;
      return whole;
    }
    if (!LEGACY_LABEL.test(body)) return whole;
    const items = body.split(/\s*&middot;\s*/).map((part) => {
      const m = part.match(LEGACY_LABEL);
      if (!m) return `<span class="standing-item">${part.trim()}</span>`;
      const key = KEYS.find((x) => x === m[1].toLowerCase())!;
      const claim = part.replace(LEGACY_LABEL, ' ').trim();
      return `<span class="standing-item"><span class="conf" data-conf="${key}">${confInnerHtml(CONFIDENCE[key][lang], lang)}</span>${claim}</span>`;
    });
    return `<span class="wide"><k>${k}</k><span class="standing">${items.join('')}</span></span>`;
  });
}

/** The word in front of each section marker of a session or lesson, as a CSS string. */
export const STEP_WORD: Record<Lang, string> = { en: '"Step"', es: '"Paso"', pt: '"Passo"' };
