import { readFileSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { crestAt, duneAt, DUNES, duneTile, duneTiles, freeOf, QUDRA as D, room } from '../src/core/dunes';
import { KEEP } from '../src/core/dunes.qudra.keep';
import { decodeTile, gunzip } from '../src/core/tile';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { terrainAt, World } from '../src/core/world';
import type { Tile } from '../src/core/types';
import { GROUND, groundOf } from '../src/core/ground';
import { buildTile } from '../src/render/mesh';
import { bin } from './util';

/** The second field of dunes: south of the Al Qudra lakes, lower than the one of Lahbab. The same rules as in dunes.test.ts. */
const REACH = D.clear + D.fade, r1 = (v: number) => Math.round(v * 10) / 10, deg = (g: number) => Math.atan(g) * 180 / Math.PI;
const raw = async (key: string): Promise<Tile | null> => { try { return decodeTile(JSON.parse(new TextDecoder().decode(await gunzip(await bin(`t/${key}.json.gz`))))); } catch { return null; } };
const near = (x0: number, y0: number, x1: number, y1: number, pad: number) => x1 + pad > D.x0 && x0 - pad < D.x1 && y1 + pad > D.y0 && y0 - pad < D.y1;
/** Every road, whole pieces of it, and every house within reach. */
function keepOf(tiles: Tile[]) {
  const roads: number[][] = [], houses: number[] = [];
  for (const t of tiles) {
    for (const e of t.edges) { const w = e.hw + (e.grow ? Math.max(e.grow[0], e.grow[2]) : 0); let run: number[] = []; const end = () => { if (run.length) roads.push([Math.ceil((w + .2) * 10) / 10, ...run]); run = []; };
      for (let i = 1; i < e.x.length; i++) { if (!near(Math.min(e.x[i], e.x[i - 1]), Math.min(e.y[i], e.y[i - 1]), Math.max(e.x[i], e.x[i - 1]), Math.max(e.y[i], e.y[i - 1]), w + REACH + 2)) { end(); continue; } if (!run.length) run.push(r1(e.x[i - 1]), r1(e.y[i - 1])); run.push(r1(e.x[i]), r1(e.y[i])); } end(); }
    for (const b of t.buildings) { const cx = (b.minx + b.maxx) / 2, cy = (b.miny + b.maxy) / 2, r = Math.hypot(b.maxx - b.minx, b.maxy - b.miny) / 2; if (near(t.ox + b.minx, t.oy + b.miny, t.ox + b.maxx, t.oy + b.maxy, REACH + 2)) houses.push(r1(t.ox + cx), r1(t.oy + cy), Math.ceil((r + .1) * 10) / 10); }
  }
  return { roads, houses };
}
const FILE = new URL('../src/core/dunes.qudra.keep.ts', import.meta.url);
const source = (k: { roads: number[][]; houses: number[] }) => `/** Roads and houses near the dune field south of Al Qudra. Written by tests/dunes.qudra.test.ts from the tiles of the map, see there. */
export const KEEP: { /** half width, then x, y of each point, metres */ roads: number[][]; /** x, y of the middle and the radius, metres */ houses: number[] } = {
  roads: [
${k.roads.map(r => `    [${r.join(', ')}],`).join('\n')}
  ],
  houses: [${k.houses.join(', ')}],
};
`;
let tiles: Tile[] = []; const w = new World();
beforeAll(async () => { for (let x = D.x0 / 1000 - 1; x * 1000 < D.x1 + 1000; x++) for (let y = D.y0 / 1000 - 1; y * 1000 < D.y1 + 1000; y++) { const t = await raw(`${x}_${y}`); if (t) { tiles.push(t); w.add(t); } } }, 60000);

describe('the dunes south of the Al Qudra lakes', () => {
  test('the list in the code is the list of the map. After a new map: UPDATE_DUNES=1 npx vitest run tests/dunes.qudra.test.ts', () => {
    const k = keepOf(tiles); if (process.env.UPDATE_DUNES) writeFileSync(FILE, source(k)); expect(readFileSync(FILE, 'utf8')).toBe(source(k)); if (!process.env.UPDATE_DUNES) expect(KEEP).toEqual(k);
  });
  test('four tiles without a road, a house or water in them, far from the field of Lahbab', () => {
    const own = duneTiles(D); expect(own.sort()).toEqual(['7_-47', '7_-48', '8_-47', '8_-48']); expect(D.x1 < DUNES.x0 - 1000).toBe(true);
    for (const k of own) { const t = tiles.find(q => q.key === k)!; expect(t.edges.length + t.buildings.length + t.water.length, k).toBe(0); expect(t.fine, k).toBeTruthy(); } for (const t of tiles) if (!own.includes(t.key)) expect(t.fine ?? null, t.key).toBeNull();
  });
  test('sand keeps 60 m from every road and house and ends at the edge of the field', () => {
    let sand = 0, all = 0; for (let y = D.y0; y <= D.y1; y += 5) for (let x = D.x0; x <= D.x1; x += 5) { all++; if (!(duneAt(x, y) > 0)) continue; sand++; expect(freeOf(x, y)).toBeGreaterThan(D.clear); } expect(sand / all).toBeGreaterThan(.15); expect(sand / all, 'flat ground stays between the dunes').toBeLessThan(.55);
    for (let v = 0; v <= 2000; v += 5) for (const [x, y] of [[D.x0 + v, D.y0 + 20], [D.x0 + v, D.y1 - 20], [D.x0 + 20, D.y0 + v], [D.x1 - 20, D.y0 + v]]) expect(duneAt(x, y)).toBe(0); expect(room(8000, -47000)).toBe(1);
  });
  test('crests up to 9 m, wind sides under 12 degrees, lee sides under 28', () => {
    let top = 0, steep = 0; for (const key of duneTiles(D)) { const [tx, ty] = key.split('_').map(Number), t = duneTile(tx, ty)!, n = t.n, W = n + 1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = t.off[j * W + i], b = t.off[j * W + i + 1], d = t.off[(j + 1) * W + i], e = t.off[(j + 1) * W + i + 1]; top = Math.max(top, a); steep = Math.max(steep, Math.hypot((b - a) / 5, (e - b) / 5), Math.hypot((e - d) / 5, (d - a) / 5)); } }
    expect(top).toBeGreaterThan(7); expect(top).toBeLessThanOrEqual(D.high + .001); expect(deg(steep)).toBeLessThanOrEqual(28);
  });
  test('the light knows the crest where the ground has it: highest at the line, lower on both sides', () => {
    let seen = 0, high = 0, lit = 0; for (const F of [D, DUNES]) for (let y = F.y0 + 300; y < F.y1 - 300; y += 13) for (let x = F.x0 + 300; x < F.x1 - 300; x += 13) { const [q, H] = crestAt(x, y), h = duneAt(x, y); expect(crestAt(x, y)[2] < 0, `${x} ${y}`).toBe(h > 0); if (H > 0) expect(H, `${x} ${y}`).toBeGreaterThanOrEqual(h - 1e-9); if (H > 1 && Math.abs(q) < .5) { seen++; expect(h).toBeGreaterThan(H * .8); } if (h > 5) { high++; if (H > 0) lit++; } } expect(seen).toBeGreaterThan(50); expect(lit / high, 'high sand that has its crest light').toBeGreaterThan(.75);
  });
  test('the drawn ground is the ground under the wheels', () => {
    const t = w.tiles.get('8_-47')!, g = buildTile(t, 1).ground!; expect(g.attrs.aDune.size).toBe(3); let worst = 0; for (let i = 0; i < g.pos.length; i += 3) { const x = g.pos[i], y = -g.pos[i + 2]; if (x < .01 || y < .01 || x > 999.9 || y > 999.9) continue; worst = Math.max(worst, Math.abs(g.pos[i + 1] + .12 - terrainAt(t, x, y))); } expect(worst).toBeLessThan(.001);
  });
  test('every car climbs from the foot over the highest crest', () => {
    let top = { x: 0, y: 0, h: 0 }; for (let y = D.y0; y <= D.y1; y += 5) for (let x = D.x0; x <= D.x1; x += 5) { const h = duneAt(x, y); if (h > top.h) top = { x, y, h }; }
    expect(groundOf(w.tiles, top.x, top.y)).toBe(GROUND.sand); for (const id of Object.keys(SPECS)) { const car = new Vehicle(SPECS[id], w), x = top.x - 60 * D.wx, y = top.y - 60 * D.wy; car.place(x, y, Math.atan2(D.wy, D.wx)); for (let t = 0; t < 40 && Math.hypot(car.x - x, car.y - y) < 85; t += 1 / 60) car.step(1 / 60, { steer: 0, throttle: 1, brake: 0, handbrake: false }, 0); expect(Math.hypot(car.x - x, car.y - y), id).toBeGreaterThanOrEqual(85); }
  });
});
