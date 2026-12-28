import { describe, expect, it } from 'vitest';
import { Item, ITEM, type Rows } from '../src/core/parked';
import { inside } from '../src/core/vehicle';
import { layoutStreet } from '../src/render/streetLayout';
import { squareShapes } from '../src/render/squares';
import { loadTile } from './util';

const each = (r: Rows, n: number, f: (d: Float32Array, o: number) => void) => { for (let i = 0; i < r.n; i++) f(r.d, i * n); };
const OURS = [Item.BED, Item.PARK_LAMP, Item.KIOSK] as number[];
describe('empty paving between the towers', () => {
  it.each(['-3_-4', '-3_-6', '-16_-18'])('gets beds, lamps and kiosks in tile %s, none on a road, a footway or in a wall', async key => {
    const t = await loadTile(key), s = layoutStreet(t, null), l: [number, number, number][] = []; let walk = 0; each(s.items, ITEM, (d, o) => { if (OURS.includes(d[o + 5])) l.push([d[o], d[o + 1], d[o + 5]]); });
    expect(l.filter(q => q[2] === Item.BED).length).toBeGreaterThan(300); expect(l.filter(q => q[2] === Item.BED).length).toBeLessThanOrEqual(1505); expect(l.filter(q => q[2] === Item.PARK_LAMP).length).toBeGreaterThan(60);
    /* boxes first and one expect at the end: a call of expect for each piece of road took a minute on a busy machine */ const hall: string[] = [], lane: string[] = [], box = (r: ArrayLike<number>) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return [a, b, c, d]; }, paths = t.sidewalks.map(q => ({ q, b: box(q[0]) }));
    for (const [x, y, k] of l) {
      const r = k === Item.BED ? 1.3 : .3; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { for (const { q, b: B } of paths) { if (x + a < B[0] || y + b < B[1] || x + a > B[2] || y + b > B[3]) continue; let c = 0; for (const r of q) if (inside(r, x + a, y + b)) c++; if (c % 2) walk++; } for (const b_ of t.buildings) if (x > b_.minx - 2 && x < b_.maxx + 2 && y > b_.miny - 2 && y < b_.maxy + 2) if (inside(b_.rings[0], x + a, y + b)) hall.push(`${x},${y}`); }
      for (const e of t.edges) { if (e.flags & 264) continue; for (let i = 1; i < e.x.length; i++) { const ax = e.x[i - 1] - t.ox, ay = e.y[i - 1] - t.oy, dx = e.x[i] - t.ox - ax, dy = e.y[i] - t.oy - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); if (!(Math.hypot(ax + dx * u - x, ay + dy * u - y) > e.hw + r)) lane.push(`${e.id} ${x},${y}`); } }
    }
    expect(hall).toEqual([]); expect(lane).toEqual([]);
  }, 60000);
  it('leaves a way through: no row is longer than five pieces', async () => {
    const t = await loadTile('-3_-4'), b: number[][] = []; each(layoutStreet(t, null).items, ITEM, (d, o) => { if (d[o + 5] === Item.BED) b.push([d[o], d[o + 1]]); }); const seen = new Set<number>();
    b.forEach((_, i) => { if (seen.has(i)) return; const l = [i]; seen.add(i); for (const k of l) b.forEach((q, j) => { if (!seen.has(j) && Math.hypot(q[0] - b[k][0], q[1] - b[k][1]) < 3) { seen.add(j); l.push(j); } }); expect(l.length).toBeLessThanOrEqual(5); });
  });
  it('are cheap shapes that stand on the ground', () => { for (const [k, [a, b]] of squareShapes()) { a.computeBoundingBox(); expect(a.boundingBox!.min.y).toBeCloseTo(0, 5); expect(a.index!.count / 3).toBeLessThanOrEqual(k === Item.KIOSK ? 190 : 90); expect(b.index!.count).toBeLessThan(a.index!.count + 1); } });
  it('stay out of the old streets, where every free metre is a car park', async () => {
    const count = async (key: string, x: number, y: number, r: number) => { let n = 0; each(layoutStreet(await loadTile(key), null).items, ITEM, (d, o) => { if (d[o + 5] === Item.BED && Math.hypot(d[o] - x, d[o + 1] - y) < r) n++; }); return n; };
    /* Al Karama up to where five towers of 41 to 79 m begin, 97 m north, a street east of it, Al Satwa */ expect(await count('0_0', 62, 83, 95)).toBe(0); expect(await count('1_0', 500, 500, 700)).toBe(0); expect(await count('-2_1', 500, 500, 700)).toBe(0);
  });
});
