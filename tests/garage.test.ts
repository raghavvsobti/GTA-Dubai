import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Marks, type MarkRow } from '../src/core/marks';
import { beforeAll, describe, expect, it } from 'vitest';
import { BAY_L, BAY_W, garageAt, garageBays, garageCars, garageCeiling, garageColumns, garageFloor, level, plane, replaced, toMap, toPlan, GARAGES, GRAND, ZABEEL as G } from '../src/core/garage';
import { MODELS } from '../src/core/models';
import type { World } from '../src/core/world';
import type { Edge } from '../src/core/types';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { gunzip } from '../src/core/tile';
import { Places, type DistrictRow, type PlaceRow } from '../src/game/places';
import { bin, loadGraph, loadWorld } from './util';

let w: World;
beforeAll(async () => { w = await loadWorld(['-2_-5', '-2_-6']); }, 120000);

/** Drives a car along points in garage metres. Returns the car and what it hit. */
function drive(start: { x: number; y: number; h: number; z?: number }, path: [number, number][], v = 4, g = G, world = w) {
  const c = new Vehicle(SPECS.camry, world); c.place(start.x, start.y, start.h, start.z); const pts = path.map(([a, b]) => toMap(g, a, b)); let i = 0, lo = 1e9, hi = -1e9; const hits: string[] = [], dt = 1 / 120;
  let ax = start.x, ay = start.y; for (let n = 0; n < 120 * 240 && i < pts.length; n++) {
    const [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay) || 1, s = ((c.x - ax) * (bx - ax) + (c.y - ay) * (by - ay)) / L; if (s > L - 3.2) { ax = bx; ay = by; i++; continue; }
    const q = Math.min(L, Math.max(0, s) + 4), tx = ax + (bx - ax) * q / L, ty = ay + (by - ay) * q / L; let a = Math.atan2(ty - c.y, tx - c.x) - c.heading; a = Math.atan2(Math.sin(a), Math.cos(a));
    c.step(dt, { throttle: c.vx < v ? .35 : 0, brake: c.vx > v + .6 ? .3 : 0, steer: Math.max(-1, Math.min(1, -Math.atan(2 * c.spec.wheelbase * Math.sin(a) / Math.max(3, Math.hypot(tx - c.x, ty - c.y))) / c.lock)), handbrake: false } as never, 0); for (const h of c.contacts.splice(0)) hits.push(`${h.kind} ${toPlan(g, h.x, h.y).map(q => q.toFixed(1))} z${c.z.toFixed(1)}`); const p = toPlan(g, c.x, c.y); lo = Math.min(lo, c.z - plane(g, p[0], p[1])); hi = Math.max(hi, c.z - plane(g, p[0], p[1]));
  }
  return { c, hits, done: i >= pts.length, at: toPlan(g, c.x, c.y), lo, hi };
}
/** The mapped road that ends at a place of the garage: where a car starts on it and the way from there. */
const road = (near: [number, number], back: number) => { const [x, y] = toMap(G, ...near); let e = null as Edge | null, d = 1e9; for (const q of w.edgesNear(x, y)) { const p = w.at(q, 1, q.len, 0), k = Math.hypot(p.x - x, p.y - y); if (q.cls === 8 && k < d) { d = k; e = q; } } const at = (s: number) => w.at(e!, 1, Math.max(0, s), 0), way: [number, number][] = []; for (let s = e!.len - back + 3; s < e!.len - 1; s += 3) { const p = at(s); way.push(toPlan(G, p.x, p.y)); } return { ...at(e!.len - back), way }; };

describe('Zabeel Parking', () => {
  it('lies on the ground of the map and never under it', () => { let lo = 9, hi = -9; for (let u = 1; u < G.l; u += 4) for (let v = 1; v < G.w; v += 4) { const [x, y] = toMap(G, u, v), d = plane(G, u, v) - w.terrain(x, y); lo = Math.min(lo, d); hi = Math.max(hi, d); } expect(lo).toBeGreaterThan(.015); expect(hi).toBeLessThan(.3); });
  it('meets the bridge from the upper Financial Centre Road', () => { const e = road([7, 81.2], 0); expect(Math.abs(e.z - level(G, 2, ...toPlan(G, e.x, e.y)))).toBeLessThan(.12); });
  it('has three floors with room for a car', () => { const [x, y] = toMap(G, 100, 24); for (let k = 0; k < 3; k++) { const z = level(G, k, 100, 24); expect(garageFloor(w, x, y, z + .3)).toBeCloseTo(z, 5); expect(garageCeiling(w, x, y, z + .3)! - z).toBeCloseTo(2.85, 5); } expect(garageAt(...toMap(G, -3, 5))).toBeNull(); });
  it('keeps the bays free of columns and parks no car on another', () => {
    const c = garageColumns(G); for (const b of garageBays(G)) for (const [u, v] of c) expect(Math.abs(u - b.u) < BAY_W / 2 - .3 && Math.abs(v - b.v) < BAY_L / 2 - .3).toBe(false);
    const l = garageBays(G); expect(l.length).toBeGreaterThan(700); expect(l.filter(b => !b.car).length).toBeGreaterThan(300); let n = 0; for (const t of w.tiles.values()) for (const r of garageCars(t)) { n++; expect(MODELS[r[5]].len).toBeLessThan(5.2); } expect(n).toBe(GARAGES.flatMap(g => garageBays(g)).filter(b => b.car).length);
  });
  it('lets a car in at street level, up two ramps and into a free bay', () => {
    const e = road([4, 3.2], 25), r = drive(e, [...e.way, [12, 3.2], [40, 3.2], [43.5, 8], [43.5, 40], [47.5, 46.3], [78, 46.3], [78.5, 57.5], [46, 57.5], [43, 52], [47.5, 46.3], [78, 46.3], [78.5, 40.7], [100, 40.7]]); expect(r.hits).toEqual([]); expect(r.done).toBe(true); expect(r.hi).toBeGreaterThan(2 * G.rise - .1);
  });
  it('lets a car down again and out to the street', () => {
    const [x, y] = toMap(G, 100, 57.5), r = drive({ x, y, h: G.h + Math.PI, z: level(G, 2, 100, 57.5) }, [[87, 57.5], [78, 52], [74, 51.7], [46, 51.7], [43, 45], [46, 40.7], [82, 40.7], [83.5, 48], [79, 51.7], [70, 51.7], [46, 51.7], [43, 45], [43.5, 24], [12, 24], [10, 12], [6, 8], [-12, 8]]); expect(r.hits).toEqual([]); expect(r.done).toBe(true); expect(r.at[0]).toBeLessThan(-6);
  });
  it('lets a car in over the bridge on the top floor', () => { const e = road([7, 81.2], 25), r = drive(e, [...e.way, [8, 74], [8, 60], [14, 57.5], [30, 57.5]]); expect(r.hits).toEqual([]); expect(r.done).toBe(true); expect(r.c.z).toBeGreaterThan(8.4); });
  it('stops a car at the walls, the columns and the ramp from the side', () => {
    for (const [u, v, h] of [[60, 70, 1], [170, 40, 0], [66, 57.5, -1], [66, 40.7, 1], [146, 57.5, 1]] as const) for (let k = 0; k < 3; k++) { const [x, y] = toMap(G, u, v), c = new Vehicle(SPECS.camry, w); c.place(x, y, G.h + h * Math.PI / 2, level(G, k, u, v)); for (let i = 0; i < 600; i++) c.step(1 / 120, { throttle: .6, brake: 0, steer: 0, handbrake: false } as never, 0); const p = toPlan(G, c.x, c.y), z = c.z - plane(G, ...p); expect(p[0]).toBeLessThan(G.l); expect(p[1]).toBeLessThan(G.w); expect(Math.abs(z - k * G.rise)).toBeLessThan(.2); }
  });
});

describe('Zabeel Parking in the search', () => {
  it.each(['Zabeel Parking', 'dubai mall parking', 'مواقف زعبيل', 'ज़ाबील पार्किंग'])('%s', async q => {
    const g = await loadGraph(), d = JSON.parse(new TextDecoder().decode(await gunzip(await bin('places.json.gz')))) as { places: PlaceRow[]; districts: DistrictRow[] }, p = new Places(d.places, d.districts, g).search(q, 5, { x: -2000, y: -5000 }).find(p => p.name === G.name[0])!;
    expect(p.hi).toBe(G.name[2]); expect(p.ar).toBe(G.name[1]); const s = g.snap(p.x, p.y)!; expect(s.d).toBeLessThan(2); const [u, v] = toPlan(G, s.x, s.y); expect(Math.hypot(u, v - 3.2)).toBeLessThan(32); /* the entrance lane begins there */ expect([...g.poly(s.edge * 2)].slice(-2).map((q, i) => Math.abs(q - [-1572, -5045.6][i]) < 1.5)).toEqual([true, true]);
  });
});

describe('the look of it', () => {
  it('stays small enough for a phone', async () => { const { garageShapes } = await import('../src/render/garage'); const t0 = performance.now(), q = garageShapes(G), ms = performance.now() - t0; const n = Object.values(q).map(b => b.getAttribute('position').count / 3); expect(n.reduce((a, b) => a + b, 0)).toBeLessThan(90000); expect(ms).toBeLessThan(1500); for (const b of Object.values(q)) { expect(b.getAttribute('position').array.every(Number.isFinite)).toBe(true); expect(b.getAttribute('color').array.every(v => v >= 0)).toBe(true); } if (process.env.SAY) console.warn(n, ms); });
});

describe('Grand Parking, inside the mall', () => {
  let m: World; beforeAll(async () => { m = await loadWorld(['-2_-6', '-3_-6', '-2_-5', '-3_-5']); const d = JSON.parse(readFileSync(new URL('../public/world/landmarks.json', import.meta.url), 'utf8')) as { landmarks: MarkRow[] }; m.solids.show(new Marks(d.landmarks, JSON.parse(gunzipSync(readFileSync(new URL('../public/world/marks.json.gz', import.meta.url))).toString()))); }, 120000);
  const edge = (src: string) => [...m.edges.values()].find(e => (e as unknown as { src: string }).src.startsWith(src))!;
  it('takes the place of the mapped aisles and keeps the bridges over its roof', () => { for (const s of ['w1239399975', 'w1239397787', 'w1238685688']) expect(edge(s), s).toBeUndefined(); for (const s of ['w644482819', 'w99567974', 'w727330750', 'w727330748']) expect(edge(s), s).toBeDefined(); for (const e of m.edges.values()) for (let i = 0; i < e.x.length; i++) if (garageFloor(m, e.x[i], e.y[i], m.terrain(e.x[i], e.y[i]) + e.o[i]) !== null) { const [u, v] = toPlan(GRAND, e.x[i], e.y[i]); if (u > 5 && u < GRAND.l - 5 && v > 5 && v < GRAND.w - 5 && garageAt(e.x[i], e.y[i])!.g === GRAND) throw new Error(`road ${e.id} runs through the floor at ${u.toFixed(0)},${v.toFixed(0)}`); } });
  it('has the entrance and the exit where the mapped lanes meet the house', () => { const a = edge('w644482819'), b = edge('w99567974'), p = toPlan(GRAND, a.x[a.x.length - 1], a.y[a.y.length - 1]), q = toPlan(GRAND, b.x[0], b.y[0]); for (const [d, r] of [[GRAND.doors[0], p], [GRAND.doors[1], q]] as const) { expect(Math.abs(r[0] + 3.5)).toBeLessThan(3); expect(r[1]).toBeGreaterThan(d.a + 1.4); expect(r[1]).toBeLessThan(d.b - 1.4); } });
  it('lets a car in from the boulevard, up the ramp, down again and out', () => {
    const e = edge('w644482819'), f = edge('w99567974'), inn: [number, number][] = [], out: [number, number][] = []; for (let s = 20; s < e.len - 1; s += 3) { const p = m.at(e, 1, s, 0); inn.push(toPlan(GRAND, p.x, p.y)); } for (let s = 2; s < f.len - 2; s += 3) { const p = m.at(f, 1, s, 0); out.push(toPlan(GRAND, p.x, p.y)); } const a = m.at(e, 1, 16, 0);
    const r = drive(a, [...inn, [12, 3.1], [26, 3.1], [34, 4], [37, 9], [36, 28], [37.5, 34], [42, 36.8], [48, 36.6], [72, 36.4], [76, 40], [76, 57], [71, 62.1], [44, 62.1], [38.5, 58], [38.5, 47]], 4, GRAND, m); expect(r.hits).toEqual([]); expect(r.done).toBe(true); expect(r.hi).toBeGreaterThan(GRAND.rise - .1);
    const [x, y] = toMap(GRAND, 100, 46.7), t = drive({ x, y, h: GRAND.h + Math.PI, z: level(GRAND, 1, 100, 46.7) }, [[88, 46.7], [78, 44], [73, 41.7], [44, 41.7], [38.5, 38], [38.5, 20], [33, 14.9], [16, 14.9], [8, 12.6], ...out], 4, GRAND, m); expect(t.hits).toEqual([]); expect(t.done).toBe(true); expect(t.lo).toBeLessThan(.2);
  });
  it('lets a car in from the north', () => { const q = [...m.edges.values()].filter(e => (e as unknown as { src: string }).src.startsWith('w1224003822')), e = q[q.length - 1]; expect(q.length).toBe(2); /* the pieces inside are gone */ const way: [number, number][] = []; for (let s = e.len - 24; s < e.len - 1; s += 3) { const p = m.at(e, 1, s, 0); way.push(toPlan(GRAND, p.x, p.y)); } const r = drive(m.at(e, 1, e.len - 28, 0), [...way, [127, 8], [127, 24], [122, 31.3], [106, 31.3]], 4, GRAND, m); expect(r.hits).toEqual([]); expect(r.done).toBe(true); });
  it('leaves cars on the bridges over the roof alone', () => { const e = edge('w727330750'), p = m.at(e, 1, 1, 0); expect(garageFloor(m, p.x, p.y, p.z)).toBeNull(); expect(garageCeiling(m, p.x, p.y, p.z)).toBeNull(); });
  it('is found by its name', async () => { const g = await loadGraph(), d = JSON.parse(new TextDecoder().decode(await gunzip(await bin('places.json.gz')))) as { places: PlaceRow[]; districts: DistrictRow[] }; for (const q of ['Grand Parking', 'مواقف جراند', 'ग्रैंड पार्किंग']) { const p = new Places(d.places, d.districts, g).search(q, 5, { x: -2000, y: -5000 }).find(p => p.name === GRAND.name[0])!; const s = g.snap(p.x, p.y)!; expect(s.edge).toBe(edge('w644482819').id); } });
  it('sends no route through its walls, and the cinema car park behind it stays in reach', async () => { const g = await loadGraph(), r = g.route(g.snap(-1722, -5363)!, g.snap(-1914, -5428)!)!; expect(r).not.toBeNull(); for (const a of r.arcs) expect(replaced({ flags: g.flags[a >> 1], x: g.poly(a & ~1).filter((_, i) => !(i % 2)), y: g.poly(a & ~1).filter((_, i) => i % 2) })).toBe(false); });
});
