import { expect, test } from 'vitest';
import { MODELS } from '../src/core/models';
import { BAY, CAR, ITEM, Item, onRoof, onWall, outline, type Rows } from '../src/core/parked';
import { Traffic } from '../src/core/traffic';
import { EF, type Edge, type Tile } from '../src/core/types';
import { boxHit, inside } from '../src/core/vehicle';
import { World } from '../src/core/world';
import { Drive } from '../src/game/drive';
import { findBay } from '../src/game/bays';
import { layoutStreet } from '../src/render/streetLayout';
import { loadGraph, loadTile, loadWorld } from './util';

const KEYS = ['0_0', '0_1', '1_0', '-3_-6', '-3_-5', '2_-2', '-8_-9', '4_2'];
const real = (e: Edge) => !(e.flags & (EF.TUNNEL | EF.COVERED) && e.o.some(v => v < -3));
function each(r: Rows, n: number, f: (d: Float32Array, o: number, i: number) => void) { for (let i = 0; i < r.n; i++) f(r.d, i * n, i); }
/** Distance from the middle line, along the whole road. */
const dist = (e: Edge, x: number, y: number) => { let b = 1e9; for (let i = 1; i < e.x.length; i++) { const ax = e.x[i - 1], ay = e.y[i - 1], dx = e.x[i] - ax, dy = e.y[i] - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); b = Math.min(b, Math.hypot(ax + dx * u - x, ay + dy * u - y)); } return b; };
/** Length and width of the model that stands there. */
const size = (i: number) => [MODELS[i].len, MODELS[i].wid];
const home = (w: World, t: Tile, x: number, y: number) => w.buildingsNear(x, y).some(({ b }) => inside(b.rings[0], x - t.ox, y - t.oy));

test('parked cars stand clear of lanes, junctions, crossings, houses and each other', async () => {
  for (const k of KEYS) {
    const t = await loadTile(k), s = t.street!, w = new World(); w.add(t); const boxes = t.edges.filter(real).map(e => ({ e, x0: Math.min(...e.x) - 20, x1: Math.max(...e.x) + 20, y0: Math.min(...e.y) - 20, y1: Math.max(...e.y) + 20 })), near = (x: number, y: number, r: number) => boxes.filter(b => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && dist(b.e, x, y) < b.e.hw + r).map(b => b.e); expect(s.cars.n, k).toBeGreaterThan(50);
    const nodes = new Map<number, { n: number; x: number; y: number }>(); for (const e of t.edges) for (const [id, i] of [[e.a, 0], [e.b, e.x.length - 1]]) { const q = nodes.get(id) ?? nodes.set(id, { n: 0, x: e.x[i], y: e.y[i] }).get(id)!; q.n++; } const junctions = [...nodes.values()].filter(q => q.n > 2), byId = new Map(t.edges.map(e => [e.id, e]));
    const cross = t.crossings.map(c => { const e = byId.get(c.edge)!, p = w.at(e, 1, c.s, 0); return { ...p, hw: e.hw }; }), all: number[][] = [];
    each(s.cars, CAR, (d, o) => {
      const x = t.ox + d[o], y = t.oy + d[o + 1], [l, wd] = size(d[o + 5]), roads = near(x, y, 4);
      expect(outline(x, y, d[o + 3], l, wd, (px, py) => roads.every(e => dist(e, px, py) > e.hw - .02)), `${k} car in a lane at ${x.toFixed(1)} ${y.toFixed(1)}`).toBe(true);
      expect(outline(x, y, d[o + 3], l, wd, (px, py) => !home(w, t, px, py)), `${k} car in a house at ${x.toFixed(1)} ${y.toFixed(1)}`).toBe(true);
      expect(Math.min(1e9, ...junctions.map(j => Math.hypot(j.x - x, j.y - y))), `${k} car at a junction`).toBeGreaterThan(8); expect(Math.min(1e9, ...cross.map(c => Math.hypot(c.x - x, c.y - y))), `${k} car on a crossing`).toBeGreaterThan(5);
      all.push([x, y, d[o + 3], l, wd]);
    });
    all.sort((a, b) => a[0] - b[0]); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length && all[j][0] - all[i][0] < 6.2; j++) if (Math.abs(all[j][1] - all[i][1]) < 6.2) { const a = all[i], b = all[j]; if (boxHit(a[0], a[1], a[2], a[3] - .1, a[4] - .1, b[0], b[1], b[2], b[3] - .1, b[4] - .1)) expect.fail(`${k} two cars in one place at ${a[0].toFixed(1)} ${a[1].toFixed(1)}`); }
  }
});

test('plants and furniture stand off the road, and roof objects stand on roofs', async () => {
  for (const k of KEYS) {
    const t = await loadTile(k), w = new World(); w.add(t); const mapped = new Set(t.palms.map(p => `${Math.fround(p.x)} ${Math.fround(p.y)}`)); let roofs = 0, seen = 0;
    each(t.street!.items, ITEM, (d, o) => {
      const x = d[o], y = d[o + 1], kind = d[o + 5], house = home(w, t, t.ox + x, t.oy + y);
      if (onRoof(kind)) { roofs++; expect(house).toBe(true); return; } if (onWall(kind)) { expect(house, `${k} awning, unit or lamp inside a house`).toBe(false); return; } if (mapped.has(`${x} ${y}`)) seen++;
      else expect(house, `${k} item ${kind} in a house`).toBe(false); for (const e of w.edgesNear(t.ox + x, t.oy + y)) if (real(e)) expect(dist(e, t.ox + x, t.oy + y), `${k} item ${kind} on a road`).toBeGreaterThan(e.hw - .5);
    }); expect(seen).toBeGreaterThanOrEqual(mapped.size * .9); expect(roofs).toBeGreaterThan(0);
  }
});

test('the same tile gives the same street, and greenery decides how much grows', async () => {
  const t = await loadTile('-8_-9'), plants = (g: Uint8Array | null) => { const s = layoutStreet({ ...t, patch: [] } as Tile, g); let n = 0; each(s.items, ITEM, (d, o) => { if (d[o + 5] < Item.BIN) n++; }); return { n, s }; };
  const raw = JSON.stringify(Array.from(layoutStreet(t, null).items.d)); expect(JSON.stringify(Array.from(layoutStreet(t, null).items.d))).toBe(raw);
  const none = plants(new Uint8Array(128 * 128)), some = plants(new Uint8Array(128 * 128).fill(40)), full = plants(new Uint8Array(128 * 128).fill(160)); expect(none.n).toBeLessThanOrEqual(t.palms.length); expect(some.n).toBeGreaterThan(none.n + 200); expect(full.n).toBeGreaterThan(some.n);
  // Cars do not depend on the greenery, so the tests here and the game see the same cars.
  expect(Array.from(none.s.cars.d)).toEqual(Array.from(full.s.cars.d));
});

test('cars also stay off the roads of the next tile, in any loading order', async () => {
  const keys = ['0_0', '0_1', '1_0', '1_1']; for (const order of [keys, [...keys].reverse()]) {
    const w = await loadWorld(order); let n = 0; for (const t of w.tiles.values()) w.parked.each('cars', t.ox + 500, t.oy + 500, 499, (q, d, o) => { if (q !== t) return; n++; const x = t.ox + d[o], y = t.oy + d[o + 1], [l, wd] = size(d[o + 5]); expect(outline(x, y, d[o + 3], l, wd, (px, py) => w.edgesNear(px, py).every(e => !real(e) || dist(e, px, py) > e.hw - .02)), `${t.key} ${x} ${y}`).toBe(true); }); expect(n).toBeGreaterThan(1500);
  }
});

test('traffic does not touch parked cars and nobody walks through them', async () => {
  const w = await loadWorld(['0_0', '0_1', '1_0', '1_1', '-1_0', '-1_1', '0_-1', '1_-1', '-1_-1']), tr = new Traffic(w, 5); tr.density = 'peak'; tr.max = 80; const p = { pos: null, x: 420, y: 480, z: 5, v: 0, h: 0, len: 4.8, wid: 1.9, ind: 0 as const }; tr.step(1 / 15, p, true); let hits = 0, walks = 0, looks = 0;
  for (let i = 0; i < 15 * 90; i++) { tr.step(1 / 15, p); if (i % 5) continue; for (const a of tr.agents) { looks++; for (const c of w.parked.cars(a.x, a.y, 9)) if (Math.abs(c.z - a.z) < 2 && boxHit(a.x, a.y, a.h, a.len, a.wid, c.x, c.y, c.h, c.len, c.wid)) hits++; } for (const q of tr.peds) if (q.x && w.parked.blocked(q.x, q.y, .05)) walks++; }
  expect(looks).toBeGreaterThan(5000); expect(hits / looks).toBeLessThan(.0005); expect(walks).toBeLessThan(30);
});

test('the player hits a parked car, and practice bays and start positions are free', async () => {
  const w = await loadWorld(['0_0', '0_1', '1_0', '1_1', '-1_0']), g = await loadGraph(), d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density: 'empty' }), c = w.parked.cars(480, 480, 200).find((c, _, all) => [3, 5, 7, 9].every(s => {
    // The way to the car is free, so the first thing you hit is the car itself.
    const x = c.x - Math.cos(c.h) * s, y = c.y - Math.sin(c.h) * s; return !w.parked.posts(x, y, 2).length && !all.some(q => q !== c && Math.hypot(q.x - x, q.y - y) < 12 && boxHit(x, y, c.h, 5, 2, q.x, q.y, q.h, q.len, q.wid));
  }))!;
  d.car.place(c.x - Math.cos(c.h) * 9, c.y - Math.sin(c.h) * 9, c.h, c.z); d.car.vx = 9; let hit = 0; for (let i = 0; i < 90; i++) { d.step(1 / 30, { steer: 0, throttle: .4, brake: 0, handbrake: false }, { wet: 0, night: false }); for (const e of d.events) if (e.t === 'impact') hit++; d.events.length = 0; }
  expect(hit).toBeGreaterThan(0); /* the crash pushes the parked car: it is looked at where it lies now */ const now = d.traffic.agents.find(a => a.loose)!; expect(now).toBeTruthy(); expect(boxHit(d.car.x, d.car.y, d.car.heading, 4.4, 1.6, now.x, now.y, now.h, now.len, now.wid)).toBeNull();
  const site = findBay(w, 480, 480, 'reverse')!; expect(site).toBeTruthy(); const e = new Drive({ world: w, graph: g, car: 'sahra', mode: 'school', mission: null, route: null, dest: null, density: 'empty', bay: site.bay, parked: site.neighbours }); expect(w.parked.cars(site.bay.x, site.bay.y, 12)).toEqual([]); expect(w.parked.posts(site.bay.x, site.bay.y, 9)).toEqual([]);
  const s = g.snap(c.x, c.y)!; expect(e.placeAt(s)).toBe(true); expect(w.parked.cars(e.car.x, e.car.y, 8)).toEqual([]);
  const n = w.parked.cars(480, 480, 400).length; w.parked.release(); expect(w.parked.cars(480, 480, 400).length).toBeGreaterThan(n);
});
void BAY;

test('grass grows on lawns and medians, never on a road or in a house', async () => {
  for (const key of ['-3_-5', '-8_-9']) {
    const t = await loadTile(key), d = t.street!.lawn; let n = 0, bad = 0;
    for (let y = 0; y < 1000; y += 3) for (let x = 0; x < 1000; x += 3) { if (!d[y * 1000 + x]) continue; n++; const X = t.ox + x + .5, Y = t.oy + y + .5; for (const e of t.edges) { if (e.o.some(v => Math.abs(v) > 2)) continue; for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], u = Math.max(0, Math.min(1, ((X - e.x[i - 1]) * dx + (Y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1))); if (d[y * 1000 + x] === 1 && Math.hypot(e.x[i - 1] + dx * u - X, e.y[i - 1] + dy * u - Y) < e.hw - .3) { bad++; break; } } } if (t.buildings.some(b => inside(b.rings[0], x + .5, y + .5))) bad++; }
    expect(n, key).toBeGreaterThan(200); expect(bad, key).toBe(0);
  }
}, 60000);
