import { FENCE } from './gardens';
import { garageFloor, garageGap } from './garage';
import { reach } from './tile';
import { signalPost } from './signals';
import type { Marks } from './marks';
import { layoutPortal } from './salik';
import { END, opened } from './passages';
import { CAR, ITEM, LOW, SOLID } from './parked';
import { MODELS } from './models';
import { Side, TUBE } from './roadside';
import { halfAt } from './tapers';
import { EF, type Building, type Edge, type Tile } from './types';
import type { World } from './world';

/** Everything that stands in the world and is higher than a kerb, in one list. The car, the camera, the parking sensors and the traffic test read it. What is drawn solid belongs here. */
export const enum Solid { HOUSE, BARRIER, POST, TREE, CAR, PIER, MODEL, THING }
/** Numbers per solid: x, y, cos, sin, half length, half width, from, to, kind, joined. The middle and the size of a box, its heights, and the ends where the next piece goes on (1 the back, 2 the front). A post has cos 0 and sin 0: its half length is the radius. */
export const SOLID_N = 10;
export type Put = (x: number, y: number, h: number, len: number, wid: number, z0: number, z1: number, kind: Solid, joined?: number) => void;
export interface Solids0 { n: number; d: Float64Array }

type Box4 = readonly [x0: number, y0: number, x1: number, y1: number];
type Row = (x: number, y: number, c: number, s: number, hl: number, hw: number, z0: number, z1: number, kind: number, joined: number) => void;
const CELL = 25, PAD = 4, GAP = .35, K = 100003;
const key = (i: number, j: number) => i * K + j;
const NONE: Solids0 = { n: 0, d: new Float64Array(0) };
/** What a push out of a solid needs: direction and depth. */
export interface Push { nx: number; ny: number; d: number; /** where they touch */ x: number; y: number }

/** x and y range of the middle line, and the widest half width. */
const boxes = new WeakMap<Edge, [number, number, number, number, number]>();
/** The line of a road has changed. */ export const forgetSolid = (e: Edge) => { boxes.delete(e); };
function box(e: Edge) { let b = boxes.get(e); if (!b) { b = [1e9, 1e9, -1e9, -1e9, e.hw + (e.grow ? Math.max(e.grow[0], e.grow[2]) : 0)]; for (let i = 0; i < e.x.length; i++) { b[0] = Math.min(b[0], e.x[i]); b[1] = Math.min(b[1], e.y[i]); b[2] = Math.max(b[2], e.x[i]); b[3] = Math.max(b[3], e.y[i]); } boxes.set(e, b); } return b; }
/** The parts of a road, in metres from its start, whose middle line comes within pad of a box. */
function spans(e: Edge, [x0, y0, x1, y1]: Box4, pad: number): [number, number][] {
  const l: [number, number][] = []; for (let i = 1; i < e.x.length; i++) {
    const ax = e.x[i - 1], ay = e.y[i - 1], dx = e.x[i] - ax, dy = e.y[i] - ay; let u = 0, v = 1; for (let k = 0; k < 2; k++) { const p = k ? ay : ax, d = k ? dy : dx, lo = (k ? y0 : x0) - pad, hi = (k ? y1 : x1) + pad; if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) v = -1; continue; } const a = (lo - p) / d, b = (hi - p) / d; u = Math.max(u, Math.min(a, b)); v = Math.min(v, Math.max(a, b)); }
    if (u > v) continue; const L = e.s[i] - e.s[i - 1], a = e.s[i - 1] + L * u, b = e.s[i - 1] + L * v, q = l[l.length - 1]; if (q && a - q[1] < 8) q[1] = b; else l.push([a, b]);
  } return l;
}
const inRings = (rs: readonly Float32Array[], x: number, y: number) => { let c = false; for (const r of rs) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

const roofs = new WeakMap<Tile, Building[]>(); /** Open roofs of a tile that stand on posts. */ const onPosts = (t: Tile) => { let l = roofs.get(t); if (!l) roofs.set(t, l = t.buildings.filter(b => b.posts?.length)); return l; };
export class Solids {
  private cells = new Map<number, Solids0>(); private rev = -1; private turns = new Map<Edge, number[]>();
  /** more things of a part of the map: x0, y0, x1, y1 and a function that takes them. Called when a cell of 25 m is built */ private more: ((x0: number, y0: number, x1: number, y1: number, put: Put) => void)[] = [];
  private marks: Marks | null = null; /** places of the signal posts as in src/render/actors.ts */ private stood = new WeakMap<object, [number, ReturnType<typeof signalPost>]>();
  constructor(private w: World) {}
  add(f: (x0: number, y0: number, x1: number, y1: number, put: Put) => void) { this.more.push(f); this.cells.clear(); }
  /** Landmark models, when they are loaded. */ show(m: Marks) { this.marks = m; this.cells.clear(); }
  /** Landmark models at a place, as outlines with a height. */ marksAt(x: number, y: number) { return this.marks?.at(x, y) ?? []; }
  /** Something in `add` has changed. at: x and y of the places, two numbers each. Without them it can be anywhere. */
  renew(at?: readonly number[]) { if (!at) { this.cells.clear(); return; } for (let k = 0; k < at.length; k += 2) { const x = at[k], y = at[k + 1], r = PAD + 3; for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) this.cells.delete(key(i, j)); } }
  /** Solids within 4 m of the cell of 25 m around a point. */
  near(x: number, y: number): Solids0 {
    if (this.rev !== this.w.parked.rev) this.renewed(); const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = key(i, j); let c = this.cells.get(k); if (!c) { if (this.cells.size > 600) this.cells.clear(); this.cells.set(k, c = this.build(i, j)); } return c;
  }
  /** Something still has changed. Cells that a new tile cannot touch stay: to build them again takes a millisecond or two each. */
  private renewed() {
    const p = this.w.parked, l = p.tiles(this.rev); this.turns.clear(); if (!l) this.cells.clear(); else for (const k of this.cells.keys()) { const m = (k % K + K) % K, j = m > 50000 ? m - K : m, x = (k - j) / K * CELL, y = j * CELL; if (p.since(this.rev, x + CELL / 2, y + CELL / 2, CELL / 2 + PAD) || this.marks && [x - PAD, x + CELL + PAD].some(X => [y - PAD, y + CELL + PAD].some(Y => this.marks!.at(X, Y).some(q => /* it stands on the ground of a tile that came */ l.some(t => t.tx === Math.floor(q.x / 1000) && t.ty === Math.floor(q.y / 1000)))))) this.cells.delete(k); }
    this.rev = p.rev;
  }
  /** The same list when somebody has asked for it before, else null: to make one takes too long for many cars. */
  ready(x: number, y: number): Solids0 | null { return this.rev === this.w.parked.rev ? this.cells.get(key(Math.floor(x / CELL), Math.floor(y / CELL))) ?? null : null; }
  private build(i: number, j: number): Solids0 {
    const w = this.w, x0 = i * CELL - PAD, y0 = j * CELL - PAD, x1 = x0 + CELL + 2 * PAD, y1 = y0 + CELL + 2 * PAD, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = CELL / 2 + PAD, out: number[] = [];
    const row: Row = (x, y, c, s, hl, hw, z0, z1, kind, joined) => { const a = Math.abs(c) * hl + Math.abs(s) * hw || hl, b = Math.abs(s) * hl + Math.abs(c) * hw || hl; if (x + a > x0 && x - a < x1 && y + b > y0 && y - b < y1) out.push(x, y, c, s, hl, hw, z0, z1, kind, joined); };
    const post = (x: number, y: number, r: number, z0: number, z1: number, kind: Solid) => { if (x > x0 - r && x < x1 + r && y > y0 - r && y < y1 + r) out.push(x, y, 0, 0, r, r, z0, z1, kind, 0); }, put: Put = (x, y, h, len, wid, z0, z1, kind, joined = 0) => h === h ? row(x, y, Math.cos(h), Math.sin(h), len / 2, wid / 2, z0, z1, kind, joined) : post(x, y, len / 2, z0, z1, kind);
    /* A mapped lane always wins over a thing that stands in it. */ const clear: Put = (x, y, h, len, wid, z0, z1, kind, joined) => { const c = Math.cos(h) * len / 2, s = Math.sin(h) * len / 2, r = h === h ? wid / 2 : len / 2, u = h === h && len > .8; for (const k of u ? [-1, 0, 1] : [0]) if (this.paved(x + (u ? c * k : 0), y + (u ? s * k : 0), z0 - 1, z1, r, undefined, kind === Solid.POST ? .4 : 0)) return; put(x, y, h, len, wid, z0, z1, kind, joined); };
    const seen = new Set<unknown>(), es: Edge[] = [], bs: { t: Tile; b: Building }[] = [], at: Box4 = [x0, y0, x1, y1];
    for (const X of [x0, cx, x1]) for (const Y of [y0, cy, y1]) {
      for (const q of w.buildingsNear(X, Y)) if (!seen.has(q.b)) { seen.add(q.b); if (q.t.ox + q.b.maxx > x0 && q.t.ox + q.b.minx < x1 && q.t.oy + q.b.maxy > y0 && q.t.oy + q.b.miny < y1 && q.b.mh <= 2) bs.push(q); }
      for (const e of w.edgesNear(X, Y)) if (!seen.has(e)) { seen.add(e); const o = box(e), m = o[4] + 1; if (o[0] - m < x1 && o[2] + m > x0 && o[1] - m < y1 && o[3] + m > y0) es.push(e); }
    }
    const bends = this.bends(es); for (const { t, b } of bs) this.house(t, b, es, bends, at, row);
    if (this.marks) for (const X of [x0, x1]) for (const Y of [y0, y1]) for (const q of this.marks.at(X, Y)) { if (seen.has(q)) continue; seen.add(q); const b = q.b; if (b.maxx < x0 || b.minx > x1 || b.maxy < y0 || b.miny > y1) continue; const g = q.base ?? w.terrain(q.x, q.y); this.house(q.t, b, es, bends, at, row, g); for (let k = 0, p = q.posts; k < p.length; k += 3) if (p[k] > x0 - 1 && p[k] < x1 + 1 && p[k + 1] > y0 - 1 && p[k + 1] < y1 + 1 && !(es.length && this.paved(p[k], p[k + 1], g - 2, g + b.h, p[k + 2] + .3, undefined, 1))) post(p[k], p[k + 1], p[k + 2], g + (b.mh || -1), g + b.h, Solid.MODEL); }
    for (const e of es) { this.road(e, bends, at, row); const v = w.side.of(e); for (const m of v.masts) post(m.x, m.y, .22, m.z - 1, m.z + 6, Solid.POST); for (const c of v.columns) post(c.x, c.y, .75, c.g - 1, c.z, Solid.PIER); }
    w.parked.each('cars', cx, cy, R + 3, (t, d, o) => { const m = MODELS[d[o + 5]]; put(t.ox + d[o], t.oy + d[o + 1], d[o + 3], m.len, m.wid, d[o + 2], d[o + 2] + m.h, Solid.CAR); });
    w.parked.each('items', cx, cy, R + 1, (t, d, o) => { const s = SOLID[d[o + 5]]; if (s) post(t.ox + d[o], t.oy + d[o + 1], s * Math.min(1.3, d[o + 4]), d[o + 2] - .5, d[o + 2] + (d[o + 5] < 4 ? 4 : LOW[d[o + 5]] ?? 1), d[o + 5] < 4 ? Solid.TREE : Solid.THING); });
    for (const t of w.tiles.values()) { /* a tile also holds the lamps of its roads that run on outside */ for (const h of onPosts(t)) if (t.ox + h.maxx > x0 && t.ox + h.minx < x1 && t.oy + h.maxy > y0 && t.oy + h.miny < y1) for (let i = 0; i < h.posts!.length; i += 2) { const x = t.ox + h.posts![i], y = t.oy + h.posts![i + 1], z = w.terrain(x, y); post(x, y, .16, z - .5, z + h.mh, Solid.POST); }
      const B = reach(t); if (B[0] > x1 || B[2] < x0 || B[1] > y1 || B[3] < y0) continue;
      for (const l of t.street ? [t.lamps] : [t.lamps, t.palms]) for (const q of l) { const x = t.ox + q.x, y = t.oy + q.y; if (x > x0 && x < x1 && y > y0 && y < y1 && !(l === t.lamps && w.side.replaced(q, t.ox, t.oy))) { const z = w.terrain(x, y) + q.o; post(x, y, .12, z - .5, z + 6, l === t.lamps ? Solid.POST : Solid.TREE); } }
    }
    for (let a = Math.floor((x0 - 1) / 1000); a <= Math.floor((x1 + 1) / 1000); a++) for (let b = Math.floor((y0 - 1) / 1000); b <= Math.floor((y1 + 1) / 1000); b++) {
      const t = w.tiles.get(`${a}_${b}`); if (!t) continue; /* the glass back and the end of a bus shelter, its bench */
      for (const q of t.bus) { const x = t.ox + q.x, y = t.oy + q.y; if (Math.abs(x - cx) > R + 4 || Math.abs(y - cy) > R + 4) continue; const z = w.terrain(x, y) + q.o, s = Math.sin(q.h), c = Math.cos(q.h); clear(x + s * .9, y - c * .9, q.h, 5.1, .08, z - .3, z + 2.6, Solid.THING); clear(x - c * 2.6, y - s * 2.6, q.h, .18, 1.75, z - .3, z + 2.6, Solid.THING); }
      const u = t.street?.rail; if (u) for (let o = 0; o < u.length; o += 5) { const x = t.ox + u[o], y = t.oy + u[o + 1]; if (Math.abs(x - cx) < R + 2 && Math.abs(y - cy) < R + 2) clear(x, y, u[o + 3], u[o + 4], .1, u[o + 2] - .3, u[o + 2] + 1.1, Solid.THING, 3); }
      const f = t.street?.plots?.fence; if (f) for (let o = 0; o < f.length; o += 5) { const x = t.ox + f[o], y = t.oy + f[o + 1]; if (Math.abs(x - cx) < R + 3 && Math.abs(y - cy) < R + 3) clear(x, y, f[o + 3], 4.84, .1, f[o + 2] - .3, f[o + 2] + 2.4, Solid.THING, 3); }
      const y_ = t.fences; if (y_) for (let o = 0; o < y_.length; o += FENCE) { const x = t.ox + y_[o], y = t.oy + y_[o + 1], r = R + y_[o + 4] / 2; if (Math.abs(x - cx) < r && Math.abs(y - cy) < r) put(x, y, y_[o + 3], y_[o + 4], y_[o + 5], y_[o + 2] - .5, y_[o + 2] + y_[o + 6], Solid.HOUSE); }
      for (const g of t.signals) for (const q of g.ap) { const e = w.edges.get(q.edge); if (!e) continue; const m = w.at(e, q.dir, q.s, 0); if (Math.abs(m.x - cx) > R + 45 || Math.abs(m.y - cy) > R + 45) continue; let c = this.stood.get(q); if (c?.[0] !== w.side.rev) this.stood.set(q, c = [w.side.rev, signalPost(w, e, q.dir, q.s)]); const p = c[1]; if (p.x > x0 - 1 && p.x < x1 + 1 && p.y > y0 - 1 && p.y < y1 + 1) post(p.x, p.y, .12, p.z - .5, p.z + 6, Solid.POST); }
    }
    for (const q of w.side.graph?.gantries ?? []) if (Math.abs(q.x - cx) < R + 40 && Math.abs(q.y - cy) < R + 40) for (const l of layoutPortal(w, q)?.legs ?? []) if (!l.deck) post(q.x + Math.sin(q.h) * l.lat, q.y - Math.cos(q.h) * l.lat, .4, l.z - 1, l.z + 6, Solid.POST);
    for (const f of w.side.fuel.near(cx, cy, R + 30)) { for (const c of f.columns) post(c[0], c[1], .3, f.z - .5, f.z + 5, Solid.POST); for (const p of f.pumps) put(p[0], p[1], f.h + Math.PI / 2, 4.6, .9, f.z - .5, f.z + 1.8, Solid.THING); if (f.sign) put(f.sign.x, f.sign.y, f.sign.h + Math.PI / 2, 3, 1.1, f.sign.z - .5, f.sign.z + 9, Solid.POST); }
    for (const f of this.more) f(x0, y0, x1, y1, clear);
    return out.length ? { n: out.length / SOLID_N, d: Float64Array.from(out) } : NONE;
  }

  /** A car that turns needs more than its lane: the corners swing out before, in and after a bend. Metres to add beside the road, most at a junction with a turn or in a tight curve, none 18 m away. Narrow roads need more. */
  room(e: Edge, s: number): number {
    let t = this.turns.get(e); if (!t) {
      // Turns as pairs: metres along the road, share of the full room.
      this.turns.set(e, t = []); const n = e.x.length, dir = (q: Edge, a: boolean, on = 0) => { const m = q.x.length; let i = a ? 0 : m - 1, j = a ? 1 : m - 2; const u = a ? 1 : -1; while (j + u >= 0 && j + u < m && Math.abs(q.s[j] - (a ? 0 : q.len)) < on) { i = j; j += u; } return Math.atan2(q.y[j] - q.y[i], q.x[j] - q.x[i]); }, turn = (at: number, a: number) => { if (a > .35) t!.push(at, Math.min(1.4, a / .8) + Math.max(0, Math.min(.5, a - 1.6))); };
      for (const a of [true, false]) { const k = a ? e.a : e.b, H = [dir(e, a), dir(e, a, 8)]; let m = 0; for (const q of this.w.nodes.get(k) ?? []) for (const j of [true, false]) if ((j ? q.a : q.b) === k && !(q === e && j === a)) for (const h of H) for (const o of [0, 8]) m = Math.max(m, Math.acos(Math.max(-1, Math.min(1, -Math.cos(dir(q, j, o) - h))))); turn(a ? 0 : e.len, m); }
      const h = Array.from({ length: n - 1 }, (_, i) => Math.atan2(e.y[i + 1] - e.y[i], e.x[i + 1] - e.x[i])); for (let i = 1; i < n - 1; i++) { let q = 0; for (let j = i; j < n - 1 && e.s[j] - e.s[i] < 8; j++) q += Math.atan2(Math.sin(h[j] - h[j - 1]), Math.cos(h[j] - h[j - 1])); if (Math.abs(q) > .35) turn(Math.min(e.s[i] + 4, e.len), Math.abs(q)); }
    }
    let m = 0; for (let i = 0; i < t.length; i += 2) m = Math.max(m, t[i + 1] * Math.min(1, 1.3 + Math.max(0, t[i + 1] - 1.4) - Math.abs(s - t[i]) / 14)); return m * (e.hw < 2.5 ? 2.2 : e.hw < 4.6 ? 1.5 : .7);
  }
  /** Is this point on a road, or in the bend where two roads meet, at the height of that road? */
  private paved(x: number, y: number, z0: number, z1: number, pad: number, skip?: Edge, turn = 0): boolean {
    for (const e of this.w.edgesNear(x, y)) { if (e === skip) continue; const o = box(e), m = o[4] + pad + turn * 4.2; if (x < o[0] - m || x > o[2] + m || y < o[1] - m || y > o[3] + m) continue; const p = this.w.project(e, x, y), k = pad + (turn && this.room(e, p.s) * turn); if (Math.abs(p.lat) > halfAt(e, p.s, p.lat) + k || p.over > Math.max(k, 0) + .05) continue; const z = this.w.centreZ(e, p.i, p.t); if (z < z1 && z > z0) return true; } return false;
  }
  /** The lowest road above z0 at a point, z1 when there is none below z1: the wall of an underpass ends below the road that crosses it. */
  private under(x: number, y: number, z0: number, z1: number, skip: Edge): number { let l = z1; for (const e of this.w.edgesNear(x, y)) { if (e === skip) continue; const p = this.w.project(e, x, y); if (Math.abs(p.lat) > halfAt(e, p.s, p.lat) + .3 || p.over > .3) continue; const z = this.w.centreZ(e, p.i, p.t); if (z > z0 && z < l) l = z; } return l; }
  /** Nodes where roads meet, and sharp corners of one road: the bend is open as well. x, y, radius squared. */
  private bends(es: readonly Edge[]) { const l: [number, number, number][] = [], seen = new Set<number>(); for (const e of es) for (const n of [e.a, e.b]) { if (seen.has(n)) continue; seen.add(n); const q = this.w.nodes.get(n); if (!q || q.length < 2) continue; const i = n === e.a ? 0 : e.x.length - 1; let m = 0; for (const r of q) m = Math.max(m, r.hw); l.push([e.x[i], e.y[i], (m + (q.length > 2 ? 1.6 : .4)) ** 2]); }
    for (const e of es) for (let i = 1; i < e.x.length - 1; i++) { const a = Math.atan2(e.y[i] - e.y[i - 1], e.x[i] - e.x[i - 1]), b = Math.atan2(e.y[i + 1] - e.y[i], e.x[i + 1] - e.x[i]); if (Math.cos(a - b) < .82) l.push([e.x[i], e.y[i], (e.hw + 1.6) ** 2]); } return l; }

  /** The walls of a house. Where a road goes through it, the wall is open and the passage gets walls on both sides. */
  private house(t: Tile, b: Building, es: readonly Edge[], bends: readonly [number, number, number][], at: Box4, row: Row, base?: number) {
    const [x0, y0, x1, y1] = at;
    const w = this.w, g = base ?? w.terrain(t.ox + (b.minx + b.maxx) / 2, t.oy + (b.miny + b.maxy) / 2), z1 = g + b.h, G = b.gate, open = G ? (x: number, y: number) => opened(b, x, y) : (x: number, y: number) => garageGap(x, y) || es.length > 0 && (this.paved(x, y, g - 2, z1, GAP, undefined, 1) || bends.some(q => (q[0] - x) ** 2 + (q[1] - y) ** 2 < q[2]));
    const wall = (ax: number, ay: number, bx: number, by: number, joined: number) => { const l = Math.hypot(bx - ax, by - ay); if (l < .02 || garageGap((ax + bx) / 2, (ay + by) / 2)) return; const zg = base ?? Math.min(w.terrain(ax, ay), w.terrain(bx, by)); row((ax + bx) / 2, (ay + by) / 2, (bx - ax) / l, (by - ay) / l, l / 2, .06, zg + (b.mh || -1), Math.max(zg, g) + b.h, base === undefined ? Solid.HOUSE : Solid.MODEL, joined); };
    for (const r of b.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const ax = r[j] + t.ox, ay = r[j + 1] + t.oy, bx = r[i] + t.ox, by = r[i + 1] + t.oy; if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, by) < y0 || Math.min(ay, by) > y1) continue; if (!es.length) { wall(ax, ay, bx, by, 3); continue; }
      // Of a long wall only the part in this cell is looked at.
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy); if (L < .02) continue; let u0 = 0, u1 = 1; for (const [a, d, lo, hi] of [[ax, dx, x0, x1], [ay, dy, y0, y1]]) if (Math.abs(d) > 1e-6) { const p = (lo - 1 - a) / d, q = (hi + 1 - a) / d; u0 = Math.max(u0, Math.min(p, q)); u1 = Math.min(u1, Math.max(p, q)); } if (u0 >= u1) continue;
      const n = Math.max(1, Math.ceil(L * (u1 - u0) / .6)), free = (u: number) => open(ax + dx * u, ay + dy * u), edge = (a: number, c: number, o: boolean) => { for (let k = 0; k < 5; k++) { const m = (a + c) / 2; if (free(m) === o) a = m; else c = m; } return (a + c) / 2; };
      let was = free(u0), from = u0, blunt = 0; for (let k = 1; k <= n; k++) { const u = u0 + (u1 - u0) * k / n, o = free(u); if (o !== was) { const m = edge(u - (u1 - u0) / n, u, was); if (!was) wall(ax + dx * from, ay + dy * from, ax + dx * m, ay + dy * m, blunt ? 0 : 1); from = m; blunt = 1; was = o; } } if (!was) wall(ax + dx * from, ay + dy * from, ax + dx * u1, ay + dy * u1, blunt ? 2 : 3);
    }
    const within = (x: number, y: number) => { const X = x - t.ox, Y = y - t.oy; return X > b.minx && X < b.maxx && Y > b.miny && Y < b.maxy && inRings(b.rings, X, Y); };
    if (G) { // the same passages, yards and turns that src/render/mesh.ts draws
      for (const [X, Y, R] of G.turns) for (let k = 0; k < 24; k++) { const c = (i: number) => [X + Math.cos(i * Math.PI / 12) * (R + .06), Y + Math.sin(i * Math.PI / 12) * (R + .06)], p = c(k), q = c(k + 1), m = c(k + .5); if (within(m[0], m[1]) && !open(m[0], m[1])) wall(p[0], p[1], q[0], q[1], 3); }
      for (const r of G.roads) { const e = w.edges.get(r.id) ?? r, n = Math.max(1, Math.ceil(e.len / 1.5)); for (const [a, c] of spans(e, at, box(e)[4] + 2)) for (const side of [1, -1]) { let px = 0, py = 0, run = false; for (let k = Math.floor(a / e.len * n), m = Math.min(n, Math.ceil(c / e.len * n)); k <= m; k++) { const s = e.len * k / n, p = w.at(e, 1, s, side * (halfAt(e, s, side) + G.pad + .06)), ok = p.x > x0 - 2 && p.x < x1 + 2 && p.y > y0 - 2 && p.y < y1 + 2 && within(p.x, p.y) && !open(p.x, p.y); if (ok && run) wall(px, py, p.x, p.y, 3); run = ok; px = p.x; py = p.y; } }
        for (const end of [0, 1]) if (G.shut.has(end ? e.b : e.a)) { const p = w.at(e, 1, end * e.len, 0), f = (end ? 1 : -1) * (G.pad + END), X = Math.cos(p.h) * f, Y = Math.sin(p.h) * f, q = w.at(e, 1, end * e.len, e.hw + G.pad), c = w.at(e, 1, end * e.len, -e.hw - G.pad); wall(q.x + X, q.y + Y, c.x + X, c.y + Y, 0); } }
      return;
    }
    for (const e of es) {
      const n = Math.max(1, Math.ceil(e.len / 1.5)); for (const [a, b] of spans(e, at, box(e)[4] + 2)) for (const side of [1, -1]) { let px = 0, py = 0, run = false; for (let k = Math.floor(a / e.len * n), m = Math.min(n, Math.ceil(b / e.len * n)); k <= m; k++) { const s = e.len * k / n, p = w.at(e, 1, s, side * (halfAt(e, s, side) + GAP + this.room(e, s) + .06)), ok = p.x > x0 - 2 && p.x < x1 + 2 && p.y > y0 - 2 && p.y < y1 + 2 && within(p.x, p.y) && p.z > g - 2 && p.z < z1 && !this.paved(p.x, p.y, g - 2, z1, GAP, undefined, 1) && !bends.some(q => (q[0] - p.x) ** 2 + (q[1] - p.y) ** 2 < q[2]); if (ok && run) wall(px, py, p.x, p.y, 3); run = ok; px = p.x; py = p.y; } }
      for (const end of [0, 1]) { if ((w.nodes.get(end ? e.b : e.a)?.length ?? 0) > 1) continue; const p = w.at(e, 1, end * e.len, 0); if (p.z < g - 2 || p.z > z1 || !within(p.x, p.y) || this.paved(p.x, p.y, g - 2, z1, GAP, e)) continue; const a = w.at(e, 1, end * e.len, e.hw), c = w.at(e, 1, end * e.len, -e.hw), f = (end ? 1 : -1) * (GAP + .1), X = Math.cos(p.h) * f, Y = Math.sin(p.h) * f; wall(a.x + X, a.y + Y, c.x + X, c.y + Y, 0); }
    }
  }

  /** Barriers of a road: steel and concrete rails, the fence in the middle, walls of bridges, cuttings and tunnels, as src/render draws them. */
  private road(e: Edge, bends: readonly [number, number, number][], at: Box4, row: Row) {
    const [x0, y0, x1, y1] = at, w = this.w, wall = (ax: number, ay: number, bx: number, by: number, half: number, z0: number, z1: number, joined: number) => { const l = Math.hypot(bx - ax, by - ay); if (l > .02) row((ax + bx) / 2, (ay + by) / 2, (bx - ax) / l, (by - ay) / l, l / 2, half, z0, z1, Solid.BARRIER, joined); }, v = w.side.of(e);
    for (const r of v.rows) for (let i = 3, p = r.p; i < p.length; i += 3) if (!(p[i] < x0 - 5 || p[i] > x1 + 5 || p[i + 1] < y0 - 5 || p[i + 1] > y1 + 5)) wall(p[i - 3], p[i - 2], p[i], p[i + 1], r.kind === Side.STEEL ? .13 : r.kind === Side.TUBE ? TUBE : .27, Math.min(p[i - 1], p[i + 2]) - .3, Math.max(p[i - 1], p[i + 2]) + .8, (i > 3 || !r.head ? 1 : 0) | (i < p.length - 3 || !r.tail ? 2 : 0));
    for (const f of v.fence) for (let i = 3; i < f.length; i += 3) if (!(f[i] < x0 - 5 || f[i] > x1 + 5 || f[i + 1] < y0 - 5 || f[i + 1] > y1 + 5)) wall(f[i - 3], f[i - 2], f[i], f[i + 1], .05, f[i + 2] - .3, f[i + 2] + 1.8, (i > 3 ? 1 : 0) | (i < f.length - 3 ? 2 : 0));
    if (!e.o.some(o => Math.abs(o) > .3)) return; const tun = !!(e.flags & (EF.TUNNEL | EF.COVERED)), n = Math.max(1, Math.ceil(e.len / 3));
    /** The wall from station k to k + 1, null where the road has none: level ground, or another road comes in at the same height. */
    const piece = (k: number, side: number) => { const q = at1(k, side, 1); if (!q || !cuts(q)) return q; const o = at1(k, side, 0); return o && !cuts(o) ? o : null; };
    /** Does a wall reach into the space of a car on any road, at any height? Then the lane wins. */
    const cuts = ({ a, b, z0, z1 }: { a: { x: number; y: number }; b: { x: number; y: number }; z0: number; z1: number }) => [0, .25, .5, .75, 1].some(u => this.paved(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, z0 - 1.5, z1 - .25, .05));
    const at1 = (k: number, side: number, wide: number) => {
      const s0 = e.len * k / n, s1 = e.len * (k + 1) / n, h0 = side * (halfAt(e, s0, side) + .2 + wide * this.room(e, s0)), h1 = side * (halfAt(e, s1, side) + .2 + wide * this.room(e, s1)), a = w.at(e, 1, s0, h0), b = w.at(e, 1, s1, h1); if (Math.max(a.x, b.x) < x0 - 4 || Math.min(a.x, b.x) > x1 + 4 || Math.max(a.y, b.y) < y0 - 4 || Math.min(a.y, b.y) > y1 + 4) return null;
      const up = Math.max(a.o, b.o), dn = Math.min(a.o, b.o), mz = (a.z + b.z) / 2; if (up < .3 && dn > -.3) return null; const m = w.at(e, 1, (s0 + s1) / 2, h0 + side * .7);
      if ([0, .25, .5, .75, 1].some(u => this.paved(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, mz - 1.6, mz + 1.6, .1)) || this.paved(m.x, m.y, mz - 1.6, mz + 1.6, -.1, e) || e.hw < 3.5 && bends.some(q => (q[0] - (a.x + b.x) / 2) ** 2 + (q[1] - (a.y + b.y) / 2) ** 2 < q[2])) return null; const ga = w.terrain(a.x, a.y), gb = w.terrain(b.x, b.y), low = Math.min(a.z, b.z);
      if (dn <= -.3 && (tun || up <= .3)) { let top = tun ? low + 4.4 : Math.max(ga, gb) + .9; for (const u of [0, .5, 1]) top = Math.min(top, this.under(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, low + 1.6, top + .5, e) - .4); return { a, b, z0: low - .3, z1: top }; }
      // A ramp stands on a bank of earth. Where the map lays a road beside it so close that the bank would reach into its lanes, only the wall on top is solid.
      const over = [0, .5, 1].some(u => this.paved(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, Math.min(ga, gb) - 1, low - 1, .1, e)), bank = up < 4.2 && !(e.flags & EF.BRIDGE && e.lev > 0 && up > 3); return { a, b, z0: over ? low + .1 : bank ? Math.min(ga, gb) - .4 : low - .4, z1: Math.max(a.z, b.z) + .95 };
    };
    for (const [f, t] of spans(e, at, box(e)[4] + 2)) for (const side of [1, -1]) { const k0 = Math.min(n - 1, Math.floor(f / e.len * n)), k1 = Math.min(n, Math.ceil(t / e.len * n) + 1); let last = piece(k0, side), prev = k0 > 0; for (let k = k0; k < k1; k++) { const next = k + 1 < n ? piece(k + 1, side) : null; if (last) { const { a, b, z0, z1 } = last, X = Math.cos(a.h) * .02, Y = Math.sin(a.h) * .02; wall(a.x - X, a.y - Y, b.x + X, b.y + Y, .18, z0, z1, (prev ? 1 : 0) | (next ? 2 : 0)); } prev = !!last; last = next; } }
  }

  /** Does a point of a car lie inside a house, outside of the road that goes through it? */
  inside(x: number, y: number, z: number): boolean {
    if (garageFloor(this.w, x, y, z) !== null || garageGap(x, y)) return false; /* its walls and columns are solids of their own */
    if (this.marks) for (const { b, x: mx, y: my, base, low } of this.marks.at(x, y)) { if (!low || x < b.minx || x > b.maxx || y < b.miny || y > b.maxy || !inRings(b.rings, x, y)) continue; const g = base ?? this.w.terrain(mx, my); if (z < g + b.h - .3 && z > g - 2 && !this.paved(x, y, g - 2, g + b.h, GAP, undefined, 1) && !this.bends(this.w.edgesNear(x, y)).some(q => (q[0] - x) ** 2 + (q[1] - y) ** 2 < q[2])) return true; }
    for (const { t, b } of this.w.buildingsNear(x, y)) { const X = x - t.ox, Y = y - t.oy; if (b.mh > 2 || X < b.minx || X > b.maxx || Y < b.miny || Y > b.maxy || !inRings(b.rings, X, Y)) continue; const g = this.w.terrain(x, y); if (z > g + b.h - .3 || z < g - 2) continue; if (b.gate ? !opened(b, x, y) : !this.paved(x, y, g - 2, g + b.h, GAP, undefined, 1) && !this.bends(this.w.edgesNear(x, y)).some(q => (q[0] - x) ** 2 + (q[1] - y) ** 2 < q[2])) return true; } return false;
  }
  /** Is a point in the air inside a solid, with a margin? For the camera. */
  hit(x: number, y: number, z: number, m: number): boolean {
    const { n, d } = this.near(x, y); for (let i = 0, q = 0; i < n; i++, q += SOLID_N) { if (z < d[q + 6] - m || z > d[q + 7] + m) continue; const dx = x - d[q], dy = y - d[q + 1], c = d[q + 2], s = d[q + 3]; if (!c && !s) { if (dx * dx + dy * dy < (d[q + 4] + m) ** 2) return true; } else if (Math.abs(dx * c + dy * s) < d[q + 4] + m && Math.abs(dy * c - dx * s) < d[q + 5] + m) return true; } return false;
  }
}

const F = [0, 0, 0, 0, 0, 0, 0, 0];
/** Separating axes for a car box and row q of a list: the shortest way out for the car. Writes into p, no memory is taken. The way along a wall that goes on is never the way out. */
export function touches(x: number, y: number, c: number, s: number, hl: number, hw: number, d: Float64Array, q: number, p: Push): boolean {
  const dx = x - d[q], dy = y - d[q + 1], L = d[q + 4], W = d[q + 5], R = Math.hypot(hl, hw); let C = d[q + 2], S = d[q + 3]; const post = !C && !S; if (post) { C = c; S = s; } const along = dx * C + dy * S, across = dy * C - dx * S; if (Math.abs(along) > L + R || Math.abs(across) > W + R) return false;
  F[0] = c; F[1] = s; F[2] = -s; F[3] = c; F[4] = C; F[5] = S; F[6] = -S; F[7] = C; const cc = Math.abs(c * C + s * S), cs = Math.abs(c * S - s * C), joined = d[q + 9]; let best = Infinity, bi = 0, bs = 1;
  for (let i = 0; i < (post ? 4 : 8); i += 2) {
    const ux = F[i], uy = F[i + 1], v = dx * ux + dy * uy, ra = i === 0 ? hl : i === 2 ? hw : i === 4 ? hl * cc + hw * cs : hl * cs + hw * cc, rb = i === 4 ? L : i === 6 ? W : i === 0 ? L * cc + W * cs : L * cs + W * cc, o = ra + rb - Math.abs(v); if (o <= 0) return false;
    if (joined && Math.abs(ux * C + uy * S) > .8 && joined & (along < 0 ? 1 : 2)) continue; if (o < best - 1e-9) { best = o; bi = i; bs = v < 0 ? -1 : 1; }
  }
  if (best === Infinity) return false; const nx = F[bi] * bs, ny = F[bi + 1] * bs; p.nx = nx; p.ny = ny; p.d = best;
  // Where they touch: the corner that is deepest, or the middle of the face when it lies flat.
  const tx = -ny, ty = nx, fn = c * nx + s * ny, sn = -s * nx + c * ny, face = Math.abs(fn) < .06 || Math.abs(sn) < .06, ct = Math.abs(c * tx + s * ty) * hl + Math.abs(-s * tx + c * ty) * hw, wt = post ? L : Math.abs(C * tx + S * ty) * L + Math.abs(-S * tx + C * ty) * W, m = d[q] * tx + d[q + 1] * ty, o = x * tx + y * ty;
  let k: number; if (face) k = (Math.max(o - ct, m - wt) + Math.min(o + ct, m + wt)) / 2; else { const f = -Math.sign(fn) * hl, g = -Math.sign(sn) * hw; k = Math.max(m - wt, Math.min(m + wt, (x + c * f - s * g) * tx + (y + s * f + c * g) * ty)); }
  const e = Math.abs(fn) * hl + Math.abs(sn) * hw, a = x * nx + y * ny - e; p.x = nx * a + tx * k; p.y = ny * a + ty * k; return true;
}
