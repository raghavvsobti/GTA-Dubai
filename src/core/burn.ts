/** What a crash leaves, by stages: 0 whole, 1 scratches, dents and a broken lamp, 2 bonnet up and steam, the engine weak, 3 on fire, 4 burnt out. */
export type Stage = 0 | 1 | 2 | 3 | 4;
/** damage of the car (0 to 1) from which a stage shows */
export const LIGHT = .05, MEDIUM = .28, HEAVY = .65;
/** a hit slower than this (m/s) lights nothing, however damaged the car is */
export const SPARK = 5;
/** seconds: smoke before the first flame, and until the fire has burnt out */
export const LIT = 4, FIRE = 40;
const cl = (x: number) => Math.max(0, Math.min(1, x));

export class Burn {
  /** seconds since the engine caught fire, -1 while it has not */ t = -1; /** seconds since it blew up, -1 = it has not, see blast.ts */ blown = -1; /** no fire here: the yard, the track and the sand */ off = false;
  /** A hit of v m/s has left the car with this damage. */
  hit(damage: number, v: number) { if (!this.off && this.t < 0 && damage >= HEAVY && v >= SPARK) this.t = 0; }
  /** A repaired car (no damage) is out. */
  step(dt: number, damage: number) { if (this.blown >= 0) this.blown += dt; if (damage <= 0) this.t = this.blown = -1; else if (this.t >= 0) this.t += dt; }
  stage(damage: number): Stage { return this.t >= FIRE ? 4 : this.t >= 0 ? 3 : damage >= MEDIUM ? 2 : damage >= LIGHT ? 1 : 0; }
  /** share of the engine that is left */
  power(damage: number) { const s = this.stage(damage); return s >= 3 ? 0 : s === 2 ? .55 : 1; }
}
export interface Fumes { steam: number; smoke: number; flame: number; soot: number; burnt: number }
/** What rises from a car at this stage, 0 to 1 each. Rain damps flames and smoke. */
export function fumes(stage: Stage, t: number, rain = 0, blown = -1): Fumes {
  const wet = 1 - .45 * cl(rain); if (stage === 4 && blown >= 0) return { steam: 0, smoke: cl(1.15 - blown / 75) * wet, flame: cl(1.1 - blown / 26) * wet, soot: 1, burnt: 1 };
  if (stage === 2) return { steam: 1, smoke: 0, flame: 0, soot: 0, burnt: 0 };
  if (stage === 3) return { steam: cl(1 - t / LIT), smoke: cl(.3 + t / (LIT * 2)) * (1 - .15 * cl(rain)), flame: cl((t - LIT) / 3) * (1 - .65 * cl((t - FIRE + 8) / 8)) * wet, soot: cl((t - LIT) / 20), burnt: cl((t - FIRE + 12) / 12) };
  if (stage === 4) return { steam: 0, smoke: .45 * cl(1 - (t - FIRE) / 60) * wet, flame: 0, soot: 1, burnt: 1 };
  return { steam: 0, smoke: 0, flame: 0, soot: 0, burnt: 0 };
}
