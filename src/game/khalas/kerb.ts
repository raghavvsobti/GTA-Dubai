/** The kerb outside the nearest hospital: where you stand again. */
import type { RoadGraph } from '../../core/graph';
import type { Person } from '../../core/person';
import { halfAt } from '../../core/tapers';
import type { World } from '../../core/world';
import type { FootTrip, OnFoot } from '../foot/onFoot';
export interface Spot { x: number; y: number }
/** Puts you there on foot, out of the car as well. False: no hospital is known, or nobody may walk in this drive. */
export function toKerb(F: Pick<OnFoot, 'wake' | 'person'>, w: World, g: RoadGraph, places: readonly Spot[], from: { x: number; y: number; z: number; h: number }): boolean {
  let best: Spot | null = null, bd = 1e12; for (const q of places) { const r = (q.x - from.x) ** 2 + (q.y - from.y) ** 2; if (r < bd) { bd = r; best = q; } } const s = best && g.snap(best.x, best.y, { radius: 500 }); if (!s) return false; const at: FootTrip = { x: s.x, y: s.y, z: from.z, h: from.h, yaw: from.h };
  F.wake(at, () => { const p = F.person as Person, e = w.edges.get(s.edge); if (!e) return { ...at, z: w.surface(at.x, at.y, w.terrain(at.x, at.y)).z }; const q = w.project(e, s.x, s.y); for (const off of [1.3, 2.2, .7]) for (const side of [q.lat < 0 ? -1 : 1, q.lat < 0 ? 1 : -1]) for (const along of [0, 6, -6, 14, -14]) { const S = Math.max(2, Math.min(e.len - 2, q.s + along)), m = w.at(e, 1, S, side * (halfAt(e, S, side) + off)); if (!p.solid(m.x, m.y, m.z + .1, .35)) return { x: m.x, y: m.y, z: m.z + .15, h: m.h, yaw: m.h }; } const m = w.at(e, 1, q.s, 0); return { x: m.x, y: m.y, z: m.z, h: m.h, yaw: m.h }; }); return true;
}
