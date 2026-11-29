import { CONFIDENCE, type Confidence } from './i18n';

/** A frontmatter label ("my read", "debated: the two views") to its confidence key. */
export function confKey(label: string): Confidence | null {
  const k = label.split(':')[0].trim().toLowerCase();
  const key = k === 'my read' ? 'our read' : k;
  return key in CONFIDENCE ? (key as Confidence) : null;
}

/** How many claims carry each label, in the fixed order of the five (zeros left out). */
export function evidenceCounts(labels: string[]): { key: Confidence; n: number }[] {
  const counts = new Map<Confidence, number>();
  for (const l of labels) {
    const k = confKey(l);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return (Object.keys(CONFIDENCE) as Confidence[]).filter((k) => counts.has(k)).map((key) => ({ key, n: counts.get(key)! }));
}
