/** Track days at Dubai Autodrome. Numbers for one lap: the way around, a line, the place to brake, and the clock.
 *  The circuit comes from the map. This file draws nothing itself and holds no shape of a track. */
import type { RoadGraph } from '../../core/graph';

/** A row of manifest.raceways. */
export interface RacewayRow { osm: number; name: string; ar: string; pit: boolean; oneway: boolean; width: number; width_estimated: boolean; ring: boolean; length: number; edges: number[] }
export interface Corner { /** metres of the brake point, the slowest place and the end */ brake: number; at: number; out: number; /** m/s at the slowest place */ v: number; /** m/s without the bend */ from: number; way: 'left' | 'right' }
export interface Circuit {
  n: number; step: number; len: number; width: number; widthEstimated: boolean; name: string; ar: string;
  /** middle of the road, closed, the start line at 0 */ x: Float64Array; y: Float64Array; h: Float64Array;
  /** where a track day starts, in the pit lane beside the start line, facing the way of the circuit */ pit: { x: number; y: number; h: number } | null; /** points along the pit lane, 12 m apart. No parked car belongs there */ pitLane: { x: number; y: number }[];
  /** the line: metres to the left of the middle, and its place */ off: Float64Array; lx: Float64Array; ly: Float64Array;
}
export interface CarNumbers { mass: number; powerKw: number; grip: number; brake: number; cda: number; vmax: number }
export interface Plan { /** m/s at each step */ v: Float64Array; /** 1 = brake here */ slow: Uint8Array; corners: Corner[]; /** seconds of a lap like this */ time: number }

const G = 9.81, STEP = 4;
/** The largest closed ring that is no pit lane. null = the map has no circuit yet, so the game offers no track day. */
export const circuitRow = (rows: unknown): RacewayRow | null => Array.isArray(rows) ? (rows as RacewayRow[]).filter(r => r && r.ring && !r.pit && Array.isArray(r.edges) && r.edges.length && r.length > 800).sort((a, b) => b.length - a.length)[0] ?? null : null;

const ring = (i: number, n: number) => ((i % n) + n) % n;
/** points: x and y in turns, first and last the same. near: a point of the pit lane, the start line goes beside it. */
export function makeCircuit(points: ArrayLike<number>, o: { width: number; widthEstimated?: boolean; name?: string; ar?: string; near?: { x: number; y: number } | null }): Circuit | null {
  const m = points.length >> 1; if (m < 8) return null; const s = [0]; for (let i = 1; i < m; i++) s.push(s[i - 1] + Math.hypot(points[i * 2] - points[i * 2 - 2], points[i * 2 + 1] - points[i * 2 - 1])); const len = s[m - 1]; if (!(len > 300) || Math.hypot(points[0] - points[m * 2 - 2], points[1] - points[m * 2 - 1]) > 12) return null;
  const n = Math.round(len / STEP), step = len / n, X = new Float64Array(n), Y = new Float64Array(n); for (let i = 0, k = 0; i < n; i++) { const t = i * step; while (k < m - 2 && s[k + 1] < t) k++; const u = (t - s[k]) / Math.max(1e-9, s[k + 1] - s[k]); X[i] = points[k * 2] + (points[k * 2 + 2] - points[k * 2]) * u; Y[i] = points[k * 2 + 1] + (points[k * 2 + 3] - points[k * 2 + 1]) * u; }
  let first = 0; if (o.near) { let d = Infinity; for (let i = 0; i < n; i++) { const q = Math.hypot(X[i] - o.near.x, Y[i] - o.near.y); if (q < d) { d = q; first = i; } } } else first = straight(X, Y, n);
  const x = new Float64Array(n), y = new Float64Array(n), h = new Float64Array(n); for (let i = 0; i < n; i++) { x[i] = X[ring(i + first, n)]; y[i] = Y[ring(i + first, n)]; } for (let i = 0; i < n; i++) { const a = ring(i - 1, n), b = ring(i + 1, n); h[i] = Math.atan2(y[b] - y[a], x[b] - x[a]); }
  const c: Circuit = { n, step, len, width: o.width, widthEstimated: !!o.widthEstimated, name: o.name ?? '', ar: o.ar ?? '', pit: null, pitLane: [], x, y, h, off: new Float64Array(n), lx: x.slice(), ly: y.slice() }; line(c); return c;
}
/** Middle of the longest straight. */
function straight(x: Float64Array, y: Float64Array, n: number): number { let best = 0, from = 0, run = 0; for (let i = 0; i < n * 2; i++) { const a = ring(i - 5, n), b = ring(i, n), c = ring(i + 5, n), t = Math.atan2(y[c] - y[b], x[c] - x[b]) - Math.atan2(y[b] - y[a], x[b] - x[a]); if (Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < .06) { run++; if (run > best && run <= n) { best = run; from = i - run + 1; } } else run = 0; } return ring(from + Math.floor(best / 2), n); }

/** Moves the points sideways inside the road until the bends are as wide as they get. First with few points, then with more. */
function line(c: Circuit) {
  const room = Math.max(0, c.width / 2 - 1.7), nx = c.h.map(h => -Math.sin(h)), ny = c.h.map(h => Math.cos(h)); if (!room) return;
  for (const k of [16, 8, 4, 2, 1]) {
    const m = Math.floor(c.n / k); if (m < 12) continue; const id = Array.from({ length: m }, (_, i) => Math.round(i * c.n / m) % c.n), o = id.map(i => c.off[i]), P = (j: number) => { const q = ring(j, m), i = id[q]; return [c.x[i] + nx[i] * o[q], c.y[i] + ny[i] * o[q]]; };
    for (let r = 0; r < 120; r++) for (let j = 0; j < m; j++) { const i = id[j], a = P(j - 2), b = P(j - 1), d = P(j + 1), e = P(j + 2), tx = (4 * (b[0] + d[0]) - a[0] - e[0]) / 6, ty = (4 * (b[1] + d[1]) - a[1] - e[1]) / 6, w = (tx - c.x[i]) * nx[i] + (ty - c.y[i]) * ny[i]; o[j] += (Math.max(-room, Math.min(room, w)) - o[j]) * .9; }
    for (let i = 0; i < c.n; i++) { const t = i * m / c.n, j = Math.floor(t), u = t - j; c.off[i] = o[j % m] * (1 - u) + o[(j + 1) % m] * u; }
  }
  for (let i = 0; i < c.n; i++) { c.lx[i] = c.x[i] + nx[i] * c.off[i]; c.ly[i] = c.y[i] + ny[i] * c.off[i]; }
}

/** Speeds for a learner: three quarters of what the tyres hold. */
export function planLap(c: Circuit, car: CarNumbers, wet = 0): Plan {
  const { n } = c, side = car.grip * G * .72 * (1 - .3 * wet), stop = Math.min(car.brake, car.grip) * G * .62 * (1 - .3 * wet), top = Math.min(car.vmax / 3.6, 75), v = new Float64Array(n), ds = new Float64Array(n), cap = new Float64Array(n), way = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = ring(i - 3, n), b = ring(i + 3, n), ax = c.lx[i] - c.lx[a], ay = c.ly[i] - c.ly[a], bx = c.lx[b] - c.lx[i], by = c.ly[b] - c.ly[i], t = Math.atan2(ax * by - ay * bx, ax * bx + ay * by), k = Math.abs(t) / Math.max(1, (Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2); way[i] = t; cap[i] = v[i] = Math.min(top, Math.sqrt(side / Math.max(k, 1e-5))); const q = ring(i + 1, n); ds[i] = Math.hypot(c.lx[q] - c.lx[i], c.ly[q] - c.ly[i]); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const a = ring(i - 1, n), u = v[a], pull = Math.min(car.grip * G * .5, car.powerKw * 850 / (car.mass * Math.max(u, 4))) - .5 * 1.2 * car.cda * u * u / car.mass; v[i] = Math.min(v[i], Math.sqrt(Math.max(4, u * u + 2 * Math.max(0, pull) * ds[a]))); }
  for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[ring(i + 1, n)] ** 2 + 2 * stop * ds[i]));
  const slow = new Uint8Array(n); for (let i = 0; i < n; i++) slow[i] = v[ring(i + 1, n)] < v[i] - .05 ? 1 : 0;
  // A bend with its own brake point: the speed falls by more than 15 km/h.
  const corners: Corner[] = []; let z = 0; while (z < n && slow[z]) z++; for (let j = z; j < z + n;) { const i = ring(j, n); if (!slow[i]) { j++; continue; } let e = j; for (let gap = 0; e < z + n && gap < 4; e++) gap = slow[ring(e, n)] ? 0 : gap + 1; while (e > j && !slow[ring(e - 1, n)]) e--; const low = ring(e, n); if (v[i] - v[low] > 4.2) { let f = e; while (f < e + n / 4 && Math.abs(way[ring(f, n)]) > .02) f++; let t = 0; for (let q = e - 2; q < e + 6; q++) t += way[ring(q, n)]; corners.push({ brake: i * c.step, at: low * c.step, out: ring(f, n) * c.step, v: v[low], from: v[i], way: t > 0 ? 'left' : 'right' }); } j = Math.max(e, j + 1); }
  let time = 0; for (let i = 0; i < n; i++) time += ds[i] / Math.max(1, (v[i] + v[ring(i + 1, n)]) / 2); return { v, slow, corners: corners.sort((a, b) => a.brake - b.brake), time };
}
/** Your place on the circuit: metres from the start line, and metres left of the middle. */
export function placeOn(c: Circuit, x: number, y: number, guess = -1): { s: number; side: number; d: number } {
  let b = 0, bd = Infinity; const look = (i: number) => { const q = (c.x[i] - x) ** 2 + (c.y[i] - y) ** 2; if (q < bd) { bd = q; b = i; } }; if (guess >= 0) { const g = Math.round(guess / c.step); for (let i = -12; i <= 30; i++) look(ring(g + i, c.n)); } if (guess < 0 || bd > 30 * 30) for (let i = 0; i < c.n; i++) look(i);
  const dx = x - c.x[b], dy = y - c.y[b], cs = Math.cos(c.h[b]), sn = Math.sin(c.h[b]), s = b * c.step + dx * cs + dy * sn; return { s: ((s % c.len) + c.len) % c.len, side: -dx * sn + dy * cs, d: Math.sqrt(bd) };
}

/** Why a lap does not count, and the bend where it happened. bend null = on a straight. */
export interface Spoil { by: 'out' | 'hit' | 'cut'; bend: number | null }
export interface Lap { time: number; clean: boolean; why?: Spoil; /** 1 = first */ no: number }
/** The clock. A lap counts when the car drove all of the way forward with a wheel on the road, without a crash. */
export class LapClock {
  /** seconds of this lap, null = the first pass of the start line is still ahead */ t: number | null = null; clean = true; why: Spoil | null = null; /** the bends of the plan, for the reason of a lost lap */ corners: Corner[] = []; readonly laps: Lap[] = []; s = -1; private far = 0; private outT = 0;
  constructor(readonly c: Circuit) {}
  /** Returns the lap that ended in this moment. */
  step(dt: number, x: number, y: number, o: { offWheels: number; hit: boolean }): Lap | null {
    const p = placeOn(this.c, x, y, this.s), was = this.s, L = this.c.len; this.s = p.s; if (was < 0) return null; let ds = p.s - was; if (ds < -L / 2) ds += L; else if (ds > L / 2) ds -= L;
    this.outT = o.offWheels >= 4 || p.d > this.c.width ? this.outT + dt : 0; const by = o.hit ? 'hit' : this.outT > .25 ? 'out' : Math.abs(ds) > 100 * dt + 12 ? 'cut' : null; if (by && this.clean) { this.clean = false; this.why = { by, bend: bendAt(this.c, this.corners, p.s) }; } if (this.t !== null) this.t += dt; this.far += ds;
    const over = was > L * .9 && p.s < L * .1; if (!over) return null; const back = p.s / Math.max(1, Math.abs(ds) / dt || 1), early = Math.min(dt, back); let done: Lap | null = null; if (this.t !== null && this.far > L * .95) { done = { time: this.t - early, clean: this.clean, no: this.laps.length + 1, ...(this.why && { why: this.why }) }; this.laps.push(done); }
    if (this.t === null || this.far > L * .5) { this.t = early; this.far = p.s; this.clean = o.offWheels < 4 && !o.hit; this.why = this.clean ? null : { by: o.hit ? 'hit' : 'out', bend: bendAt(this.c, this.corners, p.s) }; } return done;
  }
  get best() { return this.laps.filter(l => l.clean).reduce<number | null>((a, l) => a === null || l.time < a ? l.time : a, null); }
}
/** Number of the bend at this place, from its brake point to 60 m after its end. null = a straight. */
export function bendAt(c: Circuit, l: Corner[], s: number): number | null { const i = l.findIndex(q => (s - q.brake + c.len) % c.len <= (q.out - q.brake + c.len) % c.len + 60); return i < 0 ? null : i + 1; }
/** The bend you drive to next, and metres to its brake point. Negative = you are in the brake zone. */
export function nextCorner(c: Circuit, p: Plan, s: number): { corner: Corner; dist: number; n: number } | null {
  let best: { corner: Corner; dist: number; n: number } | null = null; p.corners.forEach((q, i) => { const zone = (q.at - q.brake + c.len) % c.len; let d = (q.brake - s + c.len) % c.len; if (d > c.len - zone) d -= c.len; if (!best || d < best.dist) best = { corner: q, dist: d, n: i + 1 }; }); return best;
}
/** Points on a line, at most `gap` metres apart. */
export function along(p: ArrayLike<number>, gap: number) { const out: { x: number; y: number }[] = []; for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / gap)); for (let k = i === 2 ? 0 : 1; k <= n; k++) out.push({ x: p[i - 2] + dx * k / n, y: p[i - 1] + dy * k / n }); } return out; }
/** A place in the pit lane, some metres after the start line. The lane has no direction in the map, so it takes the one of the circuit. */
function pitPlace(c: Circuit, lines: ArrayLike<number>[], after: number): Circuit['pit'] {
  let b: Circuit['pit'] = null, bd = Infinity; for (const p of lines) for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], l = Math.hypot(dx, dy); for (let t = 0; t < l; t += 3) { const x = p[i - 2] + dx * t / l, y = p[i - 1] + dy * t / l, q = placeOn(c, x, y), d = Math.abs(q.s - after); if (d < bd) { bd = d; const a = c.h[Math.round(q.s / c.step) % c.n], k = Math.cos(a) * dx + Math.sin(a) * dy < 0 ? -1 : 1; b = { x, y, h: Math.atan2(dy * k, dx * k) }; } } } return bd < 60 ? b : null;
}
/** The circuit from the map data of the game. */
export function readCircuit(g: RoadGraph, rows: unknown): Circuit | null {
  const r = circuitRow(rows); if (!r) return null; const pts: number[] = []; for (const e of r.edges) { let p = g.poly(e * 2); const n = pts.length; if (n) { const d = (i: number) => Math.hypot(p[i] - pts[n - 2], p[i + 1] - pts[n - 1]); if (d(p.length - 2) < d(0)) p = g.poly(e * 2 + 1); if (Math.min(d(0), d(p.length - 2)) > 12) return null; } pts.push(...n ? p.slice(2) : p); }
  const pit = (rows as RacewayRow[]).find(q => q.pit && q.edges?.length); let near = null; if (pit) { const p = g.poly(pit.edges[Math.floor(pit.edges.length / 2)] * 2), k = Math.floor(p.length / 4) * 2; near = { x: p[k], y: p[k + 1] }; }
  const c = makeCircuit(pts, { width: r.width, widthEstimated: r.width_estimated, name: r.name, ar: r.ar, near }); if (c && pit) { const l = pit.edges.map(e => g.poly(e * 2)); c.pit = pitPlace(c, l, 30); c.pitLane = l.flatMap(p => along(p, 12)); } return c;
}
/** 1:23.45, always with western digits because the clock of the car shows them. */
export const lapText = (t: number) => { const q = Math.round(t * 100); return `${Math.floor(q / 6000)}:${String(Math.floor(q / 100) % 60).padStart(2, '0')}.${String(q % 100).padStart(2, '0')}`; };
