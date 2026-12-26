import { expect, test } from 'vitest';
import { CAR, ITEM, Item } from '../src/core/parked';
import { inside } from '../src/core/vehicle';
import { World } from '../src/core/world';
import { FENCE, TRACK } from '../src/render/plotLayout';
import { loadTile } from './util';

const near = (p: Float32Array, n: number, f: (x: number, y: number, o: number) => void) => { for (let o = 0; o < p.length; o += n) f(p[o], p[o + 1], o); };

test('no car stands in a lane where people walk: from every parked car a road or a car park is in reach, straight and with no house between', async () => {
  // Gold Souk, Spice Souk and Perfume Souk, Al Fahidi, Al Seef: 28 m. Tiles with open sand, where rows of cars stand further in: 48 m.
  for (const [k, far] of [['-1_2', 28], ['0_2', 28], ['-1_1', 48], ['0_1', 48], ['1_1', 48]] as const) {
    const t = await loadTile(k), w = new World(); w.add(t); const s = t.street!, bad: string[] = [];
    for (let i = 0; i < s.cars.n; i++) {
      const X0 = s.cars.d[i * CAR], Y0 = s.cars.d[i * CAR + 1], x = t.ox + X0, y = t.oy + Y0; if (t.ground.some(g => g.k === 11 && inside(g.rings[0], X0, Y0))) continue; let ok = false;
      for (let a = 0; a < 72 && !ok; a++) { const c = Math.cos(a * Math.PI / 36), q = Math.sin(a * Math.PI / 36); for (let d = 1; d < far; d += .7) { const X = x + c * d, Y = y + q * d; if (w.edgesNear(X, Y).some(e => Math.abs(w.project(e, X, Y).d) < e.hw + .6)) { ok = true; break; } if (d > 3 && t.buildings.some(b => X - t.ox > b.minx && X - t.ox < b.maxx && Y - t.oy > b.miny && Y - t.oy < b.maxy && b.mh < 2 && inside(b.rings[0], X - t.ox, Y - t.oy))) break; } }
      if (!ok) bad.push(`${x.toFixed(0)},${y.toFixed(0)}`);
    }
    expect(bad, k).toEqual([]);
  }
});

test('fences and tyre tracks stay off roads, houses and the empty ground at the Marina, inside the budget', async () => {
  let fence = 0, ruts = 0; for (const k of ['0_0', '1_0', '2_-2', '-3_-6', '-8_-9', '-17_-20', '-15_-32', '1_-9']) {
    const t = await loadTile(k), w = new World(); w.add(t); const p = t.street!.plots!; fence += p.fence.length / FENCE; ruts += p.tracks.length / TRACK; expect(p.fence.length / FENCE).toBeLessThanOrEqual(900); expect(p.tracks.length / TRACK).toBeLessThanOrEqual(1100);
    for (const [q, n] of [[p.fence, FENCE], [p.tracks, TRACK]] as const) near(q, n, (x, y) => {
      for (const e of w.edgesNear(t.ox + x, t.oy + y)) if (e.lev === 0) expect(Math.abs(w.project(e, t.ox + x, t.oy + y).d), `${k} ${x} ${y}`).toBeGreaterThan(e.hw - .1);
      expect(t.buildings.some(b => b.mh < 2 && x > b.minx && x < b.maxx && y > b.miny && y < b.maxy && inside(b.rings[0], x, y)), `${k} in a house at ${x} ${y}`).toBe(false); expect(Math.hypot(t.ox + x + 16636, t.oy + y + 19763)).toBeGreaterThan(150);
    });
  } expect(fence).toBeGreaterThan(50); expect(ruts).toBeGreaterThan(200);
});

test('no tree or shrub grows on a pitch or on the race track at Meydan', async () => {
  const t = await loadTile('0_-10'), turf = t.ground.filter(g => g.k === 7); expect(turf.some(g => g.rings.length > 1)).toBe(true); const mapped = new Set(t.palms.map(p => `${Math.fround(p.x)} ${Math.fround(p.y)}`));
  near(t.street!.items.d.subarray(0, t.street!.items.n * ITEM), ITEM, (x, y, o) => { if (t.street!.items.d[o + 5] < Item.BIN && !mapped.has(`${x} ${y}`)) expect(turf.some(g => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => inside(g.rings[0], x + a, y + b) && !g.rings.slice(1).some(h => inside(h, x + a, y + b)))), `${x} ${y}`).toBe(false); });
});
