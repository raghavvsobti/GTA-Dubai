/** The way to one place from every road around it, over the roads that are loaded. One search serves all cars: it starts at the place and goes backwards, a few roads in each step.
 *  The big search of graph.ts is not used here: one slice of it takes 1 to 2 ms and creates objects, a chase may cost 0.25 ms a step and nothing for the collector. */
import { EF, type Dir, type Edge } from '../../core/types';
import { angle, endH, laneCentre, laneLeft, type On, type Spot, type World } from '../../core/world';

const CAP = 3000, HASH = 8192, HEAP = 9000;
export const arcOf = (e: Edge, d: Dir) => e.id * 2 + (d === 1 ? 0 : 1);
export const spot = (): Spot => ({ x: .5, y: .5, z: .5, h: .5, o: .5 });
export const on = (): On => ({ s: .5, lat: .5, over: .5, i: 1, t: .5, h: .5, o: .5, d: .5 });
/** m/s of a police car on this road when nothing is in its way. */
export const pace = (e: Edge) => (e.cls >= 7 || e.flags & (EF.PRIVATE | EF.UNPAVED) ? 9 : Math.max(e.speed, 40) / 3.6 * 1.15);
/** Roads a police car never takes. */
export const shut = (e: Edge) => (e.flags & (EF.CLOSED | EF.RACEWAY)) !== 0 || e.cls > 8;
export const legal = (e: Edge, d: Dir) => d === 1 ? e.lf > 0 || !(e.flags & EF.ONEWAY) : !(e.flags & EF.ONEWAY);
/** Extra seconds for a road against its direction: only where no legal way exists. */
const WRONG = 45, ROUND = 9;
const turnTo = (e: Edge, d: Dir, f: Edge, g: Dir) => angle((g === 1 ? endH(f, false) : endH(f, true) + Math.PI) - (d === 1 ? endH(e, true) : endH(e, false) + Math.PI));

class Field {
  n = 0; readonly arc = new Int32Array(CAP); readonly go = new Float32Array(CAP); readonly nxt = new Int32Array(CAP); readonly edge: Edge[] = []; private hash = new Int32Array(HASH); private hc = new Float32Array(HEAP); private hs = new Int32Array(HEAP); private m = 0; done = true; x = 0; y = 0;
  clear() { this.hash.fill(0); this.n = this.m = 0; this.edge.length = 0; this.done = false; }
  slot(arc: number): number { for (let h = Math.imul(arc, 0x9e3779b1) >>> 19; ; h = (h + 1) & HASH - 1) { const q = this.hash[h]; if (!q) return -1; if (this.arc[q - 1] === arc) return q - 1; } }
  /** A better way from this arc. */
  offer(e: Edge, d: Dir, go: number, nxt: number) {
    const a = arcOf(e, d); let h = Math.imul(a, 0x9e3779b1) >>> 19, k = -1; for (; ; h = (h + 1) & HASH - 1) { const q = this.hash[h]; if (!q) break; if (this.arc[q - 1] === a) { k = q - 1; break; } }
    if (k < 0) { if (this.n >= CAP) return; k = this.n++; this.hash[h] = k + 1; this.arc[k] = a; this.edge[k] = e; } else if (this.go[k] <= go) return;
    this.go[k] = go; this.nxt[k] = nxt; if (this.m >= HEAP) return; let i = this.m++; while (i > 0) { const p = i - 1 >> 1; if (this.hc[p] <= go) break; this.hc[i] = this.hc[p]; this.hs[i] = this.hs[p]; i = p; } this.hc[i] = go; this.hs[i] = k;
  }
  private pop(): number {
    const top = this.hs[0], c = this.hc[--this.m], s = this.hs[this.m]; let i = 0; for (; ;) { let l = i * 2 + 1; if (l >= this.m) break; if (l + 1 < this.m && this.hc[l + 1] < this.hc[l]) l++; if (this.hc[l] >= c) break; this.hc[i] = this.hc[l]; this.hs[i] = this.hs[l]; i = l; } this.hc[i] = c; this.hs[i] = s; return top;
  }
  run(w: World, pops: number, limit: number) {
    while (pops-- > 0) {
      if (!this.m) { this.done = true; return; } const c = this.hc[0], k = this.pop(), g = this.go[k]; if (c > g + 1e-4) continue; if (g > limit) { this.done = true; return; }
      const e = this.edge[k], d: Dir = this.arc[k] & 1 ? -1 : 1, l = w.nodes.get(d === 1 ? e.a : e.b); if (!l) continue; const n = d === 1 ? e.a : e.b;
      for (let i = 0; i < l.length; i++) { const q = l[i]; if (shut(q)) continue; if (q.b === n) this.from(q, 1, e, d, g, k); if (q.a === n) this.from(q, -1, e, d, g, k); }
    }
  }
  private from(q: Edge, dq: Dir, e: Edge, d: Dir, g: number, k: number) {
    const back = q === e && dq !== d, ok = legal(q, dq); if (q === e && !back) return; const t = Math.abs(turnTo(q, dq, e, d));
    this.offer(q, dq, g + q.len / pace(q) * (ok ? 1 : 3) * (q.flags & EF.PRIVATE ? 1.6 : 1) + (ok ? 0 : WRONG) + t * 1.1 + (back || t > 2.5 ? ROUND : 0), k);
  }
}

export class Roads {
  private a = new Field(); private b = new Field(); private aim: Edge | null = null; private dir: Dir = 1; private s = 0; ready = false;
  constructor(private w: World) {}
  /** The place all cars want to go to, on a road. */
  goal(e: Edge | null, d: Dir, s: number) { if (!e || shut(e)) return; this.aim = e; this.dir = d; this.s = s; }
  get goalEdge() { return this.aim; }
  stop() { this.ready = false; this.aim = null; this.b.done = true; this.a.n = 0; this.a.edge.length = this.b.edge.length = 0; }
  /** A few roads more. When the search is complete the cars use it, and the next one begins. */
  step(pops: number, limit = 70) {
    const b = this.b, e = this.aim; if (!e) return;
    if (b.done) { b.clear(); const v = pace(e), d = this.dir; b.offer(e, d, this.s / v, -1); if (legal(e, d === 1 ? -1 : 1)) b.offer(e, d === 1 ? -1 : 1, (e.len - this.s) / v + 3, -1); }
    b.run(this.w, pops, limit); if (b.done) { this.b = this.a; this.a = b; this.b.done = true; this.ready = true; }
  }
  /** Seconds from the start of this road to the goal, Infinity when it is not known. */
  cost(e: Edge, d: Dir): number { if (!this.ready) return Infinity; const k = this.a.slot(arcOf(e, d)); return k < 0 ? Infinity : this.a.go[k]; }
  /** The road after this one on the way to the goal: arc, or -1. */
  after(arc: number): number { if (!this.ready) return -1; const k = this.a.slot(arc); if (k < 0) return -1; const n = this.a.nxt[k]; return n < 0 ? -1 : this.a.arc[n]; }
  get size() { return this.ready ? this.a.n : 0; }
  arcAt(i: number) { return this.a.arc[i]; } costAt(i: number) { return this.a.go[i]; } edgeAt(i: number) { return this.a.edge[i]; }
}

export const PLAN = 10;
/** The road a car is on and the ones it takes next. Nothing is created while it drives. */
export class Way {
  readonly e: (Edge | null)[] = Array(PLAN).fill(null); readonly d: Dir[] = Array(PLAN).fill(1); /** turn into each road, left above 0 */ readonly t = new Float32Array(PLAN); n = 0; s = 0; /** road of the last answer of mid() */ i = 0;
  set(e: Edge, d: Dir, s: number) { this.e[0] = e; this.d[0] = d; this.n = 1; this.s = s; }
  push(e: Edge, d: Dir) { if (this.n < PLAN) { this.t[this.n] = this.n ? turnTo(this.e[this.n - 1]!, this.d[this.n - 1], e, d) : 0; this.e[this.n] = e; this.d[this.n++] = d; } }
  /** The first road is done. */
  shift() { for (let i = 1; i < this.n; i++) { this.e[i - 1] = this.e[i]; this.d[i - 1] = this.d[i]; this.t[i - 1] = this.t[i]; } this.n--; }
  /** metres planned from here */ get left() { let l = -this.s; for (let i = 0; i < this.n; i++) l += this.e[i]!.len; return l; }
  /** Follows the field as far as it fits. */
  follow(r: Roads, w: World) { this.n = Math.min(1, this.n); while (this.n && this.n < PLAN) { const a = r.after(arcOf(this.e[this.n - 1]!, this.d[this.n - 1])); if (a < 0) break; const e = w.edges.get(a >> 1); if (!e) break; this.push(e, a & 1 ? -1 : 1); } }
  /** The next road straight on, for a look ahead. */
  straight(w: World): boolean {
    const e = this.e[this.n - 1]!, d = this.d[this.n - 1], n = d === 1 ? e.b : e.a, l = w.nodes.get(n); if (!l || this.n >= PLAN) return false; let best: Edge | null = null, bd: Dir = 1, bc = 1.2;
    for (let i = 0; i < l.length; i++) { const q = l[i]; if (shut(q)) continue; for (let k = 0; k < 2; k++) { const g: Dir = k ? -1 : 1; if ((k ? q.b : q.a) !== n || q === e && g !== d || !legal(q, g)) continue; const t = Math.abs(turnTo(e, d, q, g)) + Math.abs(q.cls - e.cls) * .08; if (t < bc) { bc = t; best = q; bd = g; } } }
    if (!best) return false; this.push(best, bd); return true;
  }
  /** The next road towards a place (x, y), without turning round where another way exists. */
  toward(w: World, x: number, y: number, last: number, u: number): boolean {
    const e = this.e[this.n - 1]!, d = this.d[this.n - 1], n = d === 1 ? e.b : e.a, l = w.nodes.get(n); if (!l || this.n >= PLAN) return false; let best: Edge | null = null, bd: Dir = 1, bc = 1e9;
    for (let i = 0; i < l.length; i++) { const q = l[i]; if (shut(q)) continue; for (let k = 0; k < 2; k++) {
      const g: Dir = k ? -1 : 1; if ((k ? q.b : q.a) !== n || !legal(q, g)) continue; const m = q.x.length, j = k ? 0 : m - 1, X = q.x[j], Y = q.y[j], t = Math.abs(turnTo(e, d, q, g));
      const c = Math.sqrt((X - x) ** 2 + (Y - y) ** 2) + (q === e ? 500 : 0) + (t > 2.5 ? 120 : t * 8) + (q.cls >= 7 ? 40 : 0) + (q.flags & EF.PRIVATE ? 60 : 0) + (arcOf(q, g) === last ? 80 : 0) + (q.id * 7 + u * 13) % 17 * 2; if (c < bc) { bc = c; best = q; bd = g; } } }
    if (!best) return false; this.push(best, bd); return true;
  }
  /** The inner corner of a turn: how much shorter both roads are in this lane. */
  private corner(i: number, a: number, b: number) { const t = this.t[i], l = t < 0 ? Math.max(0, (a + b) / 2) : Math.max(0, -(a + b) / 2); return Math.abs(t) < .3 || !l ? 0 : Math.min(l * Math.tan(Math.min(Math.abs(t), 2.1) / 2), this.e[i - 1]!.len * .7, this.e[i]!.len * .7); }
  /** The place `far` metres on, in the given lane (0 is the left one, parts of a lane are allowed, -1 is the lane of the others). */
  at(w: World, far: number, lane: number, out: Spot): Spot {
    let i = 0, s = this.s + far, a = latOf(this.e[0]!, this.d[0], lane); while (i < this.n - 1) { const f = this.e[i + 1]!, b = latOf(f, this.d[i + 1], lane), c = this.corner(i + 1, a, b), L = this.e[i]!.len - c; if (s <= L) break; s += c - L; i++; a = b; } return this.put(w, i, s, a, out);
  }
  /** The middle line of the road, `far` metres on. */
  mid(w: World, far: number, out: Spot): Spot { let i = 0, s = this.s + far; while (i < this.n - 1 && s > this.e[i]!.len) s -= this.e[i++]!.len; return this.put(w, i, s, 0, out); }
  private put(w: World, i: number, s: number, lat: number, out: Spot) { const e = this.e[i]!; this.i = i; w.at(e, this.d[i], Math.min(s, e.len), lat, out); if (s > e.len) { out.x += Math.cos(out.h) * (s - e.len); out.y += Math.sin(out.h) * (s - e.len); } return out; }
  /** Where the car is on its way now. false: it is not on it any more. */
  here(w: World, x: number, y: number): boolean {
    for (let k = 0; k < 3; k++) {
      const e = this.e[0]!, p = w.project(e, x, y, G), s = this.d[0] === 1 ? p.s : e.len - p.s, d0 = p.d; this.s = s; if (this.n < 2) return d0 < e.hw + 7;
      const f = this.e[1]!, q = w.project(f, x, y, G), u = this.d[1] === 1 ? q.s : f.len - q.s; if (s > e.len - 1 && e.len > 0 || u > 1 && q.d < d0 - .3 && s > e.len - 30) { this.shift(); this.s = u; continue; } return d0 < e.hw + 7;
    } return true;
  }
}
/** Sideways place of a lane, on the road that is there. */
export function latOf(e: Edge, d: Dir, lane: number): number {
  const n = d === 1 ? e.lf : e.lb, o = d === 1 ? e.lb : e.lf; if (!n) return laneCentre(e, d === 1 ? -1 : 1, 0) * -1; const l = Math.max(o > 0 ? -1 : -.15, Math.min(n - 1 + (e.hw * 2 > (e.lf + e.lb) * e.lw + 2.4 ? .7 : .15), lane)); return laneLeft(e, d) + (l + .5) * e.lw;
}
export const lanes = (e: Edge, d: Dir) => Math.max(1, d === 1 ? e.lf : e.lb);

const G = on(), S = spot();
/** The ground under a car, without a new object: height of the road it is on (or of the land), and which road that is. */
export class Ground {
  z = .5; edge: Edge | null = null; dir: Dir = 1; s = .5; /** right of the middle line, seen in dir */ lat = .5; h = .5; /** metres outside of the paved width */ out = .5;
  look(w: World, x: number, y: number, z0: number, h: number, like: Edge | null = null): this {
    const top = w.overlay?.(x, y), T = w.terrain(x, y); this.edge = null; this.z = typeof top === 'number' ? top : T; this.out = 9; let bc = 1e9; const l = w.edgesNear(x, y);
    for (let i = 0; i < l.length; i++) {
      const e = l[i], p = w.project(e, x, y, G), a = Math.abs(p.lat), o = a - e.hw; if (o > 1.5 || p.over > 1.5) continue; const z = Math.abs(p.o) >= .5 ? w.centreZ(e, p.i, p.t) : T + p.o; if (Math.abs(z - z0) > 2.6) continue;
      const dh = angle(h - p.h), d: Dir = e.flags & EF.ONEWAY || Math.abs(dh) <= Math.PI / 2 ? 1 : -1, c = a / e.hw + Math.abs(Math.sin(dh)) * 1.6 + Math.abs(z - z0) + e.cls * .03 + p.over * .4 + (shut(e) ? 3 : 0) - (e === like ? .4 : 0); if (c >= bc) continue;
      bc = c; this.edge = e; this.dir = d; this.s = d === 1 ? p.s : e.len - p.s; this.lat = d === 1 ? p.lat : -p.lat; this.h = d === 1 ? p.h : p.h + Math.PI; this.out = o; if (o < .4) this.z = z;
    }
    return this;
  }
}
/** The nearest road of a place, up to about 80 m away. */
export function nearestRoad(w: World, x: number, y: number, h: number, out: Ground): boolean {
  let bd = 1e9; out.edge = null; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const l = w.edgesNear(x + i * 50, y + j * 50); for (let k = 0; k < l.length; k++) { const e = l[k]; if (shut(e) || e.flags & EF.TUNNEL) continue; const p = w.project(e, x, y, G), c = p.d + (e.cls >= 7 ? 6 : 0); if (c >= bd) continue; bd = c; const d: Dir = e.flags & EF.ONEWAY || Math.cos(h - p.h) >= 0 ? 1 : -1; out.edge = e; out.dir = d; out.s = d === 1 ? p.s : e.len - p.s; out.lat = d === 1 ? p.lat : -p.lat; out.h = d === 1 ? p.h : p.h + Math.PI; } }
  return !!out.edge;
}
export { S as SPOT };
