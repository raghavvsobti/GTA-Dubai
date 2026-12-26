import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ROOMS, SIGN_ROOMS } from '../src/render/facade';
import { balconies, baseOf, buildTile, wallUnits } from '../src/render/mesh';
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
test('no balcony stands in front of the board of a shop', async () => {
  const t = await loadTile('-1_2'), m = buildTile(t, 2), low = t.buildings.filter(b => b.kind === 0 && b.h > 8 && b.h < 70 && b.mh <= 1 && !(b.flags & 4)); let n = 0, bad = 0;
  for (const c of m.balconies) for (let i = 0; i < c.t.length; i++) {
    const a = c.m.subarray(i * 16, i * 16 + 16), x = a[12] - a[8] * .3, y = -(a[14] - a[10] * .3), b = low.find(b => x > b.minx && x < b.maxx && y > b.miny && y < b.maxy && inside(b.rings[0], x, y)); if (!b) continue;
    const r = b.rings[0]; let L = 0, near = 1e9; for (let k = 0, j = r.length - 2; k < r.length; j = k, k += 2) { const dx = r[k] - r[j], dy = r[k + 1] - r[j + 1], l = Math.hypot(dx, dy) || 1, u = Math.max(0, Math.min(1, ((a[12] - r[j]) * dx + (-a[14] - r[j + 1]) * dy) / l / l)), d = Math.hypot(a[12] - r[j] - dx * u, -a[14] - r[j + 1] - dy * u); if (d < near) { near = d; L = l; } }
    if (L > 7) { n++; if (a[13] - baseOf(b, t) < 5) bad++; }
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
test('every sign has a room behind its window, in the order of the pictures', () => {
  const py = readFileSync('pipeline/blender/shop_rooms.py', 'utf8'), at = py.indexOf('ROOMS = ('), list = [...py.slice(at, py.indexOf('.split()', at)).matchAll(/'([^']*)'/g)].map(m => m[1]).join('').trim().split(/\s+/);
  expect(ROOMS).toEqual(list); expect(ROOMS.length).toBe(64); expect(SIGN_ROOMS.length).toBe(88); expect(SIGN_ROOMS.filter(r => !ROOMS.includes(r))).toEqual([]);
});
test('wall units sit between two windows and never in front of a balcony', () => {
  let n = 0; for (let k = 0; k < 400; k++) { const s = k / 400, q = wallUnits(0, s, 16), b = balconies(0, s, 16); q?.(20, (u, h) => { n++; expect(u).toBeGreaterThan(1); expect(u).toBeLessThan(19); expect(h).toBeGreaterThan(3); expect(h).toBeLessThan(15); if (b) { const c = Math.max(1, Math.floor(20 / b.bay + .3)), i = Math.round(u / 20 * c), f = (v: number) => { v = v * .618034 + s * 97; return v - Math.floor(v); }; expect(Math.max(f(i), f(i - 1))).toBeLessThan(b.min); } }); }
  expect(n).toBeGreaterThan(300); for (const k of [1, 3, 5, 8, 10]) expect(wallUnits(k, .5, 16)).toBeNull();
});
test('a wall ends in a parapet above the roof, on far tiles it does not', async () => {
  const t = await loadTile('0_0'), top = (d: number) => { let caps = 0, high = 0; for (const g of buildTile(t, d).buildings) for (let i = 0; i < g.pos.length / 3; i++) { const w = g.attrs.aB.data[i * 4 + 3]; if (w > 1.5) caps++; else if (w < .5 && g.attrs.aFace.data[i * 4 + 1] > g.attrs.aFace.data[i * 4 + 3] + .5) high++; } return [caps, high]; };
  const [c, h] = top(1); expect(c).toBeGreaterThan(1000); expect(h).toBeGreaterThan(300); expect(top(0)).toEqual([0, 0]);
});
