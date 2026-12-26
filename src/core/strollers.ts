import { type Stroll, STROLLS } from './strolls';

/** One person in a covered lane. Same fields as the walkers of the pavements, so the renderer draws both. */
export interface Stroller { x: number; y: number; z: number; h: number; v: number; phase: number; variant: number; clip?: string; shop: true; s: number; dir: 1 | -1; side: 1 | -1; own: number; lat: number; pace: number; /** metres to the next stop */ next: number; /** seconds left at a window */ wait: number; turn: number }
interface Lane { at: Stroll; cum: number[]; len: number; people: Stroller[] }
const NEAR = 170, /** half a person */ BODY = .38;

/** People who stroll through the souks: both ways, beside the benches in the middle, with stops at the windows. */
export class Strollers {
  readonly people: Stroller[] = []; private lanes: Lane[]; private r: number;
  constructor(seed = 1, list: readonly Stroll[] = STROLLS) { this.r = seed * 7919; this.lanes = list.map(at => { const cum = [0]; for (let i = 1; i < at.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(at.pts[i][0] - at.pts[i - 1][0], at.pts[i][1] - at.pts[i - 1][1])); return { at, cum, len: cum[cum.length - 1], people: [] }; }); }
  private rnd() { this.r = (this.r + 0x6d2b79f5) | 0; let t = Math.imul(this.r ^ (this.r >>> 15), 1 | this.r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  /** Place, direction and free half width at s metres along the lane. */
  private spot(l: Lane, s: number) { let i = 1; while (i < l.cum.length - 1 && l.cum[i] < s) i++; const a = l.at.pts[i - 1], b = l.at.pts[i], d = l.cum[i] - l.cum[i - 1], u = Math.min(1, Math.max(0, (s - l.cum[i - 1]) / d)); return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, z: a[2] + (b[2] - a[2]) * u, dx: (b[0] - a[0]) / d, dy: (b[1] - a[1]) / d, half: Math.min(a[3], b[3]) }; }
  /** The line a person walks on: right of the middle, between the benches and the windows. */
  private way(l: Lane, p: Stroller, half: number) { const lo = Math.min(l.at.middle + BODY, half - BODY), hi = half - BODY; return p.side * (p.wait > 0 ? hi : lo + (hi - lo) * p.own); }
  step(dt: number, x: number, y: number, most: number): readonly Stroller[] {
    this.people.length = 0; for (const l of this.lanes) {
      const P = l.at.pts, close = P.some(q => Math.hypot(q[0] - x, q[1] - y) < NEAR); if (!close) { l.people = []; continue; } const want = Math.min(most, Math.round(l.len / 3.6));
      while (l.people.length < want) { const dir = this.rnd() < .5 ? 1 : -1, p: Stroller = { x: 0, y: 0, z: 0, h: 0, v: 0, phase: this.rnd() * 6, variant: 0, shop: true, s: (l.people.length + this.rnd() * .8) / want * l.len, dir, side: this.rnd() < .75 ? -dir as 1 | -1 : dir, own: .15 + this.rnd() * .7, lat: 0, pace: .55 + this.rnd() * .5, next: this.rnd() * 16, wait: 0, turn: NaN }; p.lat = this.way(l, p, this.spot(l, p.s).half); l.people.push(p); }
      for (const p of l.people) {
        if (p.wait > 0) { p.wait -= dt; if (p.wait <= 0) { p.next = 7 + this.rnd() * 22; p.clip = undefined; } } let v = p.wait > 0 ? 0 : p.pace; for (const q of l.people) if (q !== p && q.side === p.side && q.wait <= 0 && q.dir === p.dir && (q.s - p.s) * p.dir > 0 && (q.s - p.s) * p.dir < 1.1 && Math.abs(q.lat - p.lat) < .6) v = Math.min(v, q.pace * .85);
        if (v) { p.s += p.dir * v * dt; p.next -= v * dt; if (p.next <= 0) { p.wait = 4 + this.rnd() * 9; p.clip = this.rnd() < .7 ? 'look' : this.rnd() < .5 ? 'text' : 'stand'; } if (p.s < .5 || p.s > l.len - .5) { p.s = Math.min(l.len - .5, Math.max(.5, p.s)); p.dir = -p.dir as 1 | -1; } }
        const o = this.spot(l, p.s), g = this.way(l, p, o.half) - p.lat, m = .55 * dt, dl = Math.abs(g) < m ? g : Math.sign(g) * m; p.lat += dl; const moves = v > 0 || Math.abs(g) > .02; p.v = moves ? Math.max(v, .5) : 0; if (moves) p.phase += Math.hypot(v * dt, dl) * 4.4; p.x = o.x - o.dy * p.lat; p.y = o.y + o.dx * p.lat; p.z = o.z;
        const lane = Math.atan2(o.dy, o.dx), want = moves ? v ? lane + (p.dir > 0 ? 0 : Math.PI) + Math.atan2(dl * p.dir, v * dt) : lane + Math.sign(g) * Math.PI / 2 : lane + p.side * Math.PI / 2; if (Number.isNaN(p.turn)) p.turn = want; let d = (want - p.turn) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; p.turn += Math.sign(d) * Math.min(Math.abs(d), 3.2 * dt); p.h = p.turn; this.people.push(p);
      }
    }
    return this.people;
  }
}
