import { EF, type Crossing, type Dir, type Edge, type Tile } from './types';
import { inside } from './vehicle';
import { walled } from './roadside';
import { halfAt } from './tapers';
import type { World } from './world';
import { toLocal } from './geo';

/** One person on foot. `lat` is metres to the right of the road's middle, `s` metres along it. While `cross` is set: waitT >= 0 stands at the kerb, waitT < 0 walks over to `to`. */
export interface Ped { x: number; y: number; z: number; h: number; variant: number; v: number; phase: number; cross: Crossing | null; e: Edge; lat: number; to: number; s: number; dir: 1 | -1; waitT: number; /** the crossing used last */ last: Crossing | null; /** metres to the right of the middle of the strip */ own: number; /** speed now, slower than v behind somebody */ now: number }
/** What people need to know about the cars. */
export interface Cars { clear(q: Ped): boolean }

/** How busy the pavements are by area, a design choice: lon, lat, radius m, share. Old town, Downtown and the Marina are full of people, industrial areas are nearly empty on foot. */
const CROWD: [x: number, y: number, r: number, k: number][] = ([[55.3035, 25.2455, 1000, 1], [55.2965, 25.258, 1000, 1], [55.309, 25.271, 1400, 1], [55.3205, 25.259, 1000, 1], [55.275, 25.232, 900, .85], [55.276, 25.195, 1100, 1], [55.28, 25.212, 700, .75], [55.262, 25.207, 500, .8], [55.14, 25.08, 1300, 1], [55.133, 25.077, 1000, 1], [55.228, 25.138, 3000, .12], [55.365, 25.18, 2300, .12], [55.385, 25.285, 1200, .2], [55.365, 25.235, 900, .3], [55.17, 25, 3500, .15], [55.06, 24.99, 8000, .12]] as const).map(([a, b, r, k]) => [...toLocal(a, b), r, k]);
export function crowd(x: number, y: number): number { let k = .4; for (const [a, b, r, f] of CROWD) if ((x - a) ** 2 + (y - b) ** 2 < r * r) k = k === .4 || f > k ? f : k; return k; }
const STEP = 1, WAYS = [1.4, 2.2, .8, 3.2], /** how far a person keeps from the middle of the strip, always to the own right hand, so that two who meet pass each other */ SWAY = .35;
/** Place across the road: middle of the strip o metres from the kerb, and own metres to the right of the way a person goes. */
const lane = (e: Edge, s: number, sd: number, o: number, dir: number, own: number) => sd * (halfAt(e, s, sd) + o) + dir * own;

/** People on the pavements. They walk along houses, round corners and over crossings, and never through walls, parked cars or traffic. */
export class Walkers {
  peds: Ped[] = []; private side = new Map<number, Float32Array>(); private cx = new Map<number, Crossing[]>(); private tiles = new Map<string, Tile>(); private kb = new Map<Crossing, boolean>();
  constructor(private w: World, private rnd: () => number) {}
  private sync() {
    const T = this.w.tiles; let same = T.size === this.tiles.size; if (same) for (const [k, t] of T) if (this.tiles.get(k) !== t) { same = false; break; } if (same) return; this.tiles = new Map(T); this.cx.clear(); this.side.clear(); this.kb.clear();
    for (const t of T.values()) for (const c of t.crossings) { const l = this.cx.get(c.edge); if (l) l.push(c); else this.cx.set(c.edge, [c]); }
  }
  /** Nobody stands here: a road, a wall or a parked car. */
  private taken(x: number, y: number, z: number, pad = .15): boolean {
    for (const e of this.w.edgesNear(x, y)) { if (e.cls > 7) continue; const p = this.w.project(e, x, y); if (Math.abs(p.lat) < halfAt(e, p.s, p.lat) + pad && p.over < .3 && Math.abs(this.w.at(e, 1, p.s, p.lat).z - z) < 2.5) return true; }
    for (const { t, b } of this.w.buildingsNear(x, y)) for (const [i, j] of [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5]]) if (inside(b.rings[0], x + i - t.ox, y + j - t.oy)) return true; return this.w.parked.blocked(x, y, .6);
  }
  /** Metres from the kerb to the free strip of the pavement at sample i, 0 where there is none. Looked up once. */
  private strip(e: Edge, sd: number, i: number): number {
    const n = Math.floor(e.len / STEP) + 1; if (i < 0 || i >= n) return 0; const k = e.id * 2 + (sd > 0 ? 0 : 1); let a = this.side.get(k); if (!a) this.side.set(k, a = new Float32Array(n).fill(-1)); if (a[i] >= 0) return a[i];
    let r = 0; for (const o of WAYS) { const q = this.w.at(e, 1, i * STEP, sd * (halfAt(e, i * STEP, sd) + o)); if (!this.taken(q.x, q.y, q.z, SWAY + .1) && [SWAY, -SWAY].every(m => { const t = this.w.at(e, 1, i * STEP, sd * (halfAt(e, i * STEP, sd) + o) + m); return !this.taken(t.x, t.y, t.z, .1); })) { r = o; break; } } return a[i] = r;
  }
  /** The strip goes on for ten metres or more round here, without a gap or a jump to the side. On a shorter piece people would only turn round and round. */
  private room(e: Edge, sd: number, i: number): boolean { let n = 0; for (const d of [1, -1]) for (let k = i, a = this.strip(e, sd, i), b = 0; a && n < 10; k += d, n++, a = b) { b = this.strip(e, sd, k + d); if (!b || Math.abs(a - b) > 1.5) break; } return n >= 10; }
  /** Both ends of a crossing are free to stand on. */
  private kerbs(c: Crossing, e: Edge): boolean { let ok = this.kb.get(c); if (ok === undefined) { ok = [1, -1].every(sd => [.5, 1.4].every(m => { const q = this.w.at(e, 1, c.s, sd * (halfAt(e, c.s, sd) + m)); return !this.taken(q.x, q.y, q.z); })); this.kb.set(c, ok); } return ok; }
  private foot(e: Edge) { return e.cls >= 2 && e.cls <= 7 && !(e.flags & (EF.TUNNEL | EF.LINK | EF.PRIVATE)) && !e.o.some(v => Math.abs(v) > .4) && !walled(e) /* a concrete wall stands along it */; }

  step(dt: number, p: { x: number; y: number; h: number }, cap: number, start: boolean, cars: Cars) {
    this.sync(); this.peds = this.peds.filter(q => Math.hypot(q.x - p.x, q.y - p.y) < 210 && this.w.edges.get(q.e.id) === q.e);
    if (this.peds.length > cap + 4) { const i = this.peds.findIndex(q => Math.hypot(q.x - p.x, q.y - p.y) > 60 && (q.x - p.x) * Math.cos(p.h) + (q.y - p.y) * Math.sin(p.h) < 0); if (i >= 0) this.peds.splice(i, 1); }
    for (let n = start ? cap * 6 : this.peds.length < cap / 2 ? 4 : 1; n > 0 && this.peds.length < cap; n--) this.add(p, start); for (const q of this.peds) this.walk(q, dt, cars);
  }
  private add(p: { x: number; y: number; h: number }, start: boolean) {
    // After the first moment nobody appears within 95 m in front of you.
    const a = this.rnd() < .5 ? p.h + (this.rnd() - .5) * 1.8 : this.rnd() * 6.283, m = !start && Math.cos(a - p.h) > .2 ? 95 : 25, r = m + this.rnd() * (165 - m), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (this.rnd() > crowd(x, y) + .15) return; const es = this.w.edgesNear(x, y).filter(e => this.foot(e)); if (!es.length) return;
    const e = es[Math.floor(this.rnd() * es.length)], sd = this.rnd() < .5 ? 1 : -1, i = Math.floor(this.rnd() * e.len / STEP), o = this.strip(e, sd, i), own = SWAY - this.rnd() * .1, v = 1.1 + this.rnd() * .5, dir = this.rnd() < .5 ? 1 : -1, variant = Math.floor(this.rnd() * 10), phase = this.rnd() * 6; if (!o || !this.strip(e, sd, i + dir) || !this.room(e, sd, i)) return;
    const lat = lane(e, i * STEP, sd, o, dir, own), q = this.w.at(e, 1, i * STEP, lat), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < 12 || !start && d < 90 && (q.x - p.x) * Math.cos(p.h) + (q.y - p.y) * Math.sin(p.h) > 0) return;
    this.peds.push({ x: q.x, y: q.y, z: q.z + .15, h: dir === 1 ? q.h : q.h + Math.PI, variant, v, phase, cross: null, e, lat, to: 0, s: i * STEP, dir, waitT: -1, last: null, own, now: v });
  }
  /** Who is slower ahead on the same pavement sets the pace. */
  private pace(q: Ped): number {
    let v = q.v; for (const o of this.peds) if (o.e === q.e && o !== q && !o.cross && o.dir === q.dir && o.lat * q.lat > 0) { const g = (o.s - q.s) * q.dir; if (g > 0 && g < 1.3) v = Math.min(v, o.now * (g < .95 ? .7 : 1)); } return v;
  }
  private walk(q: Ped, dt: number, cars: Cars) {
    const e = q.e; q.now = q.cross ? q.v : this.pace(q); const d = q.now * dt; let sd = Math.sign(q.lat) || 1;
    if (q.cross) {
      if (q.waitT >= 0) { q.waitT -= dt; const edge = sd * (halfAt(e, q.s, sd) + .5), g = edge - q.lat; q.lat += Math.abs(g) < d ? g : Math.sign(g) * d; if (Math.abs(g) >= d) q.phase += d * 4.4; if (q.waitT < 0 && (Math.abs(g) >= d || !cars.clear(q))) q.waitT = .5; }
      else { const g = q.to - q.lat; q.lat += Math.abs(g) < d ? g : Math.sign(g) * d; q.phase += d * 4.4; if (Math.abs(g) <= d) { q.last = q.cross; q.cross = null; q.dir = this.rnd() < .5 ? 1 : -1; } }
      const o = this.w.at(e, 1, q.s, q.lat); q.x = o.x; q.y = o.y; q.z = o.z + (Math.abs(q.lat) > halfAt(e, q.s, q.lat) ? .15 : 0); q.h = o.h - Math.sign(q.to - q.lat || -sd) * Math.PI / 2; return;
    }
    const s = q.s + q.dir * d, i = q.dir === 1 ? Math.ceil(s / STEP) : Math.floor(s / STEP), o = this.strip(e, sd, i);
    if (!o || Math.abs(lane(e, s, sd, o, q.dir, q.own) - q.lat) > 1.7) { if (!this.corner(q)) q.dir = -q.dir as 1 | -1; return; }
    // Many people who pass a crossing use it.
    for (const c of this.cx.get(e.id) ?? []) if (c !== q.last && (c.s - q.s) * (c.s - s) <= 0 && this.rnd() < .6) { const k = Math.round(c.s / STEP), j = [k, k + 1, k - 1].find(j => this.strip(e, -sd, j)), b = j === undefined ? 0 : this.strip(e, -sd, j); if (b && this.room(e, -sd, j!) && this.kerbs(c, e)) { q.cross = c; q.s = c.s; q.waitT = .3; q.to = -sd * (halfAt(e, c.s, -sd) + b); return; } }
    q.s = s; const want = lane(e, s, sd, o, q.dir, q.own), g = want - q.lat, m = d * .7; q.lat += Math.abs(g) < m ? g : Math.sign(g) * m; this.place(q, d);
  }
  private place(q: Ped, d: number) { const o = this.w.at(q.e, 1, q.s, q.lat), dx = o.x - q.x, dy = o.y - q.y, l = Math.hypot(dx, dy); q.phase += d * 4.4; if (l > d * 1.6) { q.x += dx / l * d * 1.4; q.y += dy / l * d * 1.4; q.s -= q.dir * d; q.h = Math.atan2(dy, dx); } else { q.x = o.x; q.y = o.y; q.h = q.dir === 1 ? o.h : o.h + Math.PI; } q.z = o.z + .15; }
  /** On round the corner, onto the pavement of the next road, where no traffic lies between. */
  private corner(q: Ped): boolean {
    const e = q.e, end = q.dir === 1 ? e.b : e.a; if ((q.dir === 1 ? e.len - q.s : q.s) > 25) return false; const best: { e: Edge; sd: number; s: number; lat: number; dir: 1 | -1 }[] = [];
    for (const f of this.w.nodes.get(end) ?? []) if (f !== e && this.foot(f)) for (const sd of [1, -1]) { const dir = f.a === end ? 1 : -1, n = Math.floor(f.len / STEP); for (let u = 0; u < 20; u++) { const i = dir === 1 ? u : n - u, o = this.strip(f, sd, i); if (!o) continue; if (!this.room(f, sd, i)) break; const lat = lane(f, i * STEP, sd, o, dir, q.own), t = this.w.at(f, 1, i * STEP, lat), l = Math.hypot(t.x - q.x, t.y - q.y); if (l < 14) { let ok = true; for (let g = .4; g < l && ok; g += .4) ok = !this.taken(q.x + (t.x - q.x) * g / l, q.y + (t.y - q.y) * g / l, t.z); if (ok) best.push({ e: f, sd, s: i * STEP, lat, dir }); } break; } }
    if (!best.length) return false; const b = best[Math.floor(this.rnd() * best.length)]; q.e = b.e; q.s = b.s; q.lat = b.lat; q.dir = b.dir; return true;
  }
}
