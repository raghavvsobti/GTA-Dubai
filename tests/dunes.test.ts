import { readFileSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { DESERT } from '../src/game/explore';
import { DUNES, duneAt, duneTile, duneTiles, freeOf, room, roughAt } from '../src/core/dunes';
import { KEEP } from '../src/core/dunes.keep';
import { decodeTile, gunzip } from '../src/core/tile';
import type { Tile } from '../src/core/types';
import { buildTile, type Geo } from '../src/render/mesh';
import { tapers } from '../src/core/tapers';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { terrainAt, World } from '../src/core/world';
import { GROUND, groundOf } from '../src/core/ground';
import { bin, loadGraph, loadTile } from './util';

const D = DUNES, REACH = D.clear + D.fade, deg = (rise: number) => Math.atan(rise) * 180 / Math.PI;
const raw = async (key: string): Promise<Tile | null> => { try { return decodeTile(JSON.parse(new TextDecoder().decode(await gunzip(await bin(`t/${key}.json.gz`))))); } catch { return null; } };
/** The tiles of the field and one ring around it, as the map has them. */
const around = async () => { const o: Tile[] = []; for (let tx = Math.floor(D.x0 / 1000) - 1; tx * 1000 < D.x1 + 1000; tx++) for (let ty = Math.floor(D.y0 / 1000) - 1; ty * 1000 < D.y1 + 1000; ty++) { const t = await raw(`${tx}_${ty}`); if (t) o.push(t); } return o; };
const r1 = (v: number) => Math.round(v * 10) / 10, near = (x0: number, y0: number, x1: number, y1: number, pad: number) => x1 + pad > D.x0 && x0 - pad < D.x1 && y1 + pad > D.y0 && y0 - pad < D.y1;
/** Leaves out the points of a line that lie less than tol beside it. */
function thin(p: number[], tol: number): number[] {
  const n = p.length / 2, keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const go = (a: number, b: number) => { let far = 0, at = -1; const ax = p[a * 2], ay = p[a * 2 + 1], dx = p[b * 2] - ax, dy = p[b * 2 + 1] - ay, l = Math.hypot(dx, dy) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i * 2] - ax) * dy - (p[i * 2 + 1] - ay) * dx) / l; if (d > far) { far = d; at = i; } } if (far > tol) { keep[at] = 1; go(a, at); go(at, b); } };
  go(0, n - 1); const o: number[] = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(p[i * 2], p[i * 2 + 1]); return o;
}
/** What the dunes have to keep away from, read from the tiles: every road and every house within reach of the field. */
function keepOf(tiles: Tile[]) {
  const roads: number[][] = [], houses: number[] = [];
  for (const t of tiles) {
    for (const e of t.edges) {
      const w = e.hw + (e.grow ? Math.max(e.grow[0], e.grow[2]) : 0), p: number[] = []; let hit = false;
      for (let i = 0; i < e.x.length; i++) { p.push(e.x[i], e.y[i]); if (i && near(Math.min(e.x[i], e.x[i - 1]), Math.min(e.y[i], e.y[i - 1]), Math.max(e.x[i], e.x[i - 1]), Math.max(e.y[i], e.y[i - 1]), w + REACH + 2)) hit = true; }
      // One metre is added for the points left out and for the rounding.
      if (hit) roads.push([Math.ceil((w + 1.1) * 10) / 10, ...thin(p, 1).map(r1)]);
    }
    for (const b of t.buildings) {
      const cx = (b.minx + b.maxx) / 2, cy = (b.miny + b.maxy) / 2; let r = 0; for (const ring of b.rings) for (let i = 0; i < ring.length; i += 2) r = Math.max(r, Math.hypot(ring[i] - cx, ring[i + 1] - cy));
      if (near(t.ox + b.minx, t.oy + b.miny, t.ox + b.maxx, t.oy + b.maxy, REACH + 2)) houses.push(r1(t.ox + cx), r1(t.oy + cy), Math.ceil((r + .1) * 10) / 10);
    }
  }
  return { roads, houses };
}
const FILE = new URL('../src/core/dunes.keep.ts', import.meta.url);
const source = (k: { roads: number[][]; houses: number[] }) => `/** Roads and houses near the dune field. Written by tests/dunes.test.ts from the tiles of the map, see there. */
export const KEEP: { /** half width, then x, y of each point, metres */ roads: number[][]; /** x, y of the middle and the radius, metres */ houses: number[] } = {
  roads: [
${k.roads.map(r => `    [${r.join(', ')}],`).join('\n')}
  ],
  houses: [
${Array.from({ length: k.houses.length / 3 }, (_, i) => `    ${k.houses.slice(i * 3, i * 3 + 3).join(', ')},`).join('\n')}
  ],
};
`;

let tiles: Tile[] = [];
beforeAll(async () => { tiles = await around(); });

describe('what the dunes keep away from', () => {
  test('the list in the code is the list of the map. After a new map: UPDATE_DUNES=1 npx vitest run tests/dunes.test.ts', () => {
    const k = keepOf(tiles); if (process.env.UPDATE_DUNES) writeFileSync(FILE, source(k));
    expect(readFileSync(FILE, 'utf8')).toBe(source(k)); if (!process.env.UPDATE_DUNES) expect(KEEP).toEqual(k); expect(k.roads.length).toBeGreaterThan(10); expect(k.houses.length).toBeGreaterThan(90);
  });
});

/** Metres from a point to the nearest road edge or house wall of the map, from the tiles themselves and not from the list. */
function reallyFree(x: number, y: number): number {
  let best = 1e9; for (const t of tiles) {
    if (x < t.ox - 400 || x > t.ox + 1400 || y < t.oy - 400 || y > t.oy + 1400) continue;
    for (const e of t.edges) for (let i = 1; i < e.x.length; i++) { const ax = e.x[i - 1], ay = e.y[i - 1], dx = e.x[i] - ax, dy = e.y[i] - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(ax + dx * u - x, ay + dy * u - y) - e.hw); }
    for (const b of t.buildings) { const X = x - t.ox, Y = y - t.oy; if (X < b.minx - best || X > b.maxx + best || Y < b.miny - best || Y > b.maxy + best) continue; for (const r of b.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dy = r[i + 1] - r[j + 1], u = Math.max(0, Math.min(1, ((X - r[j]) * dx + (Y - r[j + 1]) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(r[j] + dx * u - X, r[j + 1] + dy * u - Y)); } }
  } return best;
}

describe('where the dunes lie', () => {
  test('the field is 2 by 2 km, four tiles, and nothing outside it', () => {
    expect(D.x1 - D.x0).toBe(2000); expect(D.y1 - D.y0).toBe(2000); expect(duneTiles().sort()).toEqual(['31_-23', '31_-24', '32_-23', '32_-24']);
    for (const [tx, ty] of [[30, -23], [33, -23], [31, -22], [32, -25], [0, 0], [-5, -8]]) expect(duneTile(tx, ty), `${tx}_${ty}`).toBeNull();
    for (let v = 0; v <= 2000; v += 5) for (const [x, y] of [[D.x0 + v, D.y0], [D.x0 + v, D.y1], [D.x0, D.y0 + v], [D.x1, D.y0 + v], [D.x0 + v, D.y0 + 20], [D.x1 - 20, D.y0 + v], [D.x0 - 30, D.y0 + v], [D.x0 + v, D.y1 + 30]]) expect(duneAt(x, y), `${x} ${y}`).toBe(0);
  });
  test('no sand is laid within 60 m of a road or a house: every point with sand, measured against the map itself', () => {
    let sand = 0, least = 1e9; for (let y = D.y0; y <= D.y1; y += 5) for (let x = D.x0; x <= D.x1; x += 5) { if (!(duneAt(x, y) > 0)) continue; sand++; if (freeOf(x, y) < 75) least = Math.min(least, reallyFree(x, y)); }
    expect(sand).toBeGreaterThan(20000); expect(least, `nearest sand is ${least.toFixed(1)} m from a road or house`).toBeGreaterThanOrEqual(D.clear);
    // The list is never more generous than the map: where it says free, the map is at least as free.
    for (let i = 0; i < 4000; i++) { const x = D.x0 + (i * 7919 % 2000), y = D.y0 + (i * 104729 % 2000), f = freeOf(x, y); if (f < D.clear + D.fade) expect(reallyFree(x, y), `${x} ${y}`).toBeGreaterThanOrEqual(f - .01); }
  });
  test('the sand fades in: nothing at 60 m, the full height only 260 m from a road and 225 m inside the edge', () => {
    expect(room(D.x0 + 20, D.y0 + 1000)).toBe(0); let full = 0, part = 0; for (let y = D.y0; y <= D.y1; y += 25) for (let x = D.x0; x <= D.x1; x += 25) { const m = room(x, y), f = freeOf(x, y), e = Math.min(x - D.x0, D.x1 - x, y - D.y0, D.y1 - y); expect(m).toBeGreaterThanOrEqual(0); expect(m).toBeLessThanOrEqual(1); if (f <= D.clear) expect(m).toBe(0); if (m === 1) { full++; expect(f).toBeGreaterThanOrEqual(D.clear + D.fade); expect(e).toBeGreaterThanOrEqual(D.edge + 25); } else if (m > 0) part++; }
    expect(full, 'places with room for a full dune').toBeGreaterThan(600); expect(part).toBeGreaterThan(1000);
  });
});

describe('the shape of the dunes', () => {
  /** Slopes of the formula, split by the side of the dune. A point counts for a side when the ground rises, or falls, the way the wind blows on both sides of it. So the crest line itself counts for neither. */
  const slopes = () => {
    const o = { lee: [] as number[], wind: [] as number[], own: [] as number[] }, E = 1.5;
    for (let y = D.y0 + 2; y < D.y1; y += 3) for (let x = D.x0 + 2; x < D.x1; x += 3) {
      const h = duneAt(x, y); if (h <= 0) continue; const a = duneAt(x - E * D.wx, y - E * D.wy), b = duneAt(x + E * D.wx, y + E * D.wy), up = a < h && h < b, down = a > h && h > b; if (!up && !down) continue;
      if (down && room(x, y) * D.high > h + 4) o.own.push(deg(Math.hypot(duneAt(x + .5, y) - duneAt(x - .5, y), duneAt(x, y + .5) - duneAt(x, y - .5)))); /* lee sides that no shoulder beside a road has cut */
      (up ? o.wind : o.lee).push(deg(Math.hypot(duneAt(x + .5, y) - duneAt(x - .5, y), duneAt(x, y + .5) - duneAt(x, y - .5))));
    }
    return o;
  };
  /** Slopes of the ground as it is drawn and driven: every triangle of the fine grid. */
  const drawn = () => {
    let top = 0, steep = 0; for (const key of duneTiles()) { const [tx, ty] = key.split('_').map(Number), t = duneTile(tx, ty)!, n = t.n, w = n + 1, s = D.step;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = t.off[j * w + i], b = t.off[j * w + i + 1], d = t.off[(j + 1) * w + i], e = t.off[(j + 1) * w + i + 1]; top = Math.max(top, a); steep = Math.max(steep, Math.hypot((b - a) / s, (e - b) / s), Math.hypot((e - d) / s, (d - a) / s)); } }
    return { top, steep: deg(steep) };
  };
  test('crests of up to 33 m, a soft side of 8 to 12 degrees to the wind, a steep side of up to 28 behind', () => {
    const s = slopes(), g = drawn(), share = (l: number[], a: number, b: number) => l.filter(v => v >= a && v <= b).length / l.length, most = (l: number[]) => l.reduce((m, v) => Math.max(m, v), 0);
    expect(g.top).toBeGreaterThan(22); expect(g.top).toBeLessThanOrEqual(D.high + .001); expect(g.steep, 'steepest triangle of the ground').toBeLessThanOrEqual(28);
    expect(most(s.wind), 'steepest place on a wind side').toBeLessThanOrEqual(12); expect(most(s.lee), 'steepest place on a lee side').toBeLessThanOrEqual(28);
    expect(share(s.wind, 8, 12), 'wind sides between 8 and 12 degrees').toBeGreaterThan(.6); expect(share(s.own, 20, 28), 'lee sides between 20 and 28 degrees').toBeGreaterThan(.6);
    // The wind side is the long one.
    expect(s.wind.length).toBeGreaterThan(s.lee.length * 2);
  });
  test('there are high and low dunes, and gaps to drive through', () => {
    // Along lines with the wind: the highest point of each ridge that a line crosses.
    const tops: number[] = []; let flat = 0, all = 0;
    for (let c = -400; c < 2400; c += 40) { let up = 0; for (let s = -400; s < 2800; s += 2) { const x = D.x0 + s * D.wx - c * D.wy, y = D.y0 + s * D.wy + c * D.wx; if (x < D.x0 || x > D.x1 || y < D.y0 || y > D.y1) continue; const h = duneAt(x, y); all++; if (h > 0) up = Math.max(up, h); else { flat++; if (up > 0) { tops.push(up); up = 0; } } } }
    const high = tops.filter(h => h >= 9).length, mid = tops.filter(h => h >= D.low && h < 9).length;
    expect(high, 'crests of 9 m and more').toBeGreaterThan(40); expect(mid, 'crests of 3 to 9 m').toBeGreaterThan(15); expect(tops.filter(h => h >= 15).length, 'crests of 15 m and more').toBeGreaterThan(80); expect(flat / all, 'share of flat ground between the dunes').toBeGreaterThan(.4);
  });
  test('the formula gives the same sand on every call and for every tile that asks', () => {
    const a = duneTile(31, -23)!, b = duneTile(32, -23)!, n = a.n, w = n + 1; for (let j = 0; j <= n; j++) { expect(a.off[j * w + n]).toBe(b.off[j * w]); expect(a.off[j * w + n]).toBe(Math.fround(duneAt(32000, -23000 + j * D.step))); }
    let sand = 0; for (let j = 0; j <= n; j++) if (a.off[j * w + n] > 0) sand++; expect(sand, 'sand on the line between two tiles').toBeGreaterThan(10);
    expect(roughAt(31, -23, 40, 20)).toBe(roughAt(32, -23, 0, 20)); expect(roughAt(31, -23, -1, 5)).toBe(false);
  });
});

/** The ground as it is drawn: the height of the triangle over a point of a tile, from the mesh the game sends to the graphics card. */
class Drawn {
  private cells = new Map<number, number[]>(); readonly tris: number;
  constructor(readonly g: Geo) {
    const p = g.pos, ix = g.idx; this.tris = ix.length / 3;
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, x0 = Math.min(p[a], p[b], p[c]), x1 = Math.max(p[a], p[b], p[c]), y0 = Math.min(-p[a + 2], -p[b + 2], -p[c + 2]), y1 = Math.max(-p[a + 2], -p[b + 2], -p[c + 2]);
      for (let i = Math.max(0, Math.floor(x0 / 5)); i <= Math.min(199, Math.floor(x1 / 5)); i++) for (let j = Math.max(0, Math.floor(y0 / 5)); j <= Math.min(199, Math.floor(y1 / 5)); j++) { const k = j * 200 + i; (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(t); } }
  }
  /** Heights of all triangles over the point. One for a ground without folds, two on a line between triangles. */
  at(lx: number, ly: number): number[] {
    const p = this.g.pos, ix = this.g.idx, o: number[] = [];
    for (const t of this.cells.get(Math.min(199, Math.floor(ly / 5)) * 200 + Math.min(199, Math.floor(lx / 5))) ?? []) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, ax = p[a], ay = -p[a + 2], bx = p[b], by = -p[b + 2], cx = p[c], cy = -p[c + 2], d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(d) < 1e-9) continue;
      const u = ((by - cy) * (lx - cx) + (cx - bx) * (ly - cy)) / d, v = ((cy - ay) * (lx - cx) + (ax - cx) * (ly - cy)) / d, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue; o.push(u * p[a + 1] + v * p[b + 1] + w * p[c + 1]);
    }
    return o;
  }
}
/** The ground is drawn 12 cm under the wheels in every tile, so that roads never flicker in it. */
const DROP = .12;

/** The four tiles of the field and one more on each side, as the game loads them. */
const w = new World(), drawn = new Map<string, Drawn>(), keys = [...duneTiles(), '30_-23', '33_-23', '31_-22', '32_-25'], ms: number[] = [];
beforeAll(async () => { const joints = tapers(await loadGraph()); for (const k of keys) { const t = await loadTile(k, joints); w.add(t); const t0 = performance.now(), m = buildTile(t, 1); ms.push(performance.now() - t0); drawn.set(k, new Drawn(m.ground!)); } }, 120000);

describe('one ground for the picture, the wheels and the camera', () => {
  /** 1,000 places: 600 on sand, 250 anywhere in the four tiles, 150 on the lines between two tiles and around them. */
  const places = () => {
    const o: [number, number][] = []; let seed = 20261226; const r = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
    while (o.length < 600) { const x = D.x0 + r() * 2000, y = D.y0 + r() * 2000; if (duneAt(x, y) > .5) o.push([x, y]); }
    while (o.length < 850) { const x = D.x0 + r() * 2000, y = D.y0 + r() * 2000; if (freeOf(x, y) > 0) o.push([x, y]); /* not on a road: those have their own height */ }
    while (o.length < 1000) { const v = r() * 2000, last = o.at(-1)!; if (freeOf(last[0], last[1]) <= 0) o.pop(); const e = (r() - .5) * 12, k = o.length % 6; o.push(k < 2 ? [32000 + (k ? e : 0), D.y0 + v] : k < 4 ? [D.x0 + v, -23000 + (k === 3 ? e : 0)] : k === 4 ? [D.x0 + (r() < .5 ? e + 6.1 : 2000 - 6.1 + e), D.y0 + v] : [D.x0 + v, D.y0 + (r() < .5 ? e + 6.1 : 2000 - 6.1 + e)]); }
    return o;
  };
  test('at 1,000 places the drawn ground, the ground under a wheel and the ground the camera stays above are the same height', () => {
    let worst = 0, sand = 0, high = 0; const car = new Vehicle(SPECS.patrol, w);
    for (const [x, y] of places()) {
      const tx = Math.floor(x / 1000), ty = Math.floor(y / 1000), t = w.tiles.get(`${tx}_${ty}`)!, lx = x - t.ox, ly = y - t.oy, wheel = w.surface(x, y, w.terrain(x, y)), cam = w.surface(x, y, w.terrain(x, y) + 30).z, pic = drawn.get(t.key)!.at(lx, ly);
      expect(pic.length, `a triangle over ${x.toFixed(1)} ${y.toFixed(1)}`).toBeGreaterThan(0); expect(wheel.edge, 'no road here').toBeNull();
      for (const p of pic) worst = Math.max(worst, Math.abs(p + DROP - wheel.z)); worst = Math.max(worst, Math.abs(cam - wheel.z), Math.abs(terrainAt(t, lx, ly) - wheel.z));
      if (duneAt(x, y) > 0) { sand++; high = Math.max(high, duneAt(x, y)); }
      // A car put there stands on that height.
      if (sand % 40 === 1) { car.place(x, y, 0); expect(Math.abs(car.z - wheel.z)).toBeLessThan(1e-6); }
    }
    expect(sand).toBeGreaterThan(600); expect(high).toBeGreaterThan(11); expect(worst, `largest difference ${(worst * 1000).toFixed(2)} mm`).toBeLessThan(.001);
  });
  test('the sand lies on the measured ground: where no dune stands, the ground is the height data to the millimetre', () => {
    let plain = 0; for (const [x, y] of places()) { if (duneAt(x, y) > 0) continue; plain++; const t = w.tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)!, f = t.fine; t.fine = null; const data = terrainAt(t, x - t.ox, y - t.oy); t.fine = f; if (roughAt(t.tx, t.ty, Math.floor((x - t.ox) / 25), Math.floor((y - t.oy) / 25))) continue; expect(Math.abs(terrainAt(t, x - t.ox, y - t.oy) - data), `${x} ${y}`).toBeLessThan(.0005); }
    expect(plain).toBeGreaterThan(150);
    // And a dune never digs: the ground with sand is nowhere below the height data.
    for (const k of duneTiles()) { const t = w.tiles.get(k)!, f = t.fine!; expect(f.n).toBe(200); for (let j = 0; j <= 200; j += 3) for (let i = 0; i <= 200; i += 3) { t.fine = null; const data = terrainAt(t, i * 5, j * 5); t.fine = f; expect(f.h[j * 201 + i]).toBeGreaterThanOrEqual(data - .0005); } }
    for (const k of ['30_-23', '33_-23', '31_-22', '32_-25']) expect(w.tiles.get(k)!.fine ?? null, k).toBeNull();
  });
  test('the drawn ground has no gap: every side of a triangle is shared with one other, but on the rim of the tile', () => {
    for (const k of duneTiles()) {
      const g = drawn.get(k)!.g, p = g.pos, sides = new Map<number, number>(), N = p.length / 3; for (let t = 0; t < g.idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = g.idx[t + e], b = g.idx[t + (e + 1) % 3], key = Math.min(a, b) * N + Math.max(a, b); sides.set(key, (sides.get(key) ?? 0) + 1); }
      let open = 0, rim = 0; for (const [key, n] of sides) { const a = Math.floor(key / N) * 3, b = (key % N) * 3; expect(n, k).toBeLessThanOrEqual(2); if (n === 2) continue; const on = (v: number) => Math.abs(v) < 1e-3 || Math.abs(Math.abs(v) - 1000) < 1e-3; if ((on(p[a]) && on(p[b]) && Math.abs(p[a] - p[b]) < 1e-3) || (on(p[a + 2]) && on(p[b + 2]) && Math.abs(p[a + 2] - p[b + 2]) < 1e-3)) rim++; else open++; }
      expect(open, `${k}: sides inside the tile with one triangle only`).toBe(0); expect(rim).toBeGreaterThanOrEqual(160);
    }
    // Two tiles with dunes meet in the same points, and a tile with dunes meets its plain neighbour in the corners of the coarse grid only.
    const edge = (k: string, at: (x: number, y: number) => boolean) => { const p = drawn.get(k)!.g.pos, o = new Set<string>(); for (let i = 0; i < p.length; i += 3) if (at(p[i], -p[i + 2])) o.add(`${p[i].toFixed(2)} ${(-p[i + 2]).toFixed(2)} ${p[i + 1].toFixed(3)}`); return o; };
    const east = edge('31_-23', x => Math.abs(x - 1000) < 1e-3), west = edge('32_-23', x => Math.abs(x) < 1e-3); expect(east.size).toBeGreaterThan(60); expect([...east].map(s => s.replace(/^1000\.00/, '0.00')).sort()).toEqual([...west].sort());
    const out = edge('32_-23', x => Math.abs(x - 1000) < 1e-3), next = edge('33_-23', x => Math.abs(x) < 1e-3); expect(out.size).toBe(41); expect([...out].map(s => s.replace(/^1000\.00/, '0.00')).sort()).toEqual([...next].sort());
  });
  test('what the dunes cost: triangles of the ground and the time to build a tile', () => {
    const tri = duneTiles().map(k => drawn.get(k)!.tris), plain = drawn.get('33_-23')!.tris, all = tri.reduce((a, b) => a + b, 0);
    console.log(`ground triangles: ${plain} in a tile without dunes, ${tri.join(', ')} in the four with dunes, ${all} in all. Tile build ${ms.slice(0, 4).map(v => Math.round(v)).join(', ')} ms with dunes, ${ms.slice(4).map(v => Math.round(v)).join(', ')} ms without.`);
    expect(plain).toBe(3200); for (const n of tri) expect(n).toBeLessThan(45000); expect(all).toBeLessThan(135000);
  });
});

describe('the view where Explore starts', () => {
  /** 29 lines of sight within 32 degrees of straight ahead. */
  test('a high crest with its steep side in shade fills more than a third of the view, and a second crest stands beside or behind it', () => {
    const s = DESERT.start, eye = w.terrain(s.x, s.y) + 1.7, seen: { a: number; d: number; n: number }[] = [], rays = 29; let tall = 0, dark = 0;
    // The sun an hour before it sets: 18 degrees high in the west.
    const az = 261 * Math.PI / 180, up = .318, sun = [Math.sin(az) * Math.cos(up), Math.cos(az) * Math.cos(up), Math.sin(up)], lit = (x: number, y: number) => sun[2] - (duneAt(x + 2, y) - duneAt(x - 2, y)) / 4 * sun[0] - (duneAt(x, y + 2) - duneAt(x, y - 2)) / 4 * sun[1];
    for (let r = 0; r < rays; r++) { const a = (r - 14) * .04; let m = -9, up = false, h = 0, at = 0, shade = false; for (let d = 60; d < 1500; d += 4) { const x = s.x + Math.cos(s.h + a) * d, y = s.y + Math.sin(s.h + a) * d; if (y < D.y0 || x < D.x0 || x > D.x1) break; const z = w.terrain(x, y), v = (z - eye) / d; if (v > m) { m = v; up = true; h = duneAt(x, y); at = d; if (h > 5 && lit(x, y) <= 0) shade = true; continue; }
      if (up && h > 8) { const q = seen.find(o => a - o.a < .09 && Math.abs(at - o.d) < Math.max(60, o.d * .16)); if (q) { q.a = a; q.d = at; q.n++; } else seen.push({ a, d: at, n: 1 }); } up = false; } tall = Math.max(tall, deg(m)); if (shade) dark++; }
    expect(tall, 'degrees above the horizon').toBeGreaterThan(3.5); expect(dark / rays, 'share of the view with a steep side in shade').toBeGreaterThan(1 / 3); expect(seen.filter(o => o.n >= 3).length, JSON.stringify(seen.map(o => [Math.round(o.d), o.n]))).toBeGreaterThanOrEqual(2);
  });
});

describe('cars on the dunes', () => {
  const WIND = Math.atan2(D.wy, D.wx), dt = 1 / 60, along = (x: number, y: number, m: number): [number, number] => [x + m * D.wx, y + m * D.wy];
  /** The highest crest of the field, the foot of its wind side and the toe behind it, all on one line with the wind. */
  const ridge = () => {
    let top = { x: 0, y: 0, h: 0 }; for (let y = D.y0; y <= D.y1; y += 5) for (let x = D.x0; x <= D.x1; x += 5) { const h = duneAt(x, y); if (h > top.h) top = { x, y, h }; }
    let up = 0; while (duneAt(...along(top.x, top.y, -up - 1)) > 0) up++; let down = 0; while (duneAt(...along(top.x, top.y, down + 1)) > 0) down++; return { top, up, down };
  };
  type Run = { car: Vehicle; far: number; t: number; air: number; under: number; kmh: number; fastest: number };
  /** Foot down, straight, until the car is `far` metres from the start or the time is over. back: in reverse. */
  const run = (id: string, x: number, y: number, h: number, sec: number, far: number, o: { back?: boolean; throttle?: number; car?: Vehicle } = {}): Run => {
    const car = o.car ?? new Vehicle(SPECS[id], w); if (!o.car) car.place(x, y, h);
    // As a driver does it: brake to a stop, then the other gear.
    if (o.back) { for (let t = 0; t < 6 && Math.abs(car.vx) > .2; t += dt) car.step(dt, { steer: 0, throttle: 0, brake: 1, handbrake: false }, 0); expect(car.lever(-1), `${id} takes reverse`).toBe(true); } let air = 0, n = 0, under = 0, fastest = 0; const x0 = car.x, y0 = car.y;
    for (let t = 0; t < sec && Math.hypot(car.x - x0, car.y - y0) < far; t += dt) { car.step(dt, { steer: 0, throttle: o.throttle ?? 1, brake: 0, handbrake: false }, 0); n++; if (car.airborne) air++; under = Math.max(under, w.terrain(car.x, car.y) - car.z); fastest = Math.max(fastest, Math.abs(car.vx) * 3.6); }
    return { car, far: Math.hypot(car.x - x0, car.y - y0), t: n * dt, air: air / Math.max(1, n), under, kmh: car.vx * 3.6, fastest };
  };
  const whole = (c: Vehicle) => Number.isFinite(c.x + c.y + c.z + c.vx + c.vy + c.heading + c.pitch + c.roll);
  test('the field is sand for the cars, with no road and no house on it', () => {
    const r = ridge(); expect(r.top.h).toBeGreaterThan(11); expect(r.up).toBeGreaterThan(60); expect(r.down).toBeGreaterThan(15); expect(r.down).toBeLessThan(r.up / 2);
    for (const m of [-r.up - 15, -r.up / 2, 0, r.down / 2, r.down + 20]) { const [x, y] = along(r.top.x, r.top.y, m); expect(groundOf(w.tiles, x, y)).toBe(GROUND.sand); expect(w.edgesNear(x, y).length + w.buildingsNear(x, y).length).toBe(0); }
  });
  test('every car of the game climbs the wind side of the highest dune: from a standstill at its foot, and from a standstill half way up', () => {
    const r = ridge(), foot = along(r.top.x, r.top.y, -r.up - 15), mid = along(r.top.x, r.top.y, -r.up / 2);
    for (const id of Object.keys(SPECS)) {
      const a = run(id, foot[0], foot[1], WIND, 60, r.up + 15), b = run(id, mid[0], mid[1], WIND, 60, r.up / 2);
      expect(a.far, `${id} from the foot, ${a.t.toFixed(0)} s`).toBeGreaterThanOrEqual(r.up + 15); expect(b.far, `${id} from half way, ${b.t.toFixed(0)} s`).toBeGreaterThanOrEqual(r.up / 2); expect(whole(a.car) && whole(b.car), id).toBe(true); expect(a.car.onSand, id).toBe(true);
    }
  });
  test('over the crest: a car that rolls from the crest stays on the sand down the steep side, a car at full speed leaves the ground and comes down on it again', () => {
    const r = ridge(), near = along(r.top.x, r.top.y, 1.5), foot = along(r.top.x, r.top.y, -r.up - 15);
    for (const id of ['patrol', 'sunny']) {
      const slow = run(id, near[0], near[1], WIND, 40, r.down + 25, { throttle: 0 }); expect(slow.far, `${id} slowly`).toBeGreaterThanOrEqual(r.down + 25); expect(slow.air, `${id} slowly, share of the time in the air`).toBeLessThan(.08); expect(slow.under, id).toBeLessThan(.5); expect(whole(slow.car), id).toBe(true);
      const fast = run(id, foot[0], foot[1], WIND, 60, r.up + 15 + r.down + 80); expect(fast.far, `${id} fast`).toBeGreaterThanOrEqual(r.up + 15 + r.down + 80); expect(fast.under, `${id} fast, deepest under the ground`).toBeLessThan(.9); expect(whole(fast.car), id).toBe(true);
      // After the landing the car sits on the ground again.
      const on = run(id, 0, 0, 0, 3, 1e9, { car: fast.car, throttle: 0 }); expect(Math.abs(on.car.z - w.surface(on.car.x, on.car.y, on.car.z).z), id).toBeLessThan(.3); expect(on.car.airborne, id).toBe(false);
    }
  });
  test('nobody gets stuck for good: from 60 places on and between the dunes, in four directions, each kind of drive gets 40 m away, forwards or in reverse', () => {
    const rwd = Object.keys(SPECS).find(k => SPECS[k].drive === 'rwd')!, cars = ['patrol', 'sunny', rwd]; expect(SPECS.patrol.drive).toBe('awd'); expect(SPECS.sunny.drive).toBe('fwd'); expect(rwd).toBeTruthy();
    const spots: [number, number][] = []; let seed = 77; const r = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
    // 20 on the steep side, 20 on the wind side, 20 in the hollow right behind a steep side.
    while (spots.length < 60) { const x = D.x0 + 250 + r() * 1500, y = D.y0 + 250 + r() * 1500, h = duneAt(x, y), a = duneAt(...along(x, y, -2)), b = duneAt(...along(x, y, 2)), k = spots.length; if (k < 20 ? h > 2 && a > h && h > b : k < 40 ? h > 2 && a < h && h < b : h === 0 && duneAt(...along(x, y, -6)) > .5) spots.push([x, y]); }
    const stuck: string[] = [];
    for (const id of cars) for (const [i, [x, y]] of spots.entries()) for (const turn of [0, 1, 2, 3]) {
      const h = WIND + turn * Math.PI / 2, a = run(id, x, y, h, 12, 40); if (a.far >= 40) continue; const b = run(id, 0, 0, 0, 20, 40, { car: a.car, back: true }); expect(whole(b.car), id).toBe(true);
      if (Math.hypot(b.car.x - x, b.car.y - y) < 40 && b.far < 40) stuck.push(`${id} at place ${i} (${x.toFixed(0)} ${y.toFixed(0)}), direction ${turn}: ${a.far.toFixed(0)} m forwards, ${b.far.toFixed(0)} m back`);
    }
    expect(stuck).toEqual([]);
  });
});
