import { GRAND, replaced } from './garage';
import { EF, type Dir } from './types';
import { gunzip } from './tile';
import type { Gantry, Gate } from './salik';

export type NameRow = [en: string, ar: string, ref: string];
export interface RouteOptions { avoidTolls?: boolean; avoidHighways?: boolean; preferHighways?: boolean }
export interface Route {
  /** arc = edge * 2 + (dir === 1 ? 0 : 1) */
  arcs: number[]; length: number; time: number; tolls: string[];
  /** metres from the first arc start to the start point, and to the end point on the last arc */
  startS: number; endS: number;
  /** x, y pairs in world metres, already cut to start and end */
  line: Float32Array;
}
/** cost and way back of each arc, the number of the search that wrote them, and of the one that has finished with the arc */
interface Tables { g: Float64Array; from: Int32Array; stamp: Uint32Array; shut: Uint32Array; run: number }
/** Arcs that a search looks at in one slice. */
export const SLICE = 256;
/** Goes on with a search for one picture: at most so many slices, and no new one after so many milliseconds. True when it is still not done. */
export function some<T>(it: Generator<void, T, void>, done: (r: T) => void, slices = 16, ms = 4, now = () => performance.now()): boolean { const end = now() + ms; for (let n = 0; n < slices && (!n || now() < end); n++) { const r = it.next(); if (r.done) { done(r.value); return false; } } return true; }
export interface Snap { edge: number; dir: Dir; s: number; x: number; y: number; d: number }

const SPEED_F = [.92, .85, .75, .68, .62, .55, .4, .55, .35, .4];

/** Whole-emirate routing graph in typed arrays, about 20 MB in memory. Geometry is simplified and used for routing and 2D maps only. */
export class RoadGraph {
  n = 0; m = 0;
  nx!: Int32Array; ny!: Int32Array; sig!: Uint8Array; a!: Uint32Array; b!: Uint32Array; len!: Uint32Array; flags!: Uint16Array; cls!: Uint8Array;
  lf!: Uint8Array; lb!: Uint8Array; speed!: Uint8Array; cf!: Uint8Array; name!: Int32Array; tx!: Int16Array; ty!: Int16Array; tl!: Uint16Array; tb!: Uint16Array;
  /** simplified geometry: vertices of edge e are node a plus deltas gd[go[e]..go[e+1]] in decimetres */
  go!: Uint32Array; gd!: Int16Array;
  turnLanes: string[] = []; exits: Record<string, [ref: string, name: string]> = {};
  names: NameRow[] = [];
  private signMap = new Map<number, string[]>();
  private banSet = new Set<number>();
  private adjO!: Uint32Array; private adjE!: Uint32Array;
  private grid = new Map<number, number[]>();
  /** 1 = some turn at the end of this arc is not allowed */ private anyBan!: Uint8Array;
  /** Tables of the route search. A search in slices keeps its own, so another one can run between two of its slices. */ private tables: Tables[] = [];
  /** toll edge → gate name */
  tolls = new Map<number, string>();
  gantries: Gantry[] = []; /** arc → metres from its start to the gantry */ gantryAt = new Map<number, number>();

  static async load(fetchBin: (path: string) => Promise<ArrayBuffer>): Promise<RoadGraph> {
    const [gb, nb] = await Promise.all([fetchBin('graph.bin.gz').then(gunzip), fetchBin('names.json.gz').then(gunzip)]);
    const g = new RoadGraph(); g.parse(gb); g.names = JSON.parse(new TextDecoder().decode(nb)); return g;
  }

  /** Rows of "salik" in manifest.json. */
  setSalik(gates: Gate[]) { this.tolls.clear(); this.gantries = []; this.gantryAt.clear(); for (const g of gates) { for (const e of g.edges) this.tolls.set(e, g.name); for (const q of g.gantries ?? []) { this.gantries.push({ ...q, gate: g.name }); for (const [e, dir, s] of q.edges) this.gantryAt.set(e * 2 + (dir === 1 ? 0 : 1), s); } } }

  parse(buf: ArrayBuffer) {
    const hl = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), base = 4 + hl;
    const T: Record<string, any> = { i4: Int32Array, u4: Uint32Array, u2: Uint16Array, i2: Int16Array, u1: Uint8Array };
    for (const k in h.arrays) { const [t, off, n] = h.arrays[k]; if (k !== 'bans') (this as any)[k] = new T[t](buf, base + off, n); }
    this.n = h.n; this.m = h.m; this.turnLanes = h.turnLanes; this.exits = h.exits;
    const [, bo, bn] = h.arrays.bans, B = new Uint32Array(buf, base + bo, bn);
    this.anyBan = new Uint8Array(this.m * 2); for (let i = 0; i < bn; i += 3) this.anyBan[this.arcInto(B[i], B[i + 1])] = 1;
    for (let i = 0; i < bn; i += 3) this.banSet.add(this.arcInto(B[i], B[i + 1]) * this.m * 2 + this.arcOut(B[i + 2], B[i + 1]));
    for (const [f, t, nd, labels] of h.signs) this.signMap.set(this.arcInto(f, nd) * this.m * 2 + this.arcOut(t, nd), labels);
    /* aisles that a drawn car park stands in place of (garage.ts): no route goes through its walls */ for (let e = 0; e < this.m; e++) if (this.flags[e] & EF.COVERED && Math.abs(this.nx[this.a[e]] / 10 - GRAND.x) + Math.abs(this.ny[this.a[e]] / 10 - GRAND.y) < 700) { const p = this.poly(e * 2); if (replaced({ flags: this.flags[e], x: p.filter((_, i) => !(i % 2)), y: p.filter((_, i) => i % 2) })) this.flags[e] |= EF.CLOSED; }
    // Outgoing arcs per node
    const c = new Uint32Array(this.n + 1);
    for (let e = 0; e < this.m; e++) { if (this.flags[e] & EF.CLOSED) continue; c[this.a[e] + 1]++; if (!(this.flags[e] & EF.ONEWAY)) c[this.b[e] + 1]++; }
    for (let i = 0; i < this.n; i++) c[i + 1] += c[i];
    this.adjO = c; this.adjE = new Uint32Array(c[this.n]); const p = c.slice();
    for (let e = 0; e < this.m; e++) { if (this.flags[e] & EF.CLOSED) continue; this.adjE[p[this.a[e]]++] = e * 2; if (!(this.flags[e] & EF.ONEWAY)) this.adjE[p[this.b[e]]++] = e * 2 + 1; }
    for (let e = 0; e < this.m; e++) {
      const k = this.gk(Math.floor((this.nx[this.a[e]] + this.nx[this.b[e]]) / 2 / 4000), Math.floor((this.ny[this.a[e]] + this.ny[this.b[e]]) / 2 / 4000));
      (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(e);
    }
  }
  private gk = (i: number, j: number) => (i + 2048) * 4096 + j + 2048;
  private arcInto = (e: number, n: number) => this.b[e] === n ? e * 2 : e * 2 + 1;
  private arcOut = (e: number, n: number) => this.a[e] === n ? e * 2 : e * 2 + 1;
  banned = (inArc: number, outArc: number) => this.banSet.has(inArc * this.m * 2 + outArc);
  signFor = (inArc: number, outArc: number) => this.signMap.get(inArc * this.m * 2 + outArc);
  arcEnd = (arc: number) => arc & 1 ? this.a[arc >> 1] : this.b[arc >> 1];
  arcStart = (arc: number) => arc & 1 ? this.b[arc >> 1] : this.a[arc >> 1];
  arcLen = (arc: number) => this.len[arc >> 1] / 100;
  arcLanes = (arc: number) => arc & 1 ? this.lb[arc >> 1] : this.lf[arc >> 1];
  arcTurnLanes = (arc: number) => this.turnLanes[arc & 1 ? this.tb[arc >> 1] : this.tl[arc >> 1]];
  outArcs(node: number): Uint32Array { return this.adjE.subarray(this.adjO[node], this.adjO[node + 1]); }

  /** Edge polyline in world metres, in arc direction. */
  poly(arc: number): number[] {
    const e = arc >> 1; let x = this.nx[this.a[e]], y = this.ny[this.a[e]]; const out = [x / 10, y / 10];
    for (let i = this.go[e]; i < this.go[e + 1]; i++) { x += this.gd[i * 2]; y += this.gd[i * 2 + 1]; out.push(x / 10, y / 10); }
    if (arc & 1) { const r: number[] = []; for (let i = out.length - 2; i >= 0; i -= 2) r.push(out[i], out[i + 1]); return r; }
    return out;
  }
  headingStart(arc: number) { return arc & 1 ? this.last(arc >> 1, -1) : this.first(arc >> 1, 1); }
  headingEnd(arc: number) { return arc & 1 ? this.first(arc >> 1, -1) : this.last(arc >> 1, 1); }
  /** Direction of the first piece of an edge, and of the last one. w = -1: seen the other way. The same numbers as from poly(), without a list. */
  private first(e: number, w: 1 | -1) { const i = this.go[e], x = this.nx[this.a[e]], y = this.ny[this.a[e]]; if (i >= this.go[e + 1]) return w > 0 ? 0 : NaN; const x1 = x + this.gd[i * 2], y1 = y + this.gd[i * 2 + 1]; return w > 0 ? Math.atan2(y1 / 10 - y / 10, x1 / 10 - x / 10) : Math.atan2(y / 10 - y1 / 10, x / 10 - x1 / 10); }
  private last(e: number, w: 1 | -1) {
    const n = this.go[e + 1]; let x = this.nx[this.a[e]], y = this.ny[this.a[e]], px = x, py = y; if (this.go[e] >= n) return w > 0 ? NaN : 0; for (let i = this.go[e]; i < n; i++) { px = x; py = y; x += this.gd[i * 2]; y += this.gd[i * 2 + 1]; }
    return w > 0 ? Math.atan2(y / 10 - py / 10, x / 10 - px / 10) : Math.atan2(py / 10 - y / 10, px / 10 - x / 10);
  }

  /** Nearest drivable public road. heading picks the carriageway when given. */
  snap(x: number, y: number, o: { heading?: number; maxCls?: number; named?: boolean; radius?: number } = {}): Snap | null {
    let best: Snap | null = null, bc = Infinity;
    const ci = Math.floor(x / 400), cj = Math.floor(y / 400), R = Math.ceil((o.radius ?? 1200) / 400);
    for (let r = 0; r <= R; r++) {
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        for (const e of this.grid.get(this.gk(i, j)) ?? []) {
          const f = this.flags[e];
          if (!(f & EF.MAIN) || f & (EF.PRIVATE | EF.CLOSED | EF.TUNNEL) || this.cls[e] > (o.maxCls ?? 8) || (o.named && this.name[e] < 0)) continue;
          const p = this.poly(e * 2); let s = 0;
          for (let k = 2; k < p.length; k += 2) {
            const dx = p[k] - p[k - 2], dy = p[k + 1] - p[k - 1], l = Math.hypot(dx, dy) || 1e-6, t = Math.max(0, Math.min(1, ((x - p[k - 2]) * dx + (y - p[k - 1]) * dy) / (l * l)));
            const px = p[k - 2] + dx * t, py = p[k - 1] + dy * t, d = Math.hypot(px - x, py - y);
            let dir: Dir = 1, c = d;
            const h = Math.atan2(dy, dx);
            if (o.heading !== undefined) {
              const dh = Math.abs(Math.atan2(Math.sin(o.heading - h), Math.cos(o.heading - h)));
              if (!(f & EF.ONEWAY) && dh > Math.PI / 2) dir = -1;
              c += (dir === 1 ? dh : Math.PI - dh) * 12;
            } else if (!(f & EF.ONEWAY)) dir = (x - px) * dy - (y - py) * dx >= 0 ? 1 : -1;
            if (c < bc) { bc = c; best = { edge: e, dir, s: dir === 1 ? s + l * t : this.len[e] / 100 - s - l * t, x: px, y: py, d }; }
            s += l;
          }
        }
      }
      if (best && bc < r * 400) break;
    }
    return best;
  }

  route(from: Snap, to: Snap, opt: RouteOptions = {}, penal?: Map<number, number>): Route | null { return whole(this.search(from, to, opt, penal)); }
  /** The best way, a slice of the work with every next(). Whoever does not want the answer any more calls return(). */
  *search(from: Snap, to: Snap, opt: RouteOptions = {}, penal?: Map<number, number>): Generator<void, Route | null, void> {
    const T = this.tables.pop() ?? { g: new Float64Array(this.m * 2), from: new Int32Array(this.m * 2), stamp: new Uint32Array(this.m * 2), shut: new Uint32Array(this.m * 2), run: 0 }; try { return yield* this.look(T, from, to, opt, penal); } finally { this.tables.push(T); }
  }
  private *look(T: Tables, from: Snap, to: Snap, opt: RouteOptions, penal?: Map<number, number>): Generator<void, Route | null, void> {
    const run = ++T.run, { g, from: prev, stamp, shut } = T, { adjO, adjE, sig } = this;
    const goalF = to.edge * 2 + (to.dir === 1 ? 0 : 1), goalR = this.flags[to.edge] & EF.ONEWAY ? -1 : goalF ^ 1;
    const tx = to.x * 10, ty = to.y * 10, vmax = 118 / 3.6 * 10;
    const H = (arc: number) => { const n = this.arcEnd(arc); return Math.hypot(this.nx[n] - tx, this.ny[n] - ty) / vmax; };
    const base = (arc: number) => {
      const e = arc >> 1, c = this.cls[e], f = this.flags[e]; let v = this.speed[e] * SPEED_F[c] / 3.6;
      let t = this.len[e] / 100 / v;
      if (f & EF.PRIVATE) t *= 6; if (c === 9) t *= 5; if (c === 8) t = t * 1.6 + 1;
      if (opt.avoidHighways && c < 2) t *= 8;
      if (opt.preferHighways && c > 2) t *= 1.6;
      if (opt.avoidTolls && this.tolls.has(e)) t += 3600;
      const p = penal?.get(e); if (p) t *= p;
      return t;
    };
    const heap = new Heap(); const start = from.edge * 2 + (from.dir === 1 ? 0 : 1);
    const same = start === goalF && to.s >= from.s;
    if (same) return this.finish([start], from.s, to.s);
    const push = (arc: number, cost: number, p: number) => {
      if (stamp[arc] === run && g[arc] <= cost) return;
      stamp[arc] = run; g[arc] = cost; prev[arc] = p; heap.push(cost + H(arc), arc);
    };
    push(start, base(start) * (1 - from.s / Math.max(this.arcLen(start), .1)), -1);
    let first = true, looked = 0;
    while (heap.size) {
      const arc = heap.pop();
      if (shut[arc] === run) continue; shut[arc] = run; if (++looked % SLICE === 0) yield;
      if ((arc === goalF || arc === goalR) && !(first && arc === start)) {
        const arcs = [arc]; let q = arc; while (prev[q] >= 0) { q = prev[q]; arcs.push(q); if (arcs.length > 20000) return null; }
        return this.finish(arcs.reverse(), from.s, arc === goalF ? to.s : this.arcLen(arc) - to.s);
      }
      first = false;
      const n = this.arcEnd(arc), c0 = g[arc], o0 = adjO[n], o1 = adjO[n + 1], ways = o1 - o0, red = this.redAt(arc), ban = this.anyBan[arc]; let back = false; for (let i = o0; i < o1; i++) if (adjE[i] === (arc ^ 1)) back = true;
      const turns = ways > (back ? 2 : 1) || !!sig[n], hin = turns ? this.headingEnd(arc) : 0;
      for (let i = o0; i < o1; i++) {
        const o = adjE[i];
        const uturn = (o ^ 1) === arc;
        if (uturn && ways > 1) continue;
        if (ban && this.banned(arc, o)) continue;
        let t = base(o);
        if (uturn) t += 60;
        else if (turns) {
          const d = Math.abs(wrap(this.headingStart(o) - hin));
          if (d > 2.1 && this.arcLanes(arc) < 2 && this.arcLanes(o) < 2) t += 150; /* no car makes a hairpin between two single lanes */ else if (d > 2.4) t += 25; else if (d > .7) t += 5;
        }
        t += red;
        push(o, c0 + t, arc);
      }
    }
    return null;
  }

  private finish(arcs: number[], startS: number, endS: number): Route {
    let length = 0, time = 0; const line: number[] = [], tolls: string[] = [];
    arcs.forEach((arc, i) => {
      const e = arc >> 1, L = this.arcLen(arc), s0 = i ? 0 : startS, s1 = i === arcs.length - 1 ? endS : L, l = Math.max(0, s1 - s0);
      length += l; time += l / this.pace(arc) + (i < arcs.length - 1 ? this.redAt(arc) : 0);
      const tl = this.tolls.get(e), at = this.gantryAt.get(arc) ?? s0; if (tl && at >= s0 && at <= s1 && !tolls.includes(tl)) tolls.push(tl);
      const p = this.poly(arc); let s = 0;
      for (let k = 0; k < p.length; k += 2) {
        const sl = k ? Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]) : 0, sp = s; s += sl;
        if (k && sp < s0 && s > s0) { const t = (s0 - sp) / sl; line.push(p[k - 2] + (p[k] - p[k - 2]) * t, p[k - 1] + (p[k + 1] - p[k - 1]) * t); }
        if (s > s1 + .01) { if (k && sl) { const t = Math.max(0, (s1 - sp) / sl); line.push(p[k - 2] + (p[k] - p[k - 2]) * t, p[k - 1] + (p[k + 1] - p[k - 1]) * t); } break; }
        if (s >= s0 && (k || !i)) line.push(p[k], p[k + 1]);
      }
    });
    return { arcs, length, time, tolls, startS, endS, line: Float32Array.from(line) };
  }

  /** Best route plus up to two real alternatives (under 70 % shared length). */
  routes(from: Snap, to: Snap, opt: RouteOptions = {}): Route[] { return whole(this.choices(from, to, opt)); }
  /** The same in slices. */
  *choices(from: Snap, to: Snap, opt: RouteOptions = {}): Generator<void, Route[], void> {
    const r = yield* this.search(from, to, opt); if (!r) return [];
    const out = [r], pen = new Map<number, number>();
    for (let k = 0; k < 4 && out.length < 3; k++) {
      for (const a of out[out.length - 1].arcs) pen.set(a >> 1, (pen.get(a >> 1) ?? 1) * 1.35);
      const q = yield* this.search(from, to, opt, pen); if (!q || q.time > r.time * 1.7) continue;
      const ok = out.every(o => { const S = new Set(o.arcs); let sh = 0; for (const a of q.arcs) if (S.has(a)) sh += this.arcLen(a); return sh / q.length < .7; });
      if (ok) out.push(q);
    }
    return out;
  }

  /** Average wait at the end of an arc. The nodes inside one wide junction share one signal, so the wait counts once. */
  /** Metres per second a car makes on this road, lights not counted. */
  pace(arc: number) { return this.speed[arc >> 1] * SPEED_F[this.cls[arc >> 1]] / 3.6; }
  /** Seconds the light at the end of this road costs on average. */
  redAt(arc: number) { return !this.sig[this.arcEnd(arc)] || this.sig[this.arcEnd(arc ^ 1)] && this.len[arc >> 1] < 4500 ? 0 : 14; }
  /** Points every 15 m along an arc and its straightest continuation, up to 120 m. */
  private lead(arc: number): number[] {
    const out: number[] = []; let need = 15, run = 0;
    for (let hop = 0; hop < 8 && need <= 120; hop++) {
      const p = this.poly(arc); for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], l = Math.hypot(dx, dy); while (l && need <= 120 && need <= run + l) { const t = (need - run) / l; out.push(p[i - 2] + dx * t, p[i - 1] + dy * t); need += 15; } run += l; }
      const h = this.headingEnd(arc), nx = this.outArcs(this.arcEnd(arc)).filter(o => (o ^ 1) !== arc).sort((a, b) => Math.abs(wrap(this.headingStart(a) - h)) - Math.abs(wrap(this.headingStart(b) - h)))[0]; if (nx === undefined) break; arc = nx;
    }
    return out;
  }
  /** Does `a` leave to the right of `b`? Mapped ramps often start parallel or lean the wrong way, so this looks where they go and not at the first metre. */
  rightOf(a: number, b: number): boolean {
    const p = this.lead(a), q = this.lead(b), h = this.headingStart(b), c = Math.cos(h), s = Math.sin(h); let side = 0;
    for (let i = 0; i < Math.min(p.length, q.length); i += 2) { side = (p[i + 1] - q[i + 1]) * c - (p[i] - q[i]) * s; if (Math.abs(side) > 6) break; }
    return Math.abs(side) > .5 ? side < 0 : wrap(this.headingStart(a) - this.headingStart(b)) < 0;
  }
  /** The same start point, facing the way that leads out sooner. For a parked car on a two-way street. */
  leaving(from: Snap, to: Snap, opt: RouteOptions = {}): Snap { return whole(this.leavingBy(from, to, opt)); }
  /** The same in slices. */
  *leavingBy(from: Snap, to: Snap, opt: RouteOptions = {}): Generator<void, Snap, void> {
    if (this.flags[from.edge] & EF.ONEWAY) return from; const back: Snap = { ...from, dir: -from.dir as Dir, s: this.len[from.edge] / 100 - from.s }, a = yield* this.search(from, to, opt), b = yield* this.search(back, to, opt); return b && (!a || a.arcs[1] === (a.arcs[0] ^ 1) || b.time < a.time - 3) ? back : from;
  }
  /** Route through intermediate stops. */
  routeVia(points: Snap[], opt: RouteOptions = {}): Route | null { return whole(this.searchVia(points, opt)); }
  /** The same in slices. */
  *searchVia(points: Snap[], opt: RouteOptions = {}): Generator<void, Route | null, void> {
    let acc: Route | null = null;
    for (let i = 1; i < points.length; i++) {
      let from = points[i - 1];
      if (acc) { const l = acc.arcs[acc.arcs.length - 1]; from = { ...from, dir: l & 1 ? -1 : 1, s: acc.endS }; }
      const r: Route | null = yield* this.search(from, points[i], opt); if (!r) return null;
      if (!acc) acc = r; else {
        const line: Float32Array = new Float32Array(acc.line.length + r.line.length); line.set(acc.line); line.set(r.line, acc.line.length);
        acc = { arcs: [...acc.arcs, ...r.arcs.slice(1)], length: acc.length + r.length, time: acc.time + r.time, tolls: [...new Set([...acc.tolls, ...r.tolls])], startS: acc.startS, endS: r.endS, line };
      }
    }
    return acc;
  }
  roadName(e: number, lang: 'en' | 'ar' | 'hi' = 'en'): string { const n = this.name[e] >= 0 ? this.names[this.name[e]] : null; return !n ? '' : (lang === 'ar' ? n[1] || n[0] : n[0] || n[1]) || n[2]; }
  roadRef(e: number): string { return this.name[e] >= 0 ? this.names[this.name[e]][2] : ''; }
}

/** All slices in one go. */
export function whole<T>(g: Generator<void, T, void>): T { for (;;) { const r = g.next(); if (r.done) return r.value; } }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

class Heap {
  private k: number[] = []; private v: number[] = [];
  get size() { return this.k.length; }
  push(k: number, v: number) { let i = this.k.length; this.k.push(k); this.v.push(v); while (i) { const p = (i - 1) >> 1; if (this.k[p] <= k) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p; } this.k[i] = k; this.v[i] = v; }
  pop(): number {
    const r = this.v[0], k = this.k.pop()!, v = this.v.pop()!, n = this.k.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && this.k[c + 1] < this.k[c]) c++; if (this.k[c] >= k) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c; } this.k[i] = k; this.v[i] = v; }
    return r;
  }
}
