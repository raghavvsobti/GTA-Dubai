import type { Shoal } from './shoal';
import { hyp } from './hyp';
import { garageFloor, garageSolids } from './garage';
import { coarseAt, fineAt } from './dunes';
import { Parked } from './parked';
import { halfAt } from './tapers';
import { Roadside } from './roadside';
import { clearingNext } from './tile';
import { whole, type Steps } from './slices';
import { Solids } from './solids';
import { Standing } from './standing';
import { EF, type Edge, type LanePos, type Tile, type Dir, type Building } from './types';

const CELL = 50, TILE = 1000;
const ck = (i: number, j: number) => (i + 4096) * 8192 + (j + 4096);

/** A place on a road, see World.project. */ export interface On { s: number; lat: number; over: number; i: number; t: number; h: number; o: number; d: number }
/** A pose on a lane, see World.at. */ export interface Spot { x: number; y: number; z: number; h: number; o: number }
const ON: On = { s: .5, lat: .5, over: .5, i: 1, t: .5, h: .5, o: .5, d: .5 };

/** Index of the tiles near the player. Answers height, lane and collision queries. */
export class World {
  tiles = new Map<string, Tile>();
  edges = new Map<number, Edge>();
  nodes = new Map<number, Edge[]>();
  /** what stands still beside the roads */ parked = new Parked(this);
  /** guard rails, barriers and tall lamps of the motorways */ side = new Roadside(this);
  /** all of it as boxes and posts, for collisions */ solids = new Solids(this);
  /** metro columns and sign posts, given by the parts that lay them out */ standing = new Standing(this.solids);
  /** height of a paved place that is not in the map data, null outside of it: the practice yard */ overlay: ((x: number, y: number) => number | null) | null = null;
  constructor() { this.solids.add(garageSolids(this)); }
  private cells = new Map<number, Edge[]>();
  private bcells = new Map<number, { t: Tile; b: Building }[]>();

  add(t: Tile) { whole(this.adding(t)); }
  /** The same in steps of about a millisecond. Until the last one the rest of the game may not count on the tile, so it has to be far enough from the car. Nothing else may add a tile in between. A tile that is removed meanwhile ends the work. roads: all its roads are there after the first step. */
  *adding(t: Tile, roads = false): Steps {
    if (this.tiles.has(t.key)) return;
    this.tiles.set(t.key, t); let n = 0; const gone = () => this.tiles.get(t.key) !== t;
    for (const e of t.edges) {
      if (!roads && !(++n & 31)) { yield; if (gone()) return; }
      this.edges.set(e.id, e);
      for (const n of e.a === e.b ? [e.a] : [e.a, e.b]) (this.nodes.get(n) ?? this.nodes.set(n, []).get(n)!).push(e);
      this.eachCell(e, k => { (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(e); });
    }
    for (const b of t.buildings) if (b.mh < 3 && b.kind !== 11) {
      if (!(++n & 127)) { yield; if (gone()) return; } for (let i = Math.floor((t.ox + b.minx) / CELL); i <= Math.floor((t.ox + b.maxx) / CELL); i++)
        for (let j = Math.floor((t.oy + b.miny) / CELL); j <= Math.floor((t.oy + b.maxy) / CELL); j++) {
          const k = ck(i, j); (this.bcells.get(k) ?? this.bcells.set(k, []).get(k)!).push({ t, b });
        }
    }
    yield; if (gone()) return; for (const s of [clearingNext(this.tiles.values(), t), this.parked.adding(t)]) while (!s.next().done) { yield; if (gone()) return; }
    this.parked.moved(t, this.side.touch(t.ox, t.oy, t));
  }

  remove(key: string) {
    const t = this.tiles.get(key); if (!t) return;
    this.tiles.delete(key);
    for (const e of t.edges) {
      this.edges.delete(e.id);
      for (const n of [e.a, e.b]) { const l = this.nodes.get(n)?.filter(q => q !== e); if (l?.length) this.nodes.set(n, l); else this.nodes.delete(n); }
      this.eachCell(e, k => { const l = this.cells.get(k)?.filter(q => q !== e); if (l?.length) this.cells.set(k, l); else this.cells.delete(k); });
    }
    for (const b of t.buildings) if (b.mh < 3 && b.kind !== 11) for (let i = Math.floor((t.ox + b.minx) / CELL); i <= Math.floor((t.ox + b.maxx) / CELL); i++) for (let j = Math.floor((t.oy + b.miny) / CELL); j <= Math.floor((t.oy + b.maxy) / CELL); j++) { const k = ck(i, j), l = this.bcells.get(k), m = l?.filter(q => q.t !== t); if (l && m && m.length !== l.length) m.length ? this.bcells.set(k, m) : this.bcells.delete(k); }
    this.parked.moved(t, this.side.touch(t.ox, t.oy, t));
  }

  private eachCell(e: Edge, f: (k: number) => void) {
    const seen = new Set<number>(), pad = e.hw + 2 + (e.grow ? Math.max(e.grow[0], e.grow[2]) : 0);
    for (let i = 1; i < e.x.length; i++) {
      const x0 = Math.min(e.x[i], e.x[i - 1]) - pad, x1 = Math.max(e.x[i], e.x[i - 1]) + pad, y0 = Math.min(e.y[i], e.y[i - 1]) - pad, y1 = Math.max(e.y[i], e.y[i - 1]) + pad;
      for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(y0 / CELL); b <= Math.floor(y1 / CELL); b++) {
        const k = ck(a, b); if (!seen.has(k)) { seen.add(k); f(k); }
      }
    }
  }

  edgesNear(x: number, y: number): Edge[] { return this.cells.get(ck(Math.floor(x / CELL), Math.floor(y / CELL))) ?? []; }
  buildingsNear(x: number, y: number) { return this.bcells.get(ck(Math.floor(x / CELL), Math.floor(y / CELL))) ?? []; }

  /** the tile of the last question: the next one is mostly about the same */ private here: Tile | null = null;
  /** the water carries a car like a road, see the code SEABREEZE */ firm = false;
  /** height of the ground under water, null = land. See core/water.ts. Unset: the land goes on as if there were none */ bed: ((x: number, y: number) => number | null) | null = null; /** no sand is drawn on the lowest setting, so a beach is short there */ steepBeach = false; /** sand and jetties of the models, see core/shoal.ts */ shoals: Shoal[] = [];
  terrain(x: number, y: number): number {
    let t = this.here; if (!t || !(x >= t.ox && y >= t.oy && x < t.ox + TILE && y < t.oy + TILE) || this.tiles.get(t.key) !== t) { t = this.tiles.get(`${Math.floor(x / TILE)}_${Math.floor(y / TILE)}`) ?? null; if (t) this.here = t; }
    return t ? terrainAt(t, x - t.ox, y - t.oy) : 2;
  }

  /** Closest point on an edge: station from node a, signed offset (right of a→b is positive), segment, distance beyond the ends. q takes the answer, for places that ask many times in a picture. */
  project(e: Edge, x: number, y: number, q: On = { s: 0, lat: 0, over: 0, i: 0, t: 0, h: 0, o: 0, d: 0 }): On {
    let best = Infinity, bi = 1, bt = 0;
    for (let i = 1; i < e.x.length; i++) {
      const ax = e.x[i - 1], ay = e.y[i - 1], dx = e.x[i] - ax, dy = e.y[i] - ay, l2 = dx * dx + dy * dy || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2));
      const d = (ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2;
      if (d < best) { best = d; bi = i; bt = t; }
    }
    const dx = e.x[bi] - e.x[bi - 1], dy = e.y[bi] - e.y[bi - 1], l = hyp(dx, dy) || 1e-6;
    const px = e.x[bi - 1] + dx * bt, py = e.y[bi - 1] + dy * bt;
    const along = ((x - px) * dx + (y - py) * dy) / l, lat = ((x - px) * dy - (y - py) * dx) / l;
    q.s = e.s[bi - 1] + l * bt; q.lat = lat; q.over = Math.abs(along); q.i = bi; q.t = bt; q.h = Math.atan2(dy, dx); q.o = e.o[bi - 1] + (e.o[bi] - e.o[bi - 1]) * bt; q.d = Math.sqrt(best); return q;
  }

  /** Minimum speed by edge, from public/world/manifest.json. Only tagged roads have one. */ minSpeed: Map<number, number> | null = null;
  /** Road surface under a point. zRef picks the right deck where roads stack. */
  surface(x: number, y: number, zRef: number, on?: Edge | null): { z: number; edge: Edge | null; paved: boolean; deck: boolean; edgeDist: number } {
    const top = this.overlay?.(x, y); if (typeof top === 'number') return { z: top, edge: null, paved: true, deck: false, edgeDist: 9 };
    const park = garageFloor(this, x, y, zRef); if (park !== null) return { z: park, edge: null, paved: true, deck: false, edgeDist: 9 };
    const tz = this.terrain(x, y);
    let bz = 0, bc = Infinity, be: Edge | null = null, deck = false, ed = 0;
    for (const e of this.edgesNear(x, y)) {
      const p = this.project(e, x, y, ON);
      // Narrow raised ramps are wider at their corners than their lane width says.
      const pad = e.hw < 4 && Math.abs(p.o) > .6 && (p.s < 9 || p.s > e.len - 9) ? 2.4 : .3;
      const H = halfAt(e, p.s, p.lat); if (Math.abs(p.lat) > H + pad || p.over > (pad > 1 ? 2.4 : .6)) continue;
      const w = Math.min(1, Math.abs(p.o) / .5), z = w >= 1 ? this.centreZ(e, p.i, p.t) : tz + p.o;
      if (z > zRef + 1.6) continue;
      // Stay on the surface you are on. Where two start level, the one you are centred on wins.
      const c = Math.abs(z - zRef) + .45 * Math.min(1.2, Math.abs(p.lat) / e.hw) - (e === on ? .1 : 0); if (c < bc) { bc = c; bz = z; be = e; deck = Math.abs(p.o) > .6; ed = H - Math.abs(p.lat); }
    }
    if (be) return { z: bz, edge: be, paved: !(be.flags & EF.UNPAVED), deck, edgeDist: ed };
    const wet = this.bed?.(x, y) ?? null; return { z: wet ?? tz, edge: null, paved: this.firm && wet !== null, deck: false, edgeDist: 0 };
  }

  centreZ(e: Edge, i: number, t: number) {
    const x = e.x[i - 1] + (e.x[i] - e.x[i - 1]) * t, y = e.y[i - 1] + (e.y[i] - e.y[i - 1]) * t;
    return this.terrain(x, y) + e.o[i - 1] + (e.o[i] - e.o[i - 1]) * t;
  }

  /** Best lane match for a car. Heading and height break ties between stacked or crossing roads. */
  locate(x: number, y: number, z: number, heading: number, prefer?: number, route?: Set<number>): LanePos | null {
    let best: LanePos | null = null, bc = Infinity;
    const tz = this.terrain(x, y);
    for (const e of this.edgesNear(x, y)) {
      const p = this.project(e, x, y, ON);
      if (Math.abs(p.lat) > halfAt(e, p.s, p.lat) + 1.2 || p.over > 1.5) continue;
      if (Math.abs(tz + p.o - z) > 3) continue;
      let dh = angle(heading - p.h);
      let dir: Dir = 1;
      if (e.flags & EF.ONEWAY) dir = 1;
      else dir = Math.abs(dh) <= Math.PI / 2 ? 1 : -1;
      const latT = dir === 1 ? p.lat : -p.lat; if (dir === -1) dh = angle(dh + Math.PI);
      const cost = Math.abs(p.lat) / e.hw + Math.min(Math.abs(dh), Math.PI - Math.abs(dh)) * 2.2 + (Math.abs(dh) > 2 ? .25 : 0) + e.cls * .03 + (e.id === prefer ? -.35 : 0) + (route?.has(e.id * 2 + (dir === 1 ? 0 : 1)) ? (Math.abs(p.lat) < e.hw + .2 && p.over < .5 ? -1.2 : -.3) : 0) + p.over * .4;
      if (cost < bc) { bc = cost; best = this.lanePos(e, dir, dir === 1 ? p.s : e.len - p.s, latT, dh); }
    }
    return best;
  }

  lanePos(e: Edge, dir: Dir, s: number, lat: number, dh: number): LanePos {
    const lanes = dir === 1 ? e.lf : e.lb, left = laneLeft(e, dir), k = Math.floor((lat - left) / e.lw);
    const lane = k >= 0 && k < lanes ? k : -1;
    return { edge: e, dir, s, lat, lane, lanes, laneOff: lane < 0 ? 0 : lat - (left + (lane + .5) * e.lw), dh };
  }

  /** World pose of a lane point. */
  at(e: Edge, dir: Dir, s: number, lat: number, p: Spot = { x: 0, y: 0, z: 0, h: 0, o: 0 }): Spot {
    let q = dir === 1 ? s : e.len - s; q = Math.max(0, Math.min(e.len, q));
    let lo = 1, hi = e.s.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (e.s[m] < q) lo = m + 1; else hi = m; }
    const i = lo, d = e.s[i] - e.s[i - 1] || 1e-6, t = (q - e.s[i - 1]) / d, dx = (e.x[i] - e.x[i - 1]) / d, dy = (e.y[i] - e.y[i - 1]) / d;
    const L = dir === 1 ? lat : -lat, x = e.x[i - 1] + (e.x[i] - e.x[i - 1]) * t + dy * L, y = e.y[i - 1] + (e.y[i] - e.y[i - 1]) * t - dx * L;
    const o = e.o[i - 1] + (e.o[i] - e.o[i - 1]) * t;
    p.x = x; p.y = y; p.z = this.terrain(x, y) + o; p.h = Math.atan2(dy, dx) + (dir === 1 ? 0 : Math.PI); p.o = o; return p;
  }

  /** Legal continuations from the end of an edge. */
  next(e: Edge, dir: Dir): { edge: Edge; dir: Dir; turn: number }[] {
    const n = dir === 1 ? e.b : e.a, h = dir === 1 ? endH(e, true) : endH(e, false) + Math.PI, out: { edge: Edge; dir: Dir; turn: number }[] = [];
    for (const q of this.nodes.get(n) ?? []) {
      if (q.a === n && !(q === e && dir === -1)) out.push({ edge: q, dir: 1, turn: angle(endH(q, false) - h) });
      if (q.b === n && !(q.flags & EF.ONEWAY) && !(q === e && dir === 1)) out.push({ edge: q, dir: -1, turn: angle(endH(q, true) + Math.PI - h) });
    }
    // Signs that forbid a turn count for the traffic as they do for the navigation. Where the map forbids every way on, it is wrong, and all stay open.
    const g = this.side.graph; if (!g || out.length < 2) return out; const from = e.id * 2 + (dir === 1 ? 0 : 1), free = out.filter(q => !g.banned(from, q.edge.id * 2 + (q.dir === 1 ? 0 : 1))); return free.length ? free : out;
  }
}

/** Lateral position of the left border of the first lane, seen in the travel direction. */
export function laneLeft(e: Edge, dir: Dir): number {
  const total = (e.lf + e.lb) * e.lw;
  // Right-hand traffic: opposite lanes lie to the left.
  return dir === 1 ? -total / 2 + e.lb * e.lw : -total / 2 + e.lf * e.lw;
}
export const laneCentre = (e: Edge, dir: Dir, lane: number) => laneLeft(e, dir) + (lane + .5) * e.lw;
export const endH = (e: Edge, end: boolean) => { const n = e.x.length; const i = end ? n - 1 : 1; return Math.atan2(e.y[i] - e.y[i - 1], e.x[i] - e.x[i - 1]); };
export const angle = (a: number) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };

export function terrainAt(t: Tile, lx: number, ly: number): number {
  // Same triangles as the terrain mesh, so wheels touch what you see. A tile with dunes has a finer ground inside its own square.
  const f = t.fine; return f && lx >= 0 && ly >= 0 && lx <= TILE && ly <= TILE ? fineAt(f, lx, ly) : coarseAt(t.hn, t.hm, t.h, lx, ly);
}
