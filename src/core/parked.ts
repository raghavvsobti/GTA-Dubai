import { fenced } from './gardens';
import { whole, type Steps } from './slices';
import { MODELS, pickModel } from './models';
import type { Kind } from './traffic';
import type { Edge, Tile } from './types';
import { boxHit, inside } from './vehicle';

/** Everything that stands still beside the road. The tile worker lays it out (src/render/streetLayout.ts), this file answers questions about it. */
export const enum Item { DATE_PALM, WASHINGTONIA, GHAF, NEEM, BOUGAINVILLEA, HEDGE, SHRUB, FLOWERS, BIN, BENCH, FEEDER, BOLLARD, METER, CONE, BARRIER, PLANTER, AC, TANK, DISH, NAME_SIGN, AWNING, CHILLER, PACK, SPLIT, PANEL_TANK, DRUMS, LIFT, SKYLIGHT, LAUNDRY, VENTS, WALL_AC, WALL_LAMP, SHOP_BOARD, POTS, AWN_ROLL, AWN_DOME, PIPES, SHOP_LIGHT, /** these three stand on squares, see squares.ts */ BED, PARK_LAMP, KIOSK, SCRUB, DRY_GRASS, COUNT }
/** Stands on a roof. */ export const onRoof = (k: number) => k >= Item.AC && k <= Item.DISH || k >= Item.CHILLER && k <= Item.VENTS;
/** Hangs on a wall. */ export const onWall = (k: number) => k === Item.AWNING || k === Item.WALL_AC || k === Item.WALL_LAMP || k >= Item.AWN_ROLL && k <= Item.SHOP_LIGHT; /** Cloth over a shop. */ export const isAwning = (k: number) => k === Item.AWNING || k === Item.AWN_ROLL || k === Item.AWN_DOME;
/** Radius in metres that a car can hit, 0 when it only brushes leaves or when the thing is on a roof. */
export const SOLID: readonly number[] = [.32, .26, .2, .22, 0, 0, 0, 0, .28, .4, .45, .1, .16, 0, .4, .5, 0, 0, 0, .06, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .25, .25, 0, 0, 0, 0, .95, .1, 1.35, 0, 0];
/** Metres over the ground of things that somebody can climb over. Everything else in SOLID counts as 1 m. */ export const LOW: Partial<Record<number, number>> = { [Item.BENCH]: .89, [Item.BED]: .8 };
/** What parks beside a road, in the order of the mixes in streetLayout.ts. */
export const CAR_KINDS: readonly Kind[] = ['sedan', 'suv', 'hatch', 'pickup', 'van', 'taxi'];
/** A model of that kind that is no longer than max metres. The same seed gives the same model. */
export function parkModel(kind: number, seed: number, max: number): number { let i = 0; for (let k = 0; k < 9; k++) { i = pickModel(CAR_KINDS[kind], seed + k * 7919); if (MODELS[i].len <= max) return i; } return MODELS.findIndex(m => m.id === 'corolla'); }
/** Numbers per car: x, y, z, heading, pitch, model (index into MODELS), colour. Per bay: x, y, z, heading, pitch, roll, width, length. Per item: x, y, z, heading, scale, type, seed. x and y are metres from the tile corner. */
export const CAR = 7, BAY = 8, ITEM = 7;
/** Rows are sorted by a 50 m grid of 20 by 20 cells. at[c] to at[c + 1] are the rows of cell c. */
export interface Rows { n: number; d: Float32Array; at: Uint32Array; /** 1 = taken away: another tile has a road or a house there, or the player needs the space */ off: Uint8Array }
export interface Street { cars: Rows; bays: Rows; items: Rows; /** what the plants follow: measured from satellite, or guessed from land use */ green: 'measured' | 'land use';
  /** where grass grows, one value per metre, row 0 at the south edge: 0 none, 1 lawn at ground level, 2 on a raised median, 3 bare soil with a few weeds */ lawn: Uint8Array;
  /** hand rail on the quays: x, y, z, heading, length per panel, x and y from the tile corner, see core/shore.ts */ rail?: Float32Array }
export const LAWN = 1000;
export interface ParkedCar { x: number; y: number; z: number; h: number; pitch: number; kind: Kind; /** index into MODELS */ model: number; colour: number; len: number; wid: number }

const N = 20, C = 50, K = 100003, /** how far a new road, house or height of the ground can change what stands beside the old roads */ SPREAD = 100, NONE = new Set<number>();
/** The second number of a square i * K + j. */ const low = (k: number) => { const j = (k % K + K) % K; return j > 50000 ? j - K : j; };
export const cellOf = (x: number, y: number) => Math.max(0, Math.min(N - 1, Math.floor(y / C))) * N + Math.max(0, Math.min(N - 1, Math.floor(x / C)));
export function sortRows(l: number[][], stride: number): Rows {
  const n = l.length, at = new Uint32Array(N * N + 1), d = new Float32Array(n * stride); for (const r of l) at[cellOf(r[0], r[1]) + 1]++; for (let i = 0; i < N * N; i++) at[i + 1] += at[i];
  const k = at.slice(); for (const r of l) d.set(r, k[cellOf(r[0], r[1])]++ * stride); return { n, d, at, off: new Uint8Array(n) };
}

/** Distance from a point to the middle line of a road. */
function toEdge(e: Edge, x: number, y: number) {
  let b = Infinity; for (let i = 1; i < e.x.length; i++) { const ax = e.x[i - 1], ay = e.y[i - 1], dx = e.x[i] - ax, dy = e.y[i] - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), q = (ax + dx * u - x) ** 2 + (ay + dy * u - y) ** 2; if (q < b) b = q; } return Math.sqrt(b);
}
/** The outline of a car as points, so a corner can never reach into a lane. */
export function outline(x: number, y: number, h: number, l: number, w: number, f: (x: number, y: number) => boolean): boolean {
  const c = Math.cos(h), s = Math.sin(h); for (let a = -1; a <= 1; a += .5) for (let b = -1; b <= 1; b++) if (!f(x + c * a * l / 2 - s * b * w / 2, y + s * a * l / 2 + c * b * w / 2)) return false; return true;
}

export interface Ground { tiles: Map<string, Tile>; edgesNear(x: number, y: number): Edge[]; buildingsNear(x: number, y: number): { t: Tile; b: { rings: Float32Array[] } }[] }
/** Index of still things in the loaded tiles. A tile knows only its own roads, so each new tile is checked against its neighbours, both ways. */
export class Parked {
  /** goes up when anything changes, so the renderer knows when to look again */ rev = 0;
  /** What the last changes touched, the newest last. Without a tile it can be anything. */ private log: { rev: number; t: Tile | null; /** squares of 50 m outside of the tile */ out: Set<number>; /** only what is within a few metres of here */ x?: number; y?: number }[] = [];
  private clear: { x: number; y: number; r: number }[] = [];
  constructor(private w: Ground) {}
  /** things that were knocked over, see wrecks.ts */ tipped: unknown[] = []; private out4 = false;
  /** The car or the thing at this place has left it, or is back. */ knocked(x: number, y: number) { this.out4 = true; this.note({ rev: ++this.rev, t: null, out: NONE, x, y }); }
  private note(q: Parked['log'][number]) { this.log.push(q); if (this.log.length > 24) this.log.shift(); }
  private any() { this.rev++; this.log = [{ rev: this.rev, t: null, out: NONE }]; }
  /** A tile has come or gone. roads: older roads that may look different now. */
  moved(t: Tile, roads: readonly Edge[]) {
    const out = this.beyond(t); for (const l of [t.lamps, t.palms, t.bus]) for (const p of l) if (p.x < 0 || p.y < 0 || p.x >= 1000 || p.y >= 1000) out.add(Math.floor((t.ox + p.x) / C) * K + Math.floor((t.oy + p.y) / C));
    for (const e of roads) this.along(e, 4, (i, j) => { out.add(i * K + j); }); this.rev++; this.note({ rev: this.rev, t, out });
  }
  /** Has anything since `rev` changed within r of a point? A tile counts with 100 m around it and around its roads that run on outside. */
  since(rev: number, x: number, y: number, r: number): boolean {
    if (rev === this.rev) return false; const l = this.log; if (!l.length || rev < l[0].rev - 1) return true; const R = r + SPREAD;
    for (let k = l.length - 1; k >= 0 && l[k].rev > rev; k--) { const { t, out, x: a, y: b } = l[k]; if (a !== undefined && b !== undefined) { if (Math.abs(a - x) < r + 5 && Math.abs(b - y) < r + 5) return true; continue; } if (!t) return true; if (x > t.ox - R && x < t.ox + 1000 + R && y > t.oy - R && y < t.oy + 1000 + R) return true; for (const q of out) { const j = low(q), i = (q - j) / K; if (x > i * C - R && x < i * C + C + R && y > j * C - R && y < j * C + C + R) return true; } } return false;
  }
  /** The tiles that came or went since `rev`, null when it can be more than that. */
  tiles(rev: number): Tile[] | null { const l = this.log; if (rev !== this.rev && (!l.length || rev < l[0].rev - 1)) return null; const o: Tile[] = []; for (const q of l) if (q.rev > rev) { if (q.x !== undefined) continue; if (!q.t) return null; o.push(q.t); } return o; }
  /** For a part of the picture around the eye: tells once if something changed there since the last time. */
  watch() { let rev = -1; return (x: number, y: number, r: number) => { if (rev === this.rev) return false; const v = this.since(rev, x, y, r); rev = this.rev; return v; }; }
  private along(e: Edge, pad: number, f: (i: number, j: number) => void) { const p = e.hw + pad; for (let n = 1; n < e.x.length; n++) { const x0 = Math.min(e.x[n], e.x[n - 1]) - p, y0 = Math.min(e.y[n], e.y[n - 1]) - p, x1 = Math.max(e.x[n], e.x[n - 1]) + p, y1 = Math.max(e.y[n], e.y[n - 1]) + p; for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(y0 / C); j <= Math.floor(y1 / C); j++) f(i, j); } }
  /** Squares of 50 m in other tiles that roads and houses of this one reach. */
  private beyond(t: Tile): Set<number> {
    const out = new Set<number>(), mark = (x0: number, y0: number, x1: number, y1: number) => { if (x0 >= t.ox && y0 >= t.oy && x1 < t.ox + 1000 && y1 < t.oy + 1000) return; for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(y0 / C); j <= Math.floor(y1 / C); j++) if (Math.floor(i / N) !== t.tx || Math.floor(j / N) !== t.ty) out.add(i * K + j); };
    for (const e of t.edges) { const p = e.hw + 4; for (let i = 1; i < e.x.length; i++) mark(Math.min(e.x[i], e.x[i - 1]) - p, Math.min(e.y[i], e.y[i - 1]) - p, Math.max(e.x[i], e.x[i - 1]) + p, Math.max(e.y[i], e.y[i - 1]) + p); }
    for (const b of t.buildings) mark(t.ox + b.minx - 3, t.oy + b.miny - 3, t.ox + b.maxx + 3, t.oy + b.maxy + 3); return out;
  }

  add(t: Tile) { whole(this.adding(t)); this.moved(t, []); }
  /** The checks between a new tile and those that are here, in steps. The new tile must be in the index of roads and houses. moved() has to follow. */
  *adding(t: Tile): Steps {
    let n = 0; if (t.street) { const s = t.street; for (let c = 0; c < N * N; c++) { if (this.check(t, s, c, true) || !(++n & 31)) yield; } for (const q of this.clear) this.wipe(t, q.x, q.y, q.r); yield; }
    // Roads and houses of this tile that reach into a tile that is already here.
    const out = this.beyond(t); yield;
    for (const q of [...this.w.tiles.values()]) if (q.street && Math.abs(q.tx - t.tx) < 2 && Math.abs(q.ty - t.ty) < 2) yield* this.strays(q, q.street);
    for (const k of out) { const jj = low(k), i = (k - jj) / K, q = this.w.tiles.get(`${Math.floor(i / N)}_${Math.floor(jj / N)}`); if (q?.street) { this.check(q, q.street, (jj - q.ty * N) * N + i - q.tx * N, false); yield; } }
  }

  /** Hides what stands on the road or in a house of another tile. */
  private check(t: Tile, s: Street, c: number, edge: boolean): boolean {
    const W = this.w, x0 = t.ox + (c % N) * C, y0 = t.oy + Math.floor(c / N) * C; if (edge && !this.foreign(t, x0, y0)) return false;
    const road = (x: number, y: number, r: number) => W.edgesNear(x, y).some(e => e.tile !== t.key && toEdge(e, x, y) < e.hw + r), house = (x: number, y: number) => W.buildingsNear(x, y).some(q => q.t !== t && inside(q.b.rings[0], x - q.t.ox, y - q.t.oy)) || !within(x, y) && fenced(W.tiles, x, y, .15), within = (x: number, y: number) => x >= t.ox && y >= t.oy && x < t.ox + 1000 && y < t.oy + 1000, ok = (r: number) => (x: number, y: number) => !road(x, y, r) && !house(x, y);
    const roof = (k: number) => onRoof(k) || onWall(k), each = (q: Rows, n: number, good: (d: Float32Array, o: number, x: number, y: number) => boolean) => { for (let i = q.at[c]; i < q.at[c + 1]; i++) if (!(q.off[i] & 1) && !good(q.d, i * n, t.ox + q.d[i * n], t.oy + q.d[i * n + 1])) q.off[i] |= 1; };
    each(s.cars, CAR, (d, o, x, y) => outline(x, y, d[o + 3], MODELS[d[o + 5]].len, MODELS[d[o + 5]].wid, ok(.12)));
    each(s.bays, BAY, (d, o, x, y) => outline(x, y, d[o + 3], d[o + 7] - .4, d[o + 6], ok(-.1)));
    each(s.items, ITEM, (d, o, x, y) => roof(d[o + 5]) || ok(.3)(x, y)); return true;
  }
  /** Mapped trees can stand up to a few hundred metres outside of the tile they belong to. No cell of it covers them, so they are looked at one by one, and the building fences too. */
  private *strays(t: Tile, s: Street): Steps {
    const W = this.w, on = (x: number, y: number, r: number) => W.edgesNear(x, y).some(e => e.tile !== t.key && toEdge(e, x, y) < e.hw + r); let l = this.out.get(s); if (!l) { l = []; for (let i = 0; i < s.items.n; i++) { const x = s.items.d[i * ITEM], y = s.items.d[i * ITEM + 1]; if (x < 0 || y < 0 || x >= 1000 || y >= 1000) l.push(i); } this.out.set(s, l); }
    const p = s.plots, fence = p?.fence; if (p && fence?.length) { const keep: number[] = []; for (let i = 0; i < fence.length; i += 5) { if (i % 640 === 635) yield; const c = Math.cos(fence[i + 3]), q = Math.sin(fence[i + 3]); if (![-2.4, -1.2, 0, 1.2, 2.4].some(k => on(t.ox + fence[i] + c * k, t.oy + fence[i + 1] + q * k, .3))) for (let k = 0; k < 5; k++) keep.push(fence[i + k]); } if (keep.length < fence.length) p.fence = Float32Array.from(keep); yield; }
    for (const i of l) if (!(s.items.off[i] & 1) && on(t.ox + s.items.d[i * ITEM], t.oy + s.items.d[i * ITEM + 1], .3)) s.items.off[i] |= 1;
  }
  private out = new WeakMap<Street, number[]>();
  private foreign(t: Tile, x: number, y: number) { for (const a of [1, 25, 49]) for (const b of [1, 25, 49]) if (this.w.edgesNear(x + a, y + b).some(e => e.tile !== t.key) || this.w.buildingsNear(x + a, y + b).some(q => q.t !== t)) return true; return false; }

  /** Takes everything away inside a circle, for a practice bay or a start position. It stays away until release. */
  keepClear(x: number, y: number, r: number) { if (this.clear.some(q => q.r >= r && Math.hypot(q.x - x, q.y - y) < 1)) return; this.clear.push({ x, y, r }); for (const t of this.w.tiles.values()) this.wipe(t, x, y, r); this.any(); }
  private wipe(t: Tile, x: number, y: number, r: number) { const s = t.street; if (!s || x < t.ox - r - 4 || y < t.oy - r - 4 || x > t.ox + 1004 + r || y > t.oy + 1004 + r) return; for (const [q, n, p] of [[s.cars, CAR, 2.4], [s.bays, BAY, 2.4], [s.items, ITEM, .4]] as const) for (let i = 0; i < q.n; i++) if (!(q.off[i] & 1) && !(q === s.items && /* stands in nobody's way */ (onRoof(q.d[i * n + 5]) || onWall(q.d[i * n + 5]))) && Math.hypot(t.ox + q.d[i * n] - x, t.oy + q.d[i * n + 1] - y) < r + p) q.off[i] |= 2; }
  /** Gives back what keepClear took. */
  /** A new drive: what the last one knocked over stands again. */ unknock() { if (!this.out4) return; this.out4 = false; this.tipped.length = 0; for (const t of this.w.tiles.values()) if (t.street) for (const q of [t.street.cars, t.street.items]) for (let i = 0; i < q.n; i++) q.off[i] &= 3; this.any(); }
  release() { if (!this.clear.length && !this.out4) return; this.clear = []; this.out4 = false; this.tipped.length = 0; for (const t of this.w.tiles.values()) if (t.street) for (const q of [t.street.cars, t.street.bays, t.street.items]) for (let i = 0; i < q.n; i++) q.off[i] &= 1; this.any(); }

  /** Calls f for every row within reach of a point. Cells decide, so f also sees rows a little further away. */
  each(what: 'cars' | 'bays' | 'items', x: number, y: number, r: number, f: (t: Tile, d: Float32Array, o: number) => void) {
    const n = what === 'cars' ? CAR : what === 'bays' ? BAY : ITEM;
    for (let tx = Math.floor((x - r) / 1000); tx <= Math.floor((x + r) / 1000); tx++) for (let ty = Math.floor((y - r) / 1000); ty <= Math.floor((y + r) / 1000); ty++) {
      const t = this.w.tiles.get(`${tx}_${ty}`), q = t?.street?.[what]; if (!t || !q?.n) continue; const a = (v: number) => Math.max(0, Math.min(N - 1, Math.floor(v / C)));
      for (let j = a(y - r - t.oy); j <= a(y + r - t.oy); j++) for (let c = j * N + a(x - r - t.ox); c <= j * N + a(x + r - t.ox); c++) for (let i = q.at[c]; i < q.at[c + 1]; i++) if (!q.off[i]) f(t, q.d, i * n);
    }
  }
  /** Parked cars whose middle is within r of a point. */
  cars(x: number, y: number, r: number): ParkedCar[] {
    const l: ParkedCar[] = []; this.each('cars', x, y, r, (t, d, o) => { const px = t.ox + d[o], py = t.oy + d[o + 1]; if (Math.hypot(px - x, py - y) > r) return; const model = d[o + 5], { kind, len, wid } = MODELS[model]; l.push({ x: px, y: py, z: d[o + 2], h: d[o + 3], pitch: d[o + 4], kind, model, colour: d[o + 6], len, wid }); }); return l;
  }
  /** Trunks, bins and posts a car can hit. */
  posts(x: number, y: number, r: number): { x: number; y: number; z: number; r: number }[] { const l: { x: number; y: number; z: number; r: number }[] = []; this.each('items', x, y, r, (t, d, o) => { const s = SOLID[d[o + 5]]; if (!s) return; const px = t.ox + d[o], py = t.oy + d[o + 1]; if (Math.abs(px - x) < r && Math.abs(py - y) < r) l.push({ x: px, y: py, z: d[o + 2], r: s * Math.min(1.3, d[o + 4]) }); }); return l; }
  /** Does a person at this point stand inside a parked car? */
  blocked(x: number, y: number, pad = .35) { return this.cars(x, y, 3.6).some(c => !!boxHit(x, y, 0, pad * 2, pad * 2, c.x, c.y, c.h, c.len, c.wid)); }
}
