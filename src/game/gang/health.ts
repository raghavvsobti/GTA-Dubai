/** Your own health: a ring near the small map. It comes back by itself after some quiet seconds. */
import { cheats } from '../cheats/store';

export const FULL = 100, /** seconds without a hit until it heals */ QUIET = 6, /** points a second */ HEAL = 22;
/** What a blow takes: of a passer-by, of an officer, and the share that comes through a guard. */
export const TAKES = { fist: 11, officer: 14, through: .2, /** in the middle of a blast */ blast: 130 } as const;
export class Health {
  v = FULL; since = 99;
  /** True when this was the last blow. */
  hit(n: number, guard = false): boolean { if (this.v <= 0 || cheats.on('NOKHALAS')) return false; this.since = 0; this.v = Math.max(0, this.v - n * (guard ? TAKES.through : 1)); return this.v <= 0; }
  step(dt: number) { this.since += dt; if (this.v > 0 && this.since > QUIET && this.v < FULL) this.v = Math.min(FULL, this.v + HEAL * dt); }
  full() { this.v = FULL; this.since = 99; }
}
