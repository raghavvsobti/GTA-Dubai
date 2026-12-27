/** Steering by tilting a phone: from the two angles the motion sensor gives to a wheel position. Pure, no browser. */

const RAD = Math.PI / 180;
/** Gravity in the phone lies this far in the plane of the screen at least. With a phone nearly flat the angle would jump with every tremble. */
const FLOOR = .12;
/** Dead zone around the neutral, degrees. */
export const DEAD = 1.5;
/** The neutral is never further than this from level, degrees. */
export const OFFSET = 15;
/** Time in which the neutral is taken, and time constant of the smoothing, milliseconds. */
export const SETTLE = 400, SMOOTH = 50;

/** Turn of the phone in the plane of its screen, degrees, positive = to the right, as a wheel. angle = screen.orientation.angle.
 *  "up" in the axes of the phone is (-cos b sin g, sin b, cos b cos g). Only its part inside the screen counts, so it does not matter how far the phone leans back. */
export function roll(beta: number, gamma: number, angle: number): number {
  const b = beta * RAD, g = gamma * RAD, a = angle * RAD, x = -Math.cos(b) * Math.sin(g), y = Math.sin(b);
  const right = x * Math.cos(a) - y * Math.sin(a), up = x * Math.sin(a) + y * Math.cos(a);
  return Math.atan2(-right, Math.max(up, FLOOR)) / RAD;
}

/** Degrees from the neutral to the wheel, -1 to 1: nothing inside the dead zone, gentle around the middle, full lock at range. */
export function shape(deg: number, range: number): number {
  const x = Math.min(1, Math.max(0, Math.abs(deg) - DEAD) / Math.max(1, range - DEAD));
  return x && Math.sign(deg) * x * (.55 + .45 * x);
}

export class Tilt {
  /** the hold that means straight ahead, degrees. null = still to be taken */ neutral: number | null = null;
  private from = -1; private sum = 0; private n = 0; private at = -1; private now = 0;
  /** The next samples give the new neutral. */
  recentre() { this.neutral = null; this.from = -1; this.sum = this.n = 0; }
  /** One sample of the sensor. t in milliseconds. Gives the wheel, -1 to 1. */
  step(beta: number, gamma: number, angle: number, t: number, range: number): number {
    const deg = roll(beta, gamma, angle), dt = this.at < 0 ? 0 : Math.max(0, t - this.at); this.at = t;
    if (this.neutral === null) {
      if (this.from < 0) this.from = t; this.sum += deg; this.n++; this.now = 0;
      if (t - this.from < SETTLE) return 0;
      this.neutral = Math.max(-OFFSET, Math.min(OFFSET, this.sum / this.n)); this.now = this.neutral;
    }
    // A pause in the samples starts afresh, else the old value would fade in slowly.
    this.now += (deg - this.now) * (dt > 500 ? 1 : 1 - Math.exp(-dt / SMOOTH));
    return shape(this.now - this.neutral, range);
  }
}

export type Steering = 'tilt' | 'wheel' | 'buttons';
export interface SteerWish {
  layout: Steering; /** the layout was never chosen by hand */ auto: boolean; /** the input setting asks for tilt */ forced: boolean;
  /** the browser has motion events */ motion: boolean; /** iPhone: the page has to ask first */ ask: boolean; /** a finger is the pointer */ coarse: boolean;
  /** no event came, or the browser refused */ dead: boolean;
}
/** What steers now. A choice made by hand stays. Tilt is the standard where it works without a question. */
export function steering(w: SteerWish): Steering {
  if (!w.forced && !w.auto && w.layout !== 'tilt') return w.layout;
  if (!w.forced && w.auto && (!w.coarse || w.ask)) return 'wheel';
  return w.motion && !w.dead ? 'tilt' : 'wheel';
}

/** How hard a finger presses, by its height over the lower edge. The middle of the drawn pedal is a good half, its upper end is all. */
export const pressOf = (up: number, h: number) => Math.max(.25, Math.min(1, (up - h * .06) / (h * .45)));
