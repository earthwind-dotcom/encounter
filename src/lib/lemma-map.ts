/**
 * Where Strong's numbering, a KJV-era index, doesn't match how Greek dictionaries list a word.
 * Each Strong's list stays intact (learners use those numbers with outside tools); this only fixes
 * the headword shown and links forms of one verb that Strong numbered apart.
 *
 * Checked against the BSB's own tagging (content/bible/bsb-words): G1492 tags only forms of οἶδα (perfect,
 * pluperfect, and one future), while the BSB tags the aorist εἶδον ("I saw") under ὁράω, G3708.
 * So G1492 gets its dictionary headword and no "same verb" link. εἶπον (G2036) and ἐρῶ (G2046)
 * serve as the aorist and future of λέγω (G3004); BDAG lists εἶπον as its own headword, marked as
 * the aorist of λέγω, which is what the link says.
 */
export interface LemmaFix {
  /** The dictionary headword to show, when Strong's lists the word under another form. */
  lemma?: string;
  translit?: string;
  /** This number is a tense of another number's verb. */
  formOf?: { strong: string; tense: 'aorist' | 'future' };
  /** Other numbers that are tenses of this verb. */
  forms?: { strong: string; tense: 'aorist' | 'future' }[];
}

export const LEMMA_MAP: Record<string, LemmaFix> = {
  G1492: { lemma: 'οἶδα', translit: 'oida' },
  G2036: { formOf: { strong: 'G3004', tense: 'aorist' } },
  G2046: { formOf: { strong: 'G3004', tense: 'future' } },
  G3004: { forms: [{ strong: 'G2036', tense: 'aorist' }, { strong: 'G2046', tense: 'future' }] },
};
