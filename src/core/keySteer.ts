export type SteeringMode = 'arcade' | 'balanced' | 'simulation';
/** Gain on response rate, not the tyre force. Linear between speed anchors. */
export function responseGain(speed: number): number {
  const k = Math.abs(speed) * 3.6;
  if (k < 60) return 1 + k / 600;
  if (k < 100) return 1.10 + (k - 60) * .00375;
  if (k < 140) return 1.25 + (k - 100) * .0025;
  return Math.min(1.40, 1.35 + (k - 140) * .00125);
}

export interface SteeringSpec { spring: number; mass: number; cgh: number; wheelbase: number }
export function chassisResponse(spec?: SteeringSpec) {
  if (!spec) return 1;
  if (spec.spring >= 40000 && spec.cgh < .5) return 1.16;
  if (spec.wheelbase > 3.1) return .89;
  if (spec.cgh > .6) return .94;
  return spec.mass > 1900 ? .97 : 1;
}

export interface Lane { dh: number }
const clampAxis = (x: number) => Math.max(-1, Math.min(1, x));
/** Preserve fine control around centre without losing full lock at low sensitivity. */
export function axis(x: number, deadzone: number, feel: number) {
  const dz = Math.max(0, Math.min(.95, deadzone)), a = Math.max(0, (Math.min(1, Math.abs(x)) - dz) / (1 - dz));
  return Math.sign(x) * a ** (1 / Math.sqrt(Math.max(.3, Math.min(2, feel))));
}

export class KeySteer {
  private d = 0; private rate = 0; private held = 0; private free = 9; private direction = 0;
  reset() { this.d = this.rate = this.held = this.direction = 0; this.free = 9; }
  /** Digital and analogue commands both use physical steering angles in radians. */
  step(dir: number, v: number, dt: number, full: number, L: number, feel = 1, lane: Lane | null = null, slide = false,
    mode: SteeringMode = 'balanced', chassis = 1, analogue = false): number {
    if (!(full > 0)) { this.reset(); return 0; }
    v = Math.abs(v);
    const of = (g: number) => Math.min(full, g * (L + .0022 * v * v) / Math.max(v * v, 1));
    const gain = responseGain(v) * chassis * (mode === 'arcade' ? 1.18 : mode === 'simulation' ? .9 : 1);
    const sign = Math.sign(dir);
    if (sign && sign !== this.direction) {
      this.held = 0;
      if (sign * this.rate < 0) this.rate = 0;
    }
    this.direction = sign;
    const q = Math.min(dt, .05);
    for (let i = 0, n = Math.max(1, Math.ceil(q * 120)), h = q / n; i < n; i++) {
      let want = 0;
      if (dir) {
        this.held += h; this.free = 0;
        const k = Math.min(1, this.held / .9), blend = k * k * (3 - 2 * k);
        const initial = 3.6 * (chassis < 1 ? 1 - .20 * Math.max(0, Math.min(1, (v * 3.6 - 180) / 40)) : 1);
        const sustained = Math.max(chassis > 1 ? 4.75 : 2.5, 7.4 - Math.max(0, v * 3.6 - 120) * (chassis > 1 ? .035 : .057));
        // Sensitivity and tuned-car steering strength scale the requested force throughout the turn.
        const demand = (analogue ? sustained : initial + (sustained - initial) * blend) * feel;
        want = clampAxis(dir) * (slide ? full : of(demand));
      } else {
        this.held = 0; this.free += h;
        if (!slide && lane && v > 10 && this.free < 2 && Math.abs(lane.dh) < .22) {
          const fade = Math.min(1, (2 - this.free) / .8);
          want = clampAxis(lane.dh * v / .95 / 2.6) * of(2.6) * fade;
        }
      }
      const reverse = dir * this.d < 0;
      const w = (reverse ? 24 : dir ? 15 : 18) * gain / (1 + v / 70) * Math.min(1.25, .5 + feel * .5);
      this.rate += (w * w * (want - this.d) - 2 * w * this.rate) * h;
      this.rate = Math.max(-2.6, Math.min(2.6, this.rate)); this.d += this.rate * h;
    }
    if (!dir && Math.abs(this.d) < 1e-4 && Math.abs(this.rate) < 1e-3) this.d = this.rate = 0;
    return clampAxis(this.d / full);
  }
}
