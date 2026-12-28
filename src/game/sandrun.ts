import { DUNES as D, duneAt } from '../core/dunes';
import { boxHit, type Vehicle } from '../core/vehicle';
import { DESERT } from './explore';

/**
 * The stretch over the sand behind Saif, in the dune field near Al Lahbab. The dune shapes are estimated, see src/core/dunes.ts.
 * Saif drives ahead on a fixed line that starts on the open sand past the end of the road: over flat sand to the foot of a dune, up its soft side, slowly over the crest and down the steep side, and up the soft side of the next dune, where he turns along its ridge and stops: the photo stop, with the low sun in the west.
 * Nothing is counted: no score, no time, no reward for speed or for a jump. Saif waits when you fall back, and he is as solid as any car.
 */
/** d = metres with the wind from the first crest, side = metres along the ridge to the north east */
const CREST = { x: 31816, y: -22107 }, on = (d: number, side = 0) => ({ x: CREST.x + D.wx * d - D.wy * side, y: CREST.y + D.wy * d + D.wx * side }), STEP = 2;
export const SAND = {
  /** the car of the guide and the one he lends: a Land Cruiser */ car: 'lc300', white: '#f1f0ec', sand: '#b9a27c',
  /** metres of the line from the end of the road to where both cars begin */ from: 80,
  /** metres between the two cars at the start, the gap at which Saif drives on at his own pace, and the gap at which he stands and waits */ ahead: 26, near: 34, wait: 56,
  /** his pace in m/s on flat sand, up a soft side, and over a crest and down a steep side */ flat: 9, up: 7, crest: 3,
  /** corners of his line: from the end of the road to the foot of the first dune, then with the wind over two dunes and along the second ridge */ line: [{ x: DESERT.start.x, y: DESERT.start.y }, on(-160), on(0), on(60), on(130), on(203), on(230, -44), on(222, -105)],
  len: 4.98, wid: 1.98, base: 2.85, track: 1.67,
} as const;

export interface LeadPose { x: number; y: number; z: number; h: number; pitch: number; /** right side down */ roll: number; v: number; braking: boolean }

/** The line as points every 2 m, its corners rounded, with the pace Saif keeps at each point. */
function lay() {
  let p: { x: number; y: number }[] = [...SAND.line];
  for (let k = 0; k < 3; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push({ x: a.x * .75 + b.x * .25, y: a.y * .75 + b.y * .25 }, { x: a.x * .25 + b.x * .75, y: a.y * .25 + b.y * .75 }); } q.push(p[p.length - 1]); p = q; }
  let x: number[] = [p[0].x], y: number[] = [p[0].y]; let left = STEP;
  for (let i = 1; i < p.length; i++) { let ax = p[i - 1].x, ay = p[i - 1].y, l = Math.hypot(p[i].x - ax, p[i].y - ay); while (l >= left) { ax += (p[i].x - ax) * left / l; ay += (p[i].y - ay) * left / l; l -= left; left = STEP; x.push(ax); y.push(ay); } left -= l; }
  // The first metres lie beside the road, where the ground is drawn as plain soil without ripples: the drive begins past them, on the open sand.
  x = x.slice(SAND.from / STEP); y = y.slice(SAND.from / STEP);
  const n = x.length, v = new Array<number>(n).fill(0), h = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); h[i] = Math.atan2(y[b] - y[a], x[b] - x[a]); const g = (duneAt(x[b], y[b]) - duneAt(x[a], y[a])) / ((b - a) * STEP); v[i] = g < -.12 ? SAND.crest : g > .05 ? SAND.up : SAND.flat; }
  v[n - 1] = 0; for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 1.6 * STEP)); // he brakes early and softly: 1.6 m/s² before a crest and before the stop
  return { x, y, h, v, n, length: (n - 1) * STEP };
}
export const SAND_LINE = lay();
/** The line as x, y pairs every 2 m, for the small map. */
export const SAND_TRACK = SAND_LINE.x.flatMap((x, i) => [x, SAND_LINE.y[i]]);
/** A place on the line, s metres from its start. */
export const sandAt = (s: number) => { const L = SAND_LINE, u = Math.max(0, Math.min(L.n - 1, s / STEP)), i = Math.min(L.n - 2, u | 0), f = u - i; return { x: L.x[i] + (L.x[i + 1] - L.x[i]) * f, y: L.y[i] + (L.y[i + 1] - L.y[i]) * f, h: L.h[f < .5 ? i : i + 1], v: L.v[i] + (L.v[i + 1] - L.v[i]) * f }; };
/** Where the player starts: on the open sand past the end of the road, the nose on the line. */
export const sandStart = () => { const p = sandAt(0); return { x: p.x, y: p.y, h: sandAt(6).h }; };

export class SandRun {
  /** metres of the line behind Saif, and his speed */ s: number = SAND.ahead; v = 0; /** both cars stand at the end of the line */ done = false; /** seconds since the start, and seconds the player has stood near the end */ t = 0; private rest = 0; private moved = false; braking = false;
  /** ground = height of the sand at a place, the same one the wheels of the player use */
  constructor(private ground: (x: number, y: number) => number) {}
  get length() { return SAND_LINE.length; }
  /** share of the line that Saif has behind him */ get part() { return (this.s - SAND.ahead) / (this.length - SAND.ahead); }
  get pose(): LeadPose {
    const p = sandAt(this.s), c = Math.cos(p.h), s = Math.sin(p.h), b = SAND.base / 2, t = SAND.track / 2, at = (f: number, l: number) => this.ground(p.x + c * f - s * l, p.y + s * f + c * l), fl = at(b, t), fr = at(b, -t), rl = at(-b, t), rr = at(-b, -t);
    return { x: p.x, y: p.y, z: (fl + fr + rl + rr) / 4, h: p.h, pitch: Math.atan2((fl + fr - rl - rr) / 2, SAND.base), roll: Math.atan2((fl + rl - fr - rr) / 2, SAND.track), v: this.v, braking: this.braking };
  }
  /** metres from the player to Saif */ far(px: number, py: number) { const p = sandAt(this.s); return Math.hypot(p.x - px, p.y - py); }
  /** A place for the player behind Saif on the line, for the button that puts the car back. */
  behind(m = 24) { const p = sandAt(Math.max(0, this.s - m)); return { x: p.x, y: p.y, h: p.h }; }
  /** One step. px, py, pv = the car of the player. Saif starts when the player does, holds his pace while the player is near, slows down and waits when the gap grows, and never drives into a car that stands in front of his nose. */
  step(dt: number, px: number, py: number, pv: number) {
    this.t += dt; if (Math.abs(pv) > .6) this.moved = true; const p = sandAt(this.s), far = Math.hypot(p.x - px, p.y - py), c = Math.cos(p.h), s = Math.sin(p.h), f = (px - p.x) * c + (py - p.y) * s, g = -(px - p.x) * s + (py - p.y) * c;
    const inWay = f > 0 && f < SAND.len / 2 + 12 && Math.abs(g) < 3.2, keep = Math.max(0, Math.min(1, (SAND.wait - far) / (SAND.wait - SAND.near)));
    const want = !this.moved || inWay || p.v * keep < .2 ? 0 : p.v * keep, was = this.v; this.v = want > this.v ? Math.min(want, this.v + 1.8 * dt) : Math.max(want, this.v - 3.2 * dt); this.braking = this.v < was - 1e-6 || this.v < .05; this.s = Math.min(this.length, this.s + this.v * dt); if (this.s >= this.length) this.v = 0;
    const end = this.s >= this.length - .5; this.rest = end && far < 30 && Math.abs(pv) < 1 ? this.rest + dt : 0; if (this.rest > .6) this.done = true;
  }
  /** Saif's car is solid for the car of the player. */
  touch(c: Vehicle) { const q = this.pose, L = c.spec.length, W = c.spec.width; if (Math.abs(q.x - c.x) + Math.abs(q.y - c.y) > L + SAND.len) return; const k = boxHit(c.x, c.y, c.heading, L, W, q.x, q.y, q.h, SAND.len, SAND.wid); if (k) c.hit(k.nx, k.ny, k.d + .005, c.x - k.nx * W / 2, c.y - k.ny * W / 2, 'vehicle', (Math.cos(q.h) * k.nx + Math.sin(q.h) * k.ny) * this.v, .1); }
  box() { const q = this.pose; return { x: q.x, y: q.y, h: q.h, len: SAND.len, wid: SAND.wid }; }
}
