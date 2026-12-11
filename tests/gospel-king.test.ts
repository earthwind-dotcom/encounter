import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// Critic panel F29 F30 F37, decision P2: the five moves name the king, the Spirit, the image
// of God and shame; trust is allegiance; the prayer names Jesus as Lord. Five moves stay five.
const read = (p: string) => readFileSync(p, 'utf8');
const offer = (JSON.parse(read('content/library.json')).encounter.articles as { slug: string; html: string }[]).find((a) => a.slug === 'offer')!.html;
const decode = (s: string) => s.replace(/&([a-z]+);/gi, (m, n) => ({ aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ecirc: 'ê', ccedil: 'ç', atilde: 'ã', agrave: 'à', rsquo: '’', ntilde: 'ñ', uuml: 'ü', Eacute: 'É' } as Record<string, string>)[n] ?? m);
const block = (lang: string) => decode(offer.split(`<div class="l-${lang}">`)[1].split(/<div class="l-(?:en|es|pt)">/)[0]);

const versions: [string, string][] = [
  ['gospel-plainly.md', read('content/course/gospel-plainly.md')],
  ['gospel-plainly.es.md', read('content/course/gospel-plainly.es.md')],
  ['offer en', block('en')],
  ['offer es', block('es')],
  ['offer pt', block('pt')],
];
const expected: Record<string, RegExp[]> = {
  'gospel-plainly.md': [/God's image \(Genesis 1:27\)/, /shame/, /Messiah and Lord/, /Acts 2:36/, /his Spirit/, /loyalty/, /\/course\/11/, /alive, and I want you as my Lord/],
  'gospel-plainly.es.md': [/imagen de Dios \(Génesis 1:27\)/, /vergüenza/, /Mesías y Señor/, /Hechos 2:36/, /su Espíritu/, /lealtad/, /\/course\/11/, /te quiero como mi Señor/],
  'offer en': [/God’s image \(Genesis 1:27\)/, /shame/, /Messiah and Lord/, /Acts 2:36/, /his Spirit/, /loyalty/, /\/course\/11/, /alive, and I want you as my Lord/],
  'offer es': [/imagen de Dios \(Génesis 1:27\)/, /vergüenza/, /Mesías y Señor/, /Hechos 2:36/, /su Espíritu/, /lealtad/, /\/course\/11/, /te quiero como mi Señor/],
  'offer pt': [/imagem de Deus \(Gênesis 1:27\)/, /vergonha/, /Messias e Senhor/, /Atos 2:36/, /seu Espírito/, /lealdade/, /\/course\/11/, /quero você como meu Senhor/],
};

describe('The Gospel, Plainly: gift and king (P2)', () => {
  it.each(versions)('%s names the image of God, shame, the king, the Spirit, allegiance and the Lord', (name, text) => {
    for (const re of expected[name]) expect(text, `${name}: ${re}`).toMatch(re);
    expect(text).not.toMatch(/sign that it worked|señal de que funcionó|sinal de que funcionou/);
  });
  it('keeps five moves', () => {
    const moves = read('content/course/gospel-plainly.md').split('## The message')[1].split('## Inviting')[0];
    expect(moves.match(/^\d\. \*\*/gm)).toHaveLength(5);
    expect(block('en').match(/<span class="nn">/g)).toHaveLength(5);
  });
  it('uses the current pathway stage names', () => {
    expect(read('content/course/gospel-plainly.md')).toMatch(/Stage 2: Rhythm\]\(\/facilitate\/pathway\/stage2\)/);
    expect(read('content/course/gospel-plainly.md')).not.toMatch(/Practicing|Threshold & Continuing/);
    expect(read('content/course/gospel-plainly.es.md')).toMatch(/Etapa 2: Ritmo\]\(\/facilitate\/pathway\/stage2\)/);
  });
});

describe('Session 12 introduces the Spirit (F30)', () => {
  it.each(['session-12.md', 'session-12.es.md'])('%s has a What we know line and a brief point', (f) => {
    const s = read(`content/course/${f}`);
    const [participant, facilitator] = s.split('<!-- facilitator -->');
    expect(participant).toMatch(/Romans 8:9|Romanos 8:9/);
    expect(facilitator).toMatch(/^6\. \*/m);
    expect(facilitator).toMatch(/Romans 8:26|Romanos 8:26/);
    expect(facilitator).toMatch(/\[our read\]/);
    expect(facilitator).toMatch(/\[debated: /);
  });
});
