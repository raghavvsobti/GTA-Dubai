import { hyp } from './hyp';
import { EF, type Dir, type Edge, type SignalController, type Tile } from './types';
import { angle, laneCentre, type World } from './world';
import { boxHit } from './vehicle';

/** Answers of Ways.pose and Ways.corner. A place that asks many times in a picture gives one of its own to fill. */
export interface Pose { x: number; y: number; h: number }
export interface Corner { out: number; into: number; lat: number }
const C: Corner = { out: .5, into: .5, lat: .5 };
export interface Step { edge: Edge; dir: Dir; turn: number }
/** One way on from the end of a road: through every piece of the junction to the first road behind it. */
export interface Move { hops: Step[]; turn: number; /** lanes that allow it */ ok: boolean[]; anyLane: boolean }
/** Road ends that share one crossing area. Cars enter it only when their whole way through is free. */
export interface Zone { id: number; nodes: Set<number>; ring: boolean; best: number }
/** The path of a car body through a zone, one pose per metre, from the hold line until its tail is out. */
export interface Way { id: number; /** the part behind the hinge of a vehicle that bends */ rear: { x: Float32Array; y: Float32Array; h: Float32Array; len: number } | null; zone: Zone; from: number; n: number; x: Float32Array; y: Float32Array; z: number; h: Float32Array; /** how far before the end of the first road the front holds */ hold: number; len: number; wid: number; /** the lane it leaves into */ out: Step; lane: number; /** metres until the front is on the last road */ outAt: number; rank: number; turn: number; hops: Step[] }
export interface Signal { c: SignalController; phase: number; s: number }
export interface Join { edge: Edge; dir: Dir; lane: number; len: number; first: boolean }
export interface Clash { a0: number; a1: number; b0: number; b1: number }

export const key = (e: Edge, d: Dir) => e.id * 2 + (d === 1 ? 0 : 1);
export const lanesOf = (e: Edge, d: Dir) => Math.max(1, d === 1 ? e.lf : e.lb);
export const rank = (e: Edge) => e.flags & EF.ROUNDABOUT ? -1 : e.cls + (e.flags & EF.LINK ? .5 : 0);
const real = (e: Edge) => e.cls <= 7 && !(e.flags & EF.PRIVATE);
/** Sizes that share a worked out way through a junction: length, width, length behind the hinge. */
const SIZES: [number, number, number][] = [[2.5, .95, 0], [5.4, 2, 0], [7.2, 2.2, 0], [9.6, 2.5, 0], [13.1, 2.55, 0], [99, 2.55, 0], [4.5, 2.55, 12.1], [10.4, 2.55, 7.6]];
const endNode = (e: Edge, d: Dir) => d === 1 ? e.b : e.a;

/** What the road network allows: turns, lanes and the shared area of each junction. Everything is worked out once, when a car first asks. */
export class Ways {
  private sg = new Map<number, Signal>(); private hub = new Map<number, SignalController>(); private tiles = new Map<string, Tile>();
  private su = new Map<number, Step[]>(); private pr = new Map<number, { edge: Edge; dir: Dir }[]>(); private zo = new Map<number, Zone | null>(); private mv = new Map<number, Move[]>(); private hp = new Map<number, number>(); private sh = new Map<number, number>(); private wy = new Map<string, Way>(); private cl = new Map<number, Clash | null>(); private jn = new Map<number, Join[]>(); private hd = new Map<number, number>(); private tp = new Map<number, number[]>(); private ow = new Map<number, [number, number]>(); private seq = 0;
  constructor(private w: World) {}

  /** Forgets what touches map tiles that came or went. Cars are never near those, so nothing they use changes. */
  sync(): boolean {
    const T = this.w.tiles, had = this.tiles; let same = had.size === T.size; if (same) for (const [k, t] of T) if (had.get(k) !== t) { same = false; break; } if (same) return false;
    const go: Tile[] = []; for (const [k, t] of had) if (T.get(k) !== t) go.push(t); for (const [k, t] of T) if (had.get(k) !== t) go.push(t); this.tiles = new Map(T);
    this.sg.clear(); this.hub.clear(); for (const t of T.values()) for (const c of t.signals) for (const q of c.ap) { const e = this.w.edges.get(q.edge); if (e) { this.sg.set(q.edge * 2 + (q.dir === 1 ? 0 : 1), { c, phase: q.phase, s: q.s }); this.hub.set(endNode(e, q.dir), c); } }
    const drop = (e: Edge) => { for (const k of [e.id * 2, e.id * 2 + 1]) { this.su.delete(k); this.pr.delete(k); this.mv.delete(k); this.hd.delete(k); this.as.delete(k); this.bl.delete(k); this.fl.delete(e.id); } }, node = (n: number, deep: number) => { for (const m of this.zo.get(n)?.nodes ?? [n]) { this.zo.delete(m); for (const e of this.w.nodes.get(m) ?? []) { drop(e); if (deep) node(e.a === m ? e.b : e.a, deep - 1); } } };
    if (this.zo.size || this.su.size) for (const t of go) for (const e of t.edges) { drop(e); for (const n of [e.a, e.b]) if (this.zo.has(n) || this.w.nodes.get(n)?.some(q => q.tile !== e.tile)) node(n, 1); }
    this.wy.clear(); this.cl.clear(); this.jn.clear(); this.ow.clear(); this.tp.clear(); return true;
  }
  /** World.at without the height, which costs most of the time there. The road goes on straight before its start and after its end.
   *  A road is a chain of straight pieces. A lane beside the middle line meets the corner on the line that halves it, so it has no gap there: with the piece alone a car jumped by up to half a metre at each corner of a bend. */
  pose(e: Edge, d: Dir, s: number, lat: number, p: Pose = { x: 0, y: 0, h: 0 }): Pose {
    const S = e.s, q = Math.max(0, Math.min(e.len, d === 1 ? s : e.len - s)); let i = 1, hi = S.length - 1; while (i < hi) { const m = i + hi >> 1; if (S[m] < q) i = m + 1; else hi = m; }
    const l = S[i] - S[i - 1] || 1e-6, t = ((d === 1 ? s : e.len - s) - S[i - 1]) / l, ex = e.x[i] - e.x[i - 1], ey = e.y[i] - e.y[i - 1], L = d === 1 ? lat : -lat, nx = ey / l, ny = -ex / l; let gx = nx, gy = ny;
    if (L && t >= 0 && t <= 1) { let ax = nx, ay = ny, bx = nx, by = ny; if (i > 1) { const m = S[i - 1] - S[i - 2] || 1e-6, mx = (e.y[i - 1] - e.y[i - 2]) / m, my = (e.x[i - 2] - e.x[i - 1]) / m, c = 1 + mx * nx + my * ny; if (c > .6) { ax = (mx + nx) / c; ay = (my + ny) / c; } } if (i < S.length - 1) { const m = S[i + 1] - S[i] || 1e-6, mx = (e.y[i + 1] - e.y[i]) / m, my = (e.x[i] - e.x[i + 1]) / m, c = 1 + mx * nx + my * ny; if (c > .6) { bx = (mx + nx) / c; by = (my + ny) / c; } } gx = ax + (bx - ax) * t; gy = ay + (by - ay) * t; }
    p.x = e.x[i - 1] + ex * t + gx * L; p.y = e.y[i - 1] + ey * t + gy * L; p.h = Math.atan2(ey, ex) + (d === 1 ? 0 : Math.PI); return p;
  }
  /** How much the road turns between two places, in radians: the headings of pose there, without the rest. */
  turns(e: Edge, d: Dir, s0: number, s1: number): number {
    const S = e.s, n = S.length - 1; if (n < 2) return 0; let i = 0, j = 0; for (let k = 0; k < 2; k++) { const s = k ? s1 : s0, q = Math.max(0, Math.min(e.len, d === 1 ? s : e.len - s)); let lo = 1, hi = n; while (lo < hi) { const m = lo + hi >> 1; if (S[m] < q) lo = m + 1; else hi = m; } if (k) j = lo; else i = lo; }
    return i === j ? 0 : Math.abs(angle(Math.atan2(e.y[j] - e.y[j - 1], e.x[j] - e.x[j - 1]) - Math.atan2(e.y[i] - e.y[i - 1], e.x[i] - e.x[i - 1])));
  }
  /** Where the lane you are in meets the lane you turn into: `out` metres after the end of this road (before it in a right turn), `into` metres from the start of the next one. */
  corner(e: Edge, d: Dir, lat: number, s: Step, l: number, r: Corner = { out: 0, into: 0, lat: 0 }): Corner {
    const E = this.tip(e, d), S = this.tip(s.edge, s.dir), nl = laneCentre(s.edge, s.dir, l), t = angle(S[7] - E[3]), c = S[5], k = S[6], dx = E[0] - E[2] * lat - S[4], dy = E[1] + E[8] * lat - S[9], on = dx * c + dy * k, side = dx * k - dy * c, m = Math.sin(t), far = s.edge.len * .45;
    if (Math.abs(s.turn) >= .5 && Math.abs(t) > .4 && Math.abs(t) < 2.7) { const out = (nl - side) / m, into = on + out * Math.cos(t); if (Math.abs(out) < 16 && Math.abs(into) < 16) { r.out = Math.max(-e.len * .45, out); r.into = Math.min(far, into); r.lat = nl; return r; } }
    /* back at a dead end: a half circle before the end, see axle */ if (s.edge === e && s.dir === -d) { r.out = 0; r.into = Math.min(Math.PI * Math.max(.5, (lat + nl) / 2), e.len * .45); r.lat = nl; return r; }
    if (Math.abs(s.turn) > 2.6) { r.out = r.into = 0; r.lat = nl; return r; }
    r.out = 0; r.into = Math.max(-8, Math.min(far, on)); r.lat = Math.abs(side) < s.edge.hw + 14 ? side : nl; return r;
  }
  /** Both ends of a road once and for all: x, y, sin, heading at its end, then x, cos, sin, heading at its start, cos at the end, y at the start. */
  private tip(e: Edge, d: Dir): number[] { const k = key(e, d); let t = this.tp.get(k); if (!t) { const p = this.pose(e, d, e.len, 0), q = this.pose(e, d, 0, 0); this.tp.set(k, t = [p.x, p.y, -Math.sin(p.h), p.h, q.x, Math.cos(q.h), Math.sin(q.h), q.h, -Math.cos(p.h), q.y]); } return t; }
  /** The front axle, which may already be on the next road. */
  axle(e: Edge, d: Dir, l: number, s: number, lat: number, hops: Step[], i = 0, p?: Pose): Pose {
    for (let n = hops[i]; n && s > e.len - 16; n = hops[++i]) { const nl = this.hop(e, d, l, n), c = this.corner(e, d, lat, n, nl, C); if (s < e.len + c.out) { if (n.edge === e && n.dir === -d && s > e.len - c.into) { const f = (s - e.len + c.into) / c.into * Math.PI, R = (lat + c.lat) / 2, q = this.pose(e, d, e.len - c.into + R * Math.sin(f), lat - R + R * Math.cos(f), p); q.h += f; return q; } break; } s += c.into - e.len - c.out; e = n.edge; d = n.dir; l = nl; lat = c.lat; } return this.pose(e, d, s, lat, p);
  }
  signal(e: Edge, d: Dir) { return this.sg.get(key(e, d)); }
  /** The light of the junction at the end of this road, or the one of a crossing far before it, where cars only stop at the line. */
  main(e: Edge, d: Dir) { const s = this.signal(e, d); return s && e.len - s.s <= 45 ? s : undefined; }
  mid(e: Edge, d: Dir) { const s = this.signal(e, d); return s && e.len - s.s > 45 ? s : undefined; }
  succ(e: Edge, d: Dir): Step[] { const k = key(e, d); let l = this.su.get(k); if (!l) { l = this.w.next(e, d).filter(q => real(q.edge) && Math.abs(q.turn) < 2.8); l.sort((a, b) => Math.abs(a.turn) - Math.abs(b.turn)); this.su.set(k, l); } return l; }
  pred(e: Edge, d: Dir) { const k = key(e, d); let l = this.pr.get(k); if (!l) { l = []; const n = d === 1 ? e.a : e.b; for (const q of this.w.nodes.get(n) ?? []) { if (q.b === n && q !== e) l.push({ edge: q, dir: 1 }); if (q.a === n && q !== e && !(q.flags & EF.ONEWAY)) l.push({ edge: q, dir: -1 }); } this.pr.set(k, l); } return l; }

  /** A road end where paths cross. Where roads only split, or join side by side, there is no crossing area. */
  private crosses(n: number) {
    const l = (this.w.nodes.get(n) ?? []).filter(real); if (l.length < 3) return false; const hs: number[] = []; let outs = 0;
    for (const e of l) { if (e.b === n) hs.push(this.w.at(e, 1, e.len, 0).h); if (e.a === n && !(e.flags & EF.ONEWAY)) hs.push(this.w.at(e, -1, e.len, 0).h); if (e.a === n) outs++; if (e.b === n && !(e.flags & EF.ONEWAY)) outs++; }
    // Two roads in and two out weave through each other. So do the lanes of a roundabout where a road leaves it.
    return outs > 0 && (outs > 1 && l.some(e => e.b === n && e.flags & EF.ROUNDABOUT && e.lf > 1) || hs.length > 1 && outs > 1 && l.length > 3 || hs.some(a => hs.some(b => Math.abs(angle(a - b)) > .6)));
  }
  /** A split between two short links that both lead to crossings, like the point of a small traffic island. */
  private loops(n: number) { const l = (this.w.nodes.get(n) ?? []).filter(e => real(e) && e.len < 16); return l.length > 1 && l.filter(e => this.crosses(e.a === n ? e.b : e.a)).length > 1; }
  zone(n: number): Zone | null {
    const was = this.zo.get(n); if (was !== undefined) return was; const W = this.w, c = this.hub.get(n); if (!c && !this.crosses(n)) { this.zo.set(n, null); return null; }
    const nodes = new Set([n]), todo = [n]; const cx = c?.x ?? 0, cy = c?.y ?? 0, r = c ? c.r * 1.05 + 1 : 0;
    while (todo.length && nodes.size < 16) { const m = todo.pop()!; for (const e of W.nodes.get(m) ?? []) {
      if (!real(e) || this.sg.has(e.id * 2) || this.sg.has(e.id * 2 + 1)) continue; const o = e.a === m ? e.b : e.a; if (nodes.has(o) || this.zo.get(o)) continue; const q = o === e.a ? 0 : e.x.length - 1, inside = c && hyp(e.x[q] - cx, e.y[q] - cy) < r;
      if (inside || e.len < 16 && (this.hub.has(o) ? this.hub.get(o) === c : this.crosses(o) || this.loops(o))) { nodes.add(o); todo.push(o); } } }
    let ring = false, best = 99; for (const m of nodes) for (const e of W.nodes.get(m) ?? []) if (real(e)) { if (e.flags & EF.ROUNDABOUT) ring = true; best = Math.min(best, rank(e)); } const z: Zone = { id: ++this.seq, nodes, ring, best }; for (const m of nodes) this.zo.set(m, z); return z;
  }
  zoneAt(e: Edge, d: Dir) { return this.zone(endNode(e, d)); }
  inside(e: Edge, z: Zone) { return z.nodes.has(e.a) && z.nodes.has(e.b) && e.len < 70 && !this.sg.has(e.id * 2) && !this.sg.has(e.id * 2 + 1); }
  interior(e: Edge) { const z = this.zone(e.a); return !!z && this.inside(e, z); }

  moves(e: Edge, d: Dir): Move[] {
    const k = key(e, d); let out = this.mv.get(k); if (out) return out; out = []; const z = this.zoneAt(e, d), n = lanesOf(e, d), h0 = this.w.at(e, d, e.len, 0).h;
    if (!z) for (const s of this.succ(e, d)) out.push({ hops: [s], turn: s.turn, ok: [], anyLane: false });
    else { const back: Move[] = [], end = endNode(e, d), walk = (ce: Edge, cd: Dir, hops: Step[], seen: number[]) => { if (hops.length > 7 || out!.length > 24) return; for (const s of this.succ(ce, cd)) { const m = endNode(s.edge, s.dir), l = [...hops, s]; if (s.edge === e) continue; if (this.inside(s.edge, z)) { /* a circle at the end of a street: round it and back */ const home = m === end ? this.succ(s.edge, s.dir).find(q => q.edge === e) : undefined; if (home && hops.length) back.push({ hops: [...l, home], turn: Math.PI, ok: [], anyLane: true }); if (!seen.includes(m)) walk(s.edge, s.dir, l, [...seen, m]); } else out!.push({ hops: l, turn: angle(this.w.at(s.edge, s.dir, Math.min(4, s.edge.len), 0).h - h0), ok: [], anyLane: false }); } }; walk(e, d, [], [end]); if (!out.length) out = back; }
    // The same road can be reached around both sides of an island. The shorter way wins.
    out = out.filter((a, i) => !out!.some((b, j) => i !== j && b.hops.at(-1)!.edge === a.hops.at(-1)!.edge && b.hops.at(-1)!.dir === a.hops.at(-1)!.dir && (b.hops.length < a.hops.length || b.hops.length === a.hops.length && j < i)));
    if (!out.length && !(e.flags & EF.ONEWAY)) out = [{ hops: [{ edge: e, dir: -d as Dir, turn: Math.PI }], turn: Math.PI, ok: [], anyLane: true }];
    // The way that bends least goes on. The others leave it to the right or to the left, from the lanes on that side, so no two cars side by side cross.
    const tags = d === 1 ? e.turnF : e.turnB, away = (m: Move) => Math.abs(m.turn) + (!z && !(e.flags & EF.LINK) && m.hops[0].edge.flags & EF.LINK ? .1 : 0), on = out.reduce((a, b) => away(b) < away(a) || away(b) === away(a) && b.hops[0].edge.id < a.hops[0].edge.id ? b : a, out[0]), bend = z ? .25 : .02, fork = on && Math.abs(on.turn) < .6;
    /* a slip road may start straight on but beside the road */ const off = (m: Move) => { if (!on || m === on || Math.abs(m.turn - on.turn) > .4) return 0; const s = m.hops.at(-1)!, r = on.hops.at(-1)!, at = (u: number) => { const p = this.pose(s.edge, s.dir, u, 0), q = this.pose(r.edge, r.dir, u, 0); return (p.x - q.x) * Math.sin(q.h) - (p.y - q.y) * Math.cos(q.h); }, y = at(0), y1 = at(Math.min(20, s.edge.len, r.edge.len)); return !z && Math.abs(y) > 1.7 ? y : Math.abs(y1) > 2.5 ? y1 : 0; };
    const side = (m: Move) => Math.abs(m.turn) > 2.4 ? 'reverse' : fork ? off(m) ? off(m) > 0 ? 'right' : 'left' : m === on || Math.abs(m.turn - on.turn) < bend ? 'through' : m.turn > on.turn ? 'left' : 'right' : m.turn > 0 ? 'left' : 'right', both = out.some(m => side(m) === 'left') && out.some(m => side(m) === 'right');
    for (const m of out) {
      // The inner lane of a roundabout may leave it too, once the outer lane is clear.
      m.ok = Array(n).fill(true); if (n === 1 || out.length < 2 || e.flags & EF.ROUNDABOUT && !(m.hops[m.hops.length - 1].edge.flags & EF.ROUNDABOUT)) continue; const s = side(m), sharp = Math.abs(m.turn) > .6;
      if (tags?.length === n && tags.some(l => l.length) && (sharp || s === 'through')) { const ok = tags.map(l => s === 'through' ? !l.length || l.some(t => t === 'through') : l.some(t => t.includes(s))); m.ok = ok.some(Boolean) ? ok : ok.map((_, l) => s === 'right' ? l === n - 1 : s === 'through' ? true : l === 0); continue; }
      if (fork) { const main = Math.min(n, lanesOf(on.hops[0].edge, on.hops[0].dir)), w = sharp ? 1 : Math.max(1, Math.min(lanesOf(m.hops[0].edge, m.hops[0].dir), n + 1 - main)); if (s !== 'through') m.ok = m.ok.map((_, l) => s === 'right' ? l >= n - w : l < w); }
      else if (both) m.ok = m.ok.map((_, l) => s === 'right' ? l >= n >> 1 : l < Math.max(1, n >> 1)); else if (s === 'reverse') m.ok = m.ok.map((_, l) => l === 0);
    }
    // Outside junctions nobody crosses the lane beside it: a lane belongs to one road, or to both when it lies between them.
    if (!z && n > 1 && on) for (const m of out) if (m !== on) { const s = side(m); on.ok = on.ok.map((g, l) => g && (s === 'right' ? l <= m.ok.indexOf(true) : s === 'left' ? l >= m.ok.lastIndexOf(true) : true)); }
    if (on && !on.ok.some(Boolean)) on.ok[0] = true;
    this.mv.set(k, out); return out;
  }

  /** The lane a car reaches on the next road. Sharp turns keep the order of the lanes, all others go on where the lane points. */
  hop(e: Edge, d: Dir, l: number, s: Step): number {
    const k = (key(e, d) * 8 + l) * 1048576 + key(s.edge, s.dir), was = this.hp.get(k); if (was !== undefined) return was; const n = lanesOf(e, d), m = lanesOf(s.edge, s.dir), o = this.succ(e, d); let r = 0;
    if (Math.abs(s.turn) > .6) r = mapLane(l, n, m, s.turn); else if (o.length > 1 && o[0].edge !== s.edge) r = o[0].turn > s.turn ? Math.max(0, m - 1 - (n - 1 - l)) : Math.min(m - 1, l); else { const q = this.w.at(e, d, e.len, laneCentre(e, d, l)); let b = 1e9; for (let j = 0; j < m; j++) { const o = this.w.at(s.edge, s.dir, 0, laneCentre(s.edge, s.dir, j)), v = hyp(o.x - q.x, o.y - q.y); if (v < b - .01) { b = v; r = j; } } }
    this.hp.set(k, r); return r;
  }
  /** Metres to the right that line a car up with its lane on the next road. */
  shift(e: Edge, d: Dir, l: number, s: Step | null): number {
    if (!s || Math.abs(s.turn) > .6) return 0; const k = (key(e, d) * 8 + l) * 1048576 + key(s.edge, s.dir), was = this.sh.get(k); if (was !== undefined) return was;
    const q = this.w.at(e, d, e.len, laneCentre(e, d, l)), t = this.w.at(s.edge, s.dir, .5, laneCentre(s.edge, s.dir, this.hop(e, d, l, s))), v = (t.x - q.x) * Math.sin(q.h) - (t.y - q.y) * Math.cos(q.h), o = d === 1 ? e.lb : e.lf, r = Math.abs(v) >= 2.6 || v < 0 && o > 0 && l === 0 ? 0 : v; this.sh.set(k, r); return r; // never towards oncoming cars
  }

  /** Lanes that come together with this one at the end of the road, outside junctions: they reach the same lane, or run too close to be used side by side. `len` is how far before the end that starts, `first` says that this lane has the right of way. */
  joins(e: Edge, d: Dir, lane: number, s: Step): Join[] {
    const k = (key(e, d) * 8 + lane) * 1048576 + key(s.edge, s.dir); let l = this.jn.get(k); if (l) return l; l = []; this.jn.set(k, l); const t = this.hop(e, d, lane, s), off = (f: Edge, fd: Dir, j: number) => { const q = this.w.at(f, fd, f.len, laneCentre(f, fd, j)), o = this.w.at(s.edge, s.dir, 0, laneCentre(s.edge, s.dir, t)); return rank(f) * 10 + hyp(q.x - o.x, q.y - o.y) + key(f, fd) % 7 * .001 + j * .0001; }, mine = off(e, d, lane), h = this.w.at(e, d, e.len, 0).h;
    for (const p of this.pred(s.edge, s.dir)) { if (!real(p.edge) || Math.abs(angle(this.w.at(p.edge, p.dir, p.edge.len, 0).h - h)) > .7) continue; for (let j = 0; j < lanesOf(p.edge, p.dir); j++) {
      const same = p.edge === e && p.dir === d; if (same && (j === lane || !this.moves(e, d).some(m => m.ok[j] && m.hops[0].edge === s.edge && m.hops[0].dir === s.dir))) continue; let goes = false; for (const q of this.succ(p.edge, p.dir)) if (this.hop(p.edge, p.dir, j, q) === t && q.edge === s.edge && q.dir === s.dir) goes = true; if (same) { if (goes) l.push({ edge: e, dir: d, lane: j, len: 20, first: mine < off(e, d, j) }); continue; }
      let len = goes ? 3 : 0; const ps = this.succ(p.edge, p.dir).find(q => q.edge === s.edge && q.dir === s.dir) ?? null, near = (u: number) => Math.max(0, 1 - u / 16), /* the map cuts the road beside into pieces: go on with the piece before it */ prev = this.pred(p.edge, p.dir).find(q => real(q.edge) && q.edge !== e && lanesOf(q.edge, q.dir) === lanesOf(p.edge, p.dir) && Math.abs(angle(this.w.at(q.edge, q.dir, q.edge.len, 0).h - this.w.at(p.edge, p.dir, 0, 0).h)) < .3);
      for (let u = 0; u < Math.min(260, e.len, p.edge.len + (prev?.edge.len ?? 0)); u += 2) { const a = this.w.at(e, d, e.len - u, laneCentre(e, d, lane) + this.shift(e, d, lane, s) * near(u)), g = this.w.project(p.edge, a.x, a.y), f = prev && (p.dir === 1 ? g.s : p.edge.len - g.s) < .5 ? prev : p, q = f === p ? g : this.w.project(f.edge, a.x, a.y), y = Math.abs((f.dir === 1 ? q.lat : -q.lat) - laneCentre(f.edge, f.dir, j) - (f === p ? this.shift(p.edge, p.dir, j, ps) * near(u) : 0)); if (Math.abs(a.z - this.w.at(f.edge, 1, q.s, 0).z) < 3 && y < 2.6 + Math.min(1, 3 * Math.abs(Math.sin(a.h - q.h)))) len = u + 2; else if (u > len + 30) break; }
      if (len) l.push({ edge: p.edge, dir: p.dir, lane: j, len, first: mine < off(p.edge, p.dir, j) });
    } }
    return l;
  }

  /** How far the lane beside the median keeps to the right, where the map draws the road that comes the other way too close. */
  aside(e: Edge, d: Dir, l: number, s: number): number {
    if (l > 1 || e.flags & EF.ROUNDABOUT) return 0; const k = key(e, d); let t = this.as.get(k); if (t === undefined) {
      t = null; const n = Math.max(1, Math.ceil(e.len / 6)); for (let i = 0; i <= n; i++) {
        const s = e.len * i / n, q = this.w.at(e, d, s, laneCentre(e, d, 0)); let need = !(e.flags & EF.ONEWAY) && Math.abs(angle(this.w.at(e, d, s + 9, 0).h - this.w.at(e, d, s - 9, 0).h)) > .7 ? .6 : 0; /* a corner in the middle of a road */ for (const o of this.w.edgesNear(q.x, q.y)) { if (o === e || !real(o)) continue; const p = this.w.project(o, q.x, q.y); if (Math.abs(p.lat) > o.hw + 2 || p.s < .5 || p.s > o.len - .5) continue; for (const od of o.flags & EF.ONEWAY ? [1 as Dir] : [1 as Dir, -1 as Dir]) { const h = this.w.at(o, od, od === 1 ? p.s : o.len - p.s, 0); if (Math.cos(h.h - q.h) > -.9 || Math.abs(h.z - q.z) > 2.5) continue; const lat = od === 1 ? p.lat : -p.lat, D = Math.abs(lat - laneCentre(o, od, 0)); if (D < 2.5) need = Math.max(need, (2.5 - D) / 2 + (lat < laneCentre(o, od, 0) ? 0 : D)); } }
        if (need > .05) (t ??= new Float32Array(n + 1))[i] = Math.min(1.3, need);
      } this.as.set(k, t);
    }
    if (!t) return 0; const u = Math.max(0, Math.min(1, s / e.len)) * (t.length - 1), i = Math.floor(u), m = t[i] + ((t[i + 1] ?? t[i]) - t[i]) * (u - i); return l ? m * .6 : m;
  }
  private as = new Map<number, Float32Array | null>();
  /** This way leads nowhere but back: a dead end, a road where the map only has one-way roads that come out, or the way to a `flat` one. */
  blind(e: Edge, d: Dir, deep = 8): boolean {
    const k = key(e, d), was = deep === 8 ? this.bl.get(k) : undefined; if (was !== undefined) return was; const l = this.succ(e, d), end = this.w.at(e, d, e.len, 0), r = (l.length > 0 || [5, 170].every(u => this.w.tiles.has(`${Math.floor((end.x + u * Math.cos(end.h)) / 1000)}_${Math.floor((end.y + u * Math.sin(end.h)) / 1000)}`))) && l.every(q => Math.abs(q.turn) > 2.7 || this.flat(q.edge) || deep > 1 && this.blind(q.edge, q.dir, deep - 1)) || l.length > 0 && this.moves(e, d).every(m => m.hops[m.hops.length - 1].edge === e); if (deep === 8) this.bl.set(k, r); return r;
  }
  private bl = new Map<number, boolean>();
  /** The map draws this road through another one at the same height, where in reality one of them is a bridge. Cars would drive through each other, so traffic keeps off the bridge, or off the smaller road. */
  flat(e: Edge): boolean {
    const was = this.fl.get(e.id); if (was !== undefined) return was; let r = false; const seen = new Set<Edge>([e]);
    for (let s = 0; s <= e.len && !r; s += 20) { const p = this.w.at(e, 1, s, 0); for (const f of this.w.edgesNear(p.x, p.y)) {
      if (seen.has(f)) continue; seen.add(f); if (!real(f) || f.cls > 7 || f.a === e.a || f.a === e.b || f.b === e.a || f.b === e.b) continue; const bridge = (q: Edge) => +!!(q.flags & EF.BRIDGE); if ((bridge(e) - bridge(f) || e.cls - f.cls || e.id - f.id) < 0) continue;
      for (let i = 0; i + 1 < e.x.length && !r; i++) for (let j = 0; j + 1 < f.x.length; j++) { const dx = e.x[i + 1] - e.x[i], dy = e.y[i + 1] - e.y[i], gx = f.x[j + 1] - f.x[j], gy = f.y[j + 1] - f.y[j], D = dx * gy - dy * gx; if (Math.abs(D) < 1e-9) continue; const ux = f.x[j] - e.x[i], uy = f.y[j] - e.y[i], a = (ux * gy - uy * gx) / D, b = (ux * dy - uy * dx) / D; if (a <= 0 || a >= 1 || b <= 0 || b >= 1) continue; const x = e.x[i] + a * dx, y = e.y[i] + a * dy; if (Math.abs(this.w.at(e, 1, this.w.project(e, x, y).s, 0).z - this.w.at(f, 1, this.w.project(f, x, y).s, 0).z) < 3) { r = true; break; } }
      if (r) break; } }
    this.fl.set(e.id, r); return r;
  }
  private fl = new Map<number, boolean>();
  /** The part of a lane that no road beside it touches, from and to in metres. Roads that split or join share ground for a while; cars neither appear nor change lanes there. */
  own(e: Edge, d: Dir, l: number): [from: number, to: number] {
    const k = key(e, d) * 8 + l, was = this.ow.get(k); if (was) return was; let from = 0, to = e.len;
    for (const p of this.pred(e, d)) for (const q of this.succ(p.edge, p.dir)) if (q.edge !== e && Math.abs(angle(this.w.at(q.edge, q.dir, 0, 0).h - this.w.at(e, d, 0, 0).h)) < .8) for (let u = 0; u < Math.min(100, e.len, q.edge.len); u += 2) { const a = this.w.at(e, d, u, laneCentre(e, d, l)), f = this.w.project(q.edge, a.x, a.y); if (Math.abs(a.z - this.w.at(q.edge, 1, f.s, 0).z) < 3 && Math.abs(f.lat) < q.edge.hw + .9) from = Math.max(from, u + 4); else if (u > from + 20) break; }
    if (!this.zoneAt(e, d)) for (const s of this.succ(e, d)) for (const j of this.joins(e, d, l, s)) to = Math.min(to, e.len - j.len - 3); const r: [number, number] = [from, to]; this.ow.set(k, r); return r;
  }

  /** Metres between the hold line and the end of the road: behind the paint, and clear of every car that drives through the junction beside it. */
  hold(e: Edge, d: Dir): number {
    const k = key(e, d), was = this.hd.get(k); if (was !== undefined) return was; const s = this.main(e, d), base = this.line(e, d); let h = base; const z = this.zoneAt(e, d);
    if (z) { const W: Way[] = [], side: Step[] = [], order = (q: Edge, qd: Dir) => rank(q) * 100 - lanesOf(q, qd) * 10 + q.id * 1e-8, H = this.w.at(e, d, e.len, 0).h; for (const n of z.nodes) for (const q of this.w.nodes.get(n) ?? []) for (const qd of [1, -1] as Dir[]) { if (!real(q) || q === e && qd !== d || (qd === 1 ? q.b : q.a) !== n || qd === -1 && q.flags & EF.ONEWAY || this.inside(q, z)) continue; if (!s && q !== e && order(q, qd) < order(e, d) && Math.abs(angle(this.w.at(q, qd, q.len, 0).h - H)) < .7) side.push({ edge: q, dir: qd, turn: 0 }); for (const m of this.moves(q, qd)) { const o = m.hops[m.hops.length - 1]; if (q === e && o.edge !== e) continue; if (o.edge !== e || o.dir === -d) for (const l of new Set([0, lanesOf(q, qd) - 1])) if (m.ok[l]) W.push(this.way(q, qd, l, m.hops, z, this.line(q, qd), 5, 2)); } }
      const P = this.pred(e, d).filter(q => real(q.edge)), short = e.len < 20 && P.length === 1 && Math.abs(angle(this.w.at(P[0].edge, P[0].dir, P[0].edge.len, 0).h - this.w.at(e, d, 0, 0).h)) < .3 && lanesOf(P[0].edge, P[0].dir) === lanesOf(e, d) && !this.zoneAt(P[0].edge, P[0].dir), top = Math.min(short ? e.len + 9 : e.len * .7, s ? base + 8 : 16), L = lanesOf(e, d);
      // A minor road drawn inside the lanes of the main road beside it: wait before the two overlap.
      const over = (u: number) => side.some(q => { for (let l = 0; l < L; l++) { const c = this.w.at(e, d, u, laneCentre(e, d, l)), p = this.w.project(q.edge, c.x, c.y), y = q.dir === 1 ? p.lat : -p.lat, x = q.dir === 1 ? p.s : q.edge.len - p.s; if (x > 1 && x < q.edge.len - 1 && Math.abs(c.z - this.w.at(q.edge, q.dir, x, 0).z) < 3) for (let j = 0; j < lanesOf(q.edge, q.dir); j++) if (Math.abs(y - laneCentre(q.edge, q.dir, j)) < 2.2) return true; } return false; });
      let far = 0; for (let u = 3; u < Math.min(60, e.len * .7); u += 1) if (over(e.len - u)) far = u; else if (u > Math.max(base + 6, far + 6)) break;
      while (h < top) { let bad = false; for (let l = 0; l < L && !bad; l++) { const u = e.len - h - 2.7, c = u < 0 && short ? this.w.at(P[0].edge, P[0].dir, P[0].edge.len + u, laneCentre(P[0].edge, P[0].dir, l)) : this.w.at(e, d, u, laneCentre(e, d, l)); bad = W.some(w => { for (let i = 0; i < w.n; i++) if (Math.abs(w.x[i] - c.x) < 6 && Math.abs(w.y[i] - c.y) < 6 && boxHit(w.x[i], w.y[i], w.h[i], w.len, w.wid + .7, c.x, c.y, c.h, 5.4, 2)) return true; return false; }); } if (!bad) break; h += 1; } if (h >= top) h = Math.min(base + 3, top); if (far > base) h = Math.max(h, Math.min(e.len * .7, far + 1)); }
    this.hd.set(k, h); return h;
  }
  private line(e: Edge, d: Dir) { const s = this.main(e, d); if (s) return Math.min(Math.max(e.len - 3, e.len * .7), e.len - s.s + 1); let w = e.hw; for (const q of this.succ(e, d)) if (Math.abs(q.turn) > .5) w = Math.max(w, q.edge.hw); return Math.min(e.len * .7, Math.min(12, Math.max(1.5, d === 1 ? e.trimB : e.trimA, w * .7))); }

  way(e: Edge, d: Dir, lane: number, m: Step[], z: Zone, hold: number, len: number, wid: number, tail = 0): Way {
    const heavy = tail ? len > 7 ? 7 : 6 : SIZES.findIndex(q => len <= q[0]); let id = heavy + ':' + (key(e, d) * 8 + lane) + '>'; for (const s of m) id += key(s.edge, s.dir) + '>'; const was = this.wy.get(id); if (was) return was;
    [len, wid, tail] = SIZES[heavy]; const X: number[] = [], Y: number[] = [], H: number[] = [], X2: number[] = [], Y2: number[] = [], H2: number[] = [], K = tail * .75, back = { x: 0, y: 0, x1: 0, y1: 0, h: 0 }, wb = len * .6, D = .5; let ce = e, cd = d, cl = lane, i = 0, s = e.len - hold - len / 2 - 4, run = -4, lat = laneCentre(e, d, lane), outAt = 1e9, end = 1e9, rx = 0, ry = 0, first = true, z0 = 0, h0 = 0;
    while (run <= end && run < 160) {
      const nx = m[i]; if (!nx && s > ce.len) break; const nl = nx && s > ce.len - 16 ? this.hop(ce, cd, cl, nx) : 0, c = nx && s > ce.len - 16 ? this.corner(ce, cd, lat, nx, nl) : null; if (c && s >= ce.len + c.out) { s += c.into - ce.len - c.out; ce = nx.edge; cd = nx.dir; cl = nl; lat = c.lat; i++; if (i === m.length) { outAt = run - len / 2; end = run - s + len + tail + 2; } }
      const goal = laneCentre(ce, cd, cl) + this.aside(ce, cd, cl, s) + (ce.len - s < 16 ? this.shift(ce, cd, cl, m[i] ?? null) : 0), g = goal - lat, G = (Math.abs(g) > 4 ? .35 : .16) * D; lat += Math.abs(g) < G ? g : Math.sign(g) * G;
      const q = this.axle(ce, cd, cl, s + wb / 2, lat, m, i), fx = q.x, fy = q.y; if (first) { const o = this.w.at(ce, cd, s - wb / 2, lat); rx = o.x; ry = o.y; first = false; z0 = o.z; h0 = Math.atan2(fy - ry, fx - rx); }
      h0 = follow(fx, fy, rx, ry, wb, h0, q.h, D); const dx = Math.cos(h0), dy = Math.sin(h0); rx = fx - dx * wb; ry = fy - dy * wb;
      if (tail) { const cx = (fx + rx) / 2 - dx * len / 2, cy = (fy + ry) / 2 - dy * len / 2; if (run < -3.9) { back.x = cx - dx * K; back.y = cy - dy * K; } const h = Math.atan2(cy - back.y, cx - back.x); back.x = cx - Math.cos(h) * K; back.y = cy - Math.sin(h) * K; back.x1 = cx - Math.cos(h) * tail / 2; back.y1 = cy - Math.sin(h) * tail / 2; back.h = h; }
      if (tail && run >= 0 && Number.isInteger(run)) { X2.push(back.x1); Y2.push(back.y1); H2.push(back.h); }
      if (run >= 0 && Number.isInteger(run)) { X.push((fx + rx) / 2); Y.push((fy + ry) / 2); H.push(h0); } s += D; run += D;
    }
    const w: Way = { id: ++this.seq, rear: tail ? { x: Float32Array.from(X2), y: Float32Array.from(Y2), h: Float32Array.from(H2), len: tail } : null, zone: z, from: key(e, d) * 8 + lane, n: X.length, x: Float32Array.from(X), y: Float32Array.from(Y), z: z0, h: Float32Array.from(H), hold, len, wid, out: m.at(-1)!, lane: cl, outAt, rank: rank(e), turn: angle(H.length ? H.at(-1)! - H[0] : 0), hops: m }; this.wy.set(id, w); return w;
  }
  /** Where two ways through a junction touch, in metres along each. null when both cars fit at once. */
  clash(a: Way, b: Way): Clash | null {
    if (a.id > b.id) { const r = this.clash(b, a); return r && { a0: r.b0, a1: r.b1, b0: r.a0, b1: r.a1 }; }
    const k = a.id * 1048576 + b.id, was = this.cl.get(k); if (was !== undefined) return was; let c: Clash | null = null;
    for (const p of a.rear ? [a, a.rear] : [a]) for (const q of b.rear ? [b, b.rear] : [b]) { const R = hyp(p.len + q.len, a.wid + b.wid) / 2 + .2;
      for (let i = 0; i < a.n; i++) for (let j = 0; j < b.n; j++) { const dx = p.x[i] - q.x[j], dy = p.y[i] - q.y[j], D = dx * dx + dy * dy; if (D > R * R) { j += Math.max(0, Math.floor(Math.sqrt(D) - R - .5)); continue; } if (c && i >= c.a0 && i <= c.a1 && j >= c.b0 && j <= c.b1) continue; if (boxHit(p.x[i], p.y[i], p.h[i], p.len, a.wid + .15, q.x[j], q.y[j], q.h[j], q.len, b.wid + .15)) c = c ? { a0: Math.min(c.a0, i), a1: Math.max(c.a1, i), b0: Math.min(c.b0, j), b1: Math.max(c.b1, j) } : { a0: i, a1: i, b0: j, b1: j }; } }
    this.cl.set(k, c); return c;
  }
}
/** Heading of a body whose front axle is pulled to a point, `ds` metres further on. The path has a corner where two roads meet: the body turns through it towards the new road `to`, and never swings round the other way. */
export function follow(fx: number, fy: number, rx: number, ry: number, wb: number, h: number, to: number, ds: number): number {
  const dx = fx - rx, dy = fy - ry, l = hyp(dx, dy), t = Math.atan2(dy, dx), m = .55 * ds, d = angle(t - h); if (l > wb * 2.2) return to; if (Math.abs(d) <= m) return t; const g = angle(to - h); return Math.abs(d) < 1 ? h + Math.sign(d) * m : h + Math.sign(g) * Math.min(m, Math.abs(g));
}
/** Keep the side of the road: right lanes stay right when the lane count changes. */
export function mapLane(l: number, n: number, m: number, turn: number) { if (n === m) return l; if (turn < -.5) return Math.max(0, m - 1 - (n - 1 - l)); if (turn > .5) return Math.min(m - 1, l); return Math.max(0, Math.min(m - 1, m > n ? l + (l >= n / 2 ? m - n : 0) : Math.round(l * (m - 1) / Math.max(1, n - 1)))); }
