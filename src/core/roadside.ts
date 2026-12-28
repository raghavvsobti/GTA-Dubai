import { Fuel } from './fuel';
import { guarded, waterAt, WATERSIDE } from './shore';
import { halfAt } from './tapers';
import type { RoadGraph } from './graph';
import { Cls, EF, type Edge } from './types';
import { BACK, boxed, edging, GAP, highAt, kmOf, LINES, reds, stretch, walledLeft, yellow } from './szr';
import { angle, type World } from './world';

/** Steel guard rails, precast concrete barriers, the median fence and the tall lamps of the motorways.
 *  Drawing (src/render/roadside.ts) and crashes (src/core/vehicle.ts) read the same rows, so what you see is what you hit.
 *  Sizes come from dashcam pictures, see docs/WORLD_GENERATION.md. Everything is worked out at run time from the edges, so better lane counts move the rails with them. */

export const enum Side { STEEL, CONCRETE, /** the wall between two tubes of a tunnel, drawn with the tunnel */ TUBE, /** a wall that stands behind a kerb, drawn with the kerb */ BEHIND }
/** One unbroken row. p holds x, y, z of every post, about STEP metres apart. head and tail say that a row really ends there and does not run on along the next edge. */
export interface Row { /** sand coloured concrete */ sand: boolean; kind: Side; side: 1 | -1; p: Float64Array; head: boolean; tail: boolean }
export interface Mast { x: number; y: number; z: number; /** direction of the road, the lamp of a bow hangs to the left of it */ h: number; up: number; kind: 'tee' | 'bow'; /** number of the light box on the mast, from 1 */ panel?: number }
/** A column of a bridge. z is the underside of the deck, g the ground, wide the width of its head, h the direction of the road. */
export interface Column { sand: boolean; x: number; y: number; z: number; g: number; h: number; wide: number }
/** A painted bar of a hatched area: middle, direction, length. */
export interface Bar { x: number; y: number; z: number; h: number; len: number; /** width of the line, metres */ wide: number; yellow: boolean; /** red paint of a lane, and its slope */ red?: number }
export interface Verge { rows: Row[]; fence: Float64Array[]; masts: Mast[]; columns: Column[]; bars: Bar[]; /** orange flexible posts, x, y, z */ flex: number[] }

/** Distance of the posts, metres. The side view of 1603501113 gives about 4. */
export const POST = 4;
/** From the paved edge to the middle of the rail, and what stays free to any other road. */
export const OFF = .35, FREE = .25;
/** Half thickness that a car can touch, and the height. */
export const HALF = .13, TOP = .8;
const NEAR_JUNCTION = 14, SHORT = 14;

/** Lamps in the median: metres between two masts and height, by road. The first two are measured from two pictures of one drive each, the last from one picture with an assumed lens. */
export const MASTS = { south: { gap: 130, up: 26 }, city: { gap: 86, up: 19 }, open: { gap: 52, up: 15 }, bridge: { gap: 60, up: 13 } } as const;
export type MastRow = keyof typeof MASTS;
/** Km of Sheikh Zayed Road with bow lamps on both sides of each carriageway, on the bridge and before it: pictures 1695813593 at 5.04, 1499909513 at 5.23, 1695813913 at 5.62 and 1501105561 at 5.97. */ const BOWS = [4.98, 6.05];

/** Places where a picture shows concrete instead of steel: photo, x, y, metres each way, side of travel, direction of travel in degrees from north. */
const CONCRETE: readonly [photo: number, x: number, y: number, r: number, side: 1 | -1, to: number, /** 1 also on ramps, 2 also on a street without rails */ also?: 1 | 2][] = [
  [1704649865, 4226, -2205, 260, 1, 232], [1740060345, 8079, -12203, 260, 1, 28], [1679114745, -2189, -20584, 260, -1, 82], [1541055737, -3550, -8813, 220, 1, 41], [1695815385, -7300, -8400, 200, 1, 221], [1834522793, -5300, -7300, 160, -1, 40],
  // the wall on the right before Business Bay
  [1834522793, -3930, -5830, 190, 1, 39, 1],
  // the street under the two storey road beside the Dubai Mall
  [1531479001, -2470, -4712, 170, 1, 302, 2],
  // beside metro stations, where the hall stands close to the road. At DMCC (1483111593) it is a steel rail
  [1483116361, -11040, -14410, 110, 1, 51], [1695707705, -7230, -9890, 110, 1, 24], [1487499609, -4030, -5950, 110, 1, 40], [1448024153, -1540, -2220, 90, 1, 32],
];
/** The mesh fence behind the median rail is in the pictures of Sheikh Zayed Road from Jebel Ali village to the Trade Centre, y of the game map. */
const FENCE = [-24500, -2300];

export const railed = (e: Edge) => !!(e.flags & EF.ONEWAY) && !(e.flags & (EF.TUNNEL | EF.COVERED | EF.UNPAVED | EF.PRIVATE | EF.CLOSED | EF.ROUNDABOUT)) && (e.cls === Cls.MOTORWAY || e.cls === Cls.TRUNK && e.speed >= 100);
/** A road on a bridge or a ramp carries precast walls. */
export const decked = (e: Edge) => e.cls <= Cls.UNCLASSIFIED && !(e.flags & (EF.TUNNEL | EF.COVERED | EF.CLOSED)) && e.o.some(v => v > .3);
const inside = (z: (typeof CONCRETE)[number], x: number, y: number, h: number) => Math.hypot(x - z[1], y - z[2]) < z[3] + 60 && Math.cos(h - (90 - z[5]) * Math.PI / 180) > .9;
/** A street that has a wall on one side, because a picture shows it. */
export const walled = (e: Edge) => { const i = e.x.length >> 1; return !!(e.flags & EF.ONEWAY) && !(e.flags & (EF.TUNNEL | EF.COVERED | EF.LINK | EF.ROUNDABOUT)) && e.cls === Cls.PRIMARY && !railed(e) && CONCRETE.some(z => z[6] === 2 && inside(z, e.x[i], e.y[i], Math.atan2(e.y[i] - e.y[i - 1], e.x[i] - e.x[i - 1]))); };
const bears = (e: Edge) => railed(e) || decked(e) || walled(e);
/** Depth of a bridge girder from the road to its underside, by the height of the road above the ground. It keeps 5.5 m free below, and is about 2 m deep where there is room, as in picture 1637366425. */
export const deckAt = (o: number) => Math.max(1.1, Math.min(2.1, o - 5.5));
/** Orange posts and white bars between the fast lanes and the lane at a metro station: photo, x, y, metres each way, travel direction from north. */
const FLEX: readonly [number, number, number, number, number][] = [[1832650825, -15440, -18280, 75, 48]];
/** Bridges of sand coloured concrete: photo, x, y, metres around. Dashcam pictures of the two storey road beside the Dubai Mall show them. */
const SAND: readonly [number, number, number, number][] = [[1531479001, -2000, -4980, 900]];
export const sandy = (e: Edge) => { const i = e.x.length >> 1; return e.lev > 0 && SAND.some(([, x, y, r]) => Math.hypot(e.x[i] - x, e.y[i] - y) < r); };
const main = (e: Edge) => railed(e) && !(e.flags & EF.LINK);

/** Half thickness of the wall between two tubes. */
export const TUBE = .07;
/** Whether a third road at this level has lanes at the point. */
function laned(e: Edge, f: Edge, x: number, y: number, o: number, others: Iterable<Edge>): boolean {
  for (const q of others) if (q !== e && q !== f) for (let i = 1; i < q.x.length; i++) { const dx = q.x[i] - q.x[i - 1], dy = q.y[i] - q.y[i - 1], u = Math.max(0, Math.min(1, ((x - q.x[i - 1]) * dx + (y - q.y[i - 1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(q.x[i - 1] + dx * u - x, q.y[i - 1] + dy * u - y) < (q.lf + q.lb) * q.lw / 2 && Math.abs(q.o[i - 1] + (q.o[i] - q.o[i - 1]) * u - o) < 1.5) return true; }
  return false;
}
/** Where the wall between two directions stands, as an offset from the middle of e, or null. In a tunnel or a cutting the paved edges of both directions can touch. Then the wall takes the middle of what the lanes leave free. The road with the lower number has it. */
export function tubeWall(e: Edge, x: number, y: number, tx: number, ty: number, o: number, others: Iterable<Edge>, own = true): number | null {
  if (o > -.6 || !(e.flags & EF.ONEWAY) || e.cls > Cls.SECONDARY) return null; const half = (q: Edge) => (q.lf + q.lb) * q.lw / 2;
  for (const f of others) {
    if (own && f.id <= e.id || f === e || !(f.flags & EF.ONEWAY) || f.cls >= Cls.TRACK) continue; const B = box(f), R = e.hw + f.hw + .8; if (x < B[0] - R || x > B[2] + R || y < B[1] - R || y > B[3] + R) continue;
    let d = 1e9, side = 0, up = 0, cos = 1; const n = f.x.length;
    for (let i = 1; i < n; i++) {
      const dx = f.x[i] - f.x[i - 1], dy = f.y[i] - f.y[i - 1], l = Math.sqrt(dx * dx + dy * dy) || 1e-6, q = ((x - f.x[i - 1]) * dx + (y - f.y[i - 1]) * dy) / l; if (q < -.5 && i === 1 || q > l + .5 && i === n - 1) continue;
      const u = Math.max(0, Math.min(l, q)) / l, px = f.x[i - 1] + dx * u - x, py = f.y[i - 1] + dy * u - y, r = Math.sqrt(px * px + py * py); if (r < d) { d = r; side = Math.sign(px * ty - py * tx); up = f.o[i - 1] + (f.o[i] - f.o[i - 1]) * u; cos = (dx * tx + dy * ty) / l; }
    }
    const g = d - half(e) - half(f); if (cos < -.95 && g > .1 && d < e.hw + f.hw + .8 && Math.abs(up - o) < .8) { const l = side * (half(e) + g / 2); return laned(e, f, x + ty * l, y - tx * l, o, others) ? null : l; }
  }
  return null;
}

export class Roadside {
  /** road graph, for road names and for an even row of masts over many edges */ graph: RoadGraph | null = null;
  /** counts tiles that came or went */ rev = 0;
  private known = new Map<number, Verge>(); private chain: Map<number, number> | null = null; private e11: Set<number> | null = null;
  /** petrol stations along the main roads */ readonly fuel: Fuel;
  constructor(private w: World) { this.fuel = new Fuel(w); }

  /** A tile came or went: roads beside it may have new neighbours. Gives back the roads whose rails are worked out anew. */
  touch(ox: number, oy: number, t?: { edges: readonly Edge[] }): Edge[] {
    this.rev++; this.fuel.touch(ox, oy); const m = 60, gone: Edge[] = []; /* its own roads may have been looked at while it came in steps */ if (t) for (const e of t.edges) { this.known.delete(e.id); this.wets.delete(e.id); }
    for (const id of this.known.keys()) { const e = this.w.edges.get(id); if (!e) { this.known.delete(id); this.wets.delete(id); continue; } const b = box(e); if (b[2] > ox - m && b[0] < ox + 1000 + m && b[3] > oy - m && b[1] < oy + 1000 + m) { this.known.delete(id); this.wets.delete(id); gone.push(e); } } return gone;
  }
  has(e: Edge) { return this.known.has(e.id); }
  of(e: Edge): Verge { let v = this.known.get(e.id); if (!v) this.known.set(e.id, v = this.build(e)), v.rows = v.rows.flatMap(r => r.kind === Side.TUBE ? [r] : this.clear(r)); return v; }
  /** The lane always wins: a rail or a barrier ends where it would enter a lane of any road at its height, metre by metre between the posts. */
  private clear(r: Row): Row[] {
    const p = r.p, n = p.length / 3, bad = (x: number, y: number, z: number) => this.w.edgesNear(x, y).some(q => { if (q.cls >= Cls.TRACK && !(q.flags & EF.RACEWAY)) return false; const t = this.w.project(q, x, y); if (t.over > .3 || Math.abs(t.lat) > (q.lf + q.lb) * q.lw / 2 + halfAt(q, t.s, t.lat) - q.hw + .06) return false; const h = this.w.centreZ(q, t.i, t.t); return z < h + 2.5 && z + .8 > h + .2; });
    const shut = (i: number) => { for (let k = 0; k < 3; k++) { const u = k / 3; if (bad(p[i * 3] + (p[i * 3 + 3] - p[i * 3]) * u, p[i * 3 + 1] + (p[i * 3 + 4] - p[i * 3 + 1]) * u, p[i * 3 + 2] + (p[i * 3 + 5] - p[i * 3 + 2]) * u)) return true; } return bad(p[i * 3 + 3], p[i * 3 + 4], p[i * 3 + 5]); };
    let from = 0, any = false; const out: Row[] = []; for (let i = 0; i < n; i++) if (i === n - 1 || shut(i)) { if (i < n - 1) any = true; if (i - from >= (from || any ? 2 : 1)) out.push({ ...r, p: p.slice(from * 3, i * 3 + 3), head: from === 0 ? r.head : true, tail: i === n - 1 ? r.tail : true }); from = i + 1; } return any ? out : [r];
  }

  /** Is there water on this side, close to the paved edge at s? */
  private water(e: Edge, s: number, lat: number) { for (const d of [1, 3.5, WATERSIDE]) { const p = this.w.at(e, 1, s, lat + Math.sign(lat) * d); if (waterAt(this.w.tiles, p.x, p.y)) return true; } return false; }
  private wets = new Map<number, boolean>();
  /** A road that runs along water. It gets a barrier there, whatever its class. */
  waterside(e: Edge): boolean { let v = this.wets.get(e.id); if (v === undefined) { v = false; if (guarded(e)) for (let s = Math.min(3, e.len / 2); s < e.len && !v; s += 2.5) v = this.water(e, s, e.hw) || this.water(e, s, -e.hw); this.wets.set(e.id, v); } return v; }

  private name(e: Edge) { return this.graph?.names[e.name] ?? ['', '', '']; }
  private sheikhZayed(e: Edge) { if (!this.graph) return false; this.e11 ??= new Set(this.graph.names.flatMap((n, i) => /^Sheikh Zayed Road/i.test(n[0]) ? [i] : [])); return this.e11.has(e.name); }

  /** What stops a rail at a point beside e: how far the paved edge of the nearest other road is. Below zero the point lies on it. Also tells if that road carries a rail of its own. */
  private other(e: Edge, x: number, y: number, o: number, s: number): { d: number; f: Edge | null; opposite: boolean } {
    let d = 99, f: Edge | null = null, opposite = false;
    for (const q of this.w.edgesNear(x, y)) {
      if (q === e || q.cls >= Cls.TRACK) continue; const p = this.w.project(q, x, y); if (p.over > 1 || Math.abs(p.o - o) > 2.6) continue; const g = Math.abs(p.lat) - halfAt(q, p.s, p.lat); if (g >= d) continue;
      // The next piece of the same road is not another road.
      if (bears(q) && (q.a === e.b && e.len - s < 9 && p.s < 9 || q.b === e.a && s < 9 && q.len - p.s < 9)) { const t = q.a === e.b ? e.b : e.a; if ((this.w.nodes.get(t)?.length ?? 0) === 2) continue; }
      d = g; f = q; opposite = Math.cos(p.h - this.w.at(e, 1, s, 0).h) < -.5;
    }
    return { d, f, opposite };
  }
  private joined(e: Edge, end: boolean): Edge | null { const n = end ? e.b : e.a; let r: Edge | null = null, best = .35; for (const q of this.w.nodes.get(n) ?? []) if (q !== e && bears(q) && (end ? q.a : q.b) === n) { const d = Math.abs(angle(dir(q, !end) - dir(e, end))) + Math.abs(q.hw - e.hw) * .03; if (d < best) { best = d; r = q; } } return r; }

  private build(e: Edge): Verge {
    const w = this.w, out: Verge = { rows: [], fence: [], masts: [], columns: [], bars: [], flex: [] }, steel = railed(e), street = walled(e), deck = decked(e); if (e.lev > 0) this.piers(e, out); if (e.o.some(o => o < -.6)) this.tube(e, out); const water = this.waterside(e); if (!steel && !deck && !street && !water) return out;
    const n = Math.max(1, Math.round(e.len / POST)), step = e.len / n, prev = this.joined(e, false), next = this.joined(e, true);
    const streets = (id: number) => !(street && w.nodes.get(id)?.length === 2) && (w.nodes.get(id) ?? []).some(q => !railed(q) && !(q.flags & EF.TUNNEL) && q.cls < Cls.TRACK), a0 = streets(e.a) ? NEAR_JUNCTION : 0, b0 = e.len - (streets(e.b) ? NEAR_JUNCTION : 0), mid = w.at(e, 1, e.len / 2, 0);
    // Where the next piece is wider the rail swings out before the joint.
    const swing = (s: number) => Math.max(e.hw, prev && prev.hw > e.hw ? e.hw + (prev.hw - e.hw) * Math.max(0, 1 - s / 24) : 0, next && next.hw > e.hw ? e.hw + (next.hw - e.hw) * Math.max(0, 1 - (e.len - s) / 24) : 0), wide = (s: number, side: number) => side < 0 && e.grow ? e.hw : Math.max(halfAt(e, s, side), e.grow && (e.grow[0] || e.grow[2]) ? 0 : swing(s));
    const part = steel ? stretch(e) : null; if (part) this.behind(e, part, out);
    for (const side of [1, -1] as const) {
      let run: number[] = [], from = 0, kind = Side.STEEL; const zone = CONCRETE.some(z => z[4] === side && inside(z, mid.x, mid.y, mid.h) && (z[6] ? z[6] === 1 || street : !(e.flags & EF.LINK)));
      let wet = false; const end = (k: number) => { const m = run.length / 3; if ((m - 1) * step >= (wet ? 3 : SHORT) || m > 1 && from === 0 && k > n) out.rows.push({ sand: kind === Side.CONCRETE && deck && sandy(e), kind, side, p: even(run), head: !(from === 0 && prev), tail: !(k > n && next) }); run = []; wet = false; };
      for (let k = 0; k <= n; k++) {
        const s = k * step, c = w.at(e, 1, s, 0), high = c.o > .3, W = high ? Math.max(e.hw, halfAt(e, s, side)) : wide(s, side); /* on a bridge the wall stays on the edge of the deck */ /* a road beside water keeps its barrier, one post longer than the water */ const by = water && !high && c.o >= -.3 && [-1, -.5, 0, .5, 1].some(d => this.water(e, Math.max(0, Math.min(e.len, s + d * step)), side * W)); /* on Sheikh Zayed Road the pictures say what stands on the right */ const seen = part && side > 0 && !high ? edging(part.dir, kmOf(e, part, s)) : null, stone = seen ? seen.kind === 'wall' : zone || part !== null && side < 0 && walledLeft(part.dir, kmOf(e, part, s)); const what = stone || high || by && deck ? Side.CONCRETE : Side.STEEL; let ok = high ? deck : by || seen?.kind !== 'kerb' && seen?.kind !== 'open' && (steel || street && zone) && s >= a0 && s <= b0 && c.o >= -.3, lat = W + OFF;
        // Steel ends where the wall of the bridge begins, on the same post.
        if (ok && run.length && what !== kind) { const l = run.slice(-3); end(k); run = l; from = k - 1; } if (ok) { kind = what; if (by) wet = true; }
        if (ok) {
          // Look at the paved edge and a little beyond it, because a road that comes in at an angle covers the far side first.
          const p = w.at(e, 1, s, side * W), q = this.other(e, p.x, p.y, c.o, s), g = q.d;
          if (g < 2 * FREE) ok = false; else if (g < 1.7 && q.f && bears(q.f)) { if (q.f.id < e.id) ok = false; else lat = W + Math.min(OFF, g / 2); } else if (g < OFF + FREE + .1) ok = false;
          if (ok) { const r = w.at(e, 1, s, side * lat); if (this.other(e, r.x, r.y, c.o, s).d < FREE - .02) ok = false; else { if (!run.length) from = k; run.push(r.x, r.y, r.z); } }
        }
        if (!ok) end(k); else if (k === n) end(n + 1);
      }
    }
    if (main(e)) this.median(e, out); if (steel) this.paint(e, out);
    return out;
  }

  /** The low white wall and the high wall of the cutting behind a kerb of Sheikh Zayed Road. */
  private behind(e: Edge, part: NonNullable<ReturnType<typeof stretch>>, out: Verge) {
    const n = Math.max(1, Math.round(e.len / POST)); let run: number[] = []; const end = () => { if (run.length > 3) out.rows.push({ sand: false, kind: Side.BEHIND, side: 1, p: Float64Array.from(run), head: true, tail: true }); run = []; };
    for (let k = 0; k <= n; k++) { const s = e.len * k / n, km = kmOf(e, part, s), g = edging(part.dir, km), d = !g ? 0 : highAt(g, km) > .5 ? BACK : g.wall; if (!d) { end(); continue; } const p = this.w.at(e, 1, s, halfAt(e, s, 1) + d + .15); if (Math.abs(p.o) > .3 || this.other(e, p.x, p.y, p.o, s).d < .3) end(); else run.push(p.x, p.y, p.z); } end();
  }

  private tube(e: Edge, out: Verge) {
    const n = Math.max(1, Math.round(e.len / POST)); let run: number[] = []; const end = () => { if (run.length > 3) out.rows.push({ sand: false, kind: Side.TUBE, side: 1, p: Float64Array.from(run), head: false, tail: false }); run = []; };
    for (let k = 0; k <= n; k++) { const s = e.len * k / n, c = this.w.at(e, 1, s, 0), l = tubeWall(e, c.x, c.y, Math.cos(c.h), Math.sin(c.h), c.o, this.w.edgesNear(c.x, c.y)); if (l === null) end(); else { const p = this.w.at(e, 1, s, l); run.push(p.x, p.y, p.z); } } end();
  }

  /** Columns below a bridge: one with a wide head under a narrow ramp, a pair under everything wider. They stand about 30 m apart where the ground below is free of roads, and always in a strip between two roads, such as the median of a motorway. The real places are not in the map data. */
  private piers(e: Edge, out: Verge) {
    const w = this.w, W = e.hw, sand = sandy(e), pair = W > 4.4, lats = pair ? [-W * .46, W * .46] : [0], wide = pair ? Math.min(6, W * .7) : Math.min(9, 2 * W - 1.2);
    const at = (s: number): Column[] | null => {
      const c = w.at(e, 1, s, 0); if (c.o < 4.2) return null; const l: Column[] = [], z = w.terrain(c.x, c.y) + c.o - deckAt(c.o);
      for (const lat of lats) { const p = w.at(e, 1, s, lat), g = w.terrain(p.x, p.y); if (z - g < 2.6 || w.edgesNear(p.x, p.y).some(q => { if (q === e) return false; const r = w.project(q, p.x, p.y); return r.over < 2 && Math.abs(r.lat) < halfAt(q, r.s, r.lat) + 1.3 && r.o < c.o - 2; })) return null; l.push({ sand, x: p.x, y: p.y, z, g, h: c.h, wide }); }
      return l;
    };
    const free: [number, number][] = []; let from = -1; for (let s = 6; s <= e.len - 4; s += 2) { const ok = !!at(s); if (ok && from < 0) from = s; if (from >= 0 && (!ok || s + 2 > e.len - 4)) { free.push([from, ok ? s : s - 2]); from = -1; } }
    let last = -20; for (const [a, b] of free) { const n = Math.max(1, Math.round((b - a) / 30)); for (let i = 0; i < n; i++) { const s = a + (b - a) * (i + .5) / n, l = s - last < 15 ? null : at(s); if (l) { out.columns.push(...l); last = s; } } }
  }
  /** White chevrons where a ramp leaves, on the paved wedge between the two yellow lines: the tip points at the traffic, as in picture 1635185081. Straight bars where a ramp joins, as in 1487502217. Yellow lines across all lanes where a picture of Sheikh Zayed Road shows them. */
  private paint(e: Edge, out: Verge) {
    const w = this.w, half = (q: Edge) => (q.lf + q.lb) * q.lw / 2, put = (s: number, lat: number, turn: number, len: number, wide: number, yellow = false) => { const p = w.at(e, 1, s, lat); out.bars.push({ x: p.x, y: p.y, z: p.z, h: p.h + turn, len, wide, yellow }); }, bar = (s: number, lat: number, wide: number, turn: number) => put(s, lat, turn, wide / Math.sin(Math.abs(turn)), .42);
    /** Two arms that meet in the middle of the wedge. */ const arrow = (s: number, lat: number, wide: number) => { const a = .87, l = wide / 2 / Math.sin(a); for (const k of [1, -1]) put(s + wide / 4 / Math.tan(a), lat + k * wide / 4, -k * a, l + Math.min(.3, wide * .12), Math.min(.8, wide * .26)); };
    if (stretch(e)) for (const [s0, lanes] of yellow(e)) for (let i = 0; i < LINES; i++) { const s = s0 + i * GAP, l = lanes ? lanes * e.lw : half(e) * 2; if (s < e.len - 1) put(s, half(e) - l / 2, Math.PI / 2, l, .3, true); }
    if (stretch(e)) for (const [a, b] of reds(e)) { const n = Math.ceil((b - a) / 10), l = (b - a) / n; for (let i = 0; i < n; i++) for (let k = 0; k < e.lf; k++) { const s = a + (i + .5) * l, lat = (k + .5) * e.lw - half(e), p = w.at(e, 1, s, lat), up = w.at(e, 1, s + l / 2, lat).z - w.at(e, 1, s - l / 2, lat).z; out.bars.push({ x: p.x, y: p.y, z: p.z, h: p.h, len: l, wide: 2.1, yellow: false, red: Math.atan2(up, l) }); } }
    for (const end of [false, true]) for (const q of w.nodes.get(end ? e.b : e.a) ?? []) {
      if (q === e || !railed(q) || (end ? q.b : q.a) !== (end ? e.b : e.a) || Math.abs(q.hw - e.hw) < .1 && q.id < e.id || q.hw > e.hw + .1) continue; // the wider road paints
      const far = w.at(e, 1, end ? Math.max(0, e.len - 40) : Math.min(e.len, 40), 0), sd = Math.sign(w.project(q, far.x, far.y).lat) * -1 || 1;
      for (let d = 6; d < Math.min(e.len, q.len, 160); d += 2.6) { const s = end ? e.len - d : d, a = w.at(e, 1, s, sd * half(e)), p = w.project(q, a.x, a.y), g = -p.lat * sd - half(q); if (p.over > .2 || Math.abs(p.o - a.o) > .4) continue; if (g > e.hw - half(e) + q.hw - half(q) + .2) break; if (g > .7) { const n = Math.round((d - 6) / 2.6); if (end) bar(s, sd * (half(e) + g / 2), g - .35, sd * 1.35); else if (n % 2 === 0 && g > 1.75) arrow(s, sd * (half(e) + g / 2), g - .35); /* the row of posts goes on along the wedge of the exit behind the picture */ if (!end && FLEX.some(([, x, y, r]) => Math.hypot(a.x - x, a.y - y) < r + 110)) { const f = w.at(e, 1, s, sd * (half(e) + Math.min(g / 2, .55))); out.flex.push(f.x, f.y, f.z); } } }
    }
    for (const [, x, y, r, to] of FLEX) { if (e.flags & EF.LINK) continue; const p = w.project(e, x, y); if (Math.abs(p.lat) > 40 || p.d > 40 + r || Math.cos(p.h - (90 - to) * Math.PI / 180) < .9) continue; /* the picture shows a post about every 2 m and a bar at every second one */ for (let s = Math.max(2, p.s - r), n = 0; s < Math.min(e.len - 1, p.s + r); s += 2, n++) { const q = w.at(e, 1, s, half(e) + .55); if (this.other(e, q.x, q.y, q.o, s).d < 1.8) continue; out.flex.push(q.x, q.y, q.z); if (n & 1) bar(s, half(e) + 1.1, 1.6, -.7); } }
  }

  /** The strip between two carriageways, seen from the one that runs north or east. */
  private gap(e: Edge, s: number) { const p = this.w.at(e, 1, s, -e.hw - .05); let g = 99; for (const r of [0, 6, 13]) { const q = this.w.at(e, 1, s, -e.hw - .05 - r), t = this.other(e, q.x, q.y, p.o, s); if (t.f) { g = main(t.f) && t.opposite ? Math.max(0, t.d + r + .05) : -1; break; } } return g; }
  private median(e: Edge, out: Verge) {
    const w = this.w, h = w.at(e, 1, e.len / 2, 0).h, lead = Math.cos(h - Math.PI / 4) > 0, szr = this.sheikhZayed(e), m = w.at(e, 1, e.len / 2, 0), part = szr ? stretch(e) : null, bow = (s: number) => { const km = part ? kmOf(e, part, s) : 0; return km > BOWS[0] && km < BOWS[1]; };
    const start = this.start(e), row = (gap: number, f: (s: number) => void) => { for (let s = (Math.ceil(start / gap - 1e-6) * gap - start); s < e.len; s += gap) f(s); };
    if (bow(e.len / 2) || bow(0) || bow(e.len)) { const { gap, up } = MASTS.bridge; for (const sd of [1, -1]) row(gap, s => { if (!bow(s)) return; const p = w.at(e, 1, s, sd * ((sd > 0 ? halfAt(e, s, 1) : e.hw) + (w.at(e, 1, s, 0).o > .3 ? .25 : .75))); if (this.other(e, p.x, p.y, p.o, s).d > .02 && this.sky(e, p, up)) out.masts.push({ x: p.x, y: p.y, z: p.z, h: p.h + (sd > 0 ? 0 : Math.PI), up, kind: 'bow' }); }); if (bow(0) && bow(e.len)) return; }
    if (!lead) return; const k: MastRow = szr ? m.x < -20000 ? 'south' : 'city' : /Al Khail|Mohammed Bin Zayed/i.test(this.name(e)[0]) ? 'city' : 'open', { gap, up } = MASTS[k];
    row(gap, s => { if (bow(s)) return; const g = this.gap(e, s); if (g < 1 || g > 16) return; const p = w.at(e, 1, s, -e.hw - g / 2); if (Math.abs(p.o) < .3 && this.sky(e, p, up)) out.masts.push({ x: p.x, y: p.y, z: p.z, h: p.h, up, kind: 'tee', panel: boxed(e, s) ? 1 + Math.abs(Math.round(p.x * 7 + p.y * 13)) % 97 : 0 }); });
    if (!szr || m.y < FENCE[0] || m.y > FENCE[1]) return; let run: number[] = []; const n = Math.max(1, Math.round(e.len / 3)), end = () => { if (run.length > 9) out.fence.push(Float64Array.from(run)); run = []; };
    for (let i = 0; i <= n; i++) { const s = e.len * i / n, g = this.gap(e, s), p = w.at(e, 1, s, -e.hw - g / 2 + .3); if (g > 1.7 && g < 9 && Math.abs(p.o) < .3) run.push(p.x, p.y, p.z); else end(); } end();
  }
  /** No other road runs through a mast of this height, such as a bridge above the median. */
  private sky(e: Edge, p: { x: number; y: number; z: number }, up: number) { return !this.w.edgesNear(p.x, p.y).some(q => { if (q === e || q.cls >= Cls.TRACK) return false; const r = this.w.project(q, p.x, p.y), z = this.w.centreZ(q, r.i, r.t) - p.z; return r.over < 1 && z > 2 && z < up + 1 && Math.abs(r.lat) < halfAt(q, r.s, r.lat) + .6; }); }
  private lamps = new WeakMap<object, [number, boolean]>();
  /** Tells if the masts replace a lamp of the map data. Those stand 1 m beside every road, which no picture of a motorway with masts shows. */
  replaced(l: { x: number; y: number }, ox: number, oy: number) {
    const c = this.lamps.get(l); if (c?.[0] === this.rev) return c[1]; const x = ox + l.x, y = oy + l.y; let r = false;
    for (const e of this.w.edgesNear(x, y)) if (main(e)) { const p = this.w.project(e, x, y); if (p.over > 1 || Math.abs(Math.abs(p.lat) - e.hw - 1) > .4) continue; const g = this.gap(e, p.s); r = g > 1 && g < 16; break; }
    this.lamps.set(l, [this.rev, r]); return r;
  }

  /** Metres of the same road before this edge, so masts keep their distance where edges meet. */
  private start(e: Edge) { const g = this.graph; if (!g) return 0; this.chain ??= chains(g); return this.chain.get(e.id) ?? 0; }

  /** Nearest rail that the box of a car crosses: push direction and depth. */
  touchRail(x: number, y: number, z: number, corners: readonly (readonly [number, number])[], reach: number): { nx: number; ny: number; d: number; x: number; y: number } | null {
    let best: { nx: number; ny: number; d: number; x: number; y: number } | null = null;
    for (const e of this.w.edgesNear(x, y)) {
      if (!railed(e) && !(e.o[0] < -.3 || e.o[e.o.length - 1] < -.3 || e.flags & EF.TUNNEL)) continue; const q = this.w.project(e, x, y); if (Math.abs(Math.abs(q.lat) - halfAt(e, q.s, q.lat) - OFF) > reach + 2.5 || q.over > reach + 1) continue;
      for (const r of this.of(e).rows) { const p = r.p;
        for (let i = 3; i < p.length; i += 3) {
          const ax = p[i - 3], ay = p[i - 2], dx = p[i] - ax, dy = p[i + 1] - ay, l = Math.hypot(dx, dy) || 1e-6, ux = dx / l, uy = dy / l, cx = x - ax, cy = y - ay, f = cx * ux + cy * uy; if (f < -reach || f > l + reach || Math.abs(p[i + 2] - z) > 1.1) continue;
          const c = cx * -uy + cy * ux, sd = c < 0 ? -1 : 1, half = r.kind === Side.CONCRETE ? .27 : r.kind === Side.TUBE ? TUBE : HALF; if (Math.abs(c) > reach + half) continue;
          for (const [px, py] of corners) { const a = (px - ax) * ux + (py - ay) * uy, d = half - ((px - ax) * -uy + (py - ay) * ux) * sd; if (d > 0 && a >= -.05 && a <= l + .05 && d < reach * 2 && (!best || d > best.d)) best = { nx: -uy * sd, ny: ux * sd, d, x: px, y: py }; }
          // The blunt end of a row in the front or the side of the car.
          if (!best && (i === 3 && r.head || i === p.length - 3 && r.tail)) { const t = i === 3 && r.head ? 0 : l, ex = ax + ux * t, ey = ay + uy * t, hit = poke(ex, ey, x, y, corners); if (hit) best = hit; }
        }
      }
    }
    if (!best) for (const [px, py, pz] of this.fuel.solid(x, y, reach + 1)) if (Math.abs(pz - z) < 2) { best = poke(px, py, x, y, corners); if (best) break; }
    return best;
  }
}

/** A point inside the car box: the shortest way out. Corners run round the car. */
function poke(px: number, py: number, x: number, y: number, c: readonly (readonly [number, number])[]) {
  let d = Infinity, nx = 0, ny = 0; for (let i = 0; i < 4; i++) { const [ax, ay] = c[i], [bx, by] = c[(i + 1) % 4], l = Math.hypot(bx - ax, by - ay) || 1e-6; let ox = (by - ay) / l, oy = -(bx - ax) / l; if ((x - ax) * ox + (y - ay) * oy > 0) { ox = -ox; oy = -oy; } const q = -((px - ax) * ox + (py - ay) * oy); if (q <= 0) return null; if (q < d) { d = q; nx = -ox; ny = -oy; } }
  return { nx, ny, d, x: px, y: py };
}
/** Posts at an even distance. In a bend the offset points crowd on the inside and spread on the outside, and at a kink they can even run back. */
function even(q: number[]) {
  const k: number[] = q.slice(0, 3); for (let i = 3; i < q.length; i += 3) { const n = k.length, last = i === q.length - 3; if (n > 3 && (q[i] - k[n - 3]) * (k[n - 3] - k[n - 6]) + (q[i + 1] - k[n - 2]) * (k[n - 2] - k[n - 5]) <= 0) { if (last) k.length = n - 3; else continue; } if (!last && Math.hypot(q[i] - k[n - 3], q[i + 1] - k[n - 2]) < 1) continue; k.push(q[i], q[i + 1], q[i + 2]); }
  const s = [0]; for (let i = 3; i < k.length; i += 3) s.push(s[s.length - 1] + Math.hypot(k[i] - k[i - 3], k[i + 1] - k[i - 2])); const L = s[s.length - 1], n = Math.max(1, Math.round(L / POST)), o = new Float64Array((n + 1) * 3); let j = 1;
  for (let i = 0; i <= n; i++) { const t = L * i / n; while (j < s.length - 1 && s[j] < t) j++; const f = Math.min(1, (t - s[j - 1]) / (s[j] - s[j - 1] || 1)); for (let c = 0; c < 3; c++) o[i * 3 + c] = k[j * 3 - 3 + c] + (k[j * 3 + c] - k[j * 3 - 3 + c]) * f; } return o;
}
const boxes = new WeakMap<Edge, number[]>();
/** The line of a road has changed. */ export const forgetSide = (e: Edge) => { boxes.delete(e); };
const box = (e: Edge) => { let b = boxes.get(e); if (!b) { b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < e.x.length; i++) { b[0] = Math.min(b[0], e.x[i]); b[1] = Math.min(b[1], e.y[i]); b[2] = Math.max(b[2], e.x[i]); b[3] = Math.max(b[3], e.y[i]); } boxes.set(e, b); } return b; };
const dir = (e: Edge, end: boolean) => { const i = end ? e.x.length - 1 : 1; return Math.atan2(e.y[i] - e.y[i - 1], e.x[i] - e.x[i - 1]); };

/** Metres from the start of each motorway to each of its edges. */
function chains(g: RoadGraph) {
  const from = new Map<number, number[]>(), into = new Set<number>(), list: number[] = [], out = new Map<number, number>();
  for (let e = 0; e < g.m; e++) if (g.cls[e] <= Cls.TRUNK && g.flags[e] & EF.ONEWAY && !(g.flags[e] & (EF.LINK | EF.CLOSED))) { list.push(e); (from.get(g.a[e]) ?? from.set(g.a[e], []).get(g.a[e])!).push(e); }
  const step = (e: number) => { const l = (from.get(g.b[e]) ?? []).filter(q => q !== e); return l.find(q => g.name[q] === g.name[e]) ?? l[0]; }; for (const e of list) { const q = step(e); if (q !== undefined) into.add(q); }
  const walk = (e: number | undefined) => { let s = 0; while (e !== undefined && !out.has(e)) { out.set(e, s); s += g.len[e] / 100; e = step(e); } }; for (const e of list) if (!into.has(e)) walk(e); for (const e of list) walk(e); return out;
}
