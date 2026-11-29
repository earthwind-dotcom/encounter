/** Indents (or outdents) every line the selection touches by two spaces. Pure, for tests. */
export function indentLines(value: string, start: number, end: number, out: boolean): { value: string; start: number; end: number } {
  const from = value.lastIndexOf('\n', start - 1) + 1;
  const toNl = value.indexOf('\n', end > start && value[end - 1] === '\n' ? end - 1 : end);
  const to = toNl === -1 ? value.length : toNl;
  const lines = value.slice(from, to).split('\n');
  let first = 0;
  let total = 0;
  const changed = lines.map((l, i) => {
    if (!out) {
      if (i === 0) first = 2;
      total += 2;
      return `  ${l}`;
    }
    const cut = l.startsWith('  ') ? 2 : l.startsWith(' ') || l.startsWith('\t') ? 1 : 0;
    if (i === 0) first = -cut;
    total -= cut;
    return l.slice(cut);
  });
  const next = value.slice(0, from) + changed.join('\n') + value.slice(to);
  return { value: next, start: Math.max(from, start + first), end: Math.max(from, end + total) };
}
