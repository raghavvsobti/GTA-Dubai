import { beforeAll, describe, expect, test } from 'vitest';
import { fenced, FENCE, gardenAt } from '../src/core/gardens';
import { openHouses } from '../src/core/passages';
import { FOOT, Person } from '../src/core/person';
import { besideKeys, reaching } from '../src/core/tile';
import type { Tile } from '../src/core/types';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { Walkers } from '../src/core/walkers';
import { World } from '../src/core/world';
import { forecourts } from '../src/render/forecourt';
import { MAT } from '../src/render/grammar';
import { buildTile, type TileMeshes } from '../src/render/mesh';
import { withRows } from '../src/render/rows';
import { layoutStreet } from '../src/render/streetLayout';
import { loadTile } from './util';

/** Quarters with villas: Jumeirah, Umm Suqeim, Al Barsha, Al Safa, Mirdif and others. */
const KEYS = (process.env.TILES ?? '-5_-4,-6_-5,-4_-3,-4_-4,-5_-5,-11_-15,-7_-6,-3_-3,-12_-15,-10_-14,-8_-7,-6_-6').split(',');
const world = new World(), built = new Map<string, { t: Tile; m: TileMeshes }>(), raw = new Map<string, Tile | null>();
const get = async (k: string) => { if (!raw.has(k)) raw.set(k, await loadTile(k).catch(() => null)); return raw.get(k)!; };
/** As the worker does it. */
async function make(k: string) { const t = await get(k); if (!t) return; const near = []; for (const b of besideKeys(t)) { const q = await get(b); if (q) near.push(...reaching(t, q)); } openHouses(t, [...t.edges, ...near]); const g = forecourts(t), s = withRows(t), m = buildTile(s, 1, null, near); t.fences = s.fences = m.fences; t.street = layoutStreet(s, null, 1, g); world.add(t); built.set(k, { t, m }); }
const inside = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
type F = { t: Tile; x: number; y: number; z: number; h: number; l: number; w: number; H: number };
const all: F[] = [];
/** Points of a wall every 25 cm, on both faces. */
function* points(f: F, r = 0) { const c = Math.cos(f.h), s = Math.sin(f.h), n = Math.ceil(f.l * 4); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { const u = (i / n - .5) * f.l, v = e * (f.w / 2 + r); yield [f.x + c * u - s * v, f.y + s * u + c * v] as const; } }

beforeAll(async () => { for (const k of KEYS) await make(k); for (const { t } of built.values()) for (let o = 0, q = t.fences!; o < q.length; o += FENCE) all.push({ t, x: t.ox + q[o], y: t.oy + q[o + 1], z: q[o + 2], h: q[o + 3], l: q[o + 4], w: q[o + 5], H: q[o + 6] }); }, 300000);

describe('garden walls', () => {
  test('there are many of them, with gates', () => { expect(all.length).toBeGreaterThan(400); expect(all.filter(f => Math.abs(f.l - 3.4) < .01 || Math.abs(f.l - 1.5) < .01).length).toBeGreaterThan(80); });
  test('no wall touches a road, a pavement, a parking bay or a house', () => {
    const bad: string[] = []; for (const f of all) { let w = ''; for (const [x, y] of points(f)) {
      for (const e of world.edgesNear(x, y)) { const p = world.project(e, x, y); if (Math.abs(p.lat) < e.hw + .3 && p.over < .3) w = 'road'; } const X = x - f.t.ox, Y = y - f.t.oy;
      for (const s of f.t.sidewalks) if (inside(s[0], X, Y) && !s.slice(1).some(h => inside(h, X, Y))) w = 'pavement'; for (const g of f.t.ground) if (g.k === 11 && inside(g.rings[0], X, Y)) w = 'car park';
      for (const { t, b } of world.buildingsNear(x, y)) if (b.mh < 2 && inside(b.rings[0], x - t.ox, y - t.oy)) w = `house kind ${b.kind} h${b.h} d${(f.l).toFixed(1)}`; } if (w) bad.push(`${w} ${f.x.toFixed(1)},${f.y.toFixed(1)}`);
      world.parked.each('bays', f.x, f.y, f.l / 2 + 4, (t, d, o) => { const x = t.ox + d[o], y = t.oy + d[o + 1], c = Math.cos(d[o + 3]), s = Math.sin(d[o + 3]); for (const [a, b] of points(f)) if (Math.abs((a - x) * c + (b - y) * s) < d[o + 7] / 2 - .2 && Math.abs((b - y) * c - (a - x) * s) < d[o + 6] / 2 - .1) { bad.push(`bay ${x.toFixed(1)},${y.toFixed(1)}`); return; } });
    } expect(bad).toEqual([]);
  });
  test('no parked car stands in a wall or between wall and house', () => {
    const bad: string[] = []; for (const f of all) for (const q of world.parked.cars(f.x, f.y, f.l / 2 + 3)) { const dx = q.x - f.x, dy = q.y - f.y, u = dx * Math.cos(f.h) + dy * Math.sin(f.h), v = dy * Math.cos(f.h) - dx * Math.sin(f.h); if (Math.abs(u) < f.l / 2 && v > -.6 && v < 2) bad.push(`${q.x.toFixed(1)},${q.y.toFixed(1)} v ${v.toFixed(2)}`); } expect(bad).toEqual([]);
  });
  test('what is solid is what is drawn, on every tier', () => {
    for (const { t, m } of built.values()) for (let o = 0, q = t.fences!; o < q.length; o += FENCE * 7) { let hit = false; for (const c of m.parts) for (let i = 0; i < c.pos.length / 3 && !hit; i++) hit = Math.hypot(c.pos[i * 3] - q[o], -c.pos[i * 3 + 2] - q[o + 1]) < .12 + q[o + 5] / 2 && Math.abs(c.size[i * 4] / 100 - q[o + 4]) < .06 && c.size[i * 4 + 1] > 45; expect(hit, `${t.ox + q[o]},${t.oy + q[o + 1]} l ${q[o + 4]} w ${q[o + 5]} h ${q[o + 6]}`).toBe(true); }
    const t = built.values().next().value!.t; expect(buildTile(t, 0).fences.length).toBe(0); expect(t.fences!.length).toBeGreaterThan(0);
  });
  test('a car against a wall stops, at a wall and at a gate', () => {
    let n = 0; for (let i = 0; i < all.length && n < 40; i += 5) { const f = all[i], a = f.h - Math.PI / 2, x = f.x + Math.cos(a) * 5, y = f.y + Math.sin(a) * 5; const side = (p: { x: number; y: number }) => (p.x - f.x) * Math.cos(a) + (p.y - f.y) * Math.sin(a); if (world.solids.hit(x, y, f.z + .7, 1.6)) continue; const v = new Vehicle(SPECS.sahra, world); v.place(x, y, f.h + Math.PI / 2, world.surface(x, y, f.z + 1).z); v.vx = -Math.cos(a) * 14; v.vy = -Math.sin(a) * 14; const from = side(v); let least = 9; for (let k = 0; k < 240; k++) { v.step(1 / 120, { steer: 0, throttle: 1, brake: 0, handbrake: false }, 1); const u = (v.x - f.x) * Math.cos(f.h) + (v.y - f.y) * Math.sin(f.h); /* slid round its end */ if (Math.abs(u) > f.l / 2) break; least = Math.min(least, side(v)); } expect(from).toBeGreaterThan(4); expect(least, `${f.x},${f.y} l ${f.l} from ${from}`).toBeGreaterThan(1.2); n++; } expect(n).toBeGreaterThan(15);
  });
  test('people do not walk through and are not put inside', () => {
    const p = new Person(world), k = new Walkers(world, () => .4) as unknown as { taken(x: number, y: number, z: number): boolean }; let n = 0; for (let i = 0; i < all.length; i += 4) { const f = all[i]; expect(fenced(world.tiles, f.x, f.y, 0)).toBe(true); expect(k.taken(f.x, f.y, f.z)).toBe(true); expect(p.free(f.x, f.y, world.surface(f.x, f.y, f.z + 1).z, [])).toBe(false); n++; } expect(n).toBeGreaterThan(90); void FOOT;
  });
});
test('a garden wall needs a road in front and free ground, and its gate lies inside', () => {
  let g = 0; for (let s = .003; s < 1; s += .02) { expect(gardenAt(14, true, true, s, -1, () => false, () => true)).toBeNull(); expect(gardenAt(14, true, true, s, -1, () => true, () => false)).toBeNull(); const a = gardenAt(14, true, true, s, -1, () => true, () => true)!; for (const [x, y] of a.runs) { expect(y - x).toBeGreaterThan(.69); expect(x).toBeGreaterThanOrEqual(-3); expect(y).toBeLessThanOrEqual(17); } if (a.gate) { g++; expect(a.gate[1] - a.gate[0]).toBeCloseTo(3.4, 6); expect(a.runs.length).toBe(2); } const b = gardenAt(14, true, true, s, -1, () => true, u => u < 9); if (b) for (const [, y] of b.runs) expect(y).toBeLessThan(9.01); } expect(g).toBeGreaterThan(30);
});
