import type { SignalController } from './types';
export type Light = 'red' | 'amber' | 'green';
const AMBER = 3, CLEAR = 2;
/** Fixed-time split phasing, one approach at a time, as is common in Dubai. Real timings are not public, so these are simulated. */
export function phaseTime(c: SignalController) { return c.phases === 1 ? 34 : c.phases === 2 ? 26 : 19; }
export function light(c: SignalController, phase: number, t: number): { state: Light; left: number } {
  const g = phaseTime(c), slot = g + AMBER + CLEAR, n = Math.max(c.phases, 1), extra = n === 1 ? 14 : 0, cyc = slot * n + extra, u = (t + (c.id * 37) % cyc) % cyc, d = u - phase * slot;
  if (d >= 0 && d < g) return { state: 'green', left: g - d }; if (d >= g && d < g + AMBER) return { state: 'amber', left: g + AMBER - d };
  return { state: 'red', left: d < 0 ? -d : cyc - u + phase * slot };
}
