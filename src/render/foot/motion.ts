/** Additional pose and camera envelopes. All times are in seconds. */
const ease = (from: number, to: number, dt: number, rate: number) =>
  from + (to - from) * -Math.expm1(-Math.max(0, dt) * rate);

export class UpperBody {
  private phase = 0;
  exertion = 0;
  idleWeight = 0;

  reset() { this.phase = this.exertion = this.idleWeight = 0; }

  /** Keep the breath in phase when a run ends. Full effort shortens the
   * cycle from four seconds to two and takes longer to subside than to build. */
  step(dt: number, speed: number, moving: number, idle: number) {
    const target = Math.max(0, Math.min(1, (speed - 1.5) / 4));
    const rate = target > this.exertion ? .75 : .32;
    const next = ease(this.exertion, target, dt, rate);
    // Exact integral of the exponential so low and high FPS stay in phase.
    this.phase = (this.phase + 1.55 * ((1 + target) * Math.max(0, dt) + (this.exertion - next) / rate)) % (2 * Math.PI);
    this.exertion = next;
    this.idleWeight = ease(this.idleWeight, idle, dt, idle > this.idleWeight ? 14 : 18);
    return Math.sin(this.phase) * (.011 + .014 * next) * (1 - .8 * moving);
  }
}

/** A shoulder swap changes the sight line by up to a metre. Keep the
 * current side when small differences in wall clearance alternate. */
export class Shoulder {
  hand = 1;
  private hold = 0;
  reset() { this.hand = 1; this.hold = 0; }
  choose(current: number, other: number, dt: number) {
    this.hold = Math.max(0, this.hold - dt);
    if (other > current + .15 && (!this.hold || current < .25)) {
      this.hand *= -1;
      this.hold = .32;
      return other;
    }
    return current;
  }
}

/** The first frame gets the lens immediately. Subsequent frames always
 * ease, including after long stretches without camera input. */
export function footLens(fov: number, tall: boolean, speed: number, aim: number, reduced: boolean, fresh: boolean, dt: number) {
  const extra = reduced ? 0 : Math.min(7, Math.max(0, speed - 1.6) * 1.4);
  const target = (tall ? 62 : 52) + extra * (1 - aim) - 9 * aim;
  return fresh ? target : ease(fov, target, dt, 5 + 7 * aim);
}
