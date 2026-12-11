/**
 * How one classic Strong's number becomes one lexicon entry. Pure, so the build script
 * (scripts/build-word-study.mts) and the golden tests share it.
 *
 * STEPBible's Extended Strong's splits a classic number into rows:
 *   - true homonyms, marked by a letter on the number (H2617a חֶסֶד "kindness", H2617b חֶסֶד
 *     "shame"): different words that happen to be spelled the same;
 *   - senses of one word ("word: speaking", "word: thing"), related as "a Meaning of";
 *   - proper names and parts of names ("a Name of", "a Part of", morph "N:...", or a capitalised
 *     gloss such as "Fountain (Gate)", "Chronicles", "Leb").
 * The BSB tags only the classic number, so the entry leads with the best plain sense and keeps
 * the other senses of that same word. Names never become senses (unless the word itself is one:
 * YHWH's gloss is "LORD"). Homonyms stay apart, in `homonyms`, so "shame" is never offered as a
 * meaning of chesed.
 */
export interface LexRow {
  /** Homonym letter from STEP's number ("a" in H2617a), or "" when the number isn't split. */
  hom: string;
  /** STEP's relation for the row: "" (a direct entry), "a Meaning of", "a Name of", ... */
  relation: string;
  lemma: string;
  translit: string;
  /** Morphology code; "N:..." marks a proper name. */
  morph: string;
  gloss: string;
  def: string;
}

export interface Homonym {
  gloss: string;
  senses?: string[];
}

export interface LexEntry {
  lemma: string;
  translit: string;
  gloss: string;
  senses?: string[];
  def: string;
  /** Different words spelled the same, under the same classic Strong's number. */
  homonyms?: Homonym[];
}

const isName = (r: LexRow) => /^N:/.test(r.morph) || /^a (Name|Part) of/.test(r.relation);
const plainRelation = (r: LexRow) => r.relation === '' || /^a (Meaning|Spelling|Form) of/i.test(r.relation);
const variant = (r: LexRow) => /^a (Spelling|Form) of/i.test(r.relation);
const rank = (r: LexRow) => (plainRelation(r) ? 0 : 2) + (/^N:/.test(r.morph) ? 1 : 0);
// Leads with a capital once any opening bracket is skipped: "Fountain (Gate)", "(Jerusalem of) the Lord".
const capitalised = (g: string) => /^\P{L}*\p{Lu}/u.test(g);
/** The letters alone: no vowel points, accents or breathing marks. */
export const consonants = (w: string) => w.normalize('NFD').replace(/[\u0591-\u05C7\u0300-\u036F]/g, '');
/** STEP glosses sometimes run a bracket into a phrase: "before(the eyes)". Single words stay: "fool(ish)". */
export const tidyGloss = (g: string) => g.trim().replace(/(\p{L})\((?=[^)]*\s)/gu, '$1 (');

/** Rough stems (first three letters) of an English phrase, to match a gloss to the BSB's renderings: "cities", "city" and "citadel" all give "cit"; good enough to tell "city" from "excitement". */
export const stems = (text: string) =>
  (text.toLowerCase().match(/\p{L}+/gu) ?? []).filter((w) => w.length >= 3).map((w) => w.slice(0, 3));

/**
 * `english` (optional) counts how often the BSB renders this number with a word stem; it decides
 * which homonym is the word itself (עִיר is "city" a thousand times and "excitement" once).
 */
export function buildEntry(rows: LexRow[], english?: (stem: string) => number): LexEntry {
  const list = rows.map((r) => ({ ...r, gloss: tidyGloss(r.gloss) }));
  const plainLower = (r: LexRow) => rank(r) === 0 && !isName(r) && !capitalised(r.gloss) && !/^[`[]/.test(r.gloss);
  // Homonym groups are the lettered rows (H2617a, H2617b); unlettered rows belong to the word itself.
  const marked = [...new Set(list.map((r) => r.hom).filter(Boolean))];
  const groups = marked.length > 1 ? marked.map((hom) => list.filter((r) => r.hom === hom)) : [list];
  // Which homonym is the word itself: the one the BSB's English uses clearly more (by two or more
  // verses, so one stray rendering doesn't decide it), then the one with the most plain senses,
  // then the first.
  const used = (g: LexRow[]) => (english ? Math.max(0, ...g.filter(plainLower).flatMap((r) => stems(r.gloss)).map(english)) : 0);
  const score = (g: LexRow[]) => [used(g), g.filter(plainLower).length];
  const lead = groups.reduce((a, b) => {
    const [x, y] = [score(a), score(b)];
    return y[0] >= x[0] + 2 || (Math.abs(y[0] - x[0]) < 2 && y[1] > x[1]) ? b : a;
  });
  const leadRows = marked.length > 1 ? [...lead, ...list.filter((r) => !r.hom)] : lead;
  // Stable sort: a plain row before a name; among equals, the file's own order wins. In Hebrew
  // (where STEP mixes gate and place names into common words: "Fish (Gate)" before "fish") a
  // common-word gloss also leads over a name-like one ("Abijah", "`his father`", "[wife of ...]"),
  // and a direct entry over "a Meaning of". Greek rows don't need it: there the name comes first
  // when the word is a name (Peter, Alpha).
  const nameLike = (g: string) => capitalised(g) || /^[`[]/.test(g);
  const key = (r: LexRow) => rank(r) * 4 + (english ? (nameLike(r.gloss) ? 2 : 0) + (r.relation === '' ? 0 : 1) : 0);
  const byRank = (g: LexRow[]) => [...g].sort((a, b) => key(a) - key(b));
  const best = byRank(leadRows)[0];
  const nameWord = capitalised(best.gloss);
  // A row can be a sense only if it is a plain meaning, not a name, and not a capitalised name
  // gloss hiding under a common word.
  const usable = (r: LexRow) => rank(r) === 0 && !isName(r) && !!r.gloss && (nameWord || !capitalised(r.gloss));
  const letters = consonants(best.lemma);
  // Another group is a homonym when it is spelled with the same letters and isn't just a spelling
  // variant; a group spelled differently (חַטָּאָה beside חַטָּאת, אַתָּה beside אַתֶּם) is a form of the same word.
  const homonymGroups = groups.filter((g) => g !== lead && !g.every(variant) && consonants(g[0].lemma) === letters);
  const same = list.filter((r) => !homonymGroups.some((g) => g.includes(r)));
  const sensesOf = (group: LexRow[], head: LexRow) => [...new Set(group.filter((r) => r !== head && usable(r) && r.gloss !== head.gloss).map((r) => r.gloss))];

  const senses = sensesOf(same, best);
  const homonyms: Homonym[] = [];
  for (const g of homonymGroups) {
    const head = byRank(g).find(usable);
    if (!head || head.gloss === best.gloss) continue;
    const s = sensesOf(g, head);
    homonyms.push({ gloss: head.gloss, ...(s.length ? { senses: s } : {}) });
  }
  return {
    lemma: best.lemma,
    translit: best.translit,
    gloss: best.gloss,
    def: best.def || list.find((r) => r.def)?.def || '',
    ...(senses.length ? { senses } : {}),
    ...(homonyms.length ? { homonyms } : {}),
  };
}
