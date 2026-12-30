import { SHOP } from '../core/fronts';
import { MODELS } from '../core/models';
import { duneAt } from '../core/dunes';
import { garageCars, garageRings } from '../core/garage';
import { BAY, CAR, ITEM, Item, LAWN, outline, parkModel, sortRows, type Street } from '../core/parked';
import { EF, type Building, type Edge, type Tile } from '../core/types';
import { opened } from '../core/passages';
import { walled } from '../core/roadside';
import { BACK, edging, highAt, kmOf, stretch } from '../core/szr';
import { rails, shoreLines, Shore, walks } from '../core/shore';
import { scan } from '../core/scan';
import { grown, halfAt } from '../core/tapers';
/** Dry ground with low shrubs and no trees, as a picture shows it: photo, x, y, metres. */ const DRY: readonly [number, number, number, number][] = [[1637366425, -16636, -19763, 150]];
/** Flower tubs of the Gold Souk model (sights_oldtown.py, planter): x, y, top of the soil, direction. */ const TUB: readonly (readonly [number, number, number, number])[] = [[-247.53, 2712.01, 5.22, 0.77], [-221.86, 2736.74, 5.4, 0.78], [-195.75, 2760.93, 5.57, 0.72], [-168.19, 2783.42, 5.76, 0.57], [-137.62, 2801.24, 5.96, 0.26]];
/** Mapped beds that are planted all over, where 10 m of the satellite mix them with the sand around: name and outline. */ const BED: readonly [string, readonly number[]][] = [['Meydan infield, inside relation 18677839', [397.1, -9816.5, 404.9, -9822.7, 379.2, -9854.8, 371.4, -9848.6]]];
/** Islands with a lawn from kerb to kerb and palms, where the map draws only a part of it: name, x, y, metres, direction of the one paved way in degrees. An estimate from the look of the place. */ const ISLAND: readonly [string, number, number, number, number][] = [['Deira Clocktower', 2663.7, 1511.2, 34, -54.8]];
/** Paved forecourts without trees, lawn or benches: name and outline. Outline estimated from pictures. */ const PAVED: readonly [string, readonly number[]][] = [['Museum of the Future', [-1870.6, -2925.8, -1847.3, -2916.8, -1822, -2891.3, -1794.1, -2858, -1779.5, -2864.8, -1773.8, -2889.6, -1781.2, -2920.4, -1803.9, -2941.6, -1835.9, -2947.5]]];
/** No trees between the road and what stands behind it, because a picture shows a wall and the metro viaduct there: photo, a line from x, y to x, y, and metres to each side. */ const OPEN: readonly [number, number, number, number, number, number][] = [[1834522793, -4004, -5956, -3758, -5652, 30]];
/** Half width that covers both sides of a piece between two vertices. */ const wideAt = (e: Edge, i: number) => e.grow ? e.hw + Math.max(grown(e, e.s[i - 1]), grown(e, e.s[i])) : e.hw;
import { boxHit, inside } from '../core/vehicle';
import { terrainAt } from '../core/world';
import { into } from '../game/capers/lot';
import { JUMPS, PLOTS } from '../game/gang/sites';
import { look, roofHut, wallsOf } from './grammar';
import { baseOf, wallUnits } from './mesh';
import { FENCE } from '../core/gardens';
import { plots } from './plotLayout';
import { squares } from './squares';
import { land } from './turf';

/** Measured greenery of one tile: 128 by 128 values from 0 to 255, row 0 is the north edge. */
export type Green = Uint8Array;
const S = 2, W = 1000 * S;
export const enum M { ROAD = 1, HOUSE = 2, WATER = 4, WALK = 8, MEDIAN = 16, PARK = 32, USED = 64, /** pitches and race tracks: mown short, nothing grows there */ TURF = 128 }
const G = { GREEN: 1, SAND: 2, PAVED: 3, HOMES: 4, INDUSTRY: 5, AIRPORT: 6, PITCH: 7, FARM: 8, SITE: 9, ROCK: 10, PARKING: 11, SCRUB: 12, GOLF: 13 };

/** The tile as a picture with half a metre per pixel. Each bit says what covers the ground. */
export class Mask {
  d = new Uint8Array(W * W); private wide = new Uint32Array(this.d.buffer); /** no car stands here: paving that forecourts() laid (1), the first 1.7 m before shops and entrances (2) */ shut?: Mask;
  get(x: number, y: number) { const i = Math.floor(x * S), j = Math.floor(y * S); return i < 0 || j < 0 || i >= W || j >= W ? 0 : this.d[j * W + i]; }
  or(rings: ArrayLike<number>[], b: number) {
    const d = this.d; scan(rings, 1 / S, false, 0, W - 1, (j, xs, n) => { for (let q = 0; q + 1 < n; q += 2) this.span(j * W + Math.max(0, Math.ceil(xs[q] * S - .5)), j * W + Math.min(W - 1, Math.floor(xs[q + 1] * S - .5)), b); });
  }
  /** Cells i to e, long runs four at a time. */ private span(i: number, e: number, b: number) { const d = this.d; if (e - i > 24) { while (i & 3) d[i++] |= b; const w = this.wide, f = e + 1 >> 2, m = b * 0x1010101; for (let k = i >> 2; k < f; k++) w[k] |= m; i = f << 2; } for (; i <= e; i++) d[i] |= b; }
  box(x: number, y: number, h: number, l: number, w: number, b: number) { const c = Math.cos(h) / 2, s = Math.sin(h) / 2; this.or([[x + c * l - s * w, y + s * l + c * w, x - c * l - s * w, y - s * l + c * w, x - c * l + s * w, y - s * l - c * w, x + c * l + s * w, y + s * l - c * w]], b); }
  disc(x: number, y: number, r: number, b: number) { for (let j = Math.max(0, Math.floor((y - r) * S)); j <= Math.min(W - 1, Math.floor((y + r) * S)); j++) { const q = r * r - ((j + .5) / S - y) ** 2; if (q <= 0) continue; const k = Math.sqrt(q); for (let i = Math.max(0, Math.round((x - k) * S)); i < Math.min(W, Math.round((x + k) * S)); i++) this.d[j * W + i] |= b; } }
  /** True when none of the bits lie within r. */
  free(x: number, y: number, r: number, b: number) { const q = Math.max(.45, r / 2), d = this.d; for (let v = -r; v <= r + .01; v += q) { const j = Math.floor((y + v) * S); if (j < 0 || j >= W) continue; const o = j * W; for (let u = -r; u <= r + .01; u += q) { const i = Math.floor((x + u) * S); if (i >= 0 && i < W && d[o + i] & b) return false; } } return true; }
}

/** The same tile gives the same numbers on every device. */
const random = (key: string) => { let a = 2166136261; for (let i = 0; i < key.length; i++) a = Math.imul(a ^ key.charCodeAt(i), 16777619); return () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const pick = (u: number, w: readonly number[]) => { let s = 0; for (const v of w) s += v; u *= s; for (let i = 0; i < w.length; i++) if ((u -= w[i]) < 0) return i; return w.length - 1; };
/** Share of guessed greenery by land use, used only when the measured picture cannot be read. */
const GUESS = [0, .5, 0, .06, .12, 0, .04, .35, .5, 0, 0, 0, .15, .6];
/** sedan, suv, hatch, pickup, van, taxi */ const MIX = [38, 38, 8, 8, 5, 2], WORK = [28, 22, 6, 18, 24, 1];
/** Index into the paint list in streetPaint order: white, pearl, silver, grey, dark grey, black, then the rare colours. */
const PAINT = [34, 12, 14, 9, 8, 13, 2.5, 2, 2, 1.5];
const MAX_ITEMS = 5200, MAX_CARS = 5200;
type Side = 1 | -1; type Place = 'villas' | 'old' | 'blocks' | 'works' | 'open';

/** What covers the ground of a tile. */
export function cover(t: Tile): Mask {
  const m = new Mask(), { ox, oy } = t; for (const g of t.ground) { if (g.k === G.PARKING) m.or(g.rings, M.PARK); if (g.k === G.PITCH) m.or(g.rings, M.TURF); }
  for (const s of t.sidewalks) m.or(s, M.WALK); for (const s of t.medians) m.or(s, M.MEDIAN); for (const w of t.water) m.or(w.rings, M.WATER);
  for (const e of t.edges) for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1]; if (Math.max(e.o[i], e.o[i - 1]) < -3 && e.flags & (EF.TUNNEL | EF.COVERED)) continue; m.box((e.x[i] + e.x[i - 1]) / 2 - ox, (e.y[i] + e.y[i - 1]) / 2 - oy, Math.atan2(dy, dx), Math.hypot(dx, dy) + .6, wideAt(e, i) * 2, M.ROAD); }
  for (const f of t.fillets) m.or(f, M.ROAD);
  for (const b of t.buildings) m.or([b.rings[0]], M.HOUSE); for (const p of t.parts) m.or([p.rings[0]], M.HOUSE);
  for (const r of garageRings(t)) m.or([r], M.HOUSE); return m;
}
/**
 * Lays out what stands still in one tile: parked cars with their bays, plants, and street furniture.
 * Plants follow the measured greenery. Mapped trees always stand where the map has them. The rest is representative: plausible for the place, not surveyed.
 */
export function layoutStreet(t: Tile, green: Green | null, detail = 1, /** what forecourts() found */ given?: Mask): Street {
  const m = given ?? cover(t); /* garden walls: nothing parks or grows in them or in the strip behind them */ for (let f = t.fences, o = 0; f && o < f.length; o += FENCE) { const c = f[o + 3]; m.box(f[o], f[o + 1], c, f[o + 4] + .6, f[o + 5] + .7, M.HOUSE); m.box(f[o] - Math.sin(c) * 1.2, f[o + 1] + Math.cos(c) * 1.2, c, f[o + 4], 2, M.USED); }
  const rnd = random('street' + t.key), cars: number[][] = [], bays: number[][] = [], items: number[][] = [], roofed: number[][] = [], ox = t.ox, oy = t.oy, kinds = new Uint8Array(250 * 250);
  const ter = (x: number, y: number) => terrainAt(t, x, y), lay = (x: number, y: number) => { const q = m.get(x, y); return ter(x, y) + (q & (M.WALK | M.MEDIAN) ? .15 : q & M.ROAD ? .02 : -.12); };
  /** Sand and plots lie higher than lay() says for a car. */ const lit = (x: number, y: number) => Math.max(lay(x, y), ter(x, y) + .04);

  // What covers the ground ------------------------------------------------------------------------------------------
  for (const g of t.ground) coarse(kinds, g.rings, g.k);

  // Junctions, crossings, signals, bus stops and overhead signs need room ----------------------------------------------
  const nodes = new Map<number, { e: Edge; x: number; y: number }[]>(), byId = new Map<number, Edge>();
  for (const e of t.edges) { byId.set(e.id, e); const n = e.x.length - 1; for (const [k, i] of [[e.a, 0], [e.b, n]] as const) (nodes.get(k) ?? nodes.set(k, []).get(k)!).push({ e, x: e.x[i] - ox, y: e.y[i] - oy }); }
  /** Keep-out areas: x, y, radius, and what they keep out: 1 cars at the kerb, 2 trees, 4 low things, 8 cars in forecourts. */
  const zones = new Map<number, [number, number, number, number][]>(), zone = (x: number, y: number, r: number, k: number) => { for (let i = Math.floor((x - r) / 40); i <= Math.floor((x + r) / 40); i++) for (let j = Math.floor((y - r) / 40); j <= Math.floor((y + r) / 40); j++) { const q = i * 1000 + j; (zones.get(q) ?? zones.set(q, []).get(q)!).push([x, y, r, k]); } };
  const kept = (x: number, y: number, k: number) => { const l = zones.get(Math.floor(x / 40) * 1000 + Math.floor(y / 40)); if (l) for (let i = 0; i < l.length; i++) { const z = l[i], dx = z[0] - x, dy = z[1] - y; if (z[3] & k && dx * dx + dy * dy < z[2] * z[2]) return true; } return false; };
  for (const l of nodes.values()) if (l.length > 2) { const hw = Math.max(...l.map(q => q.e.hw)), big = l.some(q => q.e.cls < 8); zone(l[0].x, l[0].y, big ? hw + 8 : l.some(q => q.e.hw < 2) ? 11 : 8.5, 1 | 8); zone(l[0].x, l[0].y, big ? hw + 7 : hw + 2.5, 2); zone(l[0].x, l[0].y, big ? hw + 3.5 : hw + 1, 4); }
  // A sharp turn out of a one-way lane, such as a U-turn through the median, swings a car wide across the road it joins.
  const way = (e: Edge, i: number) => Math.atan2(e.y[i + 1] - e.y[i], e.x[i + 1] - e.x[i]);
  for (const [k, l] of nodes) for (const q of l) if (q.e.b === k && q.e.lb === 0 && q.e.flags & EF.LINK && l.some(r => r.e.a === k && r.e.lb === 0 && Math.cos(way(r.e, 0) - way(q.e, q.e.x.length - 2)) < .3)) { zone(q.x, q.y, 16, 2 | 4); break; }
  let lastE: Edge | null = null, lastI = 0, lastH = 0; const at = (e: Edge, dir: number, s: number, lat: number) => { let q = dir > 0 ? s : e.len - s; q = Math.max(0, Math.min(e.len, q)); let i = 1; while (i < e.s.length - 1 && e.s[i] < q) i++; const d = e.s[i] - e.s[i - 1] || 1e-6, u = (q - e.s[i - 1]) / d, dx = (e.x[i] - e.x[i - 1]) / d, dy = (e.y[i] - e.y[i - 1]) / d, L = lat * dir; if (e !== lastE || i !== lastI) { lastE = e; lastI = i; lastH = Math.atan2(dy, dx); } return { x: e.x[i - 1] + dx * d * u + dy * L - ox, y: e.y[i - 1] + dy * d * u - dx * L - oy, h: lastH + (dir > 0 ? 0 : Math.PI), o: e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u }; };
  /** A point beside the road, s counted from node a on both sides. */
  const by = (e: Edge, side: Side, s: number, lat: number) => at(e, side, side > 0 ? s : e.len - s, lat);
  for (const c of t.crossings) { const e = byId.get(c.edge); if (!e) continue; for (let l = -e.hw - 4; l <= e.hw + 4.1; l += 4) { const p = at(e, 1, c.s, l); zone(p.x, p.y, 6.5, 1 | 8); zone(p.x, p.y, 5, 2); zone(p.x, p.y, 2.2, 4); } }
  for (const c of t.signals) for (const a of c.ap) { const e = byId.get(a.edge); if (e) for (let s = a.s - 44; s < a.s + 4; s += 6) if (s > 0) { const p = at(e, a.dir, s, e.hw + 2); zone(p.x, p.y, 5, 1 | 2); if (s > a.s - 7) zone(p.x, p.y, 2.5, 4); const q = at(e, a.dir, s, -e.hw - 2); if (s > a.s - 24) zone(q.x, q.y, 4, 2); } }
  for (const s of t.stops) { const e = byId.get(s.edge); if (e) for (let q = e.len - 26; q < e.len - 2; q += 6) if (q > 0) { const p = at(e, s.dir, q, e.hw + 2); zone(p.x, p.y, 5, 1 | 2); } }
  for (const b of t.signs) { const e = byId.get(b.from); if (!e || e.cls > 4) continue; const dir = e.b === b.node ? 1 : -1, s0 = Math.max(2, e.len - (e.cls < 2 ? 90 : 35)); for (let s = s0 - 70; s < s0 + 5; s += 6) if (s > 0) for (const l of [e.hw + 2, -e.hw - 2]) { const p = at(e, dir, s, l); zone(p.x, p.y, 5, 2); } for (const l of [e.hw + .8, -e.hw - .8]) { const p = at(e, dir, s0, l); zone(p.x, p.y, 4, 1 | 4); } }
  for (const b of t.bus) { zone(b.x, b.y, 14, 1 | 2); zone(b.x, b.y, 3.4, 4); } for (const l of t.lamps) { zone(l.x, l.y, 1.5, 1 | 4 | 8); zone(l.x, l.y, 3, 2); } for (const p of t.palms) zone(p.x, p.y, 1.6, 1 | 8);

  /** The mask is half a metre coarse. Cars park closer to the lane than that, so they are measured against the road itself. */
  const segs = new Map<number, number[]>(); /* six numbers a piece: start, direction, length squared, half width */ for (const e of t.edges) for (let i = 1; i < e.x.length; i++) { if (Math.max(e.o[i], e.o[i - 1]) < -3 && e.flags & (EF.TUNNEL | EF.COVERED)) continue; const q = [e.x[i - 1] - ox, e.y[i - 1] - oy, e.x[i] - ox, e.y[i] - oy, wideAt(e, i)], r = q[4] + 1; for (let a = Math.floor((Math.min(q[0], q[2]) - r) / 25); a <= Math.floor((Math.max(q[0], q[2]) + r) / 25); a++) for (let b = Math.floor((Math.min(q[1], q[3]) - r) / 25); b <= Math.floor((Math.max(q[1], q[3]) + r) / 25); b++) { const k = a * 1000 + b; const dx = q[2] - q[0], dy = q[3] - q[1]; (segs.get(k) ?? segs.set(k, []).get(k)!).push(q[0], q[1], dx, dy, dx * dx + dy * dy || 1, q[4]); } }
  const offRoad = (x: number, y: number, r: number) => { const q = segs.get(Math.floor(x / 25) * 1000 + Math.floor(y / 25)); if (q) for (let i = 0; i < q.length; i += 6) { const dx = q[i + 2], dy = q[i + 3], u = Math.max(0, Math.min(1, ((x - q[i]) * dx + (y - q[i + 1]) * dy) / q[i + 4])), ex = q[i] + dx * u - x, ey = q[i + 1] + dy * u - y, w = q[i + 5] + r; if (ex * ex + ey * ey < w * w) return false; } return true; };

  // Surroundings ----------------------------------------------------------------------------------------------------
  const houses = new Map<number, Building[]>(); for (const b of t.buildings) for (let i = Math.floor(b.minx / 40) - 1; i <= Math.floor(b.maxx / 40) + 1; i++) for (let j = Math.floor(b.miny / 40) - 1; j <= Math.floor(b.maxy / 40) + 1; j++) { const k = i * 1000 + j; (houses.get(k) ?? houses.set(k, []).get(k)!).push(b); }
  /** What kind of street is it here? Low houses close together without gardens are the old inner city, where every kerb is full. */
  const place = (x: number, y: number): Place => { let v = 0, b = 0, w = 0; for (const q of houses.get(Math.floor(x / 40) * 1000 + Math.floor(y / 40)) ?? []) if (q.minx - x < 32 && x - q.maxx < 32 && q.miny - y < 32 && y - q.maxy < 32 && Math.hypot(Math.max(q.minx - x, 0, x - q.maxx), Math.max(q.miny - y, 0, y - q.maxy)) < 32) { if (q.kind === 3) w++; else if (q.h > 10.5 || q.kind === 2 || q.kind === 4 || q.kind === 6) b++; else if (q.h > 3.5) v++; } return w && w >= b ? 'works' : b && b * 2 >= v ? 'blocks' : v ? v > 1 && inner && lush(x, y) < .06 ? 'old' : 'villas' : 'open'; };
  const inner = t.buildings.filter(b => b.h > 10.5 && b.kind !== 3).length > 60, ground = (x: number, y: number) => kinds[Math.max(0, Math.min(249, Math.floor(y / 4))) * 250 + Math.max(0, Math.min(249, Math.floor(x / 4)))];
  const seen = green ? (x: number, y: number) => { const u = Math.max(0, Math.min(126.999, x * .127)), v = Math.max(0, Math.min(126.999, (1000 - y) * .127)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * 128 + i; return ((green[k] * (1 - a) + green[k + 1] * a) * (1 - b) + (green[k + 128] * (1 - a) + green[k + 129] * a) * b) / 255; } : (x: number, y: number) => m.get(x, y) & M.MEDIAN ? .4 : GUESS[ground(x, y)];
  const clear = OPEN.map(([, a, b, c, d, r]) => [a - ox, b - oy, c - a, d - b, r]), open = (x: number, y: number) => clear.some(([a, b, dx, dy, r]) => { const u = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy))); return Math.hypot(a + dx * u - x, b + dy * u - y) < r; }), arid = DRY.filter(([, x, y, r]) => x > ox - r && x < ox + 1000 + r && y > oy - r && y < oy + 1000 + r), dry = (x: number, y: number) => arid.some(([, X, Y, r]) => (X - ox - x) ** 2 + (Y - oy - y) ** 2 < r * r), plazas = PAVED.filter(([, q]) => q[0] > ox && q[1] > oy && q[0] < ox + 1000 && q[1] < oy + 1000).map(([, q]) => q), plaza = (x: number, y: number) => plazas.some(q => inside(q, x + ox, y + oy)), lush = arid.length || plazas.length ? (x: number, y: number) => dry(x, y) || plaza(x, y) ? 0 : seen(x, y) : seen;

  /** Places that are taken, exact, because the mask is too coarse for bays on the inside of a bend. */
  const taken: (number[][] | undefined)[] = new Array(128 * 128).fill(undefined), cell = (x: number, y: number) => Math.floor(x / 8 + 1) * 128 + Math.floor(y / 8 + 1);

  parkCars();
  const bare = plots({ t, rnd: random('plots' + t.key), bits: (x, y) => m.get(x, y) || (dry(x, y) || open(x, y) ? M.USED : 0), house: (x, y) => !!(m.get(x, y) & M.HOUSE), road: (x, y) => !!(m.get(x, y) & (M.ROAD | M.WALK)), kind: ground, lush, low: (x, y) => ter(x, y) - .12, place, by,
    park(x, y, h) { if (cars.length >= MAX_CARS || !slot(x, y, h, 5.4, 2.3, 0)) return false; take(x, y, h, 5.4, 2.4, 0); put(x, y, h, 5.3, null); return true; }, shrub: (x, y, h, k) => low(Item.SHRUB, x, y, h, k, 1, 1) });
  mapped(); furnish(); plant(); desert(); if (detail) bare.shrubs(); roofs(); awnings();
  // Near a road first, so a very green tile loses plants in the middle of a park and not on the street.
  if (items.length > MAX_ITEMS) items.length = MAX_ITEMS; const open_ = bare.done(); /* The walk along a quay belongs to the people on it. What stood in the way goes, and nothing else moves. */ const quay = walks(t); if (quay.length) {
    const own = new Uint8Array(1e6), on = (x: number, y: number) => x >= 0 && y >= 0 && x < 1000 && y < 1000 && own[Math.floor(y) * 1000 + Math.floor(x)] === 1, off = (l: number[][], r: number) => { let n = 0; for (const q of l) if (!on(q[0], q[1]) && !(r && [[r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => on(q[0] + a, q[1] + b)))) l[n++] = q; l.length = n; };
    for (const { p } of quay) for (const q of p) for (let o = .5; o < q[4]; o++) { const x = q[0] + q[2] * o, y = q[1] + q[3] * o; m.disc(x, y, 1.25, M.USED); for (const a of [-.8, 0, .8]) for (const b of [-.8, 0, .8]) if (x + a >= 0 && y + b >= 0 && x + a < 1000 && y + b < 1000) own[Math.floor(y + b) * 1000 + Math.floor(x + a)] = 1; }
    off(items, 0); off(cars, 1.2); off(bays, 1.2);
  }
  if (detail) empty(); const lawn = lawns(), four = (i: number, j: number, b: number) => { const k = j * 2 * W + i * 2; return m.d[k] & b || m.d[k + 1] & b || m.d[k + W] & b || m.d[k + W + 1] & b; };
  /* straight edges for lawns, and where the paving ends: turf.ts */ const ends = green && detail ? land(t, lawn, { lush, kind: ground, need: k => k === G.GREEN || k === G.GOLF ? .3 : k === G.PAVED || k === G.PARKING ? .6 : .42, hard: (i, j) => !!(m.d[(j * 2 + 1) * W + i * 2 + 1] & (M.ROAD | M.HOUSE | M.WATER | M.WALK | M.MEDIAN | M.PARK)), busy: (i, j) => !!four(i, j, M.USED | M.TURF | M.HOUSE | M.ROAD), sure: sure() }) : undefined;
  // Lamps and benches on the landward side of the walk, the benches look at the water
  for (const { p } of quay) for (let i = 3; i < p.length - 1; i += 5) { const [x, y, nx, ny, w] = p[i]; if (w < 2.8) continue; const seat = i % 10 === 8, o = seat ? w - .8 : w - .3, X = x + nx * o, Y = y + ny * o, h = Math.atan2(nx, -ny); if (X > 2 && Y > 2 && X < 998 && Y < 998 && m.free(X, Y, .7, M.ROAD | M.HOUSE | M.WATER) && !kept(X, Y, 4)) items.push([X, Y, lay(X, Y) + .05, h, 1, seat ? Item.BENCH : Item.PARK_LAMP, 0]); }
  const rail = rails(t);
  /* no broken stones and no weeds on the sand of a beach or a dune */ if (ends) { const wipe = (x: number, y: number, r: number) => { for (let j = Math.max(0, Math.floor(y - r)); j <= Math.min(LAWN - 1, y + r); j++) for (let i = Math.max(0, Math.floor(x - r)); i <= Math.min(LAWN - 1, x + r); i++) if (lawn[j * LAWN + i] === 3 && (i - x) ** 2 + (j - y) ** 2 < r * r) lawn[j * LAWN + i] = 0; };
    for (const l of shoreLines(t, 128).lines) if (l.kind) { const r = l.kind === Shore.BEACH ? 55 : 14, n = Math.max(1, Math.ceil(Math.hypot(l.x1 - l.x0, l.y1 - l.y0) / 12)); for (let k = 0; k <= n; k++) wipe(l.x0 + (l.x1 - l.x0) * k / n, l.y0 + (l.y1 - l.y0) * k / n, r); }
    if (t.fine) for (let y = 0; y < LAWN; y += 5) for (let x = 0; x < LAWN; x += 5) if (duneAt(ox + x, oy + y) > .1) wipe(x, y, 5); }
  return { ...(rail.length ? { rail } : {}), cars: sortRows([...cars, ...garageCars(t)], CAR), bays: sortRows(bays, BAY), items: sortRows([...items, ...roofed], ITEM), green: green ? 'measured' : 'land use', lawn, ...(ends ? { land: ends } : {}), plots: open_ };

  /** Outlines of BED and ISLAND in metres of the tile. */
  function sure(): number[][] {
    const l: number[][] = BED.filter(([, q]) => q[0] > ox && q[1] > oy && q[0] < ox + 1000 && q[1] < oy + 1000).map(([, q]) => q.map((v, i) => v - (i % 2 ? oy : ox)));
    // Beside Sheikh Zayed Road, where a picture shows lawn behind the kerb or the rail
    for (const e of t.edges) { const part = stretch(e); if (!part) continue; let run: number[][] = []; const end = () => { if (run.length > 1) l.push([...run.flatMap(q => [q[0], q[1]]), ...run.reverse().flatMap(q => [q[2], q[3]])]); run = []; };
      let was = 0; for (let s = 0, n = Math.max(1, Math.ceil(e.len / 8)), k = 0; k <= n; s = e.len * ++k / n) { const g = edging(part.dir, kmOf(e, part, s)), w = g?.lawn ?? 0; if (w !== was) end(); was = w; if (!w) continue; const d = halfAt(e, s, 1), p = by(e, 1, s, d + .1), q = by(e, 1, s, d + (g!.brick ? g!.brick + .3 : 0) + w); if (Math.abs(p.o) > .4) { end(); continue; } run.push([p.x, p.y, q.x, q.y]); } end(); }
    for (const [, X, Y, r, way] of ISLAND) { const cx = X - ox, cy = Y - oy, w = way * Math.PI / 180; if (cx < -r || cy < -r || cx > 1000 + r || cy > 1000 + r) continue; const q: number[] = []; for (const R of [r, 11.5]) { const c = Math.asin(1.6 / R), n = 40; for (let i = 0; i <= n; i++) { const u = R === r ? i / n : 1 - i / n, h = w + c + (2 * Math.PI - 2 * c) * u; q.push(cx + Math.cos(h) * R, cy + Math.sin(h) * R); } } l.push(q); }
    return l;
  }
  /** Grass keeps half a metre away from everything else. */
  function lawns() {
    const d = new Uint8Array(LAWN * LAWN), no = M.ROAD | M.HOUSE | M.WATER | M.WALK | M.PARK | M.USED | M.TURF; if (detail < 1) return d;
    for (let b = 0; b < 250; b++) for (let a = 0; a < 250; a++) {
      const k = kinds[b * 250 + a], v = green ? lush(a * 4 + 2, b * 4 + 2) : 0;
      // The picture decides. A park the satellite sees as sand stays sand, and a verge it sees as green is a lawn. Over paving the green is more often a tree top.
      const open = green ? v > (k === G.GREEN || k === G.GOLF ? .3 : k === G.PAVED || k === G.PARKING ? .6 : .42) : k === G.GREEN || k === G.GOLF;
      for (let y = b * 4; y < b * 4 + 4; y++) for (let x = a * 4; x < a * 4 + 4; x++) { const i = y * 2 * W + x * 2, q = m.d[i]; if (!open && !(q & M.MEDIAN)) continue; const r = m.d[i + 1], s = m.d[i + W], t = m.d[i + W + 1], any = q | r | s | t; if (q & r & s & t & M.MEDIAN) { if (!(any & (M.HOUSE | M.WATER | M.USED))) d[y * LAWN + x] = 2; } else if (open && !(any & (no | M.MEDIAN))) d[y * LAWN + x] = 1; }
    }
    for (const [, q] of BED) if (q[0] > ox && q[1] > oy && q[0] < ox + 1000 && q[1] < oy + 1000) for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) { const a = Math.floor(q[0] - ox) - 30 + x, b = Math.floor(q[1] - oy) - 45 + y; if (a >= 0 && b >= 0 && a < 1000 && b < 1000 && inside(q, a + ox + .5, b + oy + .5)) d[b * LAWN + a] = 1; }
    for (const [, X, Y, r, way] of ISLAND) { const cx = X - ox, cy = Y - oy, u = Math.cos(way * Math.PI / 180), v = Math.sin(way * Math.PI / 180); if (cx < -r || cy < -r || cx > 1000 + r || cy > 1000 + r) continue; for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(1000, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(1000, cx + r); x++) { const a = x + .5 - cx, b = y + .5 - cy, l = Math.hypot(a, b); if (l < r && l > 11 && !(l > 12 && a * u + b * v > 0 && Math.abs(a * v - b * u) < 1.6) && [0, .5].every(p => [0, .5].every(q => !(m.get(x + p, y + q) & (M.ROAD | M.WATER | M.WALK | M.PARK))))) d[y * LAWN + x] = 1; } }
    return d;
  }

  /** Beds, lamps and benches on empty paving. They come last, so that they move nothing that stood here before. */
  function empty() {
    const rnd = random('square' + t.key), no = M.ROAD | M.HOUSE | M.WATER | M.WALK | M.MEDIAN | M.PARK | M.USED | M.TURF, d = open_.sand;
    squares({ t, rnd, by, free: (x, y, r) => m.free(x, y, r, no) && offRoad(x, y, r + 1.4), away: (x, y, r) => m.free(x, y, r, M.HOUSE), kept: (x, y) => kept(x, y, 4 | 8) || dry(x, y), kind: ground, lush, sand: (x, y) => !!d?.[Math.floor(y / 4) * 250 + Math.floor(x / 4)],
      put(type, x, y, h, scale, up = 0) { items.push([x, y, lay(x, y) + up, h, scale, type, rnd()]); }, take: (x, y, r) => m.disc(x, y, r, M.USED) });
  }

  // Cars ------------------------------------------------------------------------------------------------------------
  function take(x: number, y: number, h: number, l: number, w: number, gap: number) { m.box(x, y, h, l, w - gap, M.USED); (taken[cell(x, y)] ??= []).push([x, y, h, l, w]); }
  function slot(x: number, y: number, h: number, l: number, w: number, own: number, out = 1): boolean {
    if (x < 3 || y < 3 || x > 997 || y > 997) return false; const R = Math.hypot(l, w) / 2;
    for (let a = -8; a <= 8; a += 8) for (let b = -8; b <= 8; b += 8) { const near = taken[cell(x + a, y + b)]; if (near) for (const q of near) { const dx = q[0] - x, dy = q[1] - y, r = R + Math.sqrt(q[3] * q[3] + q[4] * q[4]) / 2; /* the circles round both meet */ if (dx * dx + dy * dy < r * r && boxHit(x, y, h, l - .1, w - .1, q[0], q[1], q[2], q[3] - .1, q[4] - .1)) return false; } }
    let lo = 1e9, hi = -1e9;
    return outline(x, y, h, l + .7, w + .5, (px, py) => !(m.get(px, py) & M.HOUSE)) && outline(x, y, h, l, w, (px, py) => { const q = m.get(px, py); if (q & (M.ROAD | M.HOUSE | M.WATER | M.MEDIAN | M.USED)) return false; const z = ter(px, py); lo = Math.min(lo, z); hi = Math.max(hi, z); return !kept(px, py, out) && hi - lo < .45 && !m.shut?.get(px, py) && offRoad(px, py, .06) && (!own || !!(q & own)); });
  }
  /** The marked ground reaches from the lane to the back of the bay, so it covers the pavement strip that the map puts there. */
  function bay(x: number, y: number, h: number, w: number, l: number, lift: number) { const c = Math.cos(h) / 2, s = Math.sin(h) / 2, a = ter(x + c * l, y + s * l), b = ter(x - c * l, y - s * l), q = ter(x - s * w, y + c * w), r = ter(x + s * w, y - c * w); bays.push([x, y, (a + b) / 2 + lift, h, Math.atan2(a - b, l), Math.atan2(r - q, w), w, l]); }
  /** lift null stands on whatever is there: half on the pavement, half on the sand. */
  function model(x: number, y: number, k: number, max: number) { return parkModel(k, Math.round(x * 97 + y * 8191), max); }
  function car(x: number, y: number, h: number, lift: number | null, k = model(x, y, pick(rnd(), MIX), 5.45)) {
    if (cars.length >= MAX_CARS) return; const l = MODELS[k].len / 2 - .9, c = Math.cos(h) * l, s = Math.sin(h) * l, z = (a: number, b: number) => lift === null ? lay(a, b) : ter(a, b) + lift, zf = z(x + c, y + s), zb = z(x - c, y - s);
    cars.push([x, y, (zf + zb) / 2, h, Math.atan2(zf - zb, l * 2), k, pick(rnd(), PAINT)]);
  }
  function put(x: number, y: number, h: number, L: number, lift: number | null, mix = MIX) { const k = model(x, y, pick(rnd(), mix), L - .06), room = Math.max(0, (L - MODELS[k].len) / 2 - .05), g = (rnd() - .5) * .22, q = Math.max(-room, Math.min(room, (rnd() - .6) * .4)), c = Math.cos(h), s = Math.sin(h); car(x + c * q - s * g, y + s * q + c * g, h + (rnd() < .72 ? 0 : Math.PI) + (rnd() - .5) * .036, lift, k); }
  /** A row beside a road, cars at right angles to the lane. */
  function row(e: Edge, side: Side, s0: number, s1: number, painted: boolean, fill: number, w: number, mix = MIX) {
    const L = 5.5; for (let s = s0 + w / 2; s < s1 - w / 2; s += w) {
      if (cars.length >= MAX_CARS) return; const p = by(e, side, s, e.hw + .34 + L / 2), h = p.h - Math.PI / 2; if (Math.abs(p.o) > .25 || !slot(p.x, p.y, h, L - .1, w - .15, 0)) continue;
      take(p.x, p.y, h, L, w, .6); if (painted) bay(p.x - Math.cos(h) * .12, p.y - Math.sin(h) * .12, h, w, L + .24, .165); if (rnd() < fill) put(p.x, p.y, h, L, painted ? .17 : null, mix);
    }
  }
  function parkCars() {
    const quiet = (e: Edge) => !(e.flags & (EF.TUNNEL | EF.BRIDGE | EF.ROUNDABOUT | EF.COVERED | EF.LINK | EF.UNPAVED)) && e.len > 16;
    // Service lanes inside car parks and between apartment blocks.
    for (const e of t.edges) if (e.cls === 8 && quiet(e)) for (const side of [1, -1] as const) {
      const park = [.2, .5, .8].some(u => { const q = by(e, side, e.len * u, e.hw + 3); return !!(m.get(q.x, q.y) & M.PARK); }), p = by(e, side, e.len / 2, e.hw + 3), w = park ? 'park' : place(p.x, p.y), u = rnd(); if (w === 'villas' || w === 'open' || !park && u > .72) continue;
      row(e, side, 1, e.len - 1, w !== 'works', park ? .74 : .82, 2.6, w === 'works' ? WORK : MIX);
    }
    // Mapped car parks without mapped lanes: rows along the longest side, with lanes of 6.4 m between pairs.
    for (const g of t.ground) if (g.k === G.PARKING) {
      const r = g.rings[0]; let bl = 0, h = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const l = Math.hypot(r[i] - r[k], r[i + 1] - r[k + 1]); if (l > bl) { bl = l; h = Math.atan2(r[i + 1] - r[k + 1], r[i] - r[k]); } }
      const c = Math.cos(h), s = Math.sin(h); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < r.length; i += 2) { const u = r[i] * c + r[i + 1] * s, v = -r[i] * s + r[i + 1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const H = v1 - v0, spot = (u: number, v: number, th: number, l: number, w: number) => { const x = u * c - v * s, y = u * s + v * c; if (cars.length >= MAX_CARS || !slot(x, y, h + th, l - .3, w - .3, M.PARK)) return; take(x, y, h + th, l, w, .6); bay(x, y, h + th, w, l, .03); if (rnd() < .7) put(x, y, h + th, l, .035); };
      if (H < 4.4) { for (let u = u0 + 3.2; u < u1 - 3; u += 6.2) spot(u, (v0 + v1) / 2, 0, 5.9, Math.min(2.4, H - .1)); continue; }
      const rows: number[] = []; if (H < 11) rows.push((v0 + v1) / 2); else for (let v = v0 + 2.9; v < v1 - 2.4; v += 17.4) { rows.push(v); if (v + 11.7 < v1 - 2.4) rows.push(v + 11.7); }
      rows.forEach((v, i) => { for (let u = u0 + 1.4; u < u1 - 1.2; u += 2.6) spot(u, v, i % 2 ? -Math.PI / 2 : Math.PI / 2, 5.4, 2.6); });
    }
    // Quiet streets. Blocks: marked bays where a whole car fits beside the lane, or a line along the kerb. Works: cars on the sand. Villas: a few cars along the kerb.
    for (const e of t.edges) if (e.cls >= 5 && e.cls <= 7 && e.speed <= 60 && quiet(e) && !(e.flags & EF.PRIVATE)) for (const side of [1, -1] as const) for (let a = 0; a < e.len - 12; a += 46) {
      const b = Math.min(e.len, a + 46), p = by(e, side, (a + b) / 2, e.hw + 4), w = place(p.x, p.y), u = rnd(); if (w === 'open') continue;
      if (w === 'works' && u < .7 || w === 'blocks' && u < .55 || w === 'old' && u < .4) row(e, side, a, b, w !== 'works', w === 'works' ? .7 : .88, w === 'works' ? 2.75 : 2.6, w === 'works' ? WORK : MIX);
      const fill = w === 'villas' ? .3 : w === 'blocks' ? .84 : w === 'old' ? .8 : .3; for (let s = a + 3.2; s < b - 3; s += 6.1) { const q = by(e, side, s, e.hw + 1.4); if (rnd() > fill || Math.abs(q.o) > .25 || !slot(q.x, q.y, q.h, 5.5, 2.1, 0)) continue; take(q.x, q.y, q.h, 5.9, 2.2, 0); const f = (rnd() - .5) * .3; car(q.x + f * Math.cos(q.h), q.y + f * Math.sin(q.h), q.h + (rnd() - .5) * .036 + (rnd() < .15 ? Math.PI : 0), .15); }
    }
    // Forecourts between the houses and the pavement: cars stand with the nose to the wall. A car needs a way in: straight out from the wall there is a road, and no other house or water before it.
    // The map draws lanes for walking (footway, pedestrian, steps, path) not as roads, so souk alleys, promenades and squares stay free of cars.
    const reach = (x: number, y: number, nx: number, ny: number) => { for (let d = 2; d < 24; d += .5) { const q = m.get(x + nx * d, y + ny * d); if (q & M.ROAD) return true; if (q & (M.HOUSE | M.WATER)) return false; } return false; };
    for (const b of t.buildings) { const w = b.mh > 1 || b.flags & 4 || b.kind === 3 || b.kind === 9 ? 'open' : place((b.minx + b.maxx) / 2, (b.miny + b.maxy) / 2); if (w !== 'old' && w !== 'blocks') continue; walls(b, 8, (x0, y0, ux, uy, l, nx, ny) => {
      const open = (u: number, v: number) => !(m.get(x0 + ux * u + nx * v, y0 + uy * u + ny * v) & (M.WALK | M.MEDIAN | M.ROAD)), fill = .5 + rnd() * .4, h = Math.atan2(-ny, -nx);
      const stand = (u: number, v: number, th: number, n: number) => { const x = x0 + ux * u + nx * v, y = y0 + uy * u + ny * v; if (rnd() > fill || !reach(x0 + ux * u, y0 + uy * u, nx, ny) || !slot(x, y, h + th, n, 2.2, 0, 8)) return; take(x, y, h + th, n, 2.3, 0); put(x, y, h + th, n - .1, null); };
      // Nose to the wall where a whole car fits before the pavement, otherwise along the wall.
      /* paving of forecourts(): the car stands at its kerb */ const paved = (u: number) => { let v = 0; if (m !== given) return 0; while (v < 4.6 && m.get(x0 + ux * u + nx * (v + .5), y0 + uy * u + ny * (v + .5)) & M.WALK) v += .25; return v > 0 ? v + .35 : 0; };
      for (let u = 1.8, p = 0; u < l - 1.4;) if ((p = paved(u)) > 0) { if (open(u, p + 5.3) && open(u, p + 2.6)) stand(u, p + 2.85, 0, 5.4); u += 2.75; } else if (open(u, 5.6)) { stand(u, 3.45, 0, 5.4); u += 2.75; } else { if (u > 3 && u < l - 3 && open(u, 2.6)) { stand(u, 1.75, Math.PI / 2, 5.6); u += 3.3; } u += 2.75; }
    }); }
  }

  // Plants ----------------------------------------------------------------------------------------------------------
  /** Inside a race track, and between it and the stand at Meydan, nothing tall blocks the view. An estimate: the people on the stand see the horses. */
  function oval(x: number, y: number) { const u = (x + ox - 71) * .633 + (y + oy + 9882) * .774, v = (x + ox - 71) * .774 - (y + oy + 9882) * .633; return u > -40 && u < 580 && v > 0 && v < 80 || t.ground.some(g => g.k === G.PITCH && g.rings.length > 1 && inside(g.rings[0], x, y)); }
  function add(type: number, x: number, y: number, h: number, scale: number, z?: number) { const seed = rnd(); if (z === undefined && plaza(x, y)) return; if (z === undefined && type < Item.BIN && (m.get(x, y) & M.TURF || type <= Item.NEEM && oval(x, y))) return; items.push([x, y, z ?? lay(x, y), h, scale, type, seed]); }
  function tree(type: number, x: number, y: number, scale: number, r = 1.1): boolean {
    if (dry(x, y) || open(x, y) || x < 1 || y < 1 || x > 999 || y > 999 || !offRoad(x, y, .5) || !m.free(x, y, r, M.ROAD | M.HOUSE | M.WATER | M.USED) || kept(x, y, 2)) return false;
    if (!m.free(x, y, (type === Item.DATE_PALM ? 2.4 : 2) * scale, M.HOUSE)) return false; add(type, x, y, rnd() * 6.283, scale); m.disc(x, y, 1.3, M.USED); return true;
  }
  function fits(x: number, y: number, h: number, l: number, w: number) { return !(x < 1 || y < 1 || x > 999 || y > 999 || kept(x, y, 4) || !offRoad(x, y, .4)) && outline(x, y, h, l, w, (a, b) => !(m.get(a, b) & (M.ROAD | M.HOUSE | M.WATER | M.USED | M.PARK))); }
  /** A footway runs along here. */ function beside(x: number, y: number) { for (let a = 0; a < 8; a++) if (m.get(x + 2.2 * Math.cos(a * Math.PI / 4), y + 2.2 * Math.sin(a * Math.PI / 4)) & M.WALK) return true; return false; }
  /** Hedges and flower beds stand in rows. Pieces 2 m apart are kept until the row ends; a row under 14 m is left out, a single box on the grass looks like a toy. */
  function rows() { let l: { type: number; x: number; y: number; h: number; w: number }[] = [], at = -9; const end = () => { if (l.length > 6) for (const q of l) if (q.type !== Item.FLOWERS) low(q.type, q.x, q.y, q.h, 1, 1.9, q.w); else { /* a low bush stands in each piece of a flower bed, near one edge, so that the outline is soft */ const o = (rnd() - .5) * .3, c = Math.cos(q.h), s = Math.sin(q.h), e = rnd() < .5 ? .42 : -.42, a = (rnd() - .5) * 1.5; if (low(q.type, q.x - s * o, q.y + c * o, q.h + (rnd() - .5) * .16, .88 + rnd() * .2, 1.9, q.w)) add(rnd() < .4 ? Item.BOUGAINVILLEA : Item.SHRUB, q.x + c * a - s * e, q.y + s * a + c * e, rnd() * 6.28, .32 + rnd() * .2); } l = []; }; return { end, add(s: number, type: number, x: number, y: number, h: number, w: number) { if (s - at > 2.1 || l.length && l[0].type !== type) end(); if (!fits(x, y, h, 1.9, w)) return; at = s; l.push({ type, x, y, h, w }); } }; }
  function low(type: number, x: number, y: number, h: number, scale: number, l: number, w: number) { if (x < 1 || y < 1 || x > 999 || y > 999 || kept(x, y, 4) || !offRoad(x, y, .4) || !outline(x, y, h, l * scale, w * scale, (a, b) => !(m.get(a, b) & (M.ROAD | M.HOUSE | M.WATER | M.USED | M.PARK)))) return false; add(type, x, y, h, scale); m.box(x, y, h, l * scale - .1, w * scale, M.USED); return true; }
  /** Mapped trees. The map gives no species. In the city most of them are palms. */
  function mapped() { for (const p of t.palms) { if (p.o < 1 && !offRoad(p.x, p.y, .25) || dry(p.x, p.y) || open(p.x, p.y)) continue; const v = ((p.x * 13.7 + p.y * 3.1) % 1 + 1) % 1, palm = p.k !== 1 || v < .62; add(palm ? v < .16 ? Item.WASHINGTONIA : Item.DATE_PALM : v < .8 ? Item.NEEM : Item.GHAF, p.x, p.y, p.h + p.x * 7, .82 + v * .3, lay(p.x, p.y) + p.o); m.disc(p.x, p.y, 1.8, M.USED); } }
  /** Beside motorways, as the dashcam pictures show it: no palms at the edge line. Behind the rail lie sand with shrubs, then hedges or flower beds in long runs, then broad trees. The belts near Jebel Ali are dense and stand further back.
   *  Plants only stand where the satellite sees green. Which kind stands where is an estimate. */
  function verge(e: Edge) {
    const belt = t.ox < -20000, one = !!(e.flags & EF.ONEWAY), lines = belt ? [13, 18.5, 24] : [8.5, 15];
    for (const side of [1, -1] as const) {
      const run = lines.map(() => 0), bed = rows();
      /* the rows of flowers and hedges that the pictures of Sheikh Zayed Road show */ const part = side > 0 ? stretch(e) : null, seen = part ? (s: number) => edging(part.dir, kmOf(e, part, s)) : null;
      if (part) for (let n = 0; n < 4; n++) { const row = rows(); for (let s = 3; s < e.len - 3; s += 2) { const b = seen!(s)?.beds[n]; if (!b) continue; const p = by(e, 1, s, halfAt(e, s, 1) + b[0]); if (Math.abs(p.o) < .4) row.add(s, b[1] === 'hedge' ? Item.HEDGE : Item.FLOWERS, p.x, p.y, p.h, b[1] === 'hedge' ? .8 : .9); } row.end(); }
      /* bushes hang over the edge of the high wall and trees stand behind it: pictures 1242686605 and 1695812585 */ if (part) for (let s = 3; s < e.len - 3; s += 1.6) { const km = kmOf(e, part, s), g = seen!(s), h = g ? highAt(g, km) : 0; if (h < 1.5) continue; const d = halfAt(e, s, 1), p = by(e, 1, s, d + BACK + .3), u = rnd(), v = rnd(); if (Math.abs(p.o) > .3 || p.x < 1 || p.y < 1 || p.x > 999 || p.y > 999 || !offRoad(p.x, p.y, .6)) continue; const thick = part.dir === 'N' ? .85 : .35; if (u < thick) add(v < .3 ? Item.BOUGAINVILLEA : Item.SHRUB, p.x, p.y, v * 6.28, .55 + v * .45, lay(p.x, p.y) + h - .12); if (v < .16) { const q = by(e, 1, s, d + BACK + 3.4 + u * 2); tree(Item.NEEM, q.x, q.y, .85 + u * .4, .9); } }
      for (let s = 4 + rnd() * 4; s < e.len - 4; s += 2) {
        const at = (d: number) => by(e, side, s, halfAt(e, side > 0 ? s : e.len - s, side) + d), p = at(3), u = rnd(), v = rnd(); if (Math.abs(p.o) > .4) continue; const g0 = seen?.(s); if (g0 && (g0.kind === 'kerb' || g0.beds.length)) { if (highAt(g0, kmOf(e, part!, s)) > .5 || g0.wall) continue; }
        if (side < 0 && one && m.get(p.x, p.y) & M.MEDIAN) { if (u < .3) low(belt ? Item.SCRUB : Item.SHRUB, p.x, p.y, v * 6.28, .5 + v * .4, 1, 1); continue; }
        const g = Math.max(lush(p.x, p.y), lush(p.x + Math.sin(p.h) * 5, p.y - Math.cos(p.h) * 5)), sort = Math.abs(Math.sin(e.id * 12.9 + Math.floor(s / 40) * 78.2)) * 43758 % 1;
        if (g0?.lawn) { /* a clean lawn, only its own rows */ } else if (!belt && g > .09 && sort < .45 && beside(p.x, p.y)) bed.add(s, Item.FLOWERS, p.x, p.y, p.h, .9); else if (u < (dry(p.x, p.y) ? .4 : .05) + g * .4) { const q = at(2.4 + v * 9); low(g < .07 ? Item.SCRUB : Item.SHRUB, q.x, q.y, v * 6.28, .5 + v * .6, 1, 1); }
        // Dry grass along the rail and low desert shrubs behind it, where the ground is sand, as in pictures 1699185769 and 1738138169. On other stretches it is an estimate.
        if (g < .07 && !g0?.lawn) for (const [a, b] of [[u, v], [v * 17 % 1, u * 13 % 1]]) { if (a < .8) { const q = at(.9 + b * b * 6); low(Item.DRY_GRASS, q.x, q.y, b * 6.28, .7 + (a * 5 % 1) * .6, .5, .5); } if (b < (belt ? .6 : .14)) { const q = at(3 + a * (belt ? 26 : 13)); low(Item.SCRUB, q.x, q.y, a * 6.28, .6 + (a * 7 % 1) * .9, 1, 1); } }
        // Trees stand in groups with free ground between them.
        if (!belt && Math.abs(Math.sin(e.id * 4.7 + Math.floor((s + side * 9) / 31) * 37.3)) * 43758 % 1 < .3) continue;
        lines.forEach((d, i) => { if ((run[i] -= 2) > 0) return; const q = at(d + (rnd() - .5) * (belt ? 3 : 1.6)), f = lush(q.x, q.y); if (f < .02 || rnd() > (f < .06 ? .2 : .5 + f)) return; if (tree(belt ? rnd() < .8 ? Item.GHAF : Item.NEEM : sort < .3 ? Item.GHAF : Item.NEEM, q.x, q.y, .7 + rnd() * .5, .9)) run[i] = (belt ? 5 : 7) + Math.floor(rnd() * 6); });
      }
      bed.end();
    }
  }
  function plant() {
    for (const [X, Y, z, a] of TUB) if (X > ox && Y > oy && X < ox + 1000 && Y < oy + 1000) for (const s of [-.48, 0, .48]) add(rnd() < .7 ? Item.BOUGAINVILLEA : Item.SHRUB, X - ox + s * Math.cos(a), Y - oy + s * Math.sin(a), rnd() * 6.28, .5 + rnd() * .12, z);
    for (const [, X, Y, , way] of ISLAND) for (let i = 0; i < 8; i++) { const a = (way + 22.5 + i * 45) * Math.PI / 180, x = X - ox + 20.5 * Math.cos(a), y = Y - oy + 20.5 * Math.sin(a); if (x > 0 && y > 0 && x < 1000 && y < 1000) tree(Item.DATE_PALM, x, y, .95 + rnd() * .2, .8); }
    // Rows along the roads and in the medians, where the satellite sees green.
    for (const e of t.edges) {
      if (e.cls === 9 || e.flags & (EF.TUNNEL | EF.COVERED | EF.BRIDGE) || e.len < 10) continue; if (e.cls < 2) { verge(e); continue; } const main = e.cls <= 4, one = !!(e.flags & EF.ONEWAY);
      for (const side of [1, -1] as const) {
        const mid = side < 0 && one && main, kind = rnd(), palms = main ? kind < .72 : kind < .3, wash = kind < .2, gap = (palms ? 9 : 11) + Math.floor(rnd() * 3), beds = [rows(), rows()]; let run = 0;
        for (let s = 5 + rnd() * 4; s < e.len - 4; s += 2) {
          const base = mid ? e.hw + 1.9 : e.cls < 2 ? e.hw + 4.5 : e.cls === 8 ? e.hw + 1.1 : e.hw + 1.9, p = by(e, side, s, base); if (Math.abs(p.o) > .4) continue; const g = Math.max(lush(p.x, p.y), lush(p.x + Math.sin(p.h) * 5, p.y - Math.cos(p.h) * 5)); if (g < .006) continue;
          if (mid && !(m.get(p.x, p.y) & M.MEDIAN)) continue;
          if ((run -= 2) <= 0 && rnd() < (g < .05 ? .16 : .45 + g)) run = tree(palms ? wash ? Item.WASHINGTONIA : Item.DATE_PALM : kind < .86 ? Item.NEEM : Item.GHAF, p.x, p.y, .8 + rnd() * .35, .7) ? gap : 2;
          // Clipped hedges and flower beds in long runs, as the city plants them on main roads.
          const sort = Math.abs(Math.sin(e.id * 12.9 + Math.floor(s / 24) * 78.2)) * 43758 % 1; if (g < (main ? .1 : .2) || !main && sort < .5) continue;
          for (const [i, d] of (mid ? [-1.15, 1.2] : [0]).entries()) { const q = by(e, side, s, mid ? base + d : e.cls < 2 ? e.hw + 3 : e.hw + 3.6); if (mid && !(m.get(q.x, q.y) & M.MEDIAN)) continue; if (sort < .46) { if (mid || e.cls >= 2 && beside(q.x, q.y)) beds[i].add(s, Item.HEDGE, q.x, q.y, q.h, .8); } else if (sort < (main ? .84 : .62)) { if (mid || beside(q.x, q.y)) beds[i].add(s, Item.FLOWERS, q.x, q.y, q.h, .9); } else if (rnd() < .5) low(Item.SHRUB, q.x, q.y, q.h, .8 + rnd() * .4, 1, 1); }
        }
        for (const b of beds) b.end();
      }
    }
    // Forecourts of blocks and offices that the satellite sees as paving: planters or benches in a row on some streets, and palms between them where the picture holds a trace of green. Representative, not surveyed.
    for (const e of t.edges) {
      if (detail < 1 || e.cls < 2 || e.cls > 7 || e.len < 40 || e.flags & (EF.TUNNEL | EF.COVERED | EF.BRIDGE | EF.LINK | EF.ROUNDABOUT | EF.UNPAVED)) continue; const sort = Math.abs(Math.sin(e.id * 7.31)) * 43758 % 1; if (sort < .4) continue;
      for (const side of [1, -1] as const) { if (side < 0 && e.flags & EF.ONEWAY) continue; const gap = 11 + Math.floor(sort * 4);
        for (let s = 9, n = 0; s < e.len - 9; s += gap / 2, n++) { const p = by(e, side, s, e.hw + 5.6), k = ground(p.x, p.y); if (Math.abs(p.o) > .3 || k === G.SAND || k === G.SCRUB || k === G.ROCK || k === G.PARKING || m.get(p.x, p.y) & (M.WALK | M.PARK)) continue; const w = place(p.x, p.y); if (w !== 'blocks' && w !== 'old') continue;
          if (n % 2) thing(sort < .7 ? Item.PLANTER : Item.BENCH, p.x, p.y, p.h, 1.8, 1.2); else if (w === 'blocks' && Math.max(lush(p.x, p.y), lush(p.x + 9, p.y), lush(p.x - 9, p.y), lush(p.x, p.y + 9), lush(p.x, p.y - 9)) > .002) tree(sort < .8 ? Item.DATE_PALM : Item.NEEM, p.x, p.y, .85 + rnd() * .2); }
      }
    }
    // Parks, gardens, groves and desert.
    for (let j = 0; j < 166; j++) for (let i = 0; i < 166; i++) {
      const x = (i + rnd()) * 6, y = (j + rnd()) * 6, g = lush(x, y), u = rnd(), v = rnd(); if (g < .07) continue; const k = ground(x, y), home = k === G.HOMES || k === 0 && t.buildings.length > 150, desert = k === G.SAND || k === G.SCRUB || k === G.ROCK || !k && !home, park = k === G.GREEN || k === G.GOLF;
      const share = park ? .17 : k === G.FARM ? .55 : desert ? .3 : home ? .42 : .34, small = share + (park ? .1 : .4);
      if (u < g * share) tree(desert ? v < .85 ? Item.GHAF : Item.DATE_PALM : k === G.FARM ? v < .85 ? Item.DATE_PALM : Item.NEEM : v < .4 ? Item.DATE_PALM : v < .5 ? Item.WASHINGTONIA : v < .86 ? Item.NEEM : Item.GHAF, x, y, .72 + rnd() * .5, .9);
      else if (u < g * small) low(home && v < .5 ? Item.BOUGAINVILLEA : duneAt(t.ox + x, t.oy + y) > 0 ? Item.SCRUB /* on a dune grows nothing that flowers */ : Item.SHRUB, x, y, rnd() * 6.28, .7 + rnd() * .6, 1.1, 1.1);
    }
  }

  /**
   * Open desert that the satellite sees as bare: its pictures have 10 m, so a bush is not in them. ESTIMATED: low shrubs in loose groups with straw between them, and now and then a ghaf tree, thicker in the hollows.
   * A stream of its own, so nothing else moves. The lots for ramps and challenges stay bare. Only in tiles with few houses, 12 m above the sea and higher, and away from roads.
   */
  function desert() {
    if (t.buildings.length > 40 || terrainAt(t, 500, 500) < 12) return; const rnd = random('desert' + t.key), lots = [...JUMPS, ...PLOTS].filter(L => Math.abs(L.x - ox - 500) < 600 && Math.abs(L.y - oy - 500) < 600), cell = 25, side = 1000 / cell, soft = (i: number, j: number) => { const h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263), q = Math.imul(h ^ h >>> 13, 1274126177); return ((q ^ q >>> 16) >>> 0) / 4294967296; };
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
      // Groups of some 100 m: the mean of four numbers on a wide grid of the map.
      const X = ox / cell + i, Y = oy / cell + j, u = X / 4, v = Y / 4, a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, thick = (soft(a, b) * (1 - f) + soft(a + 1, b) * f) * (1 - g) + (soft(a, b + 1) * (1 - f) + soft(a + 1, b + 1) * f) * g, share = Math.max(0, thick - .30) * 2.2, one = rnd(), px = rnd(), py = rnd(), size = rnd(), kind = rnd();
      if (one > share) continue; const x = (i + px) * cell, y = (j + py) * cell, k = ground(x, y); if (k && k !== G.SAND && k !== G.SCRUB || lush(x, y) >= .07) continue; const h = duneAt(ox + x, oy + y); if (h > 1.2) continue; const lot = lots.some(L => { const [p, q] = into(L, ox + x, oy + y); return Math.abs(p) < L.l / 2 + 10 && Math.abs(q) < L.w / 2 + 10; });
      if (kind < .05 && h <= 0) { if (!lot) tree(Item.GHAF, x, y, .8 + size * .5, 1.4); continue; }
      if (!lot) low(Item.SCRUB, x, y, size * 6.28, .75 + size * .85, 1.2, 1.2); for (let n = Math.floor(kind * 3.4); n > 0; n--) { const q = rnd() * 6.28, d = 1.6 + rnd() * 5, type = rnd() < .55 ? Item.DRY_GRASS : Item.SCRUB, big = .55 + rnd() * .6; if (!lot) low(type, x + Math.cos(q) * d, y + Math.sin(q) * d, q, big, .7, .7); }
    }
  }

  // Street furniture ------------------------------------------------------------------------------------------------
  function thing(type: number, x: number, y: number, h: number, l = .6, w = .6, scale = 1): boolean { if (x < 1 || y < 1 || x > 999 || y > 999 || kept(x, y, 4) || !offRoad(x, y, .3) || !outline(x, y, h, l, w, (a, b) => !(m.get(a, b) & (M.ROAD | M.HOUSE | M.WATER | M.USED)))) return false; add(type, x, y, h, scale); m.box(x, y, h, l + .4, w + .4, M.USED); return true; }
  function furnish() {
    for (const c of t.crossings) { const e = byId.get(c.edge); if (!e || e.cls > 6 || e.cls < 2 || rnd() > .6) continue; for (const sd of [1, -1] as const) for (const q of [-4.4, -3.1, 3.1, 4.4]) { const p = by(e, sd, c.s + q, e.hw + .45); if (m.get(p.x, p.y) & M.WALK && m.free(p.x, p.y, .5, M.HOUSE) && offRoad(p.x, p.y, .15)) add(Item.BOLLARD, p.x, p.y, p.h, 1); } }
    for (const e of t.edges) {
      if (e.cls < 2 || e.cls > 7 || e.len < 24 || e.flags & (EF.TUNNEL | EF.COVERED | EF.BRIDGE | EF.LINK | EF.UNPAVED) || walled(e)) continue;
      for (const side of [1, -1] as const) { if (side < 0 && e.flags & EF.ONEWAY) continue;
        for (let s = 10 + rnd() * 40; s < e.len - 8; s += 18 + rnd() * 30) {
          const p = by(e, side, s, e.hw + 2.05); if (Math.abs(p.o) > .3 || !(m.get(p.x, p.y) & M.WALK)) continue; const w = place(p.x, p.y), u = rnd(), far = by(e, side, s, e.hw + 2.35); if (w === 'open' && u > .25) continue;
          if (w === 'villas') { if (u < .22) thing(Item.FEEDER, far.x, far.y, far.h, 1.3, .5); else if (u < .5) thing(Item.BIN, p.x, p.y, p.h, .7, .7); }
          else if (u < .3) thing(Item.BIN, p.x, p.y, p.h); else if (u < .46) thing(Item.BENCH, far.x, far.y, far.h, 1.8, .7); else if (u < .6) thing(Item.FEEDER, far.x, far.y, far.h, 1.3, .5);
          else if (w === 'blocks' || w === 'old') for (let k = 0; k < 3; k++) { const q = by(e, side, s + k * 2.6, e.hw + 2); if (k * 2.6 + s < e.len - 6) thing(Item.PLANTER, q.x, q.y, q.h, 1.2, 1.2); }
        } }
    }
    // One ticket machine for each group of painted bays.
    let last = [-99, -99]; for (const b of bays) if (Math.hypot(b[0] - last[0], b[1] - last[1]) > 55) { const c = Math.cos(b[3]), s = Math.sin(b[3]), d = b[7] / 2 + .7; if (thing(Item.METER, b[0] + c * d, b[1] + s * d, b[3] - Math.PI / 2, .4, .4) || thing(Item.METER, b[0] - c * d, b[1] - s * d, b[3] + Math.PI / 2, .4, .4)) last = b; }
    // Building sites: water-filled barriers and cones along the side that faces a road.
    let site = 0; for (const g of t.ground) if (g.k === G.SITE) { const r = g.rings[0]; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const l = Math.hypot(r[i] - r[k], r[i + 1] - r[k + 1]), h = Math.atan2(r[i + 1] - r[k + 1], r[i] - r[k]); for (let s = 1; s < l && site < 420; s += 2.06) { const x = r[k] + Math.cos(h) * s, y = r[k + 1] + Math.sin(h) * s; let road = false; for (let a = 0; a < 8 && !road; a++) road = !!(m.get(x + Math.cos(a * .785) * 11, y + Math.sin(a * .785) * 11) & (M.ROAD | M.WALK)); if (road && thing(Item.BARRIER, x, y, h, 1.6, .4)) { site++; if (rnd() < .08) thing(Item.CONE, x + Math.sin(h) * 1.2, y - Math.cos(h) * 1.2, h, .4, .4); } } } }
    // Street name signs where two named streets meet.
    for (const l of nodes.values()) { const q = l.filter(k => k.e.name >= 0 && k.e.cls >= 4 && k.e.cls < 8); if (l.length < 3 || new Set(q.map(k => k.e.name)).size < 2) continue; const k = q[0], e = k.e, s = e.a === q[0].e.a && Math.hypot(e.x[0] - ox - k.x, e.y[0] - oy - k.y) < 1 ? Math.max(...l.map(z => z.e.hw)) + 2.6 : e.len - Math.max(...l.map(z => z.e.hw)) - 2.6; if (s < 2 || s > e.len - 2) continue; const p = by(e, 1, s, e.hw + 1.6); if (m.get(p.x, p.y) & M.WALK && !(m.get(p.x, p.y) & (M.ROAD | M.USED | M.HOUSE))) { add(Item.NAME_SIGN, p.x, p.y, p.h, 1); items[items.length - 1][6] = e.name; } }
  }

  // Roofs: lift house, tanks, chillers, exhausts, laundry and dishes, laid out along the longest wall so that nothing overlaps -----------
  function roofs() { const rnd = random('roofs' + t.key);
    if (detail < 1) return; for (const b of t.buildings) {
      if (b.h < 4 || b.h > 70 || b.mh > 1 || b.kind === 9 || b.kind === 11 || b.kind === 5 || b.kind === 10 || b.flags & 4 || roofed.length > 5200) continue; const r = b.rings[0], z = baseOf(b, t) + b.h; let a = 0, best = 0, area = 0;
      for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const dx = r[i] - r[k], dy = r[i + 1] - r[k + 1], l = Math.hypot(dx, dy); area += r[k] * r[i + 1] - r[i] * r[k + 1]; if (l > best) { best = l; a = Math.atan2(dy, dx); } } area = Math.abs(area) / 2; if (area < 50) continue;
      const c = Math.cos(a), s = Math.sin(a); let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < r.length; i += 2) { const u = r[i] * c + r[i + 1] * s, v = r[i + 1] * c - r[i] * s; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const put: number[][] = []; /** Half sizes in metres. near: 0 the middle of the roof, 1 its edge. */ const stand = (type: Item, hu: number, hv: number, near = .5, turn = 0) => {
        for (let k = 0; k < 9; k++) { const e = near > .8 ? (rnd() < .5 ? 0 : 1) : .5 + (rnd() - .5) * (.3 + near), f = .5 + (rnd() - .5) * (.3 + near), u = Math.min(u1 - hu - .7, Math.max(u0 + hu + .7, u0 + (u1 - u0) * f)), v = Math.min(v1 - hv - .7, Math.max(v0 + hv + .7, v0 + (v1 - v0) * e)); if (u1 - u0 < hu * 2 + 1.4 || v1 - v0 < hv * 2 + 1.4) return; if (put.some(q => Math.abs(q[0] - u) < q[2] + hu + .6 && Math.abs(q[1] - v) < q[3] + hv + .6)) continue;
          let ok = true; for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1 && ok; j++) { const p = u + i * (hu + .4), q = v + j * (hv + .4), x = p * c - q * s, y = p * s + q * c; ok = inside(r, x, y) && !!(m.get(x, y) & M.HOUSE); for (let h = 1; ok && h < b.rings.length; h++) ok = !inside(b.rings[h], x, y); } if (!ok) continue; const x = u * c - v * s, y = u * s + v * c; if (x < 0 || y < 0 || x >= 1000 || y >= 1000) return; put.push([u, v, hu, hv]); roofed.push([x, y, z, a + turn + (rnd() < .5 ? Math.PI : 0), 1, type, rnd()]); return; } };
      { /* the head of the stairs, built by grammar.ts, and the pipes along the longest wall */ const W = wallsOf(r, turn(r) > 0), q = roofHut(look(b.kind, b.seed / 65536, b.h), W, area); if (q) { const X = q.w.x0 + q.w.dx * q.u - q.w.dy * (.3 + q.deep / 2), Y = q.w.y0 + q.w.dy * q.u + q.w.dx * (.3 + q.deep / 2), k = Math.abs(q.w.dx * c + q.w.dy * s), hu = (q.len * k + q.deep * (1 - k)) / 2, hv = (q.deep * k + q.len * (1 - k)) / 2; put.push([X * c + Y * s, Y * c - X * s, hu, hv]); } }
      const villa = b.kind === 1 || b.h < 7.5, shed = b.kind === 3, big = area > 900, home = b.kind === 0 && b.h < 30;
      if (shed) { if (rnd() < .5) stand(Item.VENTS, 1.8, .9); if (rnd() < .35) stand(Item.PACK, 1.6, .7); continue; }
      if (villa) { stand(Item.DRUMS, .8, 1.5, .6); if (area > 160 && rnd() < .5) stand(Item.PACK, 1.6, .7, .7); if (rnd() < .5) stand(Item.SPLIT, .4, 1.5, .8); if (area > 240 && rnd() < .3) stand(Item.SKYLIGHT, 1.7, 1, .1); if (rnd() < .55) stand(Item.DISH, .5, .5, 1); if (rnd() < .2) stand(Item.LAUNDRY, 2.3, 1, .6); continue; }
      if (area > 130) stand(Item.LIFT, 2.2, 1.9, .1); stand(Item.PANEL_TANK, 1.6, 1.3, .4); if (big) stand(Item.PANEL_TANK, 1.6, 1.3, .5);
      const n = Math.min(5, 1 + Math.floor(area / 420)); if (home) { for (let k = 0; k < n + 1; k++) stand(Item.SPLIT, .4, 1.5, .8); if (rnd() < .6) stand(Item.LAUNDRY, 2.3, 1, .6); if (rnd() < .5) stand(Item.PACK, 1.7, .7, .7); } else for (let k = 0; k < n; k++) stand(k % 3 < 2 && area > 260 ? Item.CHILLER : Item.PACK, k % 3 < 2 && area > 260 ? 3 : 1.7, 1.2, .7);
      if (rnd() < .8) stand(Item.VENTS, 1.8, .9, .7); if (big && rnd() < .4) stand(Item.SKYLIGHT, 1.7, 1, .4); for (let k = 0; k < (home ? 3 : 1); k++) if (rnd() < .7) stand(Item.DISH, .5, .5, 1);
    }
  }
  /** Twice the area, positive when the ring turns left. */ function turn(r: ArrayLike<number>) { let a = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) a += r[k] * r[i + 1] - r[i] * r[k + 1]; return a; }
  /** Walls of a building that are at least min long: start point, direction, length and the normal that points out. */
  function walls(b: Building, min: number, f: (x: number, y: number, ux: number, uy: number, l: number, nx: number, ny: number) => void) { const r = b.rings[0]; let a = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) a += r[k] * r[i + 1] - r[i] * r[k + 1]; const g = a > 0 ? 1 : -1; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, dx = r[j] - r[i], dy = r[j + 1] - r[i + 1], l = Math.hypot(dx, dy); if (l >= min) f(r[i], r[i + 1], dx / l, dy / l, l, dy / l * g, -dx / l * g); } }
  /** What hangs on the walls: units beside the windows, and awnings, lamps, boards and pots at the shops. The shop grid is that of facade.ts. */
  /* a stream of its own: how many units hang on the walls does not move the pots on the pavement */ function awnings() { const unit = random('units' + t.key), rnd = random('front' + t.key);
    if (detail < 1) return; let units = 0;
    // The light of a real shop falls on the ground wherever it stands, also at a car park.
    for (const f of t.fronts?.list ?? []) if (f.type === SHOP) for (let k = 0; k < f.span; k++) { const u = (k + .5 - f.span / 2) * 5.4, x = f.x + f.dx * u, y = f.y + f.dy * u, gx = x + f.dy * 1.4, gy = y - f.dx * 1.4; if (gx > 0 && gy > 0 && gx < 1000 && gy < 1000 && !(m.get(gx, gy) & M.HOUSE)) roofed.push([x + f.dy * .05, y - f.dx * .05, lit(gx, gy), Math.atan2(-f.dx, f.dy), f.half ? .5 : 1, Item.SHOP_LIGHT, ((x * 13.7 + y * 3.1) % 1 + 1) % 1]); } for (const b of t.buildings) {
      if (b.mh > 1 || b.flags & 4 || b.kind === 9) continue; const z0 = baseOf(b, t), q = wallUnits(b.kind, b.seed / 65536, b.h), clear = (x: number, y: number) => !opened(b, x + ox, y + oy) && !houses.get(Math.floor(x / 40) * 1000 + Math.floor(y / 40))?.some(q => x > q.minx && x < q.maxx && y > q.miny && y < q.maxy && inside(q.rings[0], x, y)), free = (x: number, y: number, nx: number, ny: number) => x > 1 && y > 1 && x < 999 && y < 999 && clear(x + nx * .03, y + ny * .03) && !(m.get(x + nx * .8, y + ny * .8) & (M.HOUSE | M.ROAD) || m.get(x + nx * 1.6, y + ny * 1.6) & (M.HOUSE | M.ROAD));
      if (q && units < 7000) walls(b, 3, (x0, y0, ux, uy, l, nx, ny) => { q(l, (u, h, forward) => { if (forward) return; const x = x0 + ux * u, y = y0 + uy * u; if (h < 24 && free(x, y, nx, ny)) { units++; roofed.push([x + nx * .03, y + ny * .03, z0 + h, Math.atan2(ny, nx), 1, Item.WALL_AC, unit()]); } }); });
      // Rain pipes with cables where the shader of facade.ts draws them, one piece for two storeys. They start above the shops.
      if (b.kind === 0 && b.h > 7.5 && b.h < 32 && units < 7000 && b.seed / 65536 * 733.7 % 1 < .62) walls(b, 6, (x0, y0, ux, uy, l, nx, ny) => { const x = x0 + ux * .34, y = y0 + uy * .34; if (free(x, y, nx, ny)) for (let z = b.h > 8 && l > 7 ? 4.2 : 0; z + 6.6 < b.h + .4; z += 6.6) roofed.push([x + nx * .03, y + ny * .03, z0 + z, Math.atan2(ny, nx), 1, Item.PIPES, rnd()]); });
      if (b.h <= 8 || b.h >= 70 || b.kind > 4 && b.kind < 6 || b.kind === 1 || b.kind === 2 || b.kind === 3 || b.kind >= 8 || roofed.length > 14000) continue; const tint = rnd(), style = rnd(), kinds = [Item.AWNING, Item.AWN_ROLL, Item.AWN_DOME];
      walls(b, 7, (x0, y0, ux, uy, l, nx, ny) => {
        let far = 3; while (far <= 21 && !(m.get(x0 + ux * l / 2 + nx * far, y0 + uy * l / 2 + ny * far) & M.ROAD)) far += 2; if (far > 21) return; const A = Math.atan2(ny, nx), n = Math.max(1, Math.floor(l / 5.4 + .5)), w = l / n, known = !t.fronts ? undefined : nx * uy - ny * ux > 0 ? t.fronts.on(x0, y0, x0 + ux * l, y0 + uy * l, n) : t.fronts.on(x0 + ux * l, y0 + uy * l, x0, y0, n).map(s => ({ ...s, a: l - s.b, b: l - s.a }));
        for (let k = 0; k < n; k++) {
          const u = (k + .5) * w, x = x0 + ux * u, y = y0 + uy * u, real = known?.some(s => s.a < u && s.b > u || s.f.half && Math.abs((s.a + s.b) / 2 - u) < w / 2); if (!free(x, y, nx, ny)) continue; if (!real) { const gx = x + nx * 1.4, gy = y + ny * 1.4; if (gx > 0 && gy > 0 && gx < 1000 && gy < 1000) roofed.push([x + nx * .05, y + ny * .05, lit(gx, gy), A, w / 5.4, Item.SHOP_LIGHT, ((x * 13.7 + y * 3.1) % 1 + 1) % 1]); }
          if (far > 15 || real) continue; /* no awning hides a real name */ // light for every shop front, goods and awnings only close to a road
          if (rnd() < style * .75) roofed.push([x + nx * .03, y + ny * .03, z0 - .13, A, 1, rnd() < .15 ? kinds[Math.floor(rnd() * 3)] : kinds[Math.floor(style * 9) % 3], rnd() < .5 ? tint : rnd()]);
          else if (rnd() < .5) for (const e of [.02, .98]) { const X = x0 + ux * w * (k + e) + nx * .03, Y = y0 + uy * w * (k + e) + ny * .03; if (clear(X, Y)) roofed.push([X, Y, z0 + .2, A, 1, Item.WALL_LAMP, rnd()]); }
          const low = (type: Item, along: number, out: number) => { const X = x + ux * along + nx * out, Y = y + uy * along + ny * out; if (X > 1 && Y > 1 && X < 999 && Y < 999 && m.free(X, Y, .5, M.HOUSE | M.ROAD | M.WATER) && offRoad(X, Y, .7) && !kept(X, Y, 4)) roofed.push([X, Y, lay(X, Y), A, 1, type, rnd()]); };
          if (rnd() < .22) low(Item.POTS, w * .5 - .5, .75); if (rnd() < .16) low(Item.SHOP_BOARD, (rnd() - .5) * 2, 1.7);
        }
      });
    }
  }
}

/** Land use on a 4 m grid. */
function coarse(d: Uint8Array, rings: ArrayLike<number>[], k: number) {
  let y0 = 1e9, y1 = -1e9; for (let i = 1; i < rings[0].length; i += 2) { y0 = Math.min(y0, rings[0][i]); y1 = Math.max(y1, rings[0][i]); }
  for (let j = Math.max(0, Math.floor(y0 / 4)); j <= Math.min(249, Math.floor(y1 / 4)); j++) { const y = j * 4 + 2, xs: number[] = []; for (const r of rings) for (let i = 0, q = r.length - 2; i < r.length; q = i, i += 2) if (r[i + 1] > y !== r[q + 1] > y) xs.push(r[i] + (y - r[i + 1]) / (r[q + 1] - r[i + 1]) * (r[q] - r[i])); xs.sort((a, b) => a - b); for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.ceil(xs[q] / 4 - .5)); i <= Math.min(249, Math.floor(xs[q + 1] / 4 - .5)); i++) d[j * 250 + i] = k; }
}
