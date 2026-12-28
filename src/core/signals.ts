import { halfAt } from './tapers';
import type { Dir, Edge, SignalController } from './types';
import type { World } from './world';
export type Light = 'red' | 'amber' | 'green';
const AMBER = 3, CLEAR = 2;
/** Fixed-time split phasing, one approach at a time, as is common in Dubai. Real timings are not public, so these are simulated. */
export function phaseTime(c: SignalController) { return c.phases === 1 ? 34 : c.phases === 2 ? 26 : 19; }
/** A junction where one side has green until this changes, see the code GREENWAVE. id -1 = none. */ export const wave = { id: -1, phase: 0 };
export function light(c: SignalController, phase: number, t: number): { state: Light; left: number } {
  if (c.id === wave.id) return { state: phase === wave.phase ? 'green' : 'red', left: 9 };
  const g = phaseTime(c), slot = g + AMBER + CLEAR, n = Math.max(c.phases, 1), extra = n === 1 ? 14 : 0, cyc = slot * n + extra, u = (t + (c.id * 37) % cyc) % cyc, d = u - phase * slot;
  if (d >= 0 && d < g) return { state: 'green', left: g - d }; if (d >= g && d < g + AMBER) return { state: 'amber', left: g + AMBER - d };
  return { state: 'red', left: d < 0 ? -d : cyc - u + phase * slot };
}

/** Where the post of a signal stands: right of the stop line, further out where a turning lane runs beside the road, else on the left or some metres before or behind the line, up to 24 m before it. Never in a lane. */
export function signalPost(w: World, e: Edge, dir: Dir, s: number) {
  const free = (s1: number, l: number, pad: number) => { const p = w.at(e, dir, s1, l); return w.edgesNear(p.x, p.y).every(q => { if (q.cls >= 9) return true; const r = w.project(q, p.x, p.y); const up = r.o - p.o; /* the post is 6.4 m high, a deck over it is a metre thick */ return r.over > .6 || up > 7.4 || up < -3 || Math.abs(r.lat) > halfAt(q, r.s, r.lat) + pad; }) ? p : null; };
  for (const pad of [.3, 0]) for (const d0 of [0, -3, 3, -6, 6, -9, 10, -13, -18, -24]) { const s1 = Math.max(0, Math.min(e.len, s + d0)); for (let d = .9; d < 16; d += .4) for (const side of d < 5 ? [1] : [1, -1]) { const p = free(s1, side * (e.hw + d), pad); if (p) return p; } for (let d = .9; d < 5; d += .4) { const p = free(s1, -e.hw - d, pad); if (p) return p; } }
  return w.at(e, dir, s, e.hw + .9);
}
