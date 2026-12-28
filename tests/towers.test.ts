import { describe, expect, test } from 'vitest';
import { STYLES, dressTower, seedFor, skylineRows } from '../src/core/towers';
import type { Building } from '../src/core/types';
import { convex, look, shopUnits, sideOf, stepped, wallsOf } from '../src/render/grammar';
import { rowHouses, withRows } from '../src/render/rows';
import rows from '../data/towers.json';
import { inset, narrower, within } from '../src/render/shrink';
import { loadTile } from './util';

const area = (r: ArrayLike<number>) => { let a = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) a += r[k] * r[i + 1] - r[i] * r[k + 1]; return Math.abs(a) / 2; };
const box = (w: number, d: number, h: number, kind = 0, seed = 4321): Building => ({ h, kind, seed, mh: 0, flags: 0, rings: [Float32Array.of(0, 0, w, 0, w, d, 0, d)], minx: 0, miny: 0, maxx: w, maxy: d });

describe('towers that people know', () => {
  test('stand where the map has them and end at the height of the map', async () => {
    let n = 0; for (const k of ['-3_-4', '-3_-5', '-2_-3']) for (const b of (await loadTile(k)).buildings) { if (!b.shape) continue; n++; const s = stepped(b)!; expect(s.length).toBeGreaterThan(1); for (const e of s) { expect(e.top).toBeLessThanOrEqual(b.h + .01); expect(e.top).toBeGreaterThan(e.from); expect(area(e.ring)).toBeLessThanOrEqual(area(b.rings[0]) * 1.001); } } expect(n).toBeGreaterThan(8);
  });
  test('no step of any of them leaves the one below, nor the boxes of the far skyline', async () => {
    const keys = [...new Set((rows as [number, number, string][]).map(([x, y]) => `${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`))]; let n = 0, slim = 0, of = 0;
    for (const k of keys) for (const b of (await loadTile(k)).buildings) { if (!b.shape) continue; n++; const s = stepped(b); if (!s) continue;
      for (const [i, e] of s.entries()) { const name = `${k} ${i} ${b.h}`; expect(within(e.ring, b.rings[0], .02), name).toBe(true); if (b.shape.legs || b.shape.twin || b.shape.twist || !i) continue; expect(within(e.ring, s[i - 1].ring, .02), name).toBe(true); expect(e.from).toBeCloseTo(s[i - 1].top, 6); }
      /* a step that the photo shows is there, also on an outline with notches */ const want = b.shape.steps?.at(-1)![1] ?? 1; if (want < .75 && !b.shape.legs) { of++; if (area(s.at(-1)!.ring) < area(b.rings[0]) * .85) slim++; } }
    /* the other rows give only colour and glass, or the map draws the tower in parts */ expect(n).toBeGreaterThan(38); expect(slim / of).toBeGreaterThan(.9);
    for (const q of Object.values(STYLES)) if (q.steps) for (let i = 1; i < q.steps.length; i++) { expect(q.steps[i][1]).toBeLessThanOrEqual(q.steps[i - 1][1]); expect(q.steps[i][0]).toBeGreaterThan(q.steps[i - 1][0]); }
  }, 120000);
  test('a wall moves inwards by the same distance everywhere, also in a notch', () => {
    const u = Float32Array.of(0, 0, 60, 0, 60, 40, 40, 40, 40, 20, 20, 20, 20, 40, 0, 40), o = inset(u, 3)!; expect(o.length).toBe(16); for (const [x, y] of [[3, 3], [57, 3], [57, 37], [43, 37], [43, 17], [17, 17], [17, 37], [3, 37]]) expect(o.some((v, i) => i % 2 === 0 && Math.abs(v - x) < 1e-3 && Math.abs(o[i + 1] - y) < 1e-3)).toBe(true); expect(within(o, u)).toBe(true); expect(within(u, o)).toBe(false); expect(inset(u, 11)).toBeNull(); expect(within(narrower(u, .2, u), u)).toBe(true);
  });
  test('the seed gives the glass, the frame and the solid sides of the photo', () => {
    for (const [id, q] of Object.entries(STYLES)) { const b = box(32, 34, 220); dressTower(b, id); const l = look(b.kind, b.seed / 65536, b.h, true, false, b.paint!); expect(l.curtain, id).toBe(q.glass !== undefined); expect(sideOf(l, 40) > 0, id).toBe(!!q.sides); expect(seedFor(b.seed, q)).toBe(b.seed); }
  });
  test('the hotel with two legs is open between them and closed above', () => { const b = box(60, 26, 153); dressTower(b, 'dusit'); const s = stepped(b)!, at = (z: number) => s.filter(e => e.from <= z && e.top > z); expect(at(20).length).toBe(2); expect(at(120).length).toBe(1); expect(at(20).reduce((a, e) => a + area(e.ring), 0)).toBeLessThan(60 * 26 * .9); });
  test('a tower on a wide outline gets a base and a slim shaft inside it', () => { const b = box(80, 70, 110, 2), s = stepped(b)!; expect(s[0].top).toBeLessThan(30); expect(area(s[0].ring)).toBe(5600); expect(area(s[1].ring)).toBeLessThan(2700); expect(s[s.length - 1].top).toBe(110); });
  test('the far skyline shows them with their steps', () => { const l = skylineRows([[-2013, -3128, 28, 29, 58, 242, 5], [9000, 9000, 40, 40, 0, 150, 6]], { add: [], drop: [] }), n = STYLES.tower.steps!.length; expect(l.length).toBe(n + 2); expect(l[n + 1]).toEqual([9000, 9000, 40, 40, 0, 150, 6]); expect(Math.max(...l.map(r => r[5]))).toBe(242); expect(l[n][2]).toBeLessThan(6); });
});
describe('towers that the map draws in parts', () => {
  test('one with a shape of its own takes the place of its tallest part, the others get its colours', async () => {
    const t = await loadTile('-2_-3'), at = (x: number, y: number) => t.buildings.filter(b => b.shape && x - t.ox > b.minx && x - t.ox < b.maxx && y - t.oy > b.miny && y - t.oy < b.maxy).map(b => b.h);
    expect(at(-1655, -2095)).toContain(255); expect(at(-1787, -2383)).toContain(269); expect(at(-1771, -2359)).toContain(204);
    const f = t.parts.filter(p => p.paint === STYLES.fairmont.rgb); expect(f.length).toBeGreaterThan(5); expect(f.filter(p => p.roof === 1).length).toBe(4); expect(f.some(p => p.ribs)).toBe(true);
  });
  test('the wrong height of the map gives way to the one of the row', async () => { const t = await loadTile('-3_-3'), b = t.buildings.find(b => b.shape && b.minx + t.ox < -2092 && b.maxx + t.ox > -2092 && b.miny + t.oy < -2893 && b.maxy + t.oy > -2893)!; expect(b.h).toBe(95); });
  test('they stand in the far skyline too, once', () => { const l = skylineRows([]); for (const [x, y, h] of [[-1655, -2095, 255], [-3180, -4609, 303], [-3201, -5071, 282]]) expect(Math.max(...l.filter(r => Math.hypot(r[0] - x, r[1] - y) < 30).map(r => r[5]))).toBe(h); });
  test('two towers side by side end in two crowns inside the outline', () => { const b = box(64, 20, 200); dressTower(b, 'shangrila'); const s = stepped(b)!; expect(s.filter(e => e.top === 200).length).toBe(2); for (const e of s) expect(within(e.ring, b.rings[0], .02)).toBe(true); });
  test('a twisted tower has no gap between its pieces', () => { const b = box(40, 40, 303); dressTower(b, 'twisted'); const s = stepped(b)!; expect(s.length).toBeGreaterThan(12); expect(s.at(-1)!.top).toBe(303); for (let i = 1; i < s.length; i++) expect(s[i].from).toBeCloseTo(s[i - 1].top, 6); });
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
