import { describe, expect, it } from 'vitest';
import { Walkers } from '../src/core/walkers';
import { packPavement } from '../src/core/pavement';
import { buildTile, kerbTop, type Geo } from '../src/render/mesh';
import { loadWorld, square } from './util';

/** Heights of what is drawn: pavement, road and ground, straight from the triangles. */
function drawn(list: { ox: number; oy: number; g: (Geo | null)[] }[]) {
  const cell = new Map<number, number[]>(), T: number[] = [], key = (x: number, y: number) => Math.floor(x / 4) * 1e5 + Math.floor(y / 4);
  for (const { ox, oy, g } of list) for (const m of g) if (m) for (let i = 0; i < m.idx.length; i += 3) {
    const p = [0, 1, 2].map(k => { const v = m.idx[i + k] * 3; return [ox + m.pos[v], oy - m.pos[v + 2], m.pos[v + 1]]; }), n = T.length, x = p.map(q => q[0]), y = p.map(q => q[1]); if (Math.abs((x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])) < 1e-4) continue; T.push(...p.flat());
    for (let a = Math.floor(Math.min(...x) / 4); a <= Math.floor(Math.max(...x) / 4); a++) for (let b = Math.floor(Math.min(...y) / 4); b <= Math.floor(Math.max(...y) / 4); b++) { const k = key(a * 4, b * 4), l = cell.get(k); if (l) l.push(n); else cell.set(k, [n]); }
  }
  return (x: number, y: number, top: number) => { let best = -1e9; for (const n of cell.get(key(x, y)) ?? []) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = T.slice(n, n + 9), D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy), u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / D, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / D; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue; /* a millimetre over the seam of two pieces */ const z = u * az + v * bz + (1 - u - v) * cz; if (z < top && z > best) best = z; } return best; };
}
describe('feet of the people in the street', () => {
  it.each([['Karama', 471, 333], ['Downtown', -3300, -4700], ['Marina', -15600, -17300], ['Deira', -240, 2700]] as const)('stand on what is drawn: %s', async (_, x, y) => {
    const X = Math.floor((x - 230) / 1000), Y = Math.floor((y - 230) / 1000), w = await loadWorld(square(X, Y, Math.floor((x + 230) / 1000), Math.floor((y + 230) / 1000))), h = drawn([...w.tiles.values()].map(t => { const m = buildTile(t, 0, null); t.pave = packPavement(t.sidewalks, t.fillets, kerbTop(t)); return { ox: t.ox, oy: t.oy, g: [m.walk, m.road, m.ground] }; }));
    let seed = 11; const k = new Walkers(w, () => (seed = (seed * 16807) % 2147483647) / 2147483647), bad: string[] = []; let n = 0; for (let i = 0; i < 600; i++) { k.step(.1, { x, y, h: 0 }, 90, !i, { clear: () => true }); if (i % 60) continue; for (const q of k.peds) { if (q.seat) continue; n++; const g = h(q.x, q.y, q.z + .5), d = q.z - g; if (Math.abs(d) > .03) bad.push(`${d > 0 ? 'floats' : 'sinks'} ${(d * 100).toFixed(0)} cm at ${q.x.toFixed(1)} ${q.y.toFixed(1)}${q.cross ? ' on a crossing' : ''}`); } }
    expect(n).toBeGreaterThan(300); expect(bad).toEqual([]);
  }, 240000);
  it.each([['Karama', 471, 333], ['Downtown', -3300, -4700]] as const)('nobody stands in somebody else, at crossings too: %s', async (_, x, y) => {
    const w = await loadWorld(square(Math.floor((x - 230) / 1000), Math.floor((y - 230) / 1000), Math.floor((x + 230) / 1000), Math.floor((y + 230) / 1000))); for (const t of w.tiles.values()) t.pave = packPavement(t.sidewalks, t.fillets, kerbTop(t));
    let seed = 11, n = 0, two = 0; const k = new Walkers(w, () => (seed = (seed * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 1800; i++) { k.step(.1, { x, y, h: 0 }, 90, !i, { clear: () => true }); n += k.peds.length; k.peds.forEach((p, a) => { for (let b = 0; b < a; b++) if (Math.hypot(p.x - k.peds[b].x, p.y - k.peds[b].y) < .36) two++; }); }
    expect(n).toBeGreaterThan(50000); expect(two / n, 'share of the time').toBeLessThan(.004); // was .010 in Karama and .028 Downtown; the rest is people who pass each other
  }, 240000);
});
