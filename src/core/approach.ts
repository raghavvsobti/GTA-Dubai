/** The last metres to the car: the person walks or jogs to the driver's door alone, around the car if it is in between, turns to it and opens it. No renderer. */
import type { Exit } from './door';
import { FOOT, type Body, type Wish } from './person';

interface At { x: number; y: number }
interface Who extends At { h: number; v: number; turn: number; held: number }
const SIDE = FOOT.body + .1, angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Does the straight way from a to b go through the car? grow = metres around it. */
export function blocked(c: Body, a: At, b: At, grow = SIDE - .06): boolean {
  const k = Math.cos(c.h), s = Math.sin(c.h), into = (p: At) => [(p.x - c.x) * k + (p.y - c.y) * s, (p.y - c.y) * k - (p.x - c.x) * s], A = into(a), B = into(b), H = [c.len / 2 + grow, c.wid / 2 + grow]; let t0 = 0, t1 = 1;
  for (let i = 0; i < 2; i++) { const d = B[i] - A[i]; if (Math.abs(d) < 1e-9) { if (Math.abs(A[i]) >= H[i]) return false; continue; } const u = (-H[i] - A[i]) / d, v = (H[i] - A[i]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t1 - t0 > 1e-6;
}
/** The shortest way to a place beside the car, over its corners. Without the start, with the end. */
export function around(c: Body, a: At, b: At): At[] {
  if (!blocked(c, a, b)) return [b]; const k = Math.cos(c.h), s = Math.sin(c.h), l = c.len / 2 + SIDE, w = c.wid / 2 + SIDE, q = [[l, w], [l, -w], [-l, -w], [-l, w]].map(([f, g]) => ({ x: c.x + k * f - s * g, y: c.y + s * f + k * g })), far = (p: At, o: At) => Math.hypot(p.x - o.x, p.y - o.y); let best: At[] = [b], most = Infinity;
  for (let i = 0; i < 4; i++) for (const d of [1, 3]) { const way: At[] = []; let at = a, sum = 0; for (let n = 0; n < 3; n++) { const p = q[(i + n * d) % 4]; if (n === 0 && blocked(c, a, p, SIDE - .12)) break; way.push(p); sum += far(at, p); at = p; if (blocked(c, p, b, SIDE - .12)) continue; const all = sum + far(p, b); if (all < most) { most = all; best = [...way, b]; } break; } } return best;
}
export class Approach {
  state: 'go' | 'face' | 'open' = 'go'; private way: At[]; private t = 0; private still = 0; private last: number; readonly wish: Wish = { x: 0, y: 0, run: false };
  constructor(p: Who, readonly c: Body, readonly to: Exit) { this.way = around(c, p, to); this.last = this.left(p); }
  /** metres that are left */ left(p: At) { let n = 0, a = p; for (const q of this.way) { n += Math.hypot(q.x - a.x, q.y - a.y); a = q; } return n; }
  /** Heading towards the car */ get face() { return this.to.side ? this.c.h - this.to.side * Math.PI / 2 : Math.atan2(this.c.y - this.to.y, this.c.x - this.to.x); }
  /** One step of time: the wish says where to go. 'in' = the door is open, 'lost' = there is no way. */
  step(p: Who, dt: number): 'on' | 'in' | 'lost' {
    const w = this.wish; w.x = w.y = 0; w.run = false; this.t += dt; if (this.state === 'go') {
      const left = this.left(p), q = this.way[0], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (this.way.length > 1 && (d < .3 || !blocked(this.c, p, this.way[1], SIDE - .1))) { this.way.shift(); return 'on'; }
      if (this.way.length === 1 && d < .14 + p.v * .09) { this.state = 'face'; this.t = 0; return 'on'; }
      // Standing in front of a car that passes is no dead end.
      this.still = p.held > 0 ? Math.max(0, this.still - dt) : left > this.last - .25 * dt ? this.still + dt : 0; this.last = left; if (this.still > 1.4 || this.t > 20) return 'lost'; const k = left > 3.2 ? .74 : left > .8 ? 1 : Math.max(.4, left); w.x = dx / d * k; w.y = dy / d * k; w.run = left > 3.2; return 'on';
    }
    const d = angle(this.face - p.h), most = 4.2 * dt; if (Math.abs(d) > .02) { const a = Math.max(-most, Math.min(most, d * Math.min(1, dt * 11))); p.h = angle(p.h + a); p.turn = a / Math.max(dt, 1e-3); }
    if (this.state === 'face') { if (Math.abs(d) < .2 || this.t > 1.2) { this.state = 'open'; this.t = 0; } return 'on'; } return this.t > .75 ? 'in' : 'on';
  }
  /** The handle of the door: place on the map, metres over the ground of the car, and the hand that is nearer. */
  handle(): { x: number; y: number; hand: 'L' | 'R' } { const { c, to } = this, k = Math.cos(c.h), s = Math.sin(c.h), f = (to.x - c.x) * k + (to.y - c.y) * s - .24, l = to.side * (c.wid / 2 + .02); return { x: c.x + k * f - s * l, y: c.y + s * f + k * l, hand: to.side > 0 ? 'R' : 'L' }; }
}
