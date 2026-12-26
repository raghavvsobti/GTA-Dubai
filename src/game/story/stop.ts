/**
 * A small thing on the way of a story drive after the licence: fuel, a photo, a parcel.
 * The route leads past it. The car has to stand there for a moment, so speed gives nothing. Nothing is won, and the drive passes without it.
 */
export const NEAR = 35, STILL = 1.2, GONE = 250;

export class SideStop {
  /** open = still to do, done = the car stood there, gone = the player drove on */
  state: 'open' | 'done' | 'gone' = 'open'; private t = 0; private seen = false;
  constructor(readonly at: { x: number; y: number }) {}
  /** x, y of the car in metres, v in m/s. True once: at the moment the stop is made. */
  step(dt: number, x: number, y: number, v: number): boolean {
    if (this.state !== 'open') return false; const d = Math.hypot(x - this.at.x, y - this.at.y);
    if (d < NEAR) { this.seen = true; this.t = Math.abs(v) < .5 ? this.t + dt : 0; if (this.t >= STILL) { this.state = 'done'; return true; } }
    else { this.t = 0; if (this.seen && d > GONE) this.state = 'gone'; }
    return false;
  }
}
