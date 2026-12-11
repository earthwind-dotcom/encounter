import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { LANGS, type UiCopy, type UiText } from '@/lib/i18n';

/**
 * UI copy is `Record<Lang, string>` (F192): every interface string in English, Spanish and
 * Portuguese. The `UiText` / `UiCopy` types make a missing language a compile error where they are
 * used; this test covers every copy literal in src/, typed or not. A literal counts as UI copy when
 * its keys are only en/es/pt and include en. It must have all three, and no empty translation.
 *
 * The one exception is content, typed `Localized` (a Partial on purpose): titles read from content/
 * files, where a translation exists only once its file does.
 */

// Compile-time half: these lines must stay type errors (tsc runs over tests/).
// @ts-expect-error pt is missing
const missingPt: UiText = { en: 'Done', es: 'Listo' };
// @ts-expect-error es is missing in one entry of a table
const missingEs = { done: { en: 'Done', pt: 'Pronto' } } satisfies UiCopy;
void missingPt;
void missingEs;

const SRC = path.resolve(__dirname, '../src');
const LANG_SET = new Set<string>(LANGS);

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) sourceFiles(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

const keyName = (p: ts.ObjectLiteralElementLike): string | null => {
  if (ts.isSpreadAssignment(p)) return null;
  const n = p.name;
  return n && (ts.isIdentifier(n) || ts.isStringLiteral(n)) ? n.text : null;
};

/** Content literals: the initializer of a variable typed `Localized`. */
const isContent = (node: ts.ObjectLiteralExpression) =>
  ts.isVariableDeclaration(node.parent) && node.parent.type?.getText() === 'Localized';

export function findCopyProblems(file: string, text: string): string[] {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const problems: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isObjectLiteralExpression(node) && node.properties.length > 0) {
      const keys = node.properties.map(keyName);
      if (keys.includes('en') && keys.every((k) => k !== null && LANG_SET.has(k)) && !isContent(node)) {
        const where = `${path.relative(path.resolve(SRC, '..'), file)}:${sf.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
        const missing = LANGS.filter((l) => !keys.includes(l));
        if (missing.length) problems.push(`${where} missing ${missing.join(', ')}`);
        // An empty English string is allowed (e.g. a notice English readers never need); an empty
        // translation is not.
        for (const p of node.properties) {
          if (ts.isPropertyAssignment(p) && keyName(p) !== 'en' && (ts.isStringLiteral(p.initializer) || ts.isNoSubstitutionTemplateLiteral(p.initializer)) && !p.initializer.text.trim()) {
            problems.push(`${where} empty ${keyName(p)}`);
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return problems;
}

describe('UI copy has every language', () => {
  it('every { en, es, pt } literal in src/ has all three, none empty', () => {
    const problems = sourceFiles(SRC).flatMap((f) => findCopyProblems(f, readFileSync(f, 'utf8')));
    expect(problems).toEqual([]);
  });

  it('finds a missing language, an empty one, and leaves content and other objects alone', () => {
    const src = `
      const a = { title: { en: 'Hi', es: 'Hola' } };
      const b = { en: 'Hi', es: 'Hola', pt: '' };
      const c: Localized = { en: String(x) };
      const d = { en: 1, other: 2 };
      const e = { es: 'solo', pt: 'só' };
      const f = { en: 'Hi', es: 'Hola', pt: 'Olá' };`;
    expect(findCopyProblems(path.join(SRC, 'x.ts'), src)).toEqual(['src/x.ts:2 missing pt', 'src/x.ts:3 empty pt']);
  });
});
