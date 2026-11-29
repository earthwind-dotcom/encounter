# Bible data: sources and licenses

Everything in `content/bible/` is built from open data. The machine-readable list, with each file's
checksum, is `sources.json`; `npm test` fails if a data file isn't covered by an entry there.

**Nothing here comes from Blue Letter Bible.** Their site forbids scraping. We link to them, and we
build our own tools from the same open sources that sites like theirs draw on.

| Data | Source | License | Credit we must show |
|---|---|---|---|
| `web/` passage reader text | World English Bible, ebible.org | Public domain | none required |
| `bsb/` verse text, `bsb-words/` word alignment, `bsb-notes.json`, `parsing.json`, `concordance/` | Berean Standard Bible interlinear tables, bereanbible.com | Public domain (CC0), since April 30, 2023 | appreciated, not required. If we ever change the text, we must not call it the Berean Bible |
| `lexicon/greek.json` | STEPBible TBESG (Abbott-Smith, gaps from Middle LSJ) | CC BY 4.0 | "STEP Bible", linked to www.STEPBible.org, wherever a definition shows |
| `lexicon/hebrew.json` | STEPBible TBESH | CC BY 4.0 | same as above |

## Rebuilding

```
npm run bible:fetch   # downloads into .dev/bible-sources (ignored), checks SHA-256
npm run bible:build   # writes content/bible/{bsb,bsb-words,lexicon,concordance}, bsb-notes.json, parsing.json
```

If upstream updates a file, the fetch stops with `CHANGED` and saves the new file as `.new`. To
accept it, update the checksum and `retrieved` date in `sources.json`, rebuild, and review the diff.
The Berean tables are a newer printing than some BSB files online, so small wording differences
from other copies are expected.

## What the alignment means

Each English phrase in a BSB verse points to the Hebrew or Greek word(s) behind it, with Strong's
number, transliteration and parsing. Some original words have no English of their own (Greek
articles, the Hebrew object marker); they keep a position in the original word order but no span.
Where the BSB folds two original words into one phrase ("ahead of You" for πρὸ σου προσώπου), both
words point to the same span.

## Not used, and why

- **The WEB's own Strong's tags.** They are machine-aligned and often wrong (Mark 1:1 tags "God" as
  the Greek article), so the word study uses the hand-aligned Berean tables instead.
- **ESV, NIV, NLT, NASB.** Licensed translations. The ESV API allows free, non-commercial use with
  caps, which would tie Encounter's hands later.
- **MARBLE word senses inside Clear Bible's Macula data.** "Used with permission", not openly
  licensed.
- **STEPBible's tagged Greek and Hebrew texts (TAGNT, TAHOT).** Open (CC BY 4.0) and good, but the
  Berean tables already give the same word, number and parsing in the public domain. Add them later
  if we want manuscript-by-manuscript variants.
