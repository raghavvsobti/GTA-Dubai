import type { World } from '../core/world';
import { covered } from './police/eyes';

/** How far the eye opens under a roof by day, and how long that takes in seconds. Back in the sun it closes faster. */
export const OPEN = 1.55, SLOW = 1.6, FAST = .7; const EVERY = .25;
/** The eye of the driver: in a tunnel, below a bridge or in a building the picture slowly gets lighter, and outside it is too bright for a moment. A bridge that you pass in a second changes nearly nothing. */
export class Eye {
  k = 1; private wait = 0; private under = false;
  /** w null: not on the road, the eye rests. night: 0 by day to 1, at night there is nothing to get used to. */
  step(w: World | null, at: { x: number; y: number; z: number } | null | undefined, night: number, dt: number): number {
    if (!w || !at) { this.wait = 0; this.under = false; return this.k = 1; } if ((this.wait -= dt) <= 0) { this.wait = EVERY; this.under = covered(w, at.x, at.y, at.z); }
    const want = this.under ? 1 + (OPEN - 1) * (1 - Math.min(1, night)) : 1; this.k += (want - this.k) * (1 - Math.exp(-dt / (want > this.k ? SLOW : FAST))); return this.k;
  }
}
