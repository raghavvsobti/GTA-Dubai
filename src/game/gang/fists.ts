/** Three blows in a row while you press in rhythm, and a kick out of a run. Only time and rules: who is hit is in brawl.ts, how it looks in render/gang. */
export type Move = 'jab' | 'cross' | 'hook' | 'kick' | 'upper' | 'body' | 'knee' | 'shove' | 'throw' | 'finish';
/** t = whole blow, at = the moment it lands, s. reach = metres from chest to chest. n = how many hits it counts. push = m/s for the one who is hit. */
export interface Blow { t: number; at: number; reach: number; /** metres from the chest to the skin that is hit, so that the arm is nearly straight */ near: number; n: number; push: number; side: 'L' | 'R' }
export const BLOWS: Record<Move, Blow> = {
  jab: { t: .34, at: .12, reach: 1.15, near: .54, n: 1, push: 1.1, side: 'L' }, cross: { t: .4, at: .15, reach: 1.2, near: .58, n: 1, push: 1.7, side: 'R' },
  hook: { t: .52, at: .21, reach: 1.1, near: .5, n: 1, push: 2.8, side: 'L' }, kick: { t: .62, at: .25, reach: 1.45, near: .73, n: 2, push: 3.6, side: 'R' },
  upper: { t: .5, at: .2, reach: 1.1, near: .44, n: 1, push: 2.2, side: 'L' }, body: { t: .44, at: .17, reach: 1.15, near: .56, n: 1, push: 1.6, side: 'R' }, knee: { t: .54, at: .2, reach: 1.05, near: .33, n: 1, push: 2.4, side: 'R' },
  shove: { t: .5, at: .18, reach: 1.15, near: .5, n: 0, push: 3.4, side: 'R' }, throw: { t: .72, at: .3, reach: 1.15, near: .46, n: 1, push: 4.4, side: 'R' }, finish: { t: .66, at: .28, reach: 1.25, near: .6, n: 1, push: 3.8, side: 'R' },
};
const ROW: readonly Move[] = ['jab', 'cross', 'hook'];
/** Both figures stand still for this long when a blow lands, s. */ export const HOLD = .06;
/** Press again within this time after a blow and the next one of the three follows, s. */ export const RHYTHM = .45;
/** Breath: one blow takes this much of 1, a quiet second gives this much back. Under a third the arms get heavy. */ export const BREATH = { blow: .055, back: .16, low: .34, slow: .74 } as const;
/** Faster than this a press is a kick, m/s. */ export const RUNNING = 3;

export class Fists {
  /** the street says which blow fits: near, weak, against a car */ choose: ((m: Move, n: number) => Move) | null = null; /** 1 = fresh, 0 = out of breath */ breath = 1; /** the last blow met nothing: it carries him on */ missed = false; /** seconds the guard has been up */ up = 0;
  move: Move | null = null; /** seconds into the blow */ t = 0; guard = false; /** seconds both figures still stand */ held = 0; /** counts the blows, for the picture */ n = 0;
  private i = 0; private rest = 9; private more = false; private done = false;
  /** The button. v = own speed. True: a blow starts now. */
  press(v: number): boolean {
    if (this.move) { if (this.t > BLOWS[this.move].at * .5) this.more = true; return false; }
    if (v > RUNNING) { this.i = 0; this.go('kick'); } else { this.i = this.rest < RHYTHM ? this.i % 3 : 0; this.go(ROW[this.i++]); } return true;
  }
  private go(m: Move) { this.move = this.choose?.(m, this.n) ?? m; this.missed = false; this.breath = Math.max(0, this.breath - BREATH.blow); this.t = 0; this.more = this.done = false; this.n++; }
  /** Returns the blow at the moment it lands. */
  step(dt: number): Move | null {
    this.up = this.guard ? this.up + dt : 0; if (!this.move) this.breath = Math.min(1, this.breath + dt * BREATH.back); else if (this.breath < BREATH.low) dt *= BREATH.slow;
    if (this.held > 0) { this.held -= dt; return null; } if (!this.move) { this.rest += dt; return null; }
    const b = BLOWS[this.move]; this.t += dt; let out: Move | null = null; if (!this.done && this.t >= b.at) { this.done = true; out = this.move; }
    if (this.t >= b.t) { const again = this.more, was = this.move; this.move = null; this.rest = 0; if (again) { if (was === 'kick' || was === 'shove' || was === 'throw' || was === 'finish' || this.i >= 3) this.i = 0; this.go(ROW[this.i++]); } } return out;
  }
  /** The blow has met somebody. */ meet() { this.held = HOLD; }
  stop() { this.move = null; this.guard = false; this.t = this.held = 0; this.i = 0; this.more = false; }
  /** 0 to 1 through the blow */ get part() { return this.move ? this.t / BLOWS[this.move].t : 0; }
}
