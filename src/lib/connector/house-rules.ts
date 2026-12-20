import { bibEntry } from '../bibliography';
import { CONFIDENCE, isConfidence } from '../i18n';

/**
 * The editorial rules a machine can check (docs/EDITORIAL.md), for wording Claude proposes. The full set still runs
 * on a pull request (npm test, npm run check:content). `must` is refused in a suggested edit; `look` is for a person.
 */
export function houseRules(text: string, kind?: string): { must: string[]; look: string[] } {
  const must: string[] = [], look: string[] = [];
  const dashes = (text.match(/—|&mdash;|&#8212;/g) ?? []).length;
  if (dashes) must.push(`${dashes} em dash${dashes > 1 ? 'es' : ''}: use a comma, a colon, or a new sentence.`);
  // A lower-case word or two in square brackets that isn't a link is a confidence label: [debated], [our read: why].
  for (const m of text.matchAll(/\[([a-z]+(?: [a-z]+){0,2})(?::[^\]]*)?\](?![(:\[])/g)) {
    if (!isConfidence(m[1]) && m[1] !== 'my read') must.push(`[${m[1]}] isn't a confidence label. The only five: ${Object.values(CONFIDENCE).map((c) => c.en).join(', ')}.`);
  }
  for (const m of text.matchAll(/\bref:\s*["']?([a-z0-9][a-z0-9-]+)/g)) {
    if (!bibEntry(m[1])) must.push(`"${m[1]}" isn't in the bibliography. Look it up with bibliography; never make a key or a citation up.`);
  }
  if (/^\s*(reviews:|reviewed:\s*true|status:\s*(reviewed|published))/m.test(text)) must.push('Only a named person’s review marks a page reviewed or published. Leave it as outline or draft.');
  if (kind === 'question' && !/^## Where this leaves you\s*$/m.test(text)) must.push('A Hard Question ends with "## Where this leaves you": the real thing on offer, one small next step, and genuine freedom.');
  const inside = text.match(/\b(we believers|as believers,? we|our faith|fellow believers|as Christians,? we)\b/gi);
  if (inside) look.push(`Never assume the reader is "in": ${[...new Set(inside)].join(', ')}.`);
  const church = [...new Set((text.match(/\b(sin|sins|saved|grace|gospel|repent|scripture|testimony|fellowship|sanctification|justification|anointed)\b/gi) ?? []).map((w) => w.toLowerCase()))];
  if (church.length) look.push(`Church words to explain in the same breath, or swap for plain ones: ${church.join(', ')}.`);
  if (/\b(do not|does not|cannot|is not|are not|will not)\b/i.test(text)) look.push('Use contractions: "you don’t", not "you do not".');
  if (/\*[^*\n]{6,}\*[^.\n]{0,80}\b(1[5-9]|20)\d{2}\b/.test(text)) look.push('Check every work named against publisher, library or journal records. If it can’t be verified, drop it.');
  return { must, look };
}
