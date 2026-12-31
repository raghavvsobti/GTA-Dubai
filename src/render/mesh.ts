import earcut from 'earcut';
import { slivers } from './slivers';
import { GROUND_DROP } from '../core/ground';
import type { Cuts } from './chop';
import { EF, type Edge, type Fine, type Tile, type Building } from '../core/types';
import { laneCentre, terrainAt } from '../core/world';
import { coarseAt, duneAt, duneTile, roughAt, splitAt } from '../core/dunes';
import { END, inRings, inTurn, opened, roadAt, roofLeft, strips, type Gate } from '../core/passages';
import { LaneStrips } from './kerbCut';
import { isCanopy } from '../core/fuel';
import { paints } from '../core/mesh-paint';
import { deckAt, sandy, TUBE, tubeWall } from '../core/roadside';
import { BACK, edging, highAt, kmOf, stretch } from '../core/szr';
import { grown, roadLift } from '../core/tapers';
import { walks } from '../core/shore';
import { towerCell, towerCells } from './squares';
import { LOWEST, type Stretch } from '../core/fronts';
import { BoardPlan, frontOf, type Boards } from './boardPlan';
import { bent, Dresser, fr, hasBalcony, jutBays, look, oldHouses, mixN, shopKind, stepped, trimOf, wallsOf, type Jut, type Look, type Parts, type Wall } from './grammar';

/** Plain buffers. Built in a worker, uploaded on the main thread. x east, y up, z south, relative to the tile corner. */
export interface Geo { pos: Float32Array; nor?: Float32Array; idx: Uint32Array; attrs: Record<string, { size: number; data: Float32Array }>; box: [number, number, number, number, number, number] }
export interface TileMeshes { ground: Geo | null; water: Geo | null; road: Geo | null; walk: Geo | null; /** the squares of walk, see chop.ts */ cuts?: Cuts; wall: Geo | null; decal: Geo | null; buildings: Geo[]; balconies: Balconies[]; /** real names, see boardPlan.ts */ boards: Boards | null; /** what stands out of the walls, see grammar.ts */ parts: Parts[]; /** the garden walls among them, see core/gardens.ts */ fences: Float32Array; splat: ImageBitmap | null }
/** Balconies of one 250 m cell as instances: matrix, colour, railing type. */
export interface Balconies { x: number; y: number; z: number; r: number; m: Float32Array; c: Float32Array; t: Float32Array }

const KERB = .15;

/** Collects the points of a mesh in arrays that double when they are full. */
class Builder {
  p: Float32Array | Float64Array; i: number[] = []; count = 0; private x0 = 1e9; private y0 = 1e9; private z0 = 1e9; private x1 = -1e9; private y1 = -1e9; private z1 = -1e9; private room = 512; private n = new Float32Array(3 * 512); private l: { k: string; size: number; d: Float32Array }[] = [];
  constructor(spec: Record<string, number>, /** keeps the points in full precision, for fixWinding() */ exact = false) { this.p = exact ? new Float64Array(3 * 512) : new Float32Array(3 * 512); for (const k in spec) this.l.push({ k, size: spec[k], d: new Float32Array(spec[k] * 512) }); }
  private grow() { const m = this.room *= this.room < 8192 ? 4 : 2, p = this.p instanceof Float64Array ? new Float64Array(3 * m) : new Float32Array(3 * m), n = new Float32Array(3 * m); p.set(this.p); n.set(this.n); this.p = p; this.n = n; for (const q of this.l) { const d = new Float32Array(q.size * m); d.set(q.d); q.d = d; } }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, at: Record<string, number[]>) {
    if (this.count === this.room) this.grow(); const c = this.count++, k = c * 3, p = this.p, n = this.n, l = this.l; p[k] = x; p[k + 1] = y; p[k + 2] = z; n[k] = nx; n[k + 1] = ny; n[k + 2] = nz;
    if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; if (z < this.z0) this.z0 = z; if (z > this.z1) this.z1 = z;
    for (let i = 0; i < l.length; i++) { const q = l[i], s = q.size, d = at[q.k], o = q.d, b = c * s; for (let j = 0; j < s; j++) o[b + j] = d[j]; } return c;
  }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  done(): Geo | null {
    if (!this.i.length) return null;
    const e = this.count * 3; return { pos: new Float32Array(this.p.subarray(0, e)), nor: this.n.slice(0, e), idx: new Uint32Array(this.i), attrs: Object.fromEntries(this.l.map(q => [q.k, { size: q.size, data: q.d.slice(0, this.count * q.size) }])), box: [this.x0, this.y0, this.z0, this.x1, this.y1, this.z1] };
  }
}

const flatten = (rings: Float32Array[]) => {
  let n = 0; for (const r of rings) n += r.length; const o = new Float64Array(n), h: number[] = []; let k = 0;
  rings.forEach((r, i) => { if (i) h.push(k / 2); o.set(r, k); k += r.length; }); return { o, h };
};
export const area2 = (r: ArrayLike<number>) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a; };

/** Light of the 256 steps of a colour in a picture. */ const LIN = Float64Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
/** Road height for points beside a road: nearest edge offset on top of the terrain. */
class HeightField {
  private cells = new Map<number, Edge[]>();
  constructor(private t: Tile) {
    for (const e of t.edges) if (e.o.some(v => Math.abs(v) > .02)) {
      const s = new Set<number>();
      for (let i = 1; i < e.x.length; i++) for (let a = Math.floor((Math.min(e.x[i], e.x[i - 1]) - t.ox - 12) / 40); a <= Math.floor((Math.max(e.x[i], e.x[i - 1]) - t.ox + 12) / 40); a++)
        for (let b = Math.floor((Math.min(e.y[i], e.y[i - 1]) - t.oy - 12) / 40); b <= Math.floor((Math.max(e.y[i], e.y[i - 1]) - t.oy + 12) / 40); b++) s.add(a * 1000 + b);
      for (const k of s) (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(e);
    }
  }
  private flat = new Map<number, Float64Array>();
  /** Pieces of road that can raise the ground in a cell, eight numbers each: start, direction, 1 / length squared, half width, height and its change. */
  private pieces(k: number, i: number, j: number, l: Edge[]): Float64Array {
    const o: number[] = [], x0 = this.t.ox + i * 40, y0 = this.t.oy + j * 40; for (const e of l) for (let n = 1; n < e.x.length; n++) {
      const ax = e.x[n - 1], ay = e.y[n - 1], bx = e.x[n], by = e.y[n], r = e.hw + 12.1; if (Math.min(ax, bx) - r > x0 + 40 || Math.max(ax, bx) + r < x0 || Math.min(ay, by) - r > y0 + 40 || Math.max(ay, by) + r < y0) continue;
      const dx = bx - ax, dy = by - ay; o.push(ax, ay, dx, dy, 1 / (dx * dx + dy * dy || 1), e.hw, e.o[n - 1], e.o[n] - e.o[n - 1]);
    }
    const f = new Float64Array(o); this.flat.set(k, f); return f;
  }
  at(lx: number, ly: number): number {
    const g = terrainAt(this.t, lx, ly), i = Math.floor(lx / 40), j = Math.floor(ly / 40), k = i * 1000 + j, l = this.cells.get(k); if (!l) return g;
    const f = this.flat.get(k) ?? this.pieces(k, i, j, l), x = lx + this.t.ox, y = ly + this.t.oy; let best = 12, o = 0;
    for (let n = 0; n < f.length; n += 8) {
      const px = x - f[n], py = y - f[n + 1], dx = f[n + 2], dy = f[n + 3], u = Math.max(0, Math.min(1, (px * dx + py * dy) * f[n + 4])), qx = px - dx * u, qy = py - dy * u, r = f[n + 5] + best, d2 = qx * qx + qy * qy; if (d2 >= r * r) continue;
      const d = Math.max(0, Math.sqrt(d2) - f[n + 5]), v = f[n + 6] + f[n + 7] * u; if (d < best && Math.abs(v) < 1.6) { best = d; o = v; }
    }
    return g + o * Math.max(0, 1 - best / 12);
  }
}

/** Height of the drawn pavement of a tile, and of its rounded road corners. */
export const kerbTop = (t: Tile) => { const H = new HeightField(t); return (x: number, y: number, corner: boolean) => H.at(x, y) + (corner ? .012 : KERB); };

interface Station { x: number; y: number; o: number; s: number; tx: number; ty: number; k: number }
/** Even stations with mitred normals. */
function stations(e: Edge, t: Tile, step: number): Station[] {
  const out: Station[] = [], n = e.x.length;
  const tan = (i: number) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), h0 = i ? norm(e.x[i] - e.x[i - 1], e.y[i] - e.y[i - 1]) : null, h1 = i < n - 1 ? norm(e.x[i + 1] - e.x[i], e.y[i + 1] - e.y[i]) : null; void a; void b;
    if (!h0) return { x: h1![0], y: h1![1], k: 1 }; if (!h1) return { x: h0[0], y: h0[1], k: 1 };
    const m = norm(h0[0] + h1[0], h0[1] + h1[1]), c = m[0] * h1[0] + m[1] * h1[1]; return { x: m[0], y: m[1], k: Math.min(1.5, 1 / Math.max(c, .5)) }; };
  for (let i = 0; i < n; i++) {
    const q = tan(i); out.push({ x: e.x[i] - t.ox, y: e.y[i] - t.oy, o: e.o[i], s: e.s[i], tx: q.x, ty: q.y, k: q.k });
    if (i < n - 1) { const d = e.s[i + 1] - e.s[i], m = Math.ceil(d / step), h = norm(e.x[i + 1] - e.x[i], e.y[i + 1] - e.y[i]);
      for (let j = 1; j < m; j++) { const u = j / m; out.push({ x: e.x[i] + (e.x[i + 1] - e.x[i]) * u - t.ox, y: e.y[i] + (e.y[i + 1] - e.y[i]) * u - t.oy, o: e.o[i] + (e.o[i + 1] - e.o[i]) * u, s: e.s[i] + d * u, tx: h[0], ty: h[1], k: 1 }); } }
  }
  return out;
}
const norm = (x: number, y: number): [number, number] => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

/** Light of the street lamps on a road piece: 0 = lamps with darker road between, 1 = the even light of a motorway, 2 = no lamps, 3 = a tunnel. */
export const lampKind = (e: Edge) => e.flags & EF.TUNNEL ? 3 : e.cls > 8 || e.flags & EF.UNPAVED ? 2 : e.cls <= 1 ? 1 : 0;
/** What the lamp light of a piece fades to at each end, so the pieces that meet there agree: [a end, b end]. A dark lane counts only where it goes on as the same road, not where it meets a lit one from the side. */
export function lampEnds(t: Tile) {
  const at = new Map<number, number[]>(); for (const e of t.edges) for (const n of [e.a, e.b]) (at.get(n) ?? at.set(n, []).get(n)!).push(lampKind(e));
  const level = (n: number) => { const l = at.get(n)!; return Math.max(0, ...l.length > 2 ? l.filter(k => k !== 2) : l); };
  return (e: Edge): [number, number] => [level(e.a), level(e.b)];
}
/** Metres from a point to piece i of the middle of a road. */ const toLine = (e: Edge, i: number, X: number, Y: number) => { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], u = Math.max(0, Math.min(1, ((X - e.x[i - 1]) * dx + (Y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(e.x[i - 1] + dx * u - X, e.y[i - 1] + dy * u - Y); };
export function buildTile(t: Tile, detail: number, seen: Uint8ClampedArray | null = null, /** roads of the tiles beside this one, so that no wall here stands in their lanes */ beside: Edge[] = []): TileMeshes {
  const H = new HeightField(t);
  const road = new Builder({ aRoad: 4, aLane: 4, aMisc: 4, aHem: 2 }), wall = new Builder({ aWall: 3 }) /* kind, metres along the road, height over the road or offset from its middle */, decal = new Builder({ uv: 2 });
  const sigEdge = new Map<string, number>(); for (const s of t.signals) for (const a of s.ap) sigEdge.set(a.edge + '_' + a.dir, a.s);

  const edgeCells = new Map<number, Edge[]>(), /** west, east, south, north of a road and 3 m around */ boxes = new Map<Edge, [number, number, number, number]>();
  for (const e of [...t.edges, ...beside]) { const w = e.hw + 3; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < e.x.length; i++) { a = Math.min(a, e.x[i]); b = Math.max(b, e.x[i]); c = Math.min(c, e.y[i]); d = Math.max(d, e.y[i]); } boxes.set(e, [a - w, b + w, c - w, d + w]); }
  for (const e of [...t.edges, ...beside]) { const s = new Set<number>(); for (let i = 1; i < e.x.length; i++) for (let a = Math.floor((Math.min(e.x[i], e.x[i - 1]) - t.ox - e.hw) / 50); a <= Math.floor((Math.max(e.x[i], e.x[i - 1]) - t.ox + e.hw) / 50); a++) for (let b = Math.floor((Math.min(e.y[i], e.y[i - 1]) - t.oy - e.hw) / 50); b <= Math.floor((Math.max(e.y[i], e.y[i - 1]) - t.oy + e.hw) / 50); b++) s.add(a * 100 + b); for (const k of s) (edgeCells.get(k) ?? edgeCells.set(k, []).get(k)!).push(e); }

  const ends = lampEnds(t);
  /*
   * Where the own asphalt of a piece begins, for the road shader, as a negative number at an end without a junction of its own (trim 0).
   * A motorway piece that ends among streets: so far from the end it lies over them and takes their asphalt, its dark asphalt begins straight across the lane.
   * A street that meets the next piece of the same road at an angle: so far from the end the two lie over each other, a relaid surface begins after that.
   */
  const meet = new Map<number, Edge[]>(); for (const e of t.edges) for (const n of e.a === e.b ? [e.a] : [e.a, e.b]) { const l = meet.get(n); if (l) l.push(e); else meet.set(n, [e]); }
  const away = (e: Edge, end: number) => { const m = e.x.length - 1, i = end ? m : 0, j = end ? Math.max(0, m - 2) : Math.min(2, m), x = e.x[j] - e.x[i], y = e.y[j] - e.y[i], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const relaid = (e: Edge) => (e.id % 97) * .37 % 1 < .34; // as the shader reads it
  const begins = (e: Edge, end: number, trim: number) => { if (trim) return trim; const n = end ? e.b : e.a, d = away(e, end); let need = 0;
    for (const f of meet.get(n) ?? []) { if (f === e) continue; const q = away(f, f.a === n ? 0 : 1), s = Math.abs(d[0] * q[1] - d[1] * q[0]), co = d[0] * q[0] + d[1] * q[1];
      if (e.cls < 2) { if (f.cls >= 2) need = Math.max(need, s < .42 ? 1 : f.hw / s + 2); } else if (f.cls >= 2 && co < -.5 && s > .02 && relaid(e) && !relaid(f)) need = Math.max(need, e.hw * s / -co + .15); }
    return -Math.min(need, e.cls < 2 ? 40 : 3, e.len * .4); };
  const steps = (e: Edge, n: number) => e.cls >= 2 && !!meet.get(n)?.some(f => f !== e && !(f.flags & EF.UNPAVED) && Math.abs(f.hw - e.hw) > .3);
  const paved = (e: Edge, n: number) => !!meet.get(n)?.some(f => f !== e && !(f.flags & EF.UNPAVED));
  for (const e of t.edges) {
    const st = stations(e, t, 14), under = new Set<Station>(), W = e.hw, base = road.count, unp = e.flags & EF.UNPAVED ? 1 : 0;
    // Lower classes sit a hair lower so a main road covers a side road at the junction.
    const lift = roadLift(e);
    const tA = begins(e, 0, e.trimA), tB = begins(e, 1, e.trimB);
    const [la, lb] = ends(e), lit = lampKind(e) < 2 ? (e.id * 7 % 20) + 6 + 32 * la + 128 * lb + (e.cls <= 4 ? 512 : 0) : -1; /* place of the first lamp, the light at both ends, and 38 m from lamp to lamp instead of 42 as in pipeline/05_build_tiles.py */
    const zAt = (q: Station, lat: number) => { const c = terrainAt(t, q.x, q.y), w = Math.min(1, Math.abs(q.o) / .5), x = q.x + q.ty * lat, y = q.y - q.tx * lat; return (w >= 1 ? c : c * w + terrainAt(t, x, y) * (1 - w)) + q.o + lift; };
    const paint = paints(e) ? 1 : 0, flags = (e.flags & EF.ONEWAY ? 1 : 0) + (paint ? 2 : 0) + (unp ? 4 : 0) + (e.cls <= 1 ? 8 : 0) + (sigEdge.has(e.id + '_1') ? 16 : 0) + (sigEdge.has(e.id + '_-1') ? 32 : 0) + (e.flags & EF.TUNNEL ? 64 : 0) + (e.cls >= 8 ? 128 : 0) + besides(e, st) + /* a deck in the air: steel joints across it */ (e.flags & EF.BRIDGE && Math.min(...e.o) > 2 ? 1024 : 0) + /* a sand track that meets asphalt at its start, at its end: there the sand thins out */ (unp ? (paved(e, e.a) ? 2048 : 0) + (paved(e, e.b) ? 4096 : 0) : /* asphalt that begins where a street of another width ends: no sand along the kerb there, or it starts with a straight cut */ (steps(e, e.a) ? 2048 : 0) + (steps(e, e.b) ? 4096 : 0)), /* closes the seam to the next tube */ seam = Math.floor(flags / 256) % 2 ? .8 : 0;
    // Pieces of a motorway reach under each other at a joint, where their ends are not quite parallel.
    if (e.cls < 2 && st.length > 1) for (const [q, d] of [[st[0], -.4], [st[st.length - 1], .4]] as const) if (!(d < 0 ? e.trimA : e.trimB)) { const r = { ...q, x: q.x + q.tx * d, y: q.y + q.ty * d, s: q.s + d }; under.add(r); if (d < 0) st.unshift(r); else st.push(r); }
    // Where the road opens on the right it needs a seam in the middle, because the shader reads the width of each side.
    const open = !!e.grow && (e.grow[0] > 0 || e.grow[2] > 0), cols = open ? 4 : 2;
    const hem = new Map<Station, number[]>(), lanes = (e.lf + e.lb) * e.lw / 2; for (const q of st) hem.set(q, paint ? [clearOf(e, q, .12 - lanes), clearOf(e, q, lanes + grown(e, q.s) - .12)] : [3, 3]);
    for (const q of st) for (const [lat, H] of open ? [[-W, W], [0, W], [0, W + grown(e, q.s)], [W + grown(e, q.s), W + grown(e, q.s)]] : [[-W, W], [W + seam, W + seam]]) {
      const L = lat * q.k + Math.sign(lat) * .05; // The overlap closes hairlines between neighbours.
      road.v(q.x + q.ty * L, zAt(q, L) - (under.has(q) ? .008 : 0), -(q.y - q.tx * L), 0, 1, 0, { aRoad: [lat, q.s, e.len, H], aLane: [e.lf, e.lb, e.lw, flags], aMisc: [tA, tB, lit, e.id % 97], aHem: hem.get(q)! });
    }
    for (let i = 0; i < st.length - 1; i++) for (let c = 0; c < cols; c += 2) { const a = base + i * cols + c; road.quad(a, a + 1, a + cols + 1, a + cols); }
    if (e.o.some(v => Math.abs(v) > .3) || e.flags & EF.TUNNEL) structure(e, st, W, zAt);
    if (e.cls <= 7 && !unp) paintDecals(e);
  }
  for (const { e, rows } of slivers(t)) { const base = road.count, W = e.hw + 2, up = roadLift(e) + .003; /* plain asphalt: no edge and no paint near, far from both ends */
    for (const c of rows) for (const [x, y, l] of [[c.x0, c.y0, -.5], [c.x1, c.y1, .5]]) road.v(x, terrainAt(t, x, y) + up, -y, 0, 1, 0, { aRoad: [l, c.s, e.len, W], aLane: [e.lf, e.lb, e.lw, 1], aMisc: [0, 0, -1, e.id % 97], aHem: [3, 3] });
    for (let i = 0; i < rows.length - 1; i++) { const a = base + i * 2; road.quad(a, a + 1, a + 3, a + 2); } }

  /** Two pairs of lanes with one direction in the Trade Centre tunnel: one solid white line between them, as in picture 1834525721, instead of two yellow ones. 256: it lies right of this road, 512: left. */
  function besides(e: Edge, st: Station[]): number {
    if (!e.o.some(o => o < -2) || Math.hypot(e.x[0] + 1100, e.y[0] + 1700) > 600 || !(e.flags & EF.ONEWAY)) return 0; const q = st[st.length >> 1]; let r = 0;
    for (const side of [1, -1]) { const L = side * (e.hw + 1.2), x = q.x + q.ty * L + t.ox, y = q.y - q.tx * L + t.oy; for (const f of t.edges) if (f !== e && f.flags & EF.ONEWAY) for (let i = 1; i < f.x.length; i++) { const dx = f.x[i] - f.x[i - 1], dy = f.y[i] - f.y[i - 1], l = Math.hypot(dx, dy) || 1, u = ((x - f.x[i - 1]) * dx + (y - f.y[i - 1]) * dy) / l; if (u >= 0 && u <= l && (dx * q.tx + dy * q.ty) / l > .95 && Math.abs((x - f.x[i - 1]) * dy - (y - f.y[i - 1]) * dx) / l < f.hw && Math.abs(f.o[i] - q.o) < 1.5) r |= side > 0 ? 256 : 512; } }
    return r;
  }
  function structure(e: Edge, st: Station[], W: number, zAt: (q: Station, l: number) => number) {
    const tint = sandy(e) ? .2 : 0, Ws = (q: Station, side: number) => side > 0 ? W + grown(e, q.s) : W, tun = !!(e.flags & (EF.TUNNEL | EF.COVERED)), hR = 5.6, inside = Math.hypot(e.x[0] + 1100, e.y[0] + 1700) < 600 ? 2.3 : 2; // the tunnel at the Trade Centre has a painted wall
    /** A tunnel roof stays under the ground above it where 4.5 m of air remain. */ const roofAt = (z: number, x: number, y: number) => Math.max(z + 4.5, Math.min(z + hR, terrainAt(t, x, y) - .15));
    for (const side of [-1, 1]) {
      for (let i = 0; i < st.length - 1; i++) {
        const a = st[i], b = st[i + 1], up = Math.max(a.o, b.o), dn = Math.min(a.o, b.o);
        if (up < .3 && dn > -.3) continue;
        const L0 = side * (Ws(a, side) + .02) * a.k, L1 = side * (Ws(b, side) + .02) * b.k, x0 = a.x + a.ty * L0, y0 = a.y - a.tx * L0, x1 = b.x + b.ty * L1, y1 = b.y - b.tx * L1, z0 = zAt(a, L0), z1 = zAt(b, L1), g0 = terrainAt(t, x0, y0), g1 = terrainAt(t, x1, y1);
        const runs = pieces(e, x0, y0, x1, y1, a.ty * side, -a.tx * side, a.o, b.o); if (!runs.length) continue;
        const nx = a.ty * side, nz = a.tx * side, th = .35, k = (n: number) => [n, a.s];
        const face = (X0: number, Y0: number, X1: number, Y1: number, lo0: number, lo1: number, hi0: number, hi1: number, sx: number, kind: number) => {
          for (const [u0, u1, low, high] of runs) {
            const n = [nx * sx, 0, nz * sx], v = wall.count, m = (p: number, q: number, u: number) => p + (q - p) * u, top = (u: number) => Math.min(m(hi0, hi1, u), m(z0, z1, u) + high), foot = (u: number) => Math.max(m(lo0, lo1, u), m(z0, z1, u) + low); if (top((u0 + u1) / 2) - foot((u0 + u1) / 2) < .04) continue;
            for (const [u, z] of [[u0, foot(u0)], [u1, foot(u1)], [u1, top(u1)], [u0, top(u0)]]) wall.v(m(X0, X1, u), z, -m(Y0, Y1, u), n[0], n[1], n[2], { aWall: [kind > 3.5 ? kind + tint : kind, m(a.s, b.s, u), z - m(z0, z1, u)] });
            if (side * sx > 0) wall.quad(v, v + 1, v + 2, v + 3); else wall.quad(v + 1, v, v + 3, v + 2);
          }
        }, lid = (X0: number, Y0: number, X1: number, Y1: number, U0: number, V0: number, U1: number, V1: number, h0: number, h1: number) => { for (const [u0, u1, , high] of runs) { const m = (p: number, q: number, u: number) => p + (q - p) * u, top = (u: number) => Math.min(m(h0, h1, u), m(z0, z1, u) + high); cap(m(X0, X1, u0), m(Y0, Y1, u0), m(X0, X1, u1), m(Y0, Y1, u1), m(U0, U1, u0), m(V0, V1, u0), m(U0, U1, u1), m(V0, V1, u1), top(u0), top(u1), side, m(a.s, b.s, u0)); } };
        const ox0 = x0 + nx * th, oy0 = y0 - nz * th, ox1 = x1 + nx * th, oy1 = y1 - nz * th; void k;
        if (dn <= -.3 && (tun || up <= .3)) {
          const top0 = tun ? roofAt(z0, x0, y0) : g0 + .9, top1 = tun ? roofAt(z1, x1, y1) : g1 + .9;
          face(x0, y0, x1, y1, z0 - .1, z1 - .1, top0, top1, -1, tun ? inside : 1);
          if (!tun) { face(ox0, oy0, ox1, oy1, g0 - .3, g1 - .3, top0, top1, 1, 1); lid(x0, y0, x1, y1, ox0, oy0, ox1, oy1, top0, top1); }
        } else if (up >= .3) {
          const h = .95, ground = up < 4.2 && !(e.flags & EF.BRIDGE && e.lev > 0 && up > 3), lo0 = g0 - .4, lo1 = g1 - .4;
          // The wall towards the traffic is the precast barrier of src/render/roadside.ts. Here is its back, with ribs, and the edge of the deck.
          const out = (q: Station, d: number) => { const L = side * (Ws(q, side) + d) * q.k; return [q.x + q.ty * L, q.y - q.tx * L]; }, [ax, ay] = out(a, .66), [bx, by] = out(b, .66), [cx, cy] = out(a, .4), [dx, dy] = out(b, .4);
          face(ax, ay, bx, by, z0 - .05, z1 - .05, z0 + h, z1 + h, 1, ground ? 0 : 5); lid(cx, cy, dx, dy, ax, ay, bx, by, z0 + h, z1 + h); face(cx, cy, dx, dy, z0 + .2, z1 + .2, z0 + h, z1 + h, -1, 4); face(ax, ay, bx, by, ground ? lo0 : z0 - .4, ground ? lo1 : z1 - .4, z0 - .05, z1 - .05, 1, ground && e.cls > 1 && !(e.flags & EF.LINK) ? 1 : 4);
        }
      }
    }
    // The wall between two directions whose paved edges touch: up to the ceiling in a tunnel, as high as a barrier in a cutting.
    const near = new Set<Edge>(); for (const q of st) for (const f of edgeCells.get(Math.floor(q.x / 50) * 100 + Math.floor(q.y / 50)) ?? []) near.add(f);
    const mid = st.map(q => q.o > -.6 ? null : tubeWall(e, q.x + t.ox, q.y + t.oy, q.tx, q.ty, q.o, near));
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i], b = st[i + 1], la = mid[i], lb = mid[i + 1]; if (la === null || lb === null || Math.abs(la - lb) > 1.5) continue; const roofed = tun && Math.max(a.o, b.o) <= -2;
      const at = (q: Station, l: number) => [q.x + q.ty * l, q.y - q.tx * l], tops = [a, b].map(q => zAt(q, 0) + (roofed ? roofAt(zAt(q, 0), q.x, q.y) - zAt(q, 0) : .95));
      for (const sd of [-1, 1]) { const v = wall.count, [ax, ay] = at(a, la + sd * TUBE), [bx, by] = at(b, lb + sd * TUBE), za = zAt(a, 0), zb = zAt(b, 0), n = [a.ty * sd, 0, a.tx * sd]; for (const [x, y, z, s, h] of [[ax, ay, za - .1, a.s, -.1], [bx, by, zb - .1, b.s, -.1], [bx, by, tops[1], b.s, tops[1] - zb], [ax, ay, tops[0], a.s, tops[0] - za]]) wall.v(x, z, -y, n[0], n[1], n[2], { aWall: [roofed ? inside : 4, s, h] }); if (sd > 0) wall.quad(v, v + 1, v + 2, v + 3); else wall.quad(v + 1, v, v + 3, v + 2); }
      if (!roofed) { const [ax, ay] = at(a, la - TUBE), [bx, by] = at(b, lb - TUBE), [cx, cy] = at(a, la + TUBE), [dx, dy] = at(b, lb + TUBE); cap(ax, ay, bx, by, cx, cy, dx, dy, tops[0], tops[1], 1, a.s); }
    }
    // Deck underside and tunnel ceiling
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i], b = st[i + 1], deck = Math.min(a.o, b.o) > 3; if (!deck && !tun) continue;
      if (tun && !deck && Math.max(a.o, b.o) > -2) continue;
      if (deck) {
        // Box girder: thin edges, sides that curve in, a flat belly. All edges are shared, so the light runs over it without a seam.
        const cut = Math.min(2, W * .3), prof = (D: number) => [[W + .66, -.4], [W - cut * .35, -.40 - (D - .4) * .2], [W - cut * .8, -.4 - (D - .4) * .5], [W - cut, -D]], N = [[.12, -1], [.3, -.95], [.92, -.4], [.7, -.7]], round = (D: number) => { const P = prof(D); return [...P.map(([l, z], j) => [l, z, N[j][0], N[j][1]]), [W - cut, -D, 0, -1], ...[...P.map(([l, z], j) => [-l, z, -N[j][0], N[j][1]]), [-(W - cut), -D, 0, -1]].reverse()]; }, v = wall.count, n = 10;
        for (const q of [a, b]) for (const [k, [l, z, nl, nz]] of round(deckAt(q.o)).entries()) { const L = (l > 0 ? l + Ws(q, 1) - W : l) * q.k; wall.v(q.x + q.ty * L, zAt(q, 0) + z, -(q.y - q.tx * L), q.ty * nl, nz, q.tx * nl, { aWall: [4 + tint, q.s, /* row on the side of the girder, for the panels of a sand coloured bridge */ k < 4 ? k : k > 5 ? 9 - k : 0] }); }
        for (let j = 0; j + 1 < n; j++) { wall.quad(v + j, v + j + 1, v + n + j + 1, v + n + j); } continue;
      }
      // The ceiling in two halves, each with the distance from its wall, where the row of lamps hangs. It ends at a wall between two directions. Beside a tube with the same direction there is no wall and no row.
      for (const side of [-1, 1]) { const v = wall.count, end = [a, b].map(q => { const l = tubeWall(e, q.x + t.ox, q.y + t.oy, q.tx, q.ty, q.o, near, false); return l !== null && l * side > 0 ? Math.abs(l) : Ws(q, side) + .35; }) as [number, number], c = (Ws(a, side) + .8) * side, far = end[0] > Ws(a, side) && joins(e, a.x + a.ty * c, a.y - a.tx * c, a.o) ? 40 : 0; if (far) { end[0] += 1.4; end[1] += 1.4; } for (const [q, m] of [[a, 1], [a, 0], [b, 0], [b, 1]] as [Station, number][]) { const w = end[q === a ? 0 : 1], L = m * side * w * q.k, X = q.x + q.ty * L, Y = q.y - q.tx * L, z = zAt(q, 0); wall.v(X, roofAt(z, X, Y), -Y, 0, -1, 0, { aWall: [2, q.s, far + (m ? 0 : w)] }); } if (side < 0) wall.quad(v, v + 3, v + 2, v + 1); else wall.quad(v, v + 1, v + 2, v + 3); }
    }
  }
  function cap(x0: number, y0: number, x1: number, y1: number, a0: number, b0: number, a1: number, b1: number, z0: number, z1: number, side: number, s: number) {
    const v = wall.count, at = { aWall: [4, s, 0] }; wall.v(x0, z0, -y0, 0, 1, 0, at); wall.v(x1, z1, -y1, 0, 1, 0, at); wall.v(a1, z1, -b1, 0, 1, 0, at); wall.v(a0, z0, -b0, 0, 1, 0, at);
    if (side > 0) wall.quad(v, v + 3, v + 2, v + 1); else wall.quad(v, v + 1, v + 2, v + 3);
  }
  function hits(x: number, y: number, self: Edge, f: (e: Edge, o: number, off: number) => boolean): boolean {
    const X = x + t.ox, Y = y + t.oy;
    for (const e of edgeCells.get(Math.floor(x / 50) * 100 + Math.floor(y / 50)) ?? []) {
      if (e === self) continue;
      for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], u = Math.max(0, Math.min(1, ((X - e.x[i - 1]) * dx + (Y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1)));
        const d = Math.hypot(e.x[i - 1] + dx * u - X, e.y[i - 1] + dy * u - Y); if (d < e.hw && f(e, e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u, d)) return true; }
    }
    return false;
  }
  /** Metres from a point of the edge line to the lanes of the nearest other road at this level, below zero inside of them. There the line is not painted. Roads that go on from this one do not count at the joint. */
  function clearOf(self: Edge, q: Station, lat: number): number {
    const x = q.x + q.ty * lat, y = q.y - q.tx * lat, X = x + t.ox, Y = y + t.oy; let r = 3;
    for (const e of edgeCells.get(Math.floor(x / 50) * 100 + Math.floor(y / 50)) ?? []) {
      const B = boxes.get(e)!; if (e === self || X < B[0] || X > B[1] || Y < B[2] || Y > B[3] || !paints(e)) continue; const half = (e.lf + e.lb) * e.lw / 2;
      for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], l = Math.sqrt(dx * dx + dy * dy) || 1e-6; if (Math.abs((X - e.x[i - 1]) * dy - (Y - e.y[i - 1]) * dx) / l - half >= r) continue; const s = e.s[i - 1], u = ((X - e.x[i - 1]) * dx + (Y - e.y[i - 1]) * dy) / l; if (u >= -.01 && u <= l + .01 && s + u > 1 && s + u < e.len - 1 && Math.abs(e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u / l - q.o) < 1) r = Math.min(r, Math.abs((X - e.x[i - 1]) * dy - (Y - e.y[i - 1]) * dx) / l - half); }
    }
    return Math.max(-3, r);
  }
  /** The parts of a wall that keep every lane free, metre by metre: from and to along it, and how far it may reach below and above its own road. Nothing stands where another road joins at the same height. Under a road that crosses above, the wall ends below it. Over a road that crosses below, only the edge of the deck is left. */
  function pieces(self: Edge, x0: number, y0: number, x1: number, y1: number, nx: number, ny: number, o0: number, o1: number): [number, number, number, number][] {
    // Pieces of roads that can reach this wall at all. Most walls have none and stay whole.
    const lx = Math.min(x0, x1) + t.ox - 1, hx = Math.max(x0, x1) + t.ox + 1, ly = Math.min(y0, y1) + t.oy - 1, hy = Math.max(y0, y1) + t.oy + 1, seen = new Set<Edge>(), near: [Edge, number][] = [], own = (self.lf + self.lb) * self.lw / 2 - .1;
    for (let a = Math.floor((lx - t.ox) / 50); a <= Math.floor((hx - t.ox) / 50); a++) for (let b = Math.floor((ly - t.oy) / 50); b <= Math.floor((hy - t.oy) / 50); b++) for (const e of edgeCells.get(a * 100 + b) ?? []) { if (seen.has(e)) continue; seen.add(e); const w = e === self ? own : e.hw; for (let i = 1; i < e.x.length; i++) if (Math.min(e.x[i], e.x[i - 1]) - w < hx && Math.max(e.x[i], e.x[i - 1]) + w > lx && Math.min(e.y[i], e.y[i - 1]) - w < hy && Math.max(e.y[i], e.y[i - 1]) + w > ly) near.push([e, i]); }
    const others = near.filter(q => q[0] !== self), mine = near.filter(q => q[0] === self); if (!others.length && mine.length < 2) return [[0, 1, -99, 99]];
    const over = (x: number, y: number, f: (e: Edge, o: number, off: number) => boolean) => { for (const [e, i] of others) { const X = x + t.ox, Y = y + t.oy, dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], u = Math.max(0, Math.min(1, ((X - e.x[i - 1]) * dx + (Y - e.y[i - 1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(e.x[i - 1] + dx * u - X, e.y[i - 1] + dy * u - Y); if (d < e.hw && f(e, e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u, d)) return true; } return false; };
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), out: [number, number, number, number][] = [], dx = (x1 - x0) / n, dy = (y1 - y0) / n;
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u, o = o0 + (o1 - o0) * u; let low = -99, high = 99; if (over(x + nx * .8, y + ny * .8, (_, q) => Math.abs(q - o) < 1.5)) continue;
      /* The inside of a sharp bend can lie in the road's own lanes. */ if (mine.some(([e, k]) => toLine(e, k, x + t.ox, y + t.oy) < own)) continue;
      const open = [[.05, 0], [.66, 0], [.05, -.49], [.05, .49], [.66, .49]].some(([d, v]) => over(x + nx * d + dx * v, y + ny * d + dy * v, (f, q, off) => { if (off > (f.lf + f.lb) * f.lw / 2 + .55) return false; if (Math.abs(q - o) < 2.6) return true; if (q > o) high = Math.min(high, q - o - (self.flags & (EF.TUNNEL | EF.COVERED) ? .1 : .9)); else low = Math.max(low, -.4); return false; })); if (open || high < .1) continue;
      const l = out[out.length - 1]; if (l && Math.abs(l[1] - i / n) < 1e-6 && Math.abs(l[2] - low) < .01 && Math.abs(l[3] - high) < .25) l[1] = (i + 1) / n; else out.push([i / n, (i + 1) / n, low, high]);
    }
    return out;
  }
  function joins(self: Edge, x: number, y: number, o: number) { return hits(x, y, self, (_, q) => Math.abs(q - o) < 1.5); }

  function paintDecals(e: Edge) {
    const put = (dir: 1 | -1, s: number, lat: number, len: number, w: number, tile: number, flip = false) => {
      const at = (S: number, L: number) => { const q = dir === 1 ? S : e.len - S, l = dir === 1 ? L : -L; let i = 1; while (i < e.s.length - 1 && e.s[i] < q) i++; const d = e.s[i] - e.s[i - 1] || 1, u = (q - e.s[i - 1]) / d, dx = (e.x[i] - e.x[i - 1]) / d, dy = (e.y[i] - e.y[i - 1]) / d, x = e.x[i - 1] + dx * d * u + dy * l - t.ox, y = e.y[i - 1] + dy * d * u - dx * l - t.oy, o = e.o[i - 1] + (e.o[i] - e.o[i - 1]) * u, c = terrainAt(t, e.x[i - 1] + dx * d * u - t.ox, e.y[i - 1] + dy * d * u - t.oy), k = Math.min(1, Math.abs(o) / .5); return [x, c * k + terrainAt(t, x, y) * (1 - k) + o + .045, -y]; };
      const v = decal.count, u0 = (tile % 4) / 4, v0 = 1 - (Math.floor(tile / 4) + 1) / 4, m = .004;
      const c = [[s, lat - w / 2, 0, 0], [s, lat + w / 2, 1, 0], [s + len, lat + w / 2, 1, 1], [s + len, lat - w / 2, 0, 1]];
      for (const [S, L, a, b] of c) { const p = at(S, L); decal.v(p[0], p[1], p[2], 0, 1, 0, { uv: [u0 + m + (flip ? 1 - a : a) * (.25 - 2 * m), v0 + m + b * (.25 - 2 * m)] }); }
      decal.quad(v, v + 1, v + 2, v + 3);
    };
    for (const dir of [1, -1] as const) {
      const n = dir === 1 ? e.lf : e.lb; if (!n || (dir === -1 && e.flags & EF.ONEWAY)) continue;
      const sig = sigEdge.get(e.id + '_' + dir), trim = dir === 1 ? e.trimB : e.trimA, stop = t.stops.find(p => p.edge === e.id && p.dir === dir);
      let line = sig ?? (stop && trim ? e.len - trim : null); if (line !== null && line > e.len - trim && trim) line = e.len - trim;
      if (line !== null && line > 4 && e.cls <= 6) for (let i = 0; i < n; i++) put(dir, line - .5, laneCentre(e, dir, i), .45, e.lw - .15, 0);
      const arrows = dir === 1 ? e.turnF : e.turnB;
      if (arrows && arrows.length === n) arrows.forEach((l, i) => {
        const g = arrowTile(l); if (g < 0) return; const end = line ?? e.len - trim;
        for (let s = end - 14; s > 6 && s > end - 90; s -= 34) put(dir, s, laneCentre(e, dir, i), 5, 1.9, g & 15, !!(g & 16));
      });
    }
    for (const c of t.crossings) if (c.edge === e.id && c.kind !== 'unmarked' && e.cls <= 7) { const w = e.hw * 2 - .6, k = Math.max(1, Math.round(w / 4)); for (let i = 0; i < k; i++) if (c.s > 2.5 && c.s < e.len - 2.5) put(1, c.s - 1.7, -w / 2 + (i + .5) * w / k, 3.4, w / k, 1); }
  }

  const walk = new Builder({ aKind: 1 });
  const lanes = new LaneStrips(t, [...t.edges, ...beside], (x, y) => H.at(x, y) + KERB);
  const slab = (rings: Float32Array[], kind: number, lift: number, kerb: boolean) => {
    const { o, h } = flatten(rings), tri = earcut(o, h), b = walk.count;
    for (let i = 0; i < o.length; i += 2) walk.v(o[i], H.at(o[i], o[i + 1]) + lift, -o[i + 1], 0, 1, 0, { aKind: [kind] });
    for (let i = 0; i < tri.length; i += 3) { const [p, q, r] = [tri[i], tri[i + 1], tri[i + 2]], cr = (o[q * 2] - o[p * 2]) * (o[r * 2 + 1] - o[p * 2 + 1]) - (o[r * 2] - o[p * 2]) * (o[q * 2 + 1] - o[p * 2 + 1]), c = kerb ? lanes.cut([o[p * 2], o[p * 2 + 1], o[q * 2], o[q * 2 + 1], o[r * 2], o[r * 2 + 1]]) : null;
      if (c) { // a lane runs through: the slab ends beside it, with a kerb
        for (const w of c.left) { const f = walk.count; for (let k = 0; k < w.length; k += 2) walk.v(w[k], H.at(w[k], w[k + 1]) + lift, -w[k + 1], 0, 1, 0, { aKind: [kind] }); for (let k = 2; k < w.length / 2; k++) cr > 0 ? walk.i.push(f, f + k - 1, f + k) : walk.i.push(f, f + k, f + k - 1); }
        for (const [x0, y0, x1, y1] of c.kerbs) face(x0, y0, x1, y1, lift); continue; }
      if (cr > 0) walk.i.push(b + p, b + q, b + r); else walk.i.push(b + p, b + r, b + q); }
    if (kerb) for (let ri = 0; ri < rings.length; ri++) { const r = rings[ri], ccw = area2(r) > 0 === (ri === 0), open = t.strips?.get(r);
      for (let i = 0; i < r.length; i += 2) { if (open && !open[i / 2]) continue; let a = i, c = (i + 2) % r.length; if (!ccw) [a, c] = [c, a];
        const x0 = r[a], y0 = r[a + 1], x1 = r[c], y1 = r[c + 1]; for (const [u, w] of lanes.free(x0, y0, x1, y1)) face(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, x0 + (x1 - x0) * w, y0 + (y1 - y0) * w, lift); } }
  };
  /** A kerb stone: the painted face, a round edge that catches the light, and the painted top. The normals of the top lean outwards a little, so the shader knows which way the row runs. */
  const face = (x0: number, y0: number, x1: number, y1: number, lift: number, /** .2 always black and white, .4 always plain stone, 0 by district */ look = 0) => { const d = norm(x1 - x0, y1 - y0), z0 = H.at(x0, y0), z1 = H.at(x1, y1), up = lift + .012, nx = d[1], nz = d[0], at = { aKind: [3 + look] }, top = { aKind: [6 + look] };
    const row = (inn: number, z: number, o: number, u: number, a: { aKind: number[] }) => { const X = -d[1] * inn, Y = d[0] * inn; walk.v(x0 + X, z0 + z, -y0 - Y, nx * o, u, nz * o, a); walk.v(x1 + X, z1 + z, -y1 - Y, nx * o, u, nz * o, a); };
    const v = walk.count, quad = (k: number) => walk.quad(v + k, v + k + 1, v + k + 3, v + k + 2); if (detail < 1) { row(0, -.1, 1, 0, at); row(0, up, 1, 0, at); row(0, up, .2, .98, top); row(.17, up, .2, .98, top); quad(0); quad(4); return; }
    /* one sloping side whose normals turn from the face to the top looks round */ row(0, -.1, 1, 0, at); row(0, up - .011, 1, 0, at); row(0, up - .011, 1, 0, top); row(.018, up, .2, .98, top); /* the paving reaches to the face, 12 mm lower: a deeper edge let slivers of it look out */ row(.17, up, .2, .98, top); quad(0); quad(4); quad(6); };
  if (detail > 0) for (const e of t.edges) edges(e);
  /** The right edge of Sheikh Zayed Road where pictures show a kerb: the stones, red paving behind them, a low white wall or the high ribbed wall of the cutting. */
  function edges(e: Edge) {
    const part = stretch(e); if (!part) return; const st = stations(e, t, 14);
    for (let i = 0; i < st.length - 1; i++) {
      const a = st[i], b = st[i + 1], g = edging(part.dir, kmOf(e, part, (a.s + b.s) / 2)); if (!g || g.kind !== 'kerb' || Math.max(Math.abs(a.o), Math.abs(b.o)) > .3) continue;
      const at = (q: Station, d: number) => { const L = (e.hw + grown(e, q.s) + d) * q.k; return [q.x + q.ty * L, q.y - q.tx * L]; }, [x0, y0] = at(a, .02), [x1, y1] = at(b, .02), m = (p: number, q: number, u: number) => p + (q - p) * u;
      for (let [u0, u1] of pieces(e, x0, y0, x1, y1, a.ty, -a.tx, a.o, b.o)) {
        // The row runs against the traffic, so that its face looks at the lanes.
        face(m(x1, x0, 1 - u1), m(y1, y0, 1 - u1), m(x1, x0, 1 - u0), m(y1, y0, 1 - u0), KERB, g.paint ? .2 : .4);
        const flat = (d0: number, d1: number, kind: number, z: number) => { const v = walk.count; for (const [u, d] of [[u0, d0], [u1, d0], [u1, d1], [u0, d1]]) { const [ax, ay] = at(a, d), [bx, by] = at(b, d), x = m(ax, bx, u), y = m(ay, by, u); walk.v(x, H.at(x, y) + z, -y, 0, 1, 0, { aKind: [kind] }); } walk.quad(v + 3, v + 2, v + 1, v); };
        const up = (d: number, hi: (km: number) => number, kind: number, sx: 1 | -1) => { const v = wall.count, q = [u0, u1].map(u => { const [ax, ay] = at(a, d), [bx, by] = at(b, d), s = m(a.s, b.s, u); return { x: m(ax, bx, u), y: m(ay, by, u), s, h: hi(kmOf(e, part, s)) }; }); for (const [p, top] of [[q[0], 0], [q[1], 0], [q[1], 1], [q[0], 1]] as const) wall.v(p.x, H.at(p.x, p.y) + (top ? p.h : -.3), -p.y, a.ty * sx, 0, a.tx * sx, { aWall: [kind, p.s, top ? p.h : 0] }); if (sx > 0) wall.quad(v, v + 1, v + 2, v + 3); else wall.quad(v + 1, v, v + 3, v + 2); };
        const lid = (d0: number, d1: number, hi: (km: number) => number, kind: number) => { const v = wall.count; for (const [u, d] of [[u0, d0], [u1, d0], [u1, d1], [u0, d1]]) { const [ax, ay] = at(a, d), [bx, by] = at(b, d), x = m(ax, bx, u), y = m(ay, by, u), s = m(a.s, b.s, u); wall.v(x, H.at(x, y) + hi(kmOf(e, part, s)), -y, 0, 1, 0, { aWall: [kind, s, 0] }); } wall.quad(v + 3, v + 2, v + 1, v); };
        const tall = (km: number) => highAt(g, km), low = () => .95, km = kmOf(e, part, (a.s + b.s) / 2), high = highAt(g, km) > .5; if (g.brick) flat(.15, .15 + g.brick, .3, KERB + .01);
        /* the wall stands further out than the kerb: it ends where a ramp has its lane there */ const off = high ? BACK : g.wall; if (!off) continue; const [k0, k1] = [u0, u1], [c0, d0] = at(a, off - .2), [c1, d1] = at(b, off - .2);
        for (const [w0, w1] of pieces(e, c0, d0, c1, d1, a.ty, -a.tx, a.o, b.o)) { u0 = Math.max(k0, w0); u1 = Math.min(k1, w1); if (u1 - u0 < .01) continue;
        if (high) { up(BACK, tall, 5.2, -1); up(BACK + .4, tall, 5.2, 1); lid(BACK - .06, BACK + .46, tall, 4.2); } else if (g.wall) { up(g.wall, low, 4, -1); up(g.wall + .3, low, 4, 1); lid(g.wall, g.wall + .3, low, 4); }
        }
      }
    }
  }
  for (const f of t.fillets) slab(f, 2, .012, false);
  /** Paving laid on the ground of one outline, in cells that follow the terrain. */
  const stone = (r: Float32Array) => {
    const cs = 1000 / (t.hn - 1), S = cs / Math.max(1, Math.round(cs / 6)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
    const cut = (p: number[], k: 0 | 1, at: number, s: 1 | -1) => { const o: number[] = []; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const a = (p[j + k] - at) * s, b = (p[i + k] - at) * s; if (a >= 0 !== b >= 0) { const u = a / (a - b); o.push(p[j] + (p[i] - p[j]) * u, p[j + 1] + (p[i + 1] - p[j + 1]) * u); } if (b >= 0) o.push(p[i], p[i + 1]); } return o; };
    for (let j = Math.floor(y0 / S); j * S < y1; j++) { const row = cut(cut([...r], 1, j * S, 1), 1, (j + 1) * S, -1); if (row.length < 6) continue; for (let i = Math.floor(x0 / S); i * S < x1; i++) {
      const p = cut(cut(row, 0, i * S, 1), 0, (i + 1) * S, -1); if (p.length < 6) continue; const tri = earcut(p), b = walk.count; for (let k = 0; k < p.length; k += 2) walk.v(p[k], terrainAt(t, p[k], p[k + 1]) - GROUND_DROP + .03, -p[k + 1], 0, 1, 0, { aKind: [5] });
      for (let k = 0; k < tri.length; k += 3) { const [a, c, d] = [tri[k], tri[k + 1], tri[k + 2]], cr = (p[c * 2] - p[a * 2]) * (p[d * 2 + 1] - p[a * 2 + 1]) - (p[d * 2] - p[a * 2]) * (p[c * 2 + 1] - p[a * 2 + 1]); if (cr > 0) walk.i.push(b + a, b + c, b + d); else walk.i.push(b + a, b + d, b + c); } } }
  };
  for (const s of t.sidewalks) slab(s, 0, KERB, true);
  // Ribbed yellow slabs in the pavement where a marked crossing begins. Only where the map has pavement at all four corners.
  const boxed = detail > 0 && t.crossings.length ? t.sidewalks.map(r => { const q = r[0]; let l = 1e9, h = -1e9, b = 1e9, u = -1e9; for (let k = 0; k < q.length; k += 2) { l = Math.min(l, q[k]); h = Math.max(h, q[k]); b = Math.min(b, q[k + 1]); u = Math.max(u, q[k + 1]); } return { r, l, h, b, u }; }) : [];
  if (detail > 0) for (const c of t.crossings) { const e = t.edges.find(q => q.id === c.edge); if (!e || c.kind === 'unmarked' || e.cls > 7 || c.s < 2.5 || c.s > e.len - 2.5) continue; let i = 1; while (i < e.s.length - 1 && e.s[i] < c.s) i++; const l = e.s[i] - e.s[i - 1] || 1, dx = (e.x[i] - e.x[i - 1]) / l, dy = (e.y[i] - e.y[i - 1]) / l, X = e.x[i - 1] + dx * (c.s - e.s[i - 1]) - t.ox, Y = e.y[i - 1] + dy * (c.s - e.s[i - 1]) - t.oy; if (Math.abs(e.o[i]) > .3) continue; const R = e.hw + 6, close = boxed.filter(q => q.l < X + R && q.h > X - R && q.b < Y + R && q.u > Y - R).map(q => q.r); if (!close.length) continue;
    for (const side of [1, -1]) for (let off = e.hw + .1; off < e.hw + 3; off += .15) { const P = [[off, -1.6], [off + .64, -1.6], [off + .64, 1.6], [off, 1.6]].map(([a, b]) => [X + dy * a * side + dx * b, Y - dx * a * side + dy * b]), on = close.some(r => P.every(([x, y]) => inPoly(r[0], x, y) && !r.slice(1).some(h => inPoly(h, x, y)))); if (!on) continue; const v = walk.count; for (const [x, y] of P) walk.v(x, H.at(x, y) + KERB + .016, -y, dx, 1, -dy, { aKind: [7] }); side > 0 ? walk.quad(v, v + 1, v + 2, v + 3) : walk.quad(v + 1, v, v + 3, v + 2); break; } }
  if (detail > 0) for (const g of t.ground) if (g.k === 3 && STONE.some(([, x, y]) => x > t.ox && y > t.oy && x < t.ox + 1000 && y < t.oy + 1000 && inPoly(g.rings[0], x - t.ox, y - t.oy))) stone(g.rings[0]);
  /* the walk along a quay: a coping of stone at the water, then slabs */
  for (const { p } of walks(t)) for (let i = 1; i < p.length; i++) for (const [o0, o1, k] of [[-.06, .55, 8.8], [.55, 9, 8]]) { const v = walk.count; for (const [q, o] of [[p[i - 1], o0], [p[i], o0], [p[i], o1], [p[i - 1], o1]] as const) { const d = Math.min(o, q[4]), x = q[0] + q[2] * d, y = q[1] + q[3] * d; walk.v(x, terrainAt(t, x, y) - GROUND_DROP + .045, -y, 0, 1, 0, { aKind: [k] }); }
    const a = p[i - 1], b = p[i]; (b[0] - a[0]) * a[3] - (b[1] - a[1]) * a[2] > 0 ? walk.quad(v, v + 1, v + 2, v + 3) : walk.quad(v + 1, v, v + 3, v + 2); }
  for (const m of t.medians) slab(m, 1, KERB, true);

  // Terrain
  const ground = new Builder(t.fine ? { uv: 2, aOpen: 1, aDune: 3 } : { uv: 2, aOpen: 1 }, true), open = openLand(t), n = t.hn - 1, cs = 1000 / n, G = (x: number, y: number) => terrainAt(t, x, y) - GROUND_DROP;
  if (t.fine) sandGround(t, t.fine, ground, open); else for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = i * cs, y = j * cs, nx = terrainAt(t, x - cs, y) - terrainAt(t, x + cs, y), ny = terrainAt(t, x, y - cs) - terrainAt(t, x, y + cs), l = Math.hypot(nx, ny, 2 * cs); ground.v(x, G(x, y), -y, nx / l, 2 * cs / l, -ny / l, { uv: [i / n, j / n], aOpen: [open(x, y)] }); }
  if (!t.fine) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (t.skip?.[j * n + i]) continue; const a = j * (n + 1) + i, b = a + 1, c = a + n + 2, d = a + n + 1; ground.i.push(a, b, c, a, c, d); }
  for (const p of t.patch) { const { o, h } = flatten(p), tri = earcut(o, h), b = ground.count; for (let i = 0; i < o.length; i += 2) ground.v(o[i], G(o[i], o[i + 1]), -o[i + 1], 0, 1, 0, { uv: [o[i] / 1000, o[i + 1] / 1000], aOpen: [open(o[i], o[i + 1])], aDune: FLAT }); const s = area2(p[0]) > 0; for (let i = 0; i < tri.length; i += 3) s ? ground.i.push(b + tri[i], b + tri[i + 1], b + tri[i + 2]) : ground.i.push(b + tri[i], b + tri[i + 2], b + tri[i + 1]); }
  fixWinding(ground);

  const water = new Builder({ aW: 1 }, true);
  for (const w of t.water) {
    const { o, h } = flatten(w.rings), tri = earcut(o, h), b = water.count; for (let i = 0; i < o.length; i += 2) water.v(o[i], w.z, -o[i + 1], 0, 1, 0, { aW: [0] }); for (const i of tri) water.i.push(b + i);
    for (let ri = 0; ri < w.rings.length; ri++) { const r = w.rings[ri]; for (let i = 0; i < r.length; i += 2) { const c = (i + 2) % r.length, x0 = r[i], y0 = r[i + 1], x1 = r[c], y1 = r[c + 1];
      if ((x0 < .2 && x1 < .2) || (y0 < .2 && y1 < .2) || (x0 > 999.8 && x1 > 999.8) || (y0 > 999.8 && y1 > 999.8)) continue;
      const d = norm(x1 - x0, y1 - y0), v = wall.count, at = { aWall: [3, w.z, 0] }; wall.v(x0, w.z - .6, -y0, -d[1], 0, -d[0], at); wall.v(x1, w.z - .6, -y1, -d[1], 0, -d[0], at); wall.v(x1, G(x1, y1), -y1, -d[1], 0, -d[0], at); wall.v(x0, G(x0, y0), -y0, -d[1], 0, -d[0], at); wall.i.push(v, v + 1, v + 2, v, v + 2, v + 3, v, v + 2, v + 1, v, v + 3, v + 2); } }
  }
  fixWinding(water);

  // Buildings, split in four for culling
  const B = [0, 1, 2, 3].map(() => new Builder({ aFace: 4, aB: 4, aRoof: 3 })), out = new BalconyList(t), kit = new Dresser(t, beside), boards = new BoardPlan(t, kit, detail > 0 ? 48 : 28);
  /** Mean measured colour over the footprint. Zero means not measured, the shader then picks a common roof colour. */
  const roofOf = (r: Float32Array): number[] => {
    if (!seen) return [0, 0, 0]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
    const c = [0, 0, 0]; let n = 0; const add = (x: number, y: number) => { const u = Math.max(0, Math.min(127, Math.round(x * .127))), v = Math.max(0, Math.min(127, Math.round((1000 - y) * .127))), k = (v * 128 + u) * 4; for (let d = 0; d < 3; d++) c[d] += LIN[seen[k + d]]; n++; };
    for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) { const x = x0 + (x1 - x0) * i / 6, y = y0 + (y1 - y0) * j / 6; if (inPoly(r, x, y)) add(x, y); } if (!n) add((x0 + x1) / 2, (y0 + y1) / 2); return c.map(v => Math.max(.02, v / n));
  };
  /** Top and back of the parapet along one wall, with a mitre at both corners. The normals lean over the outer edge, so the edge catches the light like a bevel. */
  const coping = (b: Builder, r: Float32Array, a: number, c: number, ccw: boolean, nx: number, nz: number, l: number, zt: number, z1: number, hgt: number, kind: number, seed: number, inferred: number, aRoof: number[]) => {
    const n = r.length, W = .26, at = { aFace: [0, 0, l, hgt], aB: [kind, seed / 65536, inferred, 2], aRoof }, end = (i: number, step: number): [number, number] => { // inner corner: the point W inside of both walls
      const q = (i + step * (ccw ? 2 : n - 2) + n) % n, dx = r[q] - r[i], dy = r[q + 1] - r[i + 1], k = Math.hypot(dx, dy) || 1, mx = step > 0 ? dy / k : -dy / k, my = step > 0 ? -dx / k : dx / k, ox = nx, oy = -nz, d = 1 + mx * ox + my * oy, f = W / Math.max(.35, d); return [r[i] - (mx + ox) * f, r[i + 1] - (my + oy) * f]; };
    const p = end(a, -1), q = end(c, 1), v = b.count, row = (P: ArrayLike<number>, i: number, Q: ArrayLike<number>, j: number, z: number, o: number, up: number) => { const f = 1 / Math.hypot(o, up); b.v(P[i], z, -P[i + 1], nx * o * f, up * f, nz * o * f, at); b.v(Q[j], z, -Q[j + 1], nx * o * f, up * f, nz * o * f, at); };
    row(r, a, r, c, zt, .8, 1); row(p, 0, q, 0, zt + .03, -.25, 1); row(p, 0, q, 0, zt - .04, -1, .2); row(p, 0, q, 0, z1, -1, 0); b.quad(v, v + 1, v + 3, v + 2); b.quad(v + 4, v + 5, v + 7, v + 6);
  };
  /** Height of the wall above the roof. Mosques, warehouses, sheds and small huts have none. bare: something stands on this roof. */
  const parapet = (r: Float32Array, kind: number, hgt: number, bare: boolean) => { if (detail < 1 || bare || hgt < 3 || kind === 3 || kind === 5 || kind === 10) return 0; const a = Math.abs(area2(r)) / 2; return a < 45 ? 0 : hgt > 60 ? 1.5 : .95; };
  const extrude = (b: Builder, rings: Float32Array[], z0: number, z1: number, kind: number, seed: number, roof: number, rh: number, inferred: number, bare = false, gate?: Gate, under = false, /** one step of a tower that gets narrower: from where it starts, and the height of the whole */ step?: { from: number; H: number }) => {
    const hgt = step?.H ?? z1 - z0, foot = step?.from ?? z0 - (under ? 0 : 1), para = roof && rh > .2 ? 0 : parapet(rings[0], kind, hgt, bare), zt = z1 + para, aRoof = roofOf(rings[0]), real = boards.F && !under && !bare && inferred % 4 < 2 && !(step && step.from > z0) && hgt >= LOWEST && !NO_SHOPS.has(kind), bal = detail > 0 ? balconies(kind, seed / 65536, hgt, inferred % 4 < 2, Math.floor(inferred / 64) - 1) : null;
    let front: Wall[] = [], style: Look | null = null;
    kit.gate = under ? undefined : gate; kit.lid = z0 + (gate?.hi ?? 0); if (detail > 0 && !under && !(roof && rh > .2) && hgt > 2.6) { style = look(kind, seed / 65536, hgt, inferred % 4 < 2, inferred % 32 > 15, Math.floor(inferred / 64) - 1); front = wallsOf(rings[0], area2(rings[0]) > 0); for (const w of front) w.tight = out.tight(w.x0, w.y0, w.dx, w.dy, w.L); if (real) for (const w of front) w.hold = boards.hold(style, w, boards.on(w.x0, w.y0, w.x0 + w.dx * w.L, w.y0 + w.dy * w.L, w.L, gate)); if (!step && !gate && inferred % 4 < 2) kit.jut(style, front, z0, zt); kit.house(style, front, z0, zt, para, Math.abs(area2(rings[0])) / 2, foot); kit.gate = undefined; }
    for (let ri = 0; ri < rings.length; ri++) {
      const r = rings[ri], ccw = area2(r) > 0 === (ri === 0); let u = 0;
      for (let i = 0; i < r.length; i += 2) {
        let a = i, c = (i + 2) % r.length; if (!ccw) [a, c] = [r.length - 2 - i, (2 * r.length - 4 - i) % r.length];
        const x0 = r[a], y0 = r[a + 1], x1 = r[c], y1 = r[c + 1], l = Math.hypot(x1 - x0, y1 - y0); if (l < .05) continue;
        const nx = (y1 - y0) / l, nz = (x1 - x0) / l, v = b.count;
        // 4 and 8 mark a sharp outer corner at the start and at the end of the wall. The shader gives it a bevel.
        const turn = (i: number, q: number, s: number) => { const dx = (r[q] - r[i]) * s, dy = (r[q + 1] - r[i + 1]) * s, k = Math.hypot(dx, dy) || 1; return (dy / k * nx + dx / k * nz) < .9 && (dx * nx - dy * nz) * s < 0; }, N = r.length, w = ccw ? 2 : N - 2, mark = detail > 0 ? inferred + (turn(a, (a + N - w) % N, -1) ? 4 : 0) + (turn(c, (c + w) % N, 1) ? 8 : 0) : inferred;
        const V = (x: number, y: number, z: number, U: number) => b.v(x, z, -y, nx, 0, nz, { aFace: [U, z - z0, l, hgt], aB: [kind, seed / 65536, mark, 0], aRoof });
        const cut = !!gate && holes(b, gate, x0, y0, x1, y1, l, foot, zt, z1, V), shop = real && !ri ? boards.on(x0, y0, x1, y1, l, gate) : [], here = shop.length ? front.find(w => Math.abs(w.x0 - x0) + Math.abs(w.y0 - y0) < .1) ?? { x0, y0, dx: nz, dy: nx, L: l, ta: 0, tb: 0, ca: false, cb: false } : null; if (here) boards.wall(style, here, shop, z0, z1, here === front.reduce((a, w) => w.L > a.L ? w : a, front[0] ?? here)); if (!cut && shop.some(s => !s.f.type)) shopFronts(shop, l, hgt > 8 && hgt < 70 && l > 7 && shopKind(kind), (u, z, w) => b.v(x0 + (x1 - x0) * u / l, z, -y0 - (y1 - y0) * u / l, nx, 0, nz, { aFace: [u, z - z0, l, hgt], aB: [kind, seed / 65536, mark, w], aRoof }), (v: number) => b.quad(v, v + 1, v + 2, v + 3), foot, z0 + SHOP_TOP, zt); else if (!cut) { V(x0, y0, foot, 0); V(x1, y1, foot, l); V(x1, y1, zt, l); V(x0, y0, zt, 0); b.quad(v, v + 1, v + 2, v + 3); } if (para && l > .5 && !(cut && gate!.cut)) coping(b, r, a, c, ccw, nx, nz, l, zt, z1, hgt, kind, seed, inferred, aRoof); u += l; if (bal && !cut && !(step && step.from > z0)) out.wall(bal, x0, y0, x1, y1, l, z0, z1 - z0, inferred % 4 < 2, ri ? undefined : front.find(w => w.juts && Math.abs(w.x0 - x0) + Math.abs(w.y0 - y0) < .1)?.juts, !!here && !!style && boards.hold(style, here, shop) > 0);
      }
    }
    // Pieces of the upper storeys that stand forward: front and both cheeks with the windows of the wall behind them.
    for (const w of front) for (const j of w.juts ?? []) {
      const nx = w.dy, ny = -w.dx, top = j.top + .02, at = (u: number, o: number): [number, number] => [w.x0 + w.dx * u + nx * o, w.y0 + w.dy * u + ny * o], face = (a: [number, number], c: [number, number], U0: number, U1: number, L: number) => { const k = Math.hypot(c[0] - a[0], c[1] - a[1]), mx = (c[1] - a[1]) / k, my = -(c[0] - a[0]) / k, v = b.count, V = (p: [number, number], z: number, U: number) => b.v(p[0], z, -p[1], mx, 0, -my, { aFace: [U, z - z0, L, hgt], aB: [kind, seed / 65536, inferred + 32, 0], aRoof }); V(a, j.z, U0); V(c, j.z, U1); V(c, top, U1); V(a, top, U0); b.quad(v, v + 1, v + 2, v + 3); };
      face(at(j.a, j.d), at(j.b, j.d), j.a, j.b, w.L); face(at(j.a, 0), at(j.a, j.d), 0, j.d, j.d); face(at(j.b, j.d), at(j.b, 0), 0, j.d, j.d);
    }
    const along = new Map<number, Wall>(); if (gate && !under) lining(rings, gate, z0, gate.cut ? (x, y, z, nx, ny, s, l) => b.v(x, z, -y, nx, 0, -ny, { aFace: [s, z - z0, l, hgt], aB: [kind, seed / 65536, inferred, 0], aRoof }) : null, b, z1, style ? (k, L, x0, y0, x1, y1, u0, u1) => bent(along, k, L, x0, y0, x1, y1, u0, u1) : undefined); if (style && along.size) kit.house(style, [...along.values()], z0, z1, 0, 0, foot); if (under) lidOf(rings, z0, 1.9);
    const o0 = rings[0];
    if (roof && rh > .2) {
      let cx = 0, cy = 0; for (let i = 0; i < o0.length; i += 2) { cx += o0[i]; cy += o0[i + 1]; } cx /= o0.length / 2; cy /= o0.length / 2;
      const lv = roof === 2 ? [[1, 0], [.92, .38], [.71, .71], [.38, .92], [0, 1]] : [[1, 0], [0, 1]], cc = area2(o0) > 0, m = o0.length / 2;
      for (let k = 0; k < lv.length - 1; k++) for (let i = 0; i < m; i++) { const j = (i + 1) % m, v = b.count, P = (q: number, w: number[]) => { const x = cx + (o0[q * 2] - cx) * w[0], y = cy + (o0[q * 2 + 1] - cy) * w[0], d = norm(o0[q * 2] - cx, o0[q * 2 + 1] - cy); return b.v(x, z1 + rh * w[1], -y, d[0] * w[0], .3 + w[1], -d[1] * w[0], { aFace: [0, 0, 0, hgt], aB: [kind, seed / 65536, inferred, 1], aRoof }); }; P(i, lv[k]); P(j, lv[k]); P(j, lv[k + 1]); P(i, lv[k + 1]); cc ? b.quad(v, v + 1, v + 2, v + 3) : b.quad(v + 1, v, v + 3, v + 2); }
      return;
    }
    const { o, h } = flatten(rings), tri = earcut(o, h), v = b.count, cc = area2(o0) > 0;
    if (gate?.cut) { // the roof ends beside the road, like the walls
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < o0.length; i += 2) { x0 = Math.min(x0, o0[i]); x1 = Math.max(x1, o0[i]); y0 = Math.min(y0, o0[i + 1]); y1 = Math.max(y1, o0[i + 1]); } const cut = strips(gate, t, x0, y0, x1, y1);
      for (let i = 0; i < tri.length; i += 3) for (const p of roofLeft([0, 1, 2].flatMap(k => [o[tri[i + k] * 2], o[tri[i + k] * 2 + 1]]), cut)) { const f = b.count, up = area2(Float32Array.from(p)) > 0; for (let k = 0; k < p.length; k += 2) b.v(p[k], z1, -p[k + 1], 0, 1, 0, { aFace: [p[k], p[k + 1], 0, hgt], aB: [kind, seed / 65536, inferred, 1], aRoof }); for (let k = 2; k < p.length / 2; k++) up ? b.i.push(f, f + k - 1, f + k) : b.i.push(f, f + k, f + k - 1); }
      return;
    }
    for (let i = 0; i < o.length; i += 2) b.v(o[i], z1, -o[i + 1], 0, 1, 0, { aFace: [o[i], o[i + 1], 0, hgt], aB: [kind, seed / 65536, inferred, 1], aRoof });
    void cc; for (let i = 0; i < tri.length; i += 3) { const [p, q, r] = [tri[i], tri[i + 1], tri[i + 2]], cr = (o[q * 2] - o[p * 2]) * (o[r * 2 + 1] - o[p * 2 + 1]) - (o[r * 2] - o[p * 2]) * (o[q * 2 + 1] - o[p * 2 + 1]); cr > 0 ? b.i.push(v + p, v + q, v + r) : b.i.push(v + p, v + r, v + q); }
  };
  /** The underside of a roof or of the storey over a passage, seen from below. */
  const lidOf = (rings: Float32Array[], z: number, a: number) => { const { o, h } = flatten(rings), tri = earcut(o, h), v = wall.count; for (let i = 0; i < o.length; i += 2) wall.v(o[i], z, -o[i + 1], 0, -1, 0, { aWall: [4, o[i], a] }); for (let i = 0; i < tri.length; i += 3) { const [p, q, r] = [tri[i], tri[i + 1], tri[i + 2]], cr = (o[q * 2] - o[p * 2]) * (o[r * 2 + 1] - o[p * 2 + 1]) - (o[r * 2] - o[p * 2]) * (o[q * 2 + 1] - o[p * 2 + 1]); cr > 0 ? wall.i.push(v + p, v + r, v + q) : wall.i.push(v + p, v + q, v + r); } };
  /** One wall of a house with openings where roads go through. False when no road meets this wall. */
  const holes = (b: Builder, g: Gate, x0: number, y0: number, x1: number, y1: number, l: number, lo: number, hi: number, roof: number, V: (x: number, y: number, z: number, U: number) => void): boolean => {
    const free = (u: number) => opened({ gate: g }, t.ox + x0 + (x1 - x0) * u, t.oy + y0 + (y1 - y0) * u), n = Math.max(2, Math.ceil(l / .5)), cut: number[] = [0]; let was = free(0), any = was;
    for (let k = 1; k <= n; k++) if (free(k / n) !== was) { let a = (k - 1) / n, c = k / n; for (let q = 0; q < 6; q++) { const m = (a + c) / 2; if (free(m) === was) a = m; else c = m; } cut.push((a + c) / 2); was = !was; any = true; } if (!any) return false; cut.push(1);
    let o = free(0); const top = g.cut ? 1e9 : lo + 1 + g.hi; if (g.cut) hi = roof; for (let k = 1; k < cut.length; k++, o = !o) { const z = o ? top : lo; if (z > hi - .02 || cut[k] - cut[k - 1] < 1e-5) continue; const v = b.count, P = (u: number, zz: number) => V(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, zz, l * u); P(cut[k - 1], z); P(cut[k], z); P(cut[k], hi); P(cut[k - 1], hi); b.quad(v, v + 1, v + 2, v + 3); } return true;
  };
  /** The walls on both sides of a passage and the ceiling over it. */
  const lining = (rings: Float32Array[], g: Gate, z0: number, face: ((x: number, y: number, z: number, nx: number, ny: number, s: number, l: number) => void) | null, b: Builder, z1: number, /** hears of each piece of wall beside a road: from, to, metres along the wall at both ends */ heard?: (key: number, L: number, x0: number, y0: number, x1: number, y1: number, u0: number, u1: number) => void) => {
    if (!g.cut) lidOf(rings, z0 + g.hi, 1.9);
    for (const [X, Y, R] of g.turns) { // room for the front of a car beside a sharp turn: a round wall
      const at = (k: number) => [X - t.ox + Math.cos(k * Math.PI / 12) * (R + .02), Y - t.oy + Math.sin(k * Math.PI / 12) * (R + .02)]; const stands = (k: number) => { const m = at(k + .5); return inRings(rings, m[0], m[1]) && !roadAt(g.roads, m[0] + t.ox, m[1] + t.oy, g.pad, undefined, g.shut) && !g.turns.some(q => q[0] !== X && Math.hypot(m[0] + t.ox - q[0], m[1] + t.oy - q[1]) < q[2]); }, on = Array.from({ length: 24 }, (_, k) => stands(k)), first = Math.max(0, on.indexOf(false));
      /* one run of the round wall is one wall for the windows on it: here k goes backwards along it */ for (let q = 0, n = 0; q < 24; q++) { const k = (first - q + 24) % 24; if (!on[k]) { n = 0; continue; } let run = n + 1; while (run < 24 && on[(k - run + n + 24) % 24]) run++;
        const a = at(k + 1), c = at(k), B = face ? b : wall, v = B.count, nx = -Math.cos((k + .5) * Math.PI / 12), ny = -Math.sin((k + .5) * Math.PI / 12), L = R * Math.PI / 12, up = face ? z1 : z0 + g.hi; for (const [p, z, s] of [[a, z0 - 1, 0], [c, z0 - 1, L], [c, up, L], [a, up, 0]] as const) if (face) face(p[0], p[1], z, nx, ny, n * L + s, run * L); else wall.v(p[0], z, -p[1], nx, 0, -ny, { aWall: [1, s + k * L, z - z0] }); B.i.push(v, v + 1, v + 2, v, v + 2, v + 3); if (face) heard?.(-1 - 32 * g.turns.findIndex(q => q[0] === X && q[1] === Y) - (k + n) % 24, run * L, a[0], a[1], c[0], c[1], n * L, (n + 1) * L); n++; } }
    for (const e of g.roads) for (const [node, i, o] of [[e.a, 0, 1], [e.b, e.x.length - 1, e.x.length - 2]]) if (g.shut.has(node)) { // the wall at the end of a road inside
      const dx = e.x[i] - e.x[o], dy = e.y[i] - e.y[o], n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n, D = g.pad + END + .02, W = (i ? grown(e, e.len) : grown(e, 0)) + e.hw + g.pad + .02, X = e.x[i] - t.ox + ux * D, Y = e.y[i] - t.oy + uy * D, a = [X + uy * W, Y - ux * W], c = [X - uy * W, Y + ux * W], B = face ? b : wall, v = B.count, up = face ? z1 : z0 + g.hi;
      for (const [m, z, s] of [[c, z0 - 1, 0], [a, z0 - 1, 2 * W], [a, up, 2 * W], [c, up, 0]] as const) if (face) face(m[0], m[1], z, -ux, -uy, s, 2 * W); else wall.v(m[0], z, -m[1], -ux, 0, uy, { aWall: [1, s, z - z0] }); B.i.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
    for (const e of g.roads) { const n = Math.max(1, Math.ceil(e.len / .8)); for (const side of [1, -1]) { let p: number[] | null = null, was = false; for (let k = 0, i = 1; k <= n; k++) {
      const s = e.len * k / n; while (i < e.s.length - 1 && e.s[i] < s) i++; const d = e.s[i] - e.s[i - 1] || 1, u = (s - e.s[i - 1]) / d, dx = (e.x[i] - e.x[i - 1]) / d, dy = (e.y[i] - e.y[i - 1]) / d, w = (side > 0 ? e.hw + (grown(e, s) || 0) : e.hw) + g.pad + .02, x = e.x[i - 1] + dx * d * u + dy * w * side - t.ox, y = e.y[i - 1] + dy * d * u - dx * w * side - t.oy, q = [x, y, s, dx, dy], ok = inRings(rings, x, y) && !roadAt(g.roads, x + t.ox, y + t.oy, g.pad, e, g.shut) && !inTurn(g, x + t.ox, y + t.oy);
      if (p && (ok || was)) { let a = p, c = q; if (ok !== was) { /* ends in the wall of the house */ let l = 0, h = 1; for (let m = 0; m < 6; m++) { const f = (l + h) / 2; if (inRings(rings, p[0] + (x - p[0]) * f, p[1] + (y - p[1]) * f) === was) l = f; else h = f; } const m = [p[0] + (x - p[0]) * l, p[1] + (y - p[1]) * l, p[2] + (s - p[2]) * l, dx, dy]; if (was) c = m; else a = m; }
        if (face) { const v = b.count, [f, h] = side > 0 ? [c, a] : [a, c]; for (const [m, z] of [[f, z0 - 1], [h, z0 - 1], [h, z1], [f, z1]] as const) face(m[0], m[1], z, -dy * side, dx * side, side > 0 ? e.len - m[2] : m[2], e.len); b.quad(v, v + 1, v + 2, v + 3); const U = (m: number[]) => side > 0 ? e.len - m[2] : m[2]; heard?.(e.id * 2 + (side > 0 ? 1 : 0), e.len, f[0], f[1], h[0], h[1], U(f), U(h)); p = q; was = ok; continue; }
        const v = wall.count, nx = -dy * side, ny = dx * side, X = z0 + g.hi; for (const [f, z] of [[a, z0 - 1], [c, z0 - 1], [c, X], [a, X]] as const) wall.v(f[0], z, -f[1], nx, 0, -ny, { aWall: [1, f[2], z - z0] }); side > 0 ? wall.i.push(v, v + 1, v + 2, v, v + 2, v + 3) : wall.i.push(v, v + 2, v + 1, v, v + 3, v + 2); }
      p = q; was = ok; } } }
  };
  const q4 = (x: number, y: number) => B[(x > 500 ? 1 : 0) + (y > 500 ? 2 : 0)];
  const old = oldHouses(t);
  /** Is the wall light? Then the letters are dark by day. */ const tint = (l: Look) => !l.curtain && l.paint[0] * .3 + l.paint[1] * .59 + l.paint[2] * .11 > .2;
  /** Letters on the highest storey. top: its outline, which may be smaller than that on the ground. */
  const crown = (r: Float32Array, top: Float32Array, z: number, light: boolean) => { const own = r; const s = area2(r) > 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, [a, c] = s ? [i, j] : [j, i]; if (Math.hypot(r[c] - r[a], r[c + 1] - r[a + 1]) > 5) boards.crown(wallsOf(top, area2(top) > 0), r[a], r[a + 1], r[c], r[c + 1], z, light, own); } };
  for (const b of t.buildings) {
    if (b.kind === 9 || b.flags & 4) continue;
    if (detail < 1 && b.h < 6 && (b.maxx - b.minx) * (b.maxy - b.miny) < 120) continue;
    if (b.kind === 11 && detail >= 1 && isCanopy(t.ox + (b.minx + b.maxx) / 2, t.oy + (b.miny + b.maxy) / 2)) continue; // src/render/roadside.ts draws it
    const g = baseOf(b, t), steps = detail > 0 || b.shape ? stepped(b) : null; if (boards.F && b.h > 20 && b.mh <= 1.5 && b.kind < 9) { /* a top step that is lower than the letters stands behind its ledge: then they go to the step below */ const k = steps ? steps.reduce((a, q, i) => q.top - q.from > 7 || !i ? i : a, 0) : 0; crown(b.rings[0], steps ? steps[k].ring : b.rings[0], g + (steps ? steps[k].top : b.h), tint(look(b.kind, b.seed / 65536, b.h, true, false, steps?.[k].rgb ?? b.paint ?? -1))); }
    if (steps) { kit.known = !!b.shape; kit.ribs = b.shape?.ribs; kit.cross = b.shape?.cross; for (const q of steps) extrude(q4(b.minx, b.miny), [q.ring], g, g + q.top, b.kind, b.seed, 0, 0, (b.flags & 1) + 64 * ((q.rgb ?? b.paint ?? -1) + 1), false, q === steps[0] ? b.gate : undefined, false, { from: q.from ? g + q.from : g - 1, H: b.h }); kit.known = false; kit.ribs = kit.cross = undefined; const e = steps[steps.length - 1]; if (b.shape && detail > 0) kit.tip(b.shape, look(b.kind, b.seed / 65536, b.h, true, false, b.paint ?? -1), e.ring, g + e.top, g + b.h, steps[1].ring, g); continue; }
    extrude(q4(b.minx, b.miny), b.rings, g + b.mh, g + b.h, b.kind, b.seed, 0, 0, (b.flags & 1) + (b.mh > 1.5 ? 2 : 0) + (old.has(b) ? 16 : 0) + 64 * ((b.paint ?? -1) + 1), b.kind === 11, b.kind === 11 ? undefined : b.gate, b.kind === 11);
    if (b.posts) for (let i = 0; i < b.posts.length; i += 2) { const x = b.posts[i], y = b.posts[i + 1]; extrude(q4(b.minx, b.miny), [Float32Array.of(x - .14, y - .14, x + .14, y - .14, x + .14, y + .14, x - .14, y + .14)], g, g + b.mh, 11, b.seed, 0, 0, 2, true); }
  }
  for (const p of t.parts) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.rings[0].length; i += 2) { x0 = Math.min(x0, p.rings[0][i]); x1 = Math.max(x1, p.rings[0][i]); y0 = Math.min(y0, p.rings[0][i + 1]); y1 = Math.max(y1, p.rings[0][i + 1]); } const g = terrainAt(t, p.rings[0][0], p.rings[0][1]); if (boards.F && p.h > 20 && p.mh <= 1.5 && p.kind < 9 && !p.roof) crown(p.rings[0], p.rings[0], g + p.h, tint(look(p.kind, (p.seed ?? 4000 + Math.round(p.h * 7) % 9000) / 65536, p.h, true, false, p.paint ?? -1))); kit.ribs = p.ribs; extrude(q4(p.rings[0][0], p.rings[0][1]), p.rings, g + p.mh, g + p.h - (p.roof ? p.rh : 0), p.kind, p.seed ?? 4000 + Math.round(p.h * 7) % 9000, p.roof, p.rh, (p.mh > 1.5 ? 2 : 0) + 64 * ((p.paint ?? -1) + 1), t.parts.some(q => q !== p && q.h > p.h + 1 && q.mh < p.h + 1 && q.rings[0][0] > x0 - 2 && q.rings[0][0] < x1 + 2 && q.rings[0][1] > y0 - 2 && q.rings[0][1] < y1 + 2), p.gate); kit.ribs = undefined; }

  return { ground: ground.done(), water: water.done(), road: road.done(), walk: walk.done(), wall: wall.done(), decal: decal.done(), buildings: B.map(b => b.done()).filter((b): b is Geo => !!b), balconies: out.done(), boards: boards.finish(), parts: kit.done(), fences: Float32Array.from(kit.fences), splat: null };
}

const inPoly = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** Mosques, car parks, landmarks, building sites and open roofs have no shop fronts. */ const NO_SHOPS = new Set([5, 8, 9, 10, 11]), /** top of the shops: here the slab over the boards begins */ SHOP_TOP = 4.14;
/** A wall with real shops: a strip for each of them with the number of its room, -1 - room - 64 for the left half of a unit, - 128 for the right one. The rest of a house without shops of its own is marked with -.5, so that no window is cut by a board. */
function shopFronts(l: Stretch[], L: number, own: boolean, V: (u: number, z: number, w: number) => number, quad: (v: number) => void, foot: number, mid: number, top: number) {
  const q = (a: number, b: number, lo: number, hi: number, w: number) => { if (b - a < .01) return; const v = V(a, lo, w); V(b, lo, w); V(b, hi, w); V(a, hi, w); quad(v); }, rest = own ? 0 : -.5; let at = 0;
  for (const s of l) { if (s.f.type) continue; const a = Math.max(at, s.a), b = Math.min(L, s.b); q(at, a, foot, mid, rest); q(a, b, foot, mid, -1 - s.f.room - 64 * (s.f.half + 4 * frontOf(s.f))); at = Math.max(at, b); } q(at, L, foot, mid, rest); q(0, L, mid, top, rest);
}
interface BalStyle { s: number; bay: number; min: number; fh: number; /** foot of the first storey above the ground storey */ base: number; type: number; rgb: number[]; look: Look }
/** The same choice the facade shader makes, so slab and railing stand in front of the recess it draws. */
export function balconies(kind: number, s: number, H: number, ground = true, rgb = -1): BalStyle | null {
  if (kind === 1 || kind === 3 || kind === 5 || kind === 8 || kind === 10 || kind >= 12 || H < 6) return null; const l = look(kind, s, H, ground, false, rgb); if (l.curtain || l.style < .3 || l.style > .8) return null; const [r1, , r3] = l.r;
  return { s, bay: mixN(2.9, 4.1, r1), min: l.tower ? .25 : .45, fh: l.st.fh, base: l.st.base, type: r3 < .4 ? 0 : r3 < .75 ? 1 : 2, rgb: fr(s * 401.7) > .45 || r3 < .4 ? [...trimOf(l)] : l.paint.map(v => v * 1.05), look: l };
}
/** Places of the outdoor units on the walls, the same choice as in facade.ts. The function returned takes the wall length and calls back with the metres along the wall and the height. forward: the unit hangs on a piece of the wall that may stand forward, grammar.ts builds it. */
export function wallUnits(kind: number, s: number, H: number): ((L: number, f: (u: number, h: number, forward: boolean) => void) => void) | null {
  if (kind === 1 || kind === 3 || kind === 5 || kind === 8 || kind === 10 || kind >= 12 || H < 6 || H >= 27) return null; const l = look(kind, s, H); if (l.curtain || l.style >= .8) return null;
  const { fh, base, n: N } = l.st, few = mixN(.3, .78, fr(s * 29.3)), bal = (i: number, w: number) => hasBalcony(l, i, 2, w);
  return (L, f) => { const n = Math.max(1, Math.floor(L / l.bay + .3)), w = L / n, juts = jutBays(l, L); for (let i = 1; i < n; i++) if (!juts.some(j => i === j[0] || i === j[1]) && !bal(i, w) && !bal(i - 1, w)) for (let k = 1; k < N - 1; k++) if (fr(i * .618034 * 1.7 + k * .7548777 + fr(s * 53)) >= few) f(i * w, base + (k - 1) * fh + .41 * fh - .33, juts.some(j => i > j[0] && i < j[1])); };
}
class BalconyList {
  private cells = new Map<number, { m: number[]; c: number[]; t: number[]; lo: number; hi: number }>(); private grid = new Map<number, Building[]>();
  constructor(t: Tile) { for (const b of t.buildings) for (let a = Math.floor((b.minx - 2) / 50); a <= Math.floor((b.maxx + 2) / 50); a++) for (let c = Math.floor((b.miny - 2) / 50); c <= Math.floor((b.maxy + 2) / 50); c++) (this.grid.get(a * 100 + c) ?? this.grid.set(a * 100 + c, []).get(a * 100 + c)!).push(b); }
  /** A neighbour stands against the wall: no balcony there. */
  tight(x0: number, y0: number, dx: number, dy: number, L: number) { for (const u of [.2, .5, .8]) { const X = x0 + dx * L * u + dy * 1.6, Y = y0 + dy * L * u - dx * 1.6; for (const b of this.grid.get(Math.floor(X / 50) * 100 + Math.floor(Y / 50)) ?? []) if (X > b.minx && X < b.maxx && Y > b.miny && Y < b.maxy && inPoly(b.rings[0], X, Y)) return true; } return false; }
  wall(q: BalStyle, x0: number, y0: number, x1: number, y1: number, L: number, z0: number, H: number, ground: boolean, juts?: Jut[], /** shops with real names stand below */ held = false) {
    const n = Math.max(1, Math.floor(L / q.bay + .3)), w = L / n; if (w < 2.4) return; const dx = (x1 - x0) / L, dy = (y1 - y0) / L, nx = dy, ny = -dx, off = (i: number) => juts?.find(j => (i + .5) * w > j.a && (i + .5) * w < j.b)?.d ?? 0, has = (i: number, o = i) => i >= 0 && i < n && hasBalcony(q.look, i, 2, w) && off(i) === off(o);
    if (this.tight(x0, y0, dx, dy, L)) return;
    for (let i = 0; i < n; i++) if (has(i)) {
      /* two in a row share one long slab */ const a = has(i - 1, i) ? 0 : .02, e = has(i + 1, i) ? 1 : .98, W = w * (e - a), o = off(i), x = x0 + dx * w * (i + (a + e) / 2) + nx * o, y = y0 + dy * w * (i + (a + e) / 2) + ny * o, k = Math.min(3, Math.max(0, Math.floor(x / 250))) * 4 + Math.min(3, Math.max(0, Math.floor(y / 250))), c = this.cells.get(k) ?? this.cells.set(k, { m: [], c: [], t: [], lo: 1e9, hi: -1e9 }).get(k)!;
      // Unit model: x along the wall, y up, z out of the wall.
      for (let f = q.look.shops && ground || held ? 2 : 1, h = 0; (h = q.base + (f - 1) * q.fh) + q.fh * .6 < H - 1; f++) { const z = z0 + h; c.m.push(dx * W, 0, -dy * W, 0, 0, 1, 0, 0, nx, 0, -ny, 0, x, z, -y, 1); c.c.push(...q.rgb); c.t.push(q.type); c.lo = Math.min(c.lo, z); c.hi = Math.max(c.hi, z); }
    }
  }
  done(): Balconies[] { return [...this.cells].map(([k, c]) => { const x = Math.floor(k / 4) * 250 + 125, y = (c.lo + c.hi) / 2, z = -(k % 4 * 250 + 125); let r = 0; for (let i = 12; i < c.m.length; i += 16) r = Math.max(r, Math.hypot(c.m[i] - x, c.m[i + 1] - y, c.m[i + 2] - z)); return { x, y, z, r: r + 3, m: Float32Array.from(c.m), c: Float32Array.from(c.c), t: Float32Array.from(c.t) }; }); }
}

export const baseOf = (b: Building, t: Tile) => Math.min(terrainAt(t, b.minx, b.miny), terrainAt(t, b.maxx, b.maxy), terrainAt(t, (b.minx + b.maxx) / 2, (b.miny + b.maxy) / 2));

/** A corner of the ground without a dune. */ const FLAT = [0, 0, 20];
/** 1 on open land, 0 beside buildings and roads, with a wide soft border. The ground shader keeps wind ripples and dunes for open land. */
function openLand(t: Tile) {
  const N = 40, S = 1000 / N, W = N + 1, f = new Float32Array(W * W).fill(t.buildings.length > 120 ? 0 : 1), ease = (a: number, b: number, d: number) => { d = Math.max(0, Math.min(1, (d - a) / (b - a))); return d * d * (3 - 2 * d); };
  // The nearest house and the nearest road for each point of the grid first, the soft border once at the end.
  const house = new Float64Array(W * W).fill(1e9), road = new Float64Array(W * W).fill(1e9), from = (a: number, r: number) => Math.max(0, Math.ceil((a - r) / S)), to = (a: number, r: number) => Math.min(N, Math.floor((a + r) / S));
  if (f[0]) { for (const b of t.buildings) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const r = b.rings[0]; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
    for (let j = from(y0, 170), J = to(y1, 170), I0 = from(x0, 170), I = to(x1, 170); j <= J; j++) { const b2 = Math.max(y0 - j * S, 0, j * S - y1) ** 2; for (let i = I0, k = j * W + I0; i <= I; i++, k++) { const a = Math.max(x0 - i * S, 0, i * S - x1), d = a * a + b2; if (d < house[k]) house[k] = d; } } }
  for (const e of t.edges) { const r = e.hw + 90; for (let n = 1; n < e.x.length; n++) { const ax = e.x[n - 1] - t.ox, ay = e.y[n - 1] - t.oy, dx = e.x[n] - t.ox - ax, dy = e.y[n] - t.oy - ay, l = dx * dx + dy * dy || 1e-9;
    for (let j = from(Math.min(ay, ay + dy), r), J = to(Math.max(ay, ay + dy), r), I0 = from(Math.min(ax, ax + dx), r), I = to(Math.max(ax, ax + dx), r); j <= J; j++) for (let i = I0, k = j * W + I0; i <= I; i++, k++) { const x = i * S - ax, y = j * S - ay, q = Math.max(0, Math.min(1, (x * dx + y * dy) / l)), d = Math.sqrt((dx * q - x) ** 2 + (dy * q - y) ** 2) - e.hw; if (d < road[k]) road[k] = d; } } }
  for (let k = 0; k < f.length; k++) f[k] = Math.min(f[k], ease(25, 170, Math.sqrt(house[k])), ease(8, 90, road[k])); }
  return (x: number, y: number) => { const u = Math.max(0, Math.min(N - .001, x / S)), v = Math.max(0, Math.min(N - .001, y / S)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + W] * (1 - a) + f[k + W + 1] * a) * b; };
}

/**
 * Ground of a tile with dunes. A coarse cell with a crest, a foot or a bend in it is drawn in cells of 5 m, the others as before: long wind sides and hollows too.
 * A coarse cell beside a fine one, in this tile or in the next, takes the fine points of the shared side into its two flat triangles. So no point of one cell lies loose on the side of another, and no gap opens.
 * Every height comes from terrainAt, the one the wheels and the camera read.
 */
function sandGround(t: Tile, f: Fine, g: Builder, open: (x: number, y: number) => number) {
  const n = f.n, w = n + 1, s = 1000 / n, side = f.side, per = n / side, cs = 1000 / side, id = new Int32Array(w * w).fill(-1);
  /** For the light: the measured ground with the sand of the formula, so that a large triangle is lit like the dune it stands for, and the last row like the first of the next tile. */
  const { off, light } = duneTile(t.tx, t.ty, side)!, H = (x: number, y: number) => coarseAt(t.hn, t.hm, t.h, x, y) + (x < 0 || y < 0 || x > 1000 || y > 1000 ? duneAt(t.ox + x, t.oy + y) : off[Math.round(y / s) * w + Math.round(x / s)]);
  const rough = (i: number, j: number) => roughAt(t.tx, t.ty, i, j, side), split = (i: number, j: number) => splitAt(t.tx, t.ty, i, j, side);
  const put = (x: number, y: number, d: number) => { const i = Math.round(x / s), j = Math.round(y / s), nx = H(x - d, y) - H(x + d, y), ny = H(x, y - d) - H(x, y + d), l = Math.hypot(nx, ny, 2 * d); return g.v(x, terrainAt(t, x, y) - GROUND_DROP, -y, nx / l, 2 * d / l, -ny / l, { uv: [x / 1000, y / 1000], aOpen: [open(x, y)], aDune: [light(i, j, 0), light(i, j, 1), light(i, j, 2)] }); };
  /** A corner between four coarse cells without sand gets its light from the coarse ground, like the corner of the next tile. */
  const V = (i: number, j: number) => { const k = j * w + i; if (id[k] >= 0) return id[k]; const a = i / per, b = j / per, plain = i % per === 0 && j % per === 0 && !rough(a, b) && !rough(a - 1, b) && !rough(a, b - 1) && !rough(a - 1, b - 1); return id[k] = put(i * s, j * s, plain ? cs : s); };
  for (let b = 0; b < side; b++) for (let a = 0; a < side; a++) {
    if (t.skip?.[b * side + a]) continue; const i0 = a * per, j0 = b * per, i1 = i0 + per, j1 = j0 + per;
    if (f.split[b * side + a]) { for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) g.quad(V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1)); continue; }
    const S = split(a, b - 1), E = split(a + 1, b), N = split(a, b + 1), W = split(a - 1, b); if (!S && !E && !N && !W) { g.quad(V(i0, j0), V(i1, j0), V(i1, j1), V(i0, j1)); continue; }
    // Each of the two flat triangles in turn: from Q over the points of P to M, then from the last of them over the points of M to Q.
    const half = (P: number[], cut1: boolean, M: number[], cut2: boolean, Q: number[]) => {
      const line = (a: number[], b: number[], cut: boolean) => { const o: number[] = [], m = cut ? per : 1; for (let k = 0; k <= m; k++) o.push(V(a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m)); return o; }, p = line(P, M, cut1), q = line(M, Q, cut2), z = V(Q[0], Q[1]), l = p.length - 1;
      for (let k = 0; k < l - 1; k++) g.i.push(z, p[k], p[k + 1]); for (let k = 0; k < q.length - 1; k++) g.i.push(p[l - 1], q[k], q[k + 1]); };
    half([i0, j0], S, [i1, j0], E, [i1, j1]); half([i1, j1], N, [i0, j1], W, [i0, j0]);
  }
}

function fixWinding(b: Builder) {
  const P = b.p; for (let i = 0; i < b.i.length; i += 3) { const p = b.i[i] * 3, q = b.i[i + 1] * 3, r = b.i[i + 2] * 3, cr = (P[q + 2] - P[p + 2]) * (P[r] - P[p]) - (P[q] - P[p]) * (P[r + 2] - P[p + 2]); if (cr < 0) { const s = b.i[i + 1]; b.i[i + 1] = b.i[i + 2]; b.i[i + 2] = s; } }
}

/** Atlas cells: 0 stop bar, 1 zebra, 2 through, 3 right, 4 through+right, 5 u-turn left, 6 left+right, 7 slight right, 8 yield. Bit 16 mirrors. */
export function arrowTile(l: string[]): number {
  const th = l.includes('through'), r = l.some(x => x === 'right' || x === 'sharp_right'), le = l.some(x => x === 'left' || x === 'sharp_left'), u = l.includes('reverse'), sr = l.includes('slight_right') || l.includes('merge_to_right'), sl = l.includes('slight_left') || l.includes('merge_to_left');
  if (r && le) return 6; if (th && (r || sr)) return 4; if (th && (le || sl)) return 4 | 16; if (r) return 3; if (le) return 3 | 16; if (u) return 5; if (sr) return 7; if (sl) return 7 | 16; return th ? 2 : -1;
}
/** Ground cover painted into one texture per tile. */
export function paintSplat(t: Tile, size: number, green: Uint8Array | null = null): ImageBitmap | null {
/** A bed or a ring of lawn under 8 m wide. The satellite sees 10 m, so it cannot tell that such a strip is dry. */
const slim = (r: Float32Array) => { let a = 0, l = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { a += r[j] * r[i + 1] - r[i] * r[j + 1]; l += Math.hypot(r[i] - r[j], r[i + 1] - r[j + 1]); } return Math.abs(a) < 8 * l; };
  if (typeof OffscreenCanvas === 'undefined') return null;
  const c = new OffscreenCanvas(size, size), g = c.getContext('2d')!, k = size / 1000, dense = t.buildings.length > 120;
  g.fillStyle = dense ? '#a9a59b' : '#cfae7c'; g.fillRect(0, 0, size, size);
  /* Between towers the plots are paved from wall to kerb. The shader knows this ground by its cold grey, see ground() in materials.ts. */ const tall = towerCells(t), quay = t.street?.rail; /* and behind the walk along a quay */ if (quay) for (let o = 0; o < quay.length; o += 5) for (const a of [-35, 0, 35]) for (const b of [-35, 0, 35]) tall.add(towerCell(quay[o] + a, quay[o + 1] + b)); const town = tall.size ? new OffscreenCanvas(25, 25) : null; if (town) { const h = town.getContext('2d')!; h.fillStyle = CITY; for (const q of tall) h.fillRect(Math.floor(q / 1000), 24 - (((q % 1000) + 1000) % 1000), 1, 1); g.imageSmoothingEnabled = true; g.drawImage(town, 0, 0, size, size); }
  /* lawns with an outline of their own (turf.ts) get their green in the shader, here lies the soil under them */ const soil = !!t.street?.land, bed = new Set([1, 7, 13]);
  const cover = (p: Tile['ground'][number]) => { g.fillStyle = soil && bed.has(p.k) ? '#bb9f74' : GROUND[p.k] ?? '#c2a679'; g.beginPath(); for (const r of p.rings) { for (let i = 0; i < r.length; i += 2) i ? g.lineTo(r[i] * k, size - r[i + 1] * k) : g.moveTo(r[0] * k, size - r[1] * k); g.closePath(); } g.fill('evenodd'); if (town && (p.k === 3 || p.k === 4)) { g.save(); g.clip('evenodd'); g.drawImage(town, 0, 0, size, size); g.restore(); } }; t.ground.forEach(cover);
  // The verge of a motorway and the ground under its ramps is sand and gravel on the pictures, not paving. Mapped car parks, pitches, parks and water stay.
  g.strokeStyle = '#c9ab7d'; g.lineCap = 'butt'; g.lineJoin = 'round'; for (const e of t.edges) if (e.cls < 2 && !(e.flags & (EF.TUNNEL | EF.COVERED))) { g.lineWidth = 2 * (e.hw + 9) * k; g.beginPath(); for (let i = 0; i < e.x.length; i++) i ? g.lineTo((e.x[i] - t.ox) * k, size - (e.y[i] - t.oy) * k) : g.moveTo((e.x[0] - t.ox) * k, size - (e.y[0] - t.oy) * k); g.stroke(); }
  for (const p of t.ground) if (VERGE.has(p.k)) cover(p);
  // What the satellite measured goes over the labels of the map: first parks without green get dry, then lawns get green. The blades of grass read the same mask.
  // Cars wear the plots between the houses down to sand, see plotLayout.ts. No other ground is as yellow as this, the shader knows the sand lots by it.
  const sand = t.street?.plots?.sand; if (sand) { const q = new OffscreenCanvas(250, 250), h = q.getContext('2d')!, im = h.createImageData(250, 250); for (let j = 0; j < 250; j++) for (let i = 0; i < 250; i++) im.data.set([216, 164, 92, tall.has(towerCell(i * 4 + 2, j * 4 + 2)) ? 0 : sand[j * 250 + i] * 255], ((249 - j) * 250 + i) * 4); h.putImageData(im, 0, 0); g.drawImage(q, 0, 0, size, size); t.street!.plots!.sand = undefined; }
  const picture = (n: number, rgb: number[], alpha: (i: number, j: number) => number) => { const q = new OffscreenCanvas(n, n), h = q.getContext('2d')!, im = h.createImageData(n, n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; im.data[o] = rgb[0]; im.data[o + 1] = rgb[1]; im.data[o + 2] = rgb[2]; im.data[o + 3] = alpha(i, j) * 255; } h.putImageData(im, 0, 0); return q; };
  const lawn = t.street?.lawn; if (green && lawn && !soil) {
    const dry = picture(128, [196, 172, 126], (i, j) => .75 * Math.max(0, Math.min(1, (.34 - green[j * 128 + i] / 255) / .2)));
    for (const p of t.ground) if ((p.k === 1 || p.k === 13) && !slim(p.rings[0])) { g.save(); g.beginPath(); for (const r of p.rings) { for (let i = 0; i < r.length; i += 2) i ? g.lineTo(r[i] * k, size - r[i + 1] * k) : g.moveTo(r[0] * k, size - r[1] * k); g.closePath(); } g.clip('evenodd'); g.drawImage(dry, 0, 0, size, size); g.restore(); }
    g.drawImage(picture(500, [109, 138, 69], (i, j) => { const o = (499 - j) * 2 * 1000 + i * 2; return ((lawn[o] === 1 ? 1 : 0) + (lawn[o + 1] === 1 ? 1 : 0) + (lawn[o + 1000] === 1 ? 1 : 0) + (lawn[o + 1001] === 1 ? 1 : 0)) / 4; }), 0, 0, size, size);
  }
  // Paved aprons around buildings ground them in the scene.
  g.strokeStyle = '#a79d8c'; g.lineWidth = 5 * k; g.lineJoin = 'round';
  for (const b of t.buildings) if (b.h > 9) { const r = b.rings[0]; g.beginPath(); for (let i = 0; i < r.length; i += 2) i ? g.lineTo(r[i] * k, size - r[i + 1] * k) : g.moveTo(r[0] * k, size - r[1] * k); g.closePath(); g.stroke(); }
  return c.transferToImageBitmap();
}
/** Ground that stays beside a motorway: water, green, airport, pitch, farm, car park, golf. */ const VERGE = new Set([0, 1, 6, 7, 8, 11, 13]);
const CITY = '#989fa9', GROUND = ['#2d6f78', '#6d8a45', '#d9bd8b', '#aaa195', '#b8a88f', '#a59a88', '#8e8c88', '#5f8f55', '#8b8d4f', '#b39a74', '#8d7a66', '#6f7072', '#a59b67', '#6b9a48'];
/** Quarters with lanes of sandstone: a point in the mapped ground of each. The outline is OpenStreetMap, the paving an estimate from the look of the place. */
const STONE: readonly [string, number, number][] = [['Al Seef', 381, 2142.2], ['Al Seef east', 893.5, 1780.7], ['Al Fahidi', -37.8, 2140.6], ['Al Fahidi east', 54.8, 2130.3]];
