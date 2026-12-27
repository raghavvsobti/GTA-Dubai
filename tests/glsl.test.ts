import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Words that GLSL ES 3.00 keeps for itself (chapter 3.7 of the specification) and that a shader therefore cannot use as a name.
 * Software drivers and some desktop drivers let several of them pass. Phones do not: the shader fails to compile and the thing stays black.
 * "attribute" and "varying" are left out, three.js defines them away for the shaders written in the old style.
 */
const RESERVED = ('half input output filter sampler3DRect active common partition superp noinline fixed using namespace cast resource patch sample subroutine '
  + 'coherent volatile restrict readonly writeonly atomic_uint noperspective asm class union enum typedef template this goto inline public static extern external interface '
  + 'long short double unsigned sizeof hvec2 hvec3 hvec4 dvec2 dvec3 dvec4 fvec2 fvec3 fvec4').split(' ');
/** Words of the language that stand before a type. As the last word before = ; , or ) they are used as a name. */
const QUALIFIER = 'in out inout flat smooth centroid layout discard'.split(' ');
const TYPE = '(?:float|int|uint|bool|[biu]?vec[234]|mat[234](?:x[234])?|[iu]?sampler\\w+)';
/** A statement that declares something in GLSL: it starts with a type, after the words that may stand before one. No statement of TypeScript starts like this. */
const DECLARES = new RegExp(`^\\s*(?:for\\s*\\(\\s*)?(?:(?:const|uniform|varying|attribute|in|out|flat|smooth|centroid|highp|mediump|lowp)\\s+)*${TYPE}\\s`);
const NAME = new RegExp(`\\b(?:${RESERVED.join('|')})\\b|\\b(?:${QUALIFIER.join('|')})\\s*(?:=(?!=)|[;,)])`, 'g');
const DEFINE = new RegExp(`#define\\s+(${[...RESERVED, ...QUALIFIER].join('|')})\\b`, 'g');

/** Reserved words used as names in the shader texts of one source file, each with its line. */
export function reservedNames(src: string): string[] {
  const text = src.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|[\s;,{})])\/\/[^\n]*/g, (m, a: string) => a + ' '.repeat(m.length - a.length)).replace(/#include\s*<\w+>/g, m => ' '.repeat(m.length));
  const found: string[] = [], line = (i: number) => text.slice(0, i).split('\n').length;
  for (const m of text.matchAll(DEFINE)) found.push(`${m[1]} (line ${line(m.index)})`);
  // a statement runs from the last ; { } or the quote that opens the shader text up to the word
  for (const m of text.matchAll(NAME)) { let a = m.index; while (a > 0 && !';{}\'"`'.includes(text[a - 1])) a--; if (DECLARES.test(text.slice(a, m.index + 1))) found.push(`${m[0].match(/\w+/)![0]} (line ${line(m.index)})`); }
  return found;
}

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []);

describe('shader texts', () => {
  it('finds a reserved word that is used as a name', () => {
    expect(reservedNames('const a = `float underBody(vec2 p,vec2 half){return p.x;}`;')).toEqual(['half (line 1)']);
    expect(reservedNames("x = 'uniform float filter;';")).toEqual(['filter (line 1)']);
    expect(reservedNames('`void main(){float a=1.,\n sample=2.;}`')).toEqual(['sample (line 2)']);
    expect(reservedNames('`float road=1.,out=2.;`')).toEqual(['out (line 1)']);
    expect(reservedNames('`#define input vUv`')).toEqual(['input (line 1)']);
    expect(reservedNames('`for(int i=0,active=1;i<4;i++){}`')).toEqual(['active (line 1)']);
  });
  it('leaves alone what is allowed', () => {
    expect(reservedNames('const half = 2, sample = half * 2; // half the width\nconst s = `#include <common>\nfloat f(in vec2 p, out vec3 q){ float hs=p.x; /* half */ return hs; }`;')).toEqual([]);
    expect(reservedNames('const filter = (a: number[]) => a.filter(x => x > 0); this.input = 1; const k = { patch: 1, active: true };')).toEqual([]);
  });
  it('use no word in src/render that GLSL ES 3.00 keeps for itself', () => {
    const all = files('src/render'), bad = all.flatMap(f => reservedNames(readFileSync(f, 'utf8')).map(w => `${f}: ${w}`));
    expect(all.filter(f => /gl_Position|gl_FragColor/.test(readFileSync(f, 'utf8'))).length).toBeGreaterThan(10); // the search looks at the files that hold the shaders
    expect(bad).toEqual([]);
  });
});
