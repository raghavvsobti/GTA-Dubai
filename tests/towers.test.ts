import { describe, expect, test } from 'vitest';
import { STYLES, dressTower, seedFor, skylineRows } from '../src/core/towers';
import type { Building } from '../src/core/types';
import { convex, look, shopUnits, sideOf, stepped, wallsOf } from '../src/render/grammar';
import { rowHouses, withRows } from '../src/render/rows';
import { loadTile } from './util';

const area = (r: ArrayLike<number>) => { let a = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) a += r[k] * r[i + 1] - r[i] * r[k + 1]; return Math.abs(a) / 2; };
const box = (w: number, d: number, h: number, kind = 0, seed = 4321): Building => ({ h, kind, seed, mh: 0, flags: 0, rings: [Float32Array.of(0, 0, w, 0, w, d, 0, d)], minx: 0, miny: 0, maxx: w, maxy: d });

describe('towers that people know', () => {
  test('stand where the map has them and end at the height of the map', async () => {
    let n = 0; for (const k of ['-3_-4', '-3_-5', '-2_-3']) for (const b of (await loadTile(k)).buildings) { if (!b.shape) continue; n++; const s = stepped(b)!; expect(s.length).toBeGreaterThan(1); for (const e of s) { expect(e.top).toBeLessThanOrEqual(b.h + .01); expect(e.top).toBeGreaterThan(e.from); expect(area(e.ring)).toBeLessThanOrEqual(area(b.rings[0]) * 1.001); } } expect(n).toBeGreaterThan(8);
  });
  test('the seed gives the glass, the frame and the solid sides of the photo', () => {
    for (const [id, q] of Object.entries(STYLES)) { const b = box(32, 34, 220); dressTower(b, id); const l = look(b.kind, b.seed / 65536, b.h, true, false, b.paint!); expect(l.curtain, id).toBe(q.glass !== undefined); expect(sideOf(l, 40) > 0, id).toBe(!!q.sides); expect(seedFor(b.seed, q)).toBe(b.seed); }
  });
  test('the hotel with two legs is open between them and closed above', () => { const b = box(60, 26, 153); dressTower(b, 'dusit'); const s = stepped(b)!, at = (z: number) => s.filter(e => e.from <= z && e.top > z); expect(at(20).length).toBe(2); expect(at(120).length).toBe(1); expect(at(20).reduce((a, e) => a + area(e.ring), 0)).toBeLessThan(60 * 26 * .9); });
  test('a tower on a wide outline gets a base and a slim shaft inside it', () => { const b = box(80, 70, 110, 2), s = stepped(b)!; expect(s[0].top).toBeLessThan(30); expect(area(s[0].ring)).toBe(5600); expect(area(s[1].ring)).toBeLessThan(2700); expect(s[s.length - 1].top).toBe(110); });
  test('the far skyline shows them with their steps', () => { const l = skylineRows([[-2013, -3128, 28, 29, 58, 242, 5], [9000, 9000, 40, 40, 0, 150, 6]]); expect(l.length).toBe(9); expect(l[8]).toEqual([9000, 9000, 40, 40, 0, 150, 6]); expect(Math.max(...l.map(r => r[5]))).toBe(242); expect(l[6][2]).toBeLessThan(6); });
});
describe('rows of houses', () => {
  test('cover the block of the map and keep every shop unit in its place', () => {
    for (let seed = 7; seed < 65536; seed += 2503) for (const L of [36, 48, 62, 95]) {
      const b = box(L, 18, 17, 0, seed), l = rowHouses(b); if (!l) continue; expect(l.length).toBeGreaterThan(1); expect(l.reduce((a, h) => a + area(h.rings[0]), 0)).toBeCloseTo(area(b.rings[0]), 1);
      const { w } = shopUnits(L); for (const h of l) { expect(convex(h.rings[0])).toBe(true); expect(look(h.kind, h.seed / 65536, h.h).shops).toBe(true); expect(Math.abs(h.h - b.h)).toBeLessThan(4.2); const f = wallsOf(h.rings[0], true).find(q => q.dx > .99)!; expect(shopUnits(f.L).w).toBeCloseTo(w, 4); expect(f.x0 / w).toBeCloseTo(Math.round(f.x0 / w), 4); }
      expect(new Set(l.map(h => h.seed)).size).toBe(l.length);
    }
  });
  test('Al Karama has them, the outlines for the car stay whole', async () => { const t = await loadTile('0_0'), n = t.buildings.length, q = withRows(t); expect(q.buildings.length).toBeGreaterThan(n + 20); expect(t.buildings.length).toBe(n); });
});
