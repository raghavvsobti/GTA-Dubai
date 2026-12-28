/** Three blows in a row while you press in rhythm, and a kick out of a run. Only time and rules: who is hit is in brawl.ts, how it looks in render/gang. */
export type Move = 'jab' | 'cross' | 'hook' | 'kick';
/** t = whole blow, at = the moment it lands, s. reach = metres from chest to chest. n = how many hits it counts. push = m/s for the one who is hit. */
export interface Blow { t: number; at: number; reach: number; n: number; push: number; side: 'L' | 'R' }
export const BLOWS: Record<Move, Blow> = {
  jab: { t: .34, at: .12, reach: 1.15, n: 1, push: 1.1, side: 'L' }, cross: { t: .4, at: .15, reach: 1.2, n: 1, push: 1.7, side: 'R' },
  hook: { t: .52, at: .21, reach: 1.1, n: 1, push: 2.8, side: 'L' }, kick: { t: .62, at: .25, reach: 1.45, n: 2, push: 3.6, side: 'R' },
};
const ROW: readonly Move[] = ['jab', 'cross', 'hook'];
/** Both figures stand still for this long when a blow lands, s. */ export const HOLD = .06;
/** Press again within this time after a blow and the next one of the three follows, s. */ export const RHYTHM = .45;
/** Faster than this a press is a kick, m/s. */ export const RUNNING = 3;

export class Fists {
  move: Move | null = null; /** seconds into the blow */ t = 0; guard = false; /** seconds both figures still stand */ held = 0; /** counts the blows, for the picture */ n = 0;
  private i = 0; private rest = 9; private more = false; private done = false;
  /** The button. v = own speed. True: a blow starts now. */
  press(v: number): boolean {
    if (this.move) { if (this.t > BLOWS[this.move].at * .5) this.more = true; return false; }
    if (v > RUNNING) { this.i = 0; this.go('kick'); } else { this.i = this.rest < RHYTHM ? this.i % 3 : 0; this.go(ROW[this.i++]); } return true;
  }
  private go(m: Move) { this.move = m; this.t = 0; this.more = this.done = false; this.n++; }
  /** Returns the blow at the moment it lands. */
  step(dt: number): Move | null {
    if (this.held > 0) { this.held -= dt; return null; } if (!this.move) { this.rest += dt; return null; }
    const b = BLOWS[this.move]; this.t += dt; let out: Move | null = null; if (!this.done && this.t >= b.at) { this.done = true; out = this.move; }
    if (this.t >= b.t) { const again = this.more, was = this.move; this.move = null; this.rest = 0; if (again) { if (was === 'kick' || this.i >= 3) this.i = 0; this.go(ROW[this.i++]); } } return out;
  }
  /** The blow has met somebody. */ meet() { this.held = HOLD; }
  stop() { this.move = null; this.guard = false; this.t = this.held = 0; this.i = 0; this.more = false; }
  /** 0 to 1 through the blow */ get part() { return this.move ? this.t / BLOWS[this.move].t : 0; }
}
