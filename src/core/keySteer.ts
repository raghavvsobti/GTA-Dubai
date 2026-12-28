/** Keys know only left, right and nothing. This is the hand that turns the wheel for them.
 *  It asks for as much as the tyres hold, not for full lock: a short press at 100 km/h moves you over by a part of a lane, a long one drives a bend.
 *  After a lane change it straightens the car along the lane, softly and for two seconds. */
export interface Lane { /** heading of the car against the lane, left is positive */ dh: number }
const G0 = 3.6, /** sideways push at the start of a press and after a second of it, m/s2 */ G1 = 7.4;
export class KeySteer {
  /** angle of the front wheels this hand wants, right is positive */ private d = 0; private rate = 0; private held = 0; private free = 9;
  reset() { this.d = this.rate = this.held = 0; this.free = 9; }
  /** dir: -1 left, 1 right. v: m/s. full: angle that the car allows at this speed. L: wheelbase. Returns the share of `full`, -1..1. */
  step(dir: number, v: number, dt: number, full: number, L: number, feel = 1, lane: Lane | null = null, slide = false): number {
    v = Math.abs(v); let want = 0; const of = (g: number) => Math.min(full, g * (L + .0022 * v * v) / Math.max(v * v, 1));
    if (dir) { if (Math.sign(this.d) === -dir) this.held = 0; this.held += dt; this.free = 0; const k = Math.min(1, this.held / .9); want = dir * (slide ? full : of((G0 + (G1 - G0) * k * k * (3 - 2 * k)) * feel)); }
    else { this.held = 0; this.free += dt; if (lane && v > 10 && this.free < 2 && Math.abs(lane.dh) < .22) { const s = 1 - Math.max(0, (this.free - 1.2) / .8); want = Math.max(-1, Math.min(1, lane.dh * v / .95 / 2.6)) * of(2.6) * s; } }
    // A soft spring without swing: quick when slow, calmer at speed, quicker back than out.
    const w = (dir ? 15 : 17) / (1 + v / 70) * Math.min(1.25, .5 + feel * .5), q = Math.min(dt, .05); for (let i = 0, n = Math.max(1, Math.ceil(q * 120)), h = q / n; i < n; i++) { this.rate += (w * w * (want - this.d) - 2 * w * this.rate) * h; this.rate = Math.max(-2.2, Math.min(2.2, this.rate)); this.d += this.rate * h; }
    if (!dir && Math.abs(this.d) < 1e-4 && Math.abs(this.rate) < 1e-3) this.d = this.rate = 0; return full > 0 ? Math.max(-1, Math.min(1, this.d / full)) : 0;
  }
}
