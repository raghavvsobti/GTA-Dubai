import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { CELLS } from '../src/render/heritage';

const at = (p: string) => new URL(`../${p}`, import.meta.url), text = (p: string) => readFileSync(at(p), 'utf8');
describe('relief of the old quarters', () => {
  it('has the same pictures in the same order in the renderer, the model script and the picture script', () => {
    const model = [.../CELL = \{.*?enumerate\(\((.*)\)\)\}/.exec(text('pipeline/blender/sights_oldtown.py'))![1].matchAll(/\('(\w+)', ([\d.]+), ([\d.]+)\)/g)].map(m => [m[1], +m[2], +m[3]]);
    expect(model).toEqual(CELLS.map(c => [...c]));
    const parts = text('pipeline/blender/heritage_parts.py'), names = /^CELLS = .*?((?:\n\S*|[^\n])*?)\n(?=\n)/m.exec(parts)?.[0] ?? ''; let last = -1; for (const [n] of CELLS) { const i = names.search(new RegExp(`\\b${n}\\b`)); expect(i, n).toBeGreaterThan(last); last = i; }
  });
  it('has a file with two layers for each picture, for phones and for computers', () => {
    for (const n of [512, 1024]) { const f = `public/assets/textures/${n}/heritage.ktx2`; expect(existsSync(at(f)), f).toBe(true); const b = readFileSync(at(f)); expect([b.readUInt32LE(20), b.readUInt32LE(24), b.readUInt32LE(32)]).toEqual([n, n, CELLS.length * 2]); }
  });
});
