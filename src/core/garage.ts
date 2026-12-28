import { MODELS, pickModel } from './models';
import { Solid, type Put } from './solids';
import { EF, type Building, type Tile } from './types';
import type { World } from './world';

/** Car parks to drive into. Outline, entrances, ramps from the bridges, aisles and lift lobby follow OpenStreetMap (indoor ways, level 3 and 8). The inner ramps, the bays, the columns and the letters are ours, see docs/KNOWN_LIMITATIONS.md.
 *  Garage metres: u along the long side from the corner, v across it, left of u. All floors lie on one plane that follows the ground. */
export interface Zone { letter: string; rgb: [number, number, number]; name: [en: string, ar: string, hi: string] }
/** An opening in an outer wall: the side, from and to along it, and the floor. */
export interface Door { side: 'east' | 'north' | 'south'; a: number; b: number; floor: number; way: 'in' | 'out' }
export interface Aisle { v: number; u0: number; u1: number; w: number; dir: 1 | -1 }
export interface GarageSpec {
  id: string; name: [en: string, ar: string, hi: string]; tile: string; x: number; y: number; h: number; l: number; w: number;
  /** height of the ground floor at the corner, and its slope along u and v */ z: number; su: number; sv: number; /** from floor to floor, floors that are open, roof over the ground floor */ rise: number; floors: number; top: number;
  /** outlines of the rest of the house, from the map */ rest: [number, number][][]; doors: Door[]; aisles: Aisle[]; /** free ground across the rows */ cross: [number, number][]; rows: { v: number; dir: 1 | -1 }[]; columns: number[];
  /** the inner ramp: the lane at the low v goes up */ ramp: { u0: number; u1: number; v0: number; v1: number }; /** lifts and stairs */ core: { u0: number; u1: number; v0: number; v1: number; door: number }; zones: Zone[];
  /** it lies inside a bigger house: full walls instead of open sides, no shell and no roof of its own */ inner?: boolean; /** the corner at low u and high v that lies outside of the bigger house: closed off */ notch?: { u: number; v: number }; /** a sign says that parking costs money. No price: see docs/KNOWN_LIMITATIONS.md */ paid?: boolean;
}
export const SLAB = .3, BAY_W = 2.6, BAY_L = 5.2, /** the mapped height limit of the car parks beside it */ LIMIT = 2.3, PARAPET = 1.1;
export const ZABEEL: GarageSpec = {
  id: 'zabeel', name: ['Dubai Mall, Zabeel Parking', 'دبي مول، مواقف زعبيل', 'दुबई मॉल, ज़ाबील पार्किंग'], tile: '-2_-5', x: -1599.2, y: -5050.2, h: 2.611184, l: 178, w: 81.2,
  z: 2.81, su: .00175, sv: -.0028, rise: 3.15, floors: 3, top: 16.4,
  rest: [[[178, 0], [339.2, 0], [339.6, 81.2], [178, 81.2]], [[0, 11.5], [0, 18.1], [-13.8, 18.1], [-13.8, 11.5]], [[0, 31.1], [0, 40.7], [-8.9, 40.7], [-9, 31.1]]],
  doors: [{ side: 'east', a: .9, b: 5.5, floor: 0, way: 'in' }, { side: 'east', a: 5.8, b: 10.4, floor: 0, way: 'out' }, { side: 'north', a: 167, b: 172, floor: 0, way: 'in' }, { side: 'north', a: 115.6, b: 120.4, floor: 0, way: 'out' }, { side: 'south', a: 4.2, b: 14.8, floor: 2, way: 'in' }],
  aisles: [{ v: 3.1, u0: 1, u1: 177, w: 5, dir: 1 }, { v: 24, u0: 1, u1: 177, w: 6.4, dir: -1 }, { v: 40.7, u0: 1, u1: 177, w: 6.4, dir: 1 }, { v: 57.5, u0: 1, u1: 177, w: 6.4, dir: -1 }, { v: 69.2, u0: 1, u1: 134.7, w: 6, dir: -1 }],
  cross: [[0, 15], [38.4, 49], [75, 85], [106.4, 112.8], [128.3, 134.7], [158, 164.5]],
  rows: [{ v: 8.3, dir: -1 }, { v: 18.2, dir: 1 }, { v: 29.8, dir: -1 }, { v: 34.9, dir: 1 }, { v: 46.5, dir: -1 }, { v: 51.7, dir: 1 }, { v: 63.3, dir: -1 }, { v: 75, dir: -1 }], columns: [11.2, 15.3, 32.35, 49.1, 66, 78],
  ramp: { u0: 49, u1: 75, v0: 43.9, v1: 54.3 }, core: { u0: 135.4, u1: 157.3, v0: 66.2, v1: 80, door: 146.4 },
  zones: [{ letter: 'A', rgb: [.93, .66, .10], name: ['Falcon', 'الصقر', 'बाज़'] }, { letter: 'B', rgb: [.10, .47, .72], name: ['Dhow', 'السنبوك', 'ढाओ'] }, { letter: 'C', rgb: [.16, .58, .36], name: ['Palm', 'النخلة', 'खजूर'] }],
};
/** From the map: both doors at the boulevard with the limit of 2.3 m, the way in from the north, the five aisles with their directions (D, E and F have these letters in the map) and the outline of the mall around it. The bridges from the upper Financial Centre Road end over its roof. */
export const GRAND: GarageSpec = {
  id: 'grand', name: ['Dubai Mall, Grand Parking', 'دبي مول، مواقف جراند', 'दुबई मॉल, ग्रैंड पार्किंग'], tile: '-2_-6', x: -1780.34, y: -5373.4, h: 2.5382, l: 132.5, w: 70,
  z: 2.05, su: 0, sv: 0, rise: 3.1, floors: 2, top: 6.25, rest: [], inner: true, paid: true, notch: { u: 9, v: 17.5 },
  doors: [{ side: 'east', a: .7, b: 5.7, floor: 0, way: 'in' }, { side: 'east', a: 8.2, b: 14, floor: 0, way: 'out' }, { side: 'north', a: 124.1, b: 129.9, floor: 0, way: 'in' }],
  aisles: [{ v: 3.1, u0: 1, u1: 131.5, w: 5, dir: 1 }, { v: 14.9, u0: 1, u1: 131.5, w: 5, dir: -1 }, { v: 31.3, u0: 10, u1: 131.5, w: 5, dir: -1 }, { v: 46.7, u0: 10, u1: 131.5, w: 5, dir: -1 }, { v: 62.1, u0: 10, u1: 96, w: 5, dir: 1 }],
  cross: [[0, 20], [33, 44], [70, 81], [88, 95], [121.5, 131.5]],
  rows: [{ v: 8.3, dir: -1 }, { v: 20.3, dir: 1 }, { v: 25.9, dir: -1 }, { v: 36.4, dir: 1 }, { v: 41.6, dir: -1 }, { v: 51.8, dir: 1 }, { v: 57, dir: -1 }, { v: 67.2, dir: 1 }], columns: [11.3, 23.1, 39, 54.4],
  ramp: { u0: 44, u1: 70, v0: 33.8, v1: 44.2 }, core: { u0: 98, u1: 118, v0: 59.7, v1: 69.7, door: 108 },
  zones: [{ letter: 'A', rgb: [.62, .12, .16], name: ['Falcon', 'الصقر', 'बाज़'] }, { letter: 'B', rgb: [.38, .22, .56], name: ['Dhow', 'السنبوك', 'ढाओ'] }],
};
export const GARAGES: readonly GarageSpec[] = [ZABEEL, GRAND];
/** Roads of the map that a garage takes the place of: its aisles and inner ramps. Bridges over the roof stay. */
export const replaced = (e: { flags: number; x: ArrayLike<number>; y: ArrayLike<number> }): boolean => !!(e.flags & EF.COVERED) && GARAGES.some(g => { if (!g.inner || Math.abs(e.x[0] - g.x) + Math.abs(e.y[0] - g.y) > 700) return false; let n = 0, all = 0; for (let i = 1; i < e.x.length; i++) { const L = Math.hypot(e.x[i] - e.x[i - 1], e.y[i] - e.y[i - 1]), k = Math.ceil(L); for (let m = 0; m < k; m++) { const t = (m + .5) / k, [u, v] = toPlan(g, e.x[i - 1] + (e.x[i] - e.x[i - 1]) * t, e.y[i - 1] + (e.y[i] - e.y[i - 1]) * t); all++; if (u > 0 && u < g.l && v > 0 && v < g.w) n++; } } return n > all / 3; });

export const toMap = (g: GarageSpec, u: number, v: number): [number, number] => { const c = Math.cos(g.h), s = Math.sin(g.h); return [g.x + c * u - s * v, g.y + s * u + c * v]; };
export const toPlan = (g: GarageSpec, x: number, y: number): [number, number] => { const c = Math.cos(g.h), s = Math.sin(g.h), a = x - g.x, b = y - g.y; return [a * c + b * s, b * c - a * s]; };
const inRamp = (g: GarageSpec, u: number, v: number) => u > g.ramp.u0 && u < g.ramp.u1 && v > g.ramp.v0 && v < g.ramp.v1;
/** Height of the ground floor. */ export const plane = (g: GarageSpec, u: number, v: number) => g.z + g.su * u + g.sv * v;
/** The pavement of the map reaches a little into the house at the street doors. The floor lies over it there, like the sill of a real entrance. */
const SILL = .1, DEEP = 2.8, SOFT = 1.6;
export const sill = (g: GarageSpec, u: number, v: number) => { let k = v < 27 ? DEEP + SOFT - u : 0; for (const d of g.doors) if (d.side === 'north' && d.floor === 0 && u > d.a - .4 && u < d.b + .4) k = Math.max(k, DEEP + SOFT - v); return SILL * Math.max(0, Math.min(1, k / SOFT)); };
/** Height of floor k at a place, on the ramp the height of the ramp that starts at floor k. */
export const level = (g: GarageSpec, k: number, u: number, v: number) => plane(g, u, v) + (k ? 0 : sill(g, u, v)) + g.rise * (k + (inRamp(g, u, v) ? (u - g.ramp.u0) / (g.ramp.u1 - g.ramp.u0) : 0));
/** The garage around a place, or null. */
export function garageAt(x: number, y: number): { g: GarageSpec; u: number; v: number } | null {
  for (const g of GARAGES) { const a = x - g.x, b = y - g.y; if (a * a + b * b > 45000) continue; const [u, v] = toPlan(g, x, y); if (u > 0 && u < g.l && v > 0 && v < g.w) return g.notch && u < g.notch.u && v > g.notch.v ? null : { g, u, v }; } return null;
}
/** The way through the wall of the bigger house to a street door, and the garage itself. Walls of that house end there. */
export function garageGap(x: number, y: number): boolean { for (const g of GARAGES) { if (!g.inner || (x - g.x) ** 2 + (y - g.y) ** 2 > 45000) continue; const [u, v] = toPlan(g, x, y); if (garageAt(x, y) || u > -7 && u <= 0 && g.doors.some(d => d.side === 'east' && v > d.a - .1 && v < d.b + .1)) return true; } return false; }
/** The floor under somebody at height z: the nearest that is not over his head. */
export function floorOf(g: GarageSpec, u: number, v: number, z: number): number {
  let b = 0, d = Infinity; const n = g.floors - (inRamp(g, u, v) ? 1 : 0); for (let k = 0; k < n; k++) { const q = level(g, k, u, v); if (q > z + 1.2) break; const c = Math.abs(q - z); if (c < d) { d = c; b = k; } } return b;
}
/** Height of the paving under a point, null outside. Above the open floors is only the roof. */
export function garageFloor(w: World, x: number, y: number, z: number): number | null {
  const q = garageAt(x, y); return !q || !w.tiles.has(q.g.tile) || z > plane(q.g, q.u, q.v) + q.g.rise * (q.g.floors - .25) ? null : level(q.g, floorOf(q.g, q.u, q.v, z), q.u, q.v);
}
/** Underside of what is over a place at height z, null under the open sky. */
export function garageCeiling(w: World, x: number, y: number, z: number): number | null { const f = garageFloor(w, x, y, z); return f === null ? null : f + garageAt(x, y)!.g.rise - SLAB; }
/** Does an outer wall, a slab or the core lie between two places? For the camera: it stays on the floor of the car. */
export function garageBlocks(w: World, x: number, y: number, z: number, m: number): boolean {
  const q = garageAt(x, y); if (!q || !w.tiles.has(q.g.tile)) return false; const { g, u, v } = q, f = plane(g, u, v); if (z > f + g.rise * g.floors) return z < f + g.top + m;
  if (Math.min(u, g.l - u, v, g.w - v) < .3 + m && !g.doors.some(d => within(g, d, u, v, z, m))) return true; if (g.notch && u < g.notch.u + .3 + m && v > g.notch.v - .3 - m) return true; const c = g.core; if (u > c.u0 - m && u < c.u1 + m && v > c.v0 - m && v < c.v1 + m) return true;
  const o = level(g, floorOf(g, u, v, z), u, v); return z < o + m * .5 || z > o + g.rise - SLAB - m * .3;
}
function within(g: GarageSpec, d: Door, u: number, v: number, z: number, m: number) { const s = d.side === 'east' ? v : u, at = d.side === 'east' ? u : d.side === 'north' ? v : g.w - v, f = level(g, d.floor, u, v); return at < .3 + m && s > d.a + m && s < d.b - m && z > f - .5 && z < f + g.rise - SLAB; }

/** The house of the map keeps only what lies beside the part that is open inside. That part is drawn by src/render/garage.ts. */
export function hollow(t: Tile): Tile {
  for (const g of GARAGES) { if (g.tile !== t.key || !g.rest.length) continue; const p = g.rest[0], [mx, my] = toMap(g, (p[0][0] + p[1][0]) / 2, g.w / 2), i = t.buildings.findIndex(b => { const x = mx - t.ox, y = my - t.oy; return x > b.minx && x < b.maxx && y > b.miny && y < b.maxy && b.maxx - b.minx > g.l * 1.5; }); if (i < 0) continue;
    const b = t.buildings[i], out: Building[] = g.rest.map((r, n) => { const f = new Float32Array(r.flatMap(([u, v]) => { const q = toMap(g, u, v); return [q[0] - t.ox, q[1] - t.oy]; })); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < f.length; k += 2) { x0 = Math.min(x0, f[k]); x1 = Math.max(x1, f[k]); y0 = Math.min(y0, f[k + 1]); y1 = Math.max(y1, f[k + 1]); } return { ...b, gate: undefined, h: n ? 4.2 : g.top, rings: [f], minx: x0, miny: y0, maxx: x1, maxy: y1 }; });
    t.buildings.splice(i, 1, ...out);
  }
  return t;
}
/** Outlines of the open part and of the ground before its street doors, metres of the tile: nothing of the street stands there. */
export const garageRings = (t: Tile): Float32Array[] => GARAGES.filter(g => Math.abs(g.x - t.ox - 500) < 900 && Math.abs(g.y - t.oy - 500) < 900).flatMap(g => [[0, 0, g.l, g.w], ...g.doors.filter(d => !d.floor).map(d => d.side === 'east' ? [-15, d.a - 1.5, 0, d.b + 1.5] : [d.a - 1.5, -6, d.b + 1.5, 0])].map(([a, b, c, d]) => new Float32Array([[a, b], [c, b], [c, d], [a, d]].flatMap(([u, v]) => { const q = toMap(g, u, v); return [q[0] - t.ox, q[1] - t.oy]; }))));

export interface GarageBay { u: number; v: number; floor: number; /** the nose of a car that drove in: 1 looks along v */ dir: 1 | -1; n: number; /** a car stands in it */ car: boolean; seed: number }
const bays = new Map<string, GarageBay[]>();
const noise = (a: number, b: number, c: number) => { const q = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return q - Math.floor(q); };
/** All bays. The same in every game. The share that is taken falls with the way to the lifts. */
export function garageBays(g: GarageSpec): GarageBay[] {
  let l = bays.get(g.id); if (l) return l; l = []; const R = g.ramp, C = g.core, L = BAY_L / 2;
  for (let k = 0; k < g.floors; k++) { let n = 0; for (const r of g.rows) for (let u = BAY_W / 2 + .4; u < g.l - BAY_W / 2 - .4; u += BAY_W) {
    const a = u - BAY_W / 2, b = u + BAY_W / 2, hit = (p: { u0: number; u1: number; v0: number; v1: number }, m: number) => b > p.u0 - m && a < p.u1 + m && r.v + L > p.v0 && r.v - L < p.v1;
    if (g.cross.some(c => b > c[0] && a < c[1]) || hit(R, .3) || hit(C, .6) || r.v < C.v0 && r.v > C.v0 - 8 && Math.abs(u - C.door) < 4.2 || k === 0 && g.doors.some(d => d.side === 'north' && r.v < 10 && b > d.a && a < d.b)) continue;
    n++; const s = noise(u, r.v, k), far = Math.min(1, Math.abs(u - C.door) / 150); l.push({ u, v: r.v, floor: k, dir: r.dir, n, car: s < [.62, .5, .36][Math.min(k, 2)] * (1.15 - far * .45), seed: Math.floor(noise(u, k, r.v) * 1e6) });
  } } bays.set(g.id, l); return l;
}
/** Rows for the parked cars of a tile, see core/parked.ts: they are drawn, pushed and alarmed like all others. */
export function garageCars(t: Tile): number[][] {
  const out: number[][] = []; for (const g of GARAGES) { if (Math.abs(g.x - t.ox - 500) > 900 || Math.abs(g.y - t.oy - 500) > 900) continue; for (const b of garageBays(g)) { if (!b.car) continue; const v = b.v + (noise(b.seed, 1, 2) - .5) * .3, [x, y] = toMap(g, b.u + (noise(b.seed, 3, 4) - .5) * .16, v); if (x < t.ox || y < t.oy || x >= t.ox + 1000 || y >= t.oy + 1000) continue;
    const kind = noise(b.seed, 5, 6), back = noise(b.seed, 7, 8) < .25 ? Math.PI : 0; let m = 0; for (let i = 0; i < 12; i++) { m = pickModel(kind < .45 ? 'sedan' : kind < .85 ? 'suv' : 'hatch', b.seed + i * 7919); if (MODELS[m].len < 5.05 && MODELS[m].h < 2.1) break; }
    out.push([x - t.ox, y - t.oy, level(g, b.floor, b.u, v), g.h + b.dir * Math.PI / 2 + back, 0, m, Math.floor(noise(b.seed, 9, 1) * 6)]); } } return out;
}
/** Outer walls as pieces between the doors: side, from, to, floor. */
export function garageWalls(g: GarageSpec): { side: Door['side']; a: number; b: number; floor: number }[] {
  const o: { side: Door['side']; a: number; b: number; floor: number }[] = []; for (let k = 0; k < g.floors; k++) for (const side of ['east', 'north', 'south'] as const) { let a = 0; for (const d of g.doors.filter(d => d.side === side && d.floor === k).sort((p, q) => p.a - q.a)) { if (d.a > a) o.push({ side, a, b: d.a, floor: k }); a = d.b; } o.push({ side, a, b: side === 'east' ? g.notch?.v ?? g.w : g.l, floor: k }); } return o;
}
/** Columns on a floor, garage metres. */
export function garageColumns(g: GarageSpec): [number, number][] {
  const o: [number, number][] = [], R = g.ramp, C = g.core; for (const v of g.columns) for (let i = 1; i * BAY_W * 3 + .4 < g.l - 1; i++) { const u = i * BAY_W * 3 + .4; if (g.cross.some(c => u > c[0] + .2 && u < c[1] - .2) || u > R.u0 - .5 && u < R.u1 + .5 && v > R.v0 - .5 && v < R.v1 + .5 || u > C.u0 - .6 && u < C.u1 + .6 && v > C.v0 - .6 && v < C.v1 + .6) continue; o.push([u, v]); } return o;
}
/** Walls, columns, rails and the core for collisions. */
export function garageSolids(w: World) {
  return (x0: number, y0: number, x1: number, y1: number, put: Put) => { for (const g of GARAGES) {
    const [cu, cv] = toPlan(g, (x0 + x1) / 2, (y0 + y1) / 2), r = Math.hypot(x1 - x0, y1 - y0) / 2; if (cu < -r || cu > g.l + r || cv < -r || cv > g.w + r || !w.tiles.has(g.tile)) continue;
    const box = (u0: number, v0: number, u1: number, v1: number, wide: number, lo: number, hi: number, kind = Solid.HOUSE, joined = 3) => { const n = Math.max(1, Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 20)); for (let i = 0; i < n; i++) { const a = u0 + (u1 - u0) * i / n, b = v0 + (v1 - v0) * i / n, c = u0 + (u1 - u0) * (i + 1) / n, d = v0 + (v1 - v0) * (i + 1) / n, mu = (a + c) / 2, mv = (b + d) / 2, L = Math.hypot(c - a, d - b); if (Math.hypot(mu - cu, mv - cv) > r + L / 2 + wide) continue; const [x, y] = toMap(g, mu, mv), z = plane(g, mu, mv); put(x, y, g.h + Math.atan2(d - b, c - a), L, wide, z + lo, z + hi, kind, joined && (i ? 1 : joined & 1) | (i < n - 1 ? 2 : joined & 2)); } };
    const H = g.rise, R = g.ramp, C = g.core; for (const q of garageWalls(g)) { const lo = q.floor * H, hi = lo + H - .4; if (q.side === 'east') box(.15, q.a, .15, q.b, .3, lo, hi, Solid.HOUSE, 0); else { const v = q.side === 'north' ? .15 : g.w - .15; box(q.a, v, q.b, v, .3, lo, hi, Solid.HOUSE, 0); } }
    if (g.notch) { const N = g.notch; box(N.u + .15, N.v, N.u + .15, g.w, .3, 0, H * g.floors - .4, Solid.HOUSE, 0); box(0, N.v - .15, N.u + .3, N.v - .15, .3, 0, H * g.floors - .4, Solid.HOUSE, 0); }
    box(g.l + .2, 0, g.l + .2, g.w, .4, 0, H * g.floors, Solid.HOUSE, 0);
    for (const v of [C.v0, C.v1]) box(C.u0, v, C.u1, v, .3, 0, H * g.floors, Solid.HOUSE, 0); for (const u of [C.u0, C.u1]) box(u, C.v0, u, C.v1, .3, 0, H * g.floors, Solid.HOUSE, 0);
    for (const v of [R.v0, (R.v0 + R.v1) / 2, R.v1]) for (let k = 0; k < g.floors - 1; k++) for (let i = 0; i < 4; i++) { const u = (n: number) => R.u0 + (R.u1 - R.u0) * n / 4; box(u(i), v, u(i + 1), v, .2, k * H + H * i / 4, k * H + H * (i + 1) / 4 + (v === (R.v0 + R.v1) / 2 ? .35 : .9), Solid.BARRIER, (i ? 1 : 0) | (i < 3 ? 2 : 0)); }
    /* sides of the ramp for those who drive beside it, the back of the lowest ramp, and the rail over the last opening */ box(R.u1 - .1, R.v0, R.u1 - .1, R.v1, .2, 0, H - .6, Solid.HOUSE, 0); box(R.u0 - .1, R.v0, R.u0 - .1, R.v1, .2, (g.floors - 1) * H, (g.floors - 1) * H + PARAPET, Solid.BARRIER, 0);
    for (const v of [R.v0, R.v1]) { box(R.u0, v, R.u1, v, .2, 0, H * .9, Solid.HOUSE, 0); box(R.u0, v, R.u1, v, .2, (g.floors - 1) * H, (g.floors - 1) * H + PARAPET, Solid.BARRIER, 0); if (g.floors > 2) for (let k = 1; k < g.floors - 1; k++) box(R.u0, v, R.u1, v, .2, k * H, k * H + H * .9, Solid.BARRIER, 0); }
    for (const [u, v] of garageColumns(g)) if (Math.hypot(u - cu, v - cv) < r + 1) { const [x, y] = toMap(g, u, v), z = plane(g, u, v); put(x, y, g.h, .5, .5, z, z + H * g.floors, Solid.PIER); }
  } };
}
