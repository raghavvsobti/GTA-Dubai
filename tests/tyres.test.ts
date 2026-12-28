import { expect, it } from 'vitest';
import { Footing, footing } from '../src/core/footing';
import { packPavement } from '../src/core/pavement';
import { buildTile, kerbTop, type Geo } from '../src/render/mesh';
import { loadWorld, square } from './util';

/** Tyres and legs never go into the road: the height that cars and people are drawn at, against the triangles of road, pavement, islands and ground. */
/** Heights of what is drawn: pavement, road and ground, straight from the triangles. */
function drawn(list: { ox: number; oy: number; g: (Geo | null)[] }[]) {
  const cell = new Map<number, number[]>(), T: number[] = [], key = (x: number, y: number) => Math.floor(x / 4) * 1e5 + Math.floor(y / 4);
  for (const { ox, oy, g } of list) for (const m of g) if (m) for (let i = 0; i < m.idx.length; i += 3) {
    const p = [0, 1, 2].map(k => { const v = m.idx[i + k] * 3; return [ox + m.pos[v], oy - m.pos[v + 2], m.pos[v + 1]]; }), n = T.length, x = p.map(q => q[0]), y = p.map(q => q[1]); if (Math.abs((x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])) < 1e-4) continue; T.push(...p.flat());
    for (let a = Math.floor(Math.min(...x) / 4); a <= Math.floor(Math.max(...x) / 4); a++) for (let b = Math.floor(Math.min(...y) / 4); b <= Math.floor(Math.max(...y) / 4); b++) { const k = key(a * 4, b * 4), l = cell.get(k); if (l) l.push(n); else cell.set(k, [n]); }
  }
  return (x: number, y: number, top: number) => { let best = -1e9; for (const n of cell.get(key(x, y)) ?? []) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = T.slice(n, n + 9), D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy), u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / D, v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / D; if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue; /* a millimetre over the seam of two pieces */ const z = u * az + v * bz + (1 - u - v) * cz; if (z < top && z > best) best = z; } return best; };
}
const PLACES = [['Karama', 471, 333], ['Downtown', -3300, -4700], ['Marina', -15600, -17300], ['Deira', -240, 2700], ['Trade Centre', -1200, -1700], ['Sheikh Zayed Road', -5000, -7500], ['Hatta', 82684, -49406], ['Mirdif', 12000, -3000]] as const;
it.each(PLACES)('tyres and legs stay on top of what is drawn: %s', async (_, x, y) => {
  const w = await loadWorld([`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`]), h = drawn([...w.tiles.values()].map(t => { const m = buildTile(t, 1, null); t.pave = packPavement(t.sidewalks, t.fillets, kerbTop(t), t.medians); return { ox: t.ox, oy: t.oy, g: [m.walk, m.road, m.ground] }; })), f = new Footing(w), o = footing();
  let n = 0; const deep: string[] = [], high: string[] = [];
  for (const t of w.tiles.values()) for (const e of t.edges) for (let s = 1; s < e.len; s += 5) for (const u of [-1.15, -.92, -.6, 0, .6, .92, 1.15]) {
    const p = w.at(e, 1, s, u * e.hw); if (p.x < t.ox + 5 || p.x > t.ox + 995 || p.y < t.oy + 5 || p.y > t.oy + 995) continue; n++;
    const z = f.at(p.x, p.y, w.surface(p.x, p.y, p.z, e).z, o, .45).z, d = z - h(p.x, p.y, z + .45); if (d < -.05 && d > -1e6) deep.push(`${(d * 100).toFixed(0)} cm at ${p.x.toFixed(1)}, ${p.y.toFixed(1)} on ${e.id}, ${u}`); else if (d > .08 && d < 1e6) high.push(`${(d * 100).toFixed(0)} cm at ${p.x.toFixed(1)}, ${p.y.toFixed(1)} on ${e.id}, ${u}`);
  }
  expect(n).toBeGreaterThan(10000); expect(deep.length / n, deep.slice(0, 5).join('; ')).toBeLessThan(.002); // 3 to 5 % before; what is left are single spots, such as the foot of a pillar under a bridge
  expect(high.length / n, high.slice(0, 5).join('; ')).toBeLessThan(.0045);
}, 240000);
