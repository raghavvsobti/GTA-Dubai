import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { balconies, buildTile } from '../src/render/mesh';
import { loadTile } from './util';

const inside = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

test('balconies hang on walls, in the open, below the roof line', async () => {
  const t = await loadTile('0_0'), m = buildTile(t, 2); let n = 0, bad = 0;
  for (const c of m.balconies) for (let i = 0; i < c.t.length; i++) {
    const a = c.m.subarray(i * 16, i * 16 + 16), x = a[12] + a[8] * .9, y = -(a[14] + a[10] * .9); n++;
    for (const b of t.buildings) if (x > b.minx && x < b.maxx && y > b.miny && y < b.maxy && inside(b.rings[0], x, y)) { bad++; break; }
    expect(Math.hypot(a[8], a[10])).toBeCloseTo(1, 2); expect(Math.hypot(a[12] - c.x, a[13] - c.y, a[14] - c.z)).toBeLessThan(c.r + 1);
  }
  expect(n).toBeGreaterThan(200); expect(bad / n).toBeLessThan(.02);
});
test('villas, warehouses, schools and low houses get no balconies', () => { for (const k of [1, 3, 5, 8, 10]) for (let s = 0; s < 1; s += .05) expect(balconies(k, s, 20)).toBeNull(); expect(balconies(0, .5, 4)).toBeNull(); });
test('roofs take the colour the satellite measured, or zero without a measurement', async () => {
  const t = await loadTile('0_0'), px = new Uint8ClampedArray(128 * 128 * 4); for (let i = 0; i < px.length; i += 4) { px[i] = 200; px[i + 1] = 150; px[i + 2] = 100; }
  const a = buildTile(t, 0, px).buildings[0].attrs.aRoof.data, b = buildTile(t, 0).buildings[0].attrs.aRoof.data; const v = [...a.slice(0, 3)];
  expect(v[0]).toBeCloseTo(.578, 2); expect(v[1]).toBeCloseTo(.305, 2); expect(v[2]).toBeCloseTo(.127, 2); expect(Math.max(...b.slice(0, 300))).toBe(0);
});
test('every map tile has its measured city file', () => { const l = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).tiles as string[]; expect(l.filter(k => !existsSync(`public/world/city/${k}.webp`))).toEqual([]); });
