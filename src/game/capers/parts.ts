/** Parts that more than one caper is made of. */
import type { Vehicle } from '../../core/vehicle';
import { hyp, lim, Pull, wrap, type Run } from './run';
import type { Place, Prop } from './types';

/** Carry: floors that stand on each other and lean when the car pulls. A push that is too hard for a floor makes it slide for good. */
export class Tower {
  lean: { x: number; y: number; vx: number; vy: number }[]; /** how far each floor has slipped, for good */ slip: { x: number; y: number }[]; /** share that is still a cake */ whole = 1; /** the lean of the top now, 0 to 1 */ top = 0; readonly pull = new Pull(); private hurt = 0;
  constructor(public floors: number, private o = { soft: 1, limit: 3.1 }) { this.lean = Array.from({ length: floors }, () => ({ x: 0, y: 0, vx: 0, vy: 0 })); this.slip = this.lean.map(() => ({ x: 0, y: 0 })); }
  /** Floor by floor from the plate up: the higher, the softer. Returns true when something slipped now. */
  step(dt: number, c: Vehicle, bump = 0): boolean {
    const P = this.pull; P.step(dt, c); let hit = false; const A = P.along, B = P.across + (bump ? (bump > 0 ? 6 : -6) : 0);
    this.lean.forEach((q, i) => {
      const soft = this.o.soft * (.35 + i * .3), k = 62 / (1 + i * .35), d = 6.2; // a spring with some damping: it swings once or twice
      q.vx += (-A * soft * 2.1 - k * q.x - d * q.vx) * dt; q.vy += (-B * soft * 2.1 - k * q.y - d * q.vy) * dt; q.x += q.vx * dt; q.y += q.vy * dt;
      const g = hyp(A, B) - this.o.limit * (1.25 - i * .06); if (g > 0 && i >= this.floors - 1 - Math.floor(g / 2)) { const l = hyp(A, B); this.slip[i].x -= A / l * g * dt * .05; this.slip[i].y -= B / l * g * dt * .05; this.hurt += g * dt; if (this.hurt > .25) { this.hurt = 0; hit = true; } this.whole = Math.max(0, this.whole - g * dt * .02); }
    });
    const t = this.lean[this.floors - 1]; this.top = lim(hyp(t.x, t.y) * 6); return hit;
  }
  /** Sideways lean of each floor, for the picture on the screen, -1 to 1. */
  get layers() { return this.lean.slice(0, standing(this.floors, this.whole)).map((q, i) => lim((q.y + this.slip[i].y) * 6, -1, 1)); }
}

/** How many floors still stand. A cake that lost half of itself has a floor lying next to it. */
export const standing = (floors: number, whole: number) => Math.max(1, floors - (whole <= .18 ? 3 : whole <= .34 ? 2 : whole <= .5 ? 1 : 0));

/** Follow: can the player see it? near and wide as given, and no dune, ramp or house wall in between. */
export function sees(r: Run, p: { x: number; y: number }, z: number, near: number, wide: number) {
  const c = r.car, d = r.far(p); if (d > near || Math.abs(r.side(p)) > wide) return false; const w = r.g.world, n = Math.min(12, Math.ceil(d / 8)), z0 = c.z + 1.9;
  for (let i = 1; i < n; i++) { const u = i / n; if (w.terrain(c.x + (p.x - c.x) * u, c.y + (p.y - c.y) * u) > z0 + (z - z0) * u) return false; } return true;
}
/** A line through points, with rounded corners, walked by metres. */
export class Trail {
  readonly x: number[] = []; readonly y: number[] = []; readonly n: number;
  constructor(pts: readonly { x: number; y: number }[], readonly step = 2, round = 3) {
    let p = [...pts]; for (let k = 0; k < round; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push({ x: a.x * .75 + b.x * .25, y: a.y * .75 + b.y * .25 }, { x: a.x * .25 + b.x * .75, y: a.y * .25 + b.y * .75 }); } q.push(p[p.length - 1]); p = q; }
    let left = 0; for (let i = 1; i < p.length; i++) { let ax = p[i - 1].x, ay = p[i - 1].y, l = hyp(p[i].x - ax, p[i].y - ay); while (l >= left && l > 1e-6) { ax += (p[i].x - ax) * left / l; ay += (p[i].y - ay) * left / l; l -= left; left = step; this.x.push(ax); this.y.push(ay); } left -= l; } this.n = this.x.length;
  }
  get len() { return (this.n - 1) * this.step; }
  at(s: number): Place { const u = lim(s / this.step, 0, this.n - 1.001), i = Math.floor(u), f = u - i, a = Math.max(0, i - 1), b = Math.min(this.n - 1, i + 2); return { x: this.x[i] + (this.x[i + 1] - this.x[i]) * f, y: this.y[i] + (this.y[i + 1] - this.y[i]) * f, h: Math.atan2(this.y[b] - this.y[a], this.x[b] - this.x[a]) }; }
  /** Metres along the line of the point nearest to a place, looked for around an old one. */
  near(p: { x: number; y: number }, from = -1): number { let best = 1e9, k = 0; const a = from < 0 ? 0 : Math.max(0, Math.floor((from - 60) / this.step)), b = from < 0 ? this.n : Math.min(this.n, Math.ceil((from + 120) / this.step)); for (let i = a; i < b; i++) { const d = hyp(this.x[i] - p.x, this.y[i] - p.y); if (d < best) { best = d; k = i; } } return k * this.step; }
}
/** Park: how well the car stands in a bay. */
export function inBay(c: Vehicle, b: Place & { l: number; w: number }) {
  const k = Math.cos(b.h), s = Math.sin(b.h), a = wrap(c.heading - b.h), q = Math.min(Math.abs(a), Math.PI - Math.abs(a)); let ok = true;
  for (const f of [1, -1]) for (const g of [1, -1]) { const H = c.heading, x = c.x + Math.cos(H) * f * c.spec.length * .46 - Math.sin(H) * g * c.spec.width * .46 - b.x, y = c.y + Math.sin(H) * f * c.spec.length * .46 + Math.cos(H) * g * c.spec.width * .46 - b.y; if (Math.abs(x * k + y * s) > b.l / 2 + .1 || Math.abs(-x * s + y * k) > b.w / 2 + .06) ok = false; }
  return { inside: ok, dist: hyp(c.x - b.x, c.y - b.y), angle: q * 180 / Math.PI };
}
/** A person walks to a place. */
export function walk(p: Prop, to: { x: number; y: number }, dt: number, v = 1.4) { const d = hyp(to.x - p.x, to.y - p.y); if (d < .2) { p.v = 0; return true; } const m = Math.min(d, v * dt); p.h = Math.atan2(to.y - p.y, to.x - p.x); p.x += (to.x - p.x) / d * m; p.y += (to.y - p.y) / d * m; p.v = v; p.clip = undefined; p.n.phase = (p.n.phase ?? 0) + m * 4.4; return false; }
/** Three medals from a number between 0 and 1. */
export const medal = (v: number, gold: number, silver: number): 1 | 2 | 3 => v >= gold ? 3 : v >= silver ? 2 : 1;
