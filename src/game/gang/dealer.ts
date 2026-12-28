/** The man with the van, at three places that move each day, and a few things that somebody has left behind. */
import type { World } from '../../core/world';
import type { RoadGraph } from '../../core/graph';
import { halfAt } from '../../core/tapers';
import type { ArmId } from './arms';
import { part } from './rand';
import type { Spot } from './safe';

export interface At { x: number; y: number; z: number; h: number }
/** metres between two of them, and from the place where everybody begins to the first */ export const APART = 2500, FIRST = 1600;
/** The three of a day: one near the beginning, two further out. */
export function spots(day: number, l: readonly Spot[], from: { x: number; y: number }): Spot[] {
  const far = (a: Spot, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y), order = l.map((q, i) => ({ q, k: part(day * 31 + i, 21) })).sort((a, b) => a.k - b.k).map(k => k.q), out: Spot[] = [], first = order.find(q => far(q, from) < FIRST && far(q, from) > 150) ?? [...l].sort((a, b) => far(a, from) - far(b, from))[0]; if (first) out.push(first);
  for (const q of order) if (out.length < 3 && far(q, from) < 14000 && out.every(o => far(o, q) > APART)) out.push(q); return out;
}
export interface Find extends Spot { arm: ArmId; n: number; id: number }
const LEFT: readonly [ArmId, number][] = [['karak', 24], ['bat', 0], ['shamal', 2], ['halwa', 1], ['karak', 36], ['shamal', 1], ['haboob', 6], ['halwa', 2], ['samoom', 28]];
/** How many lie in the city on one day. */ export const FINDS = 24;
export const finds = (day: number, l: readonly Spot[]): Find[] => l.map((q, i) => ({ q, i, k: part(day * 17 + i, 22) })).sort((a, b) => a.k - b.k).slice(0, FINDS).map(({ q, i }) => { const [arm, n] = LEFT[Math.floor(part(day + i, 23) * LEFT.length)]; return { ...q, arm, n, id: i }; });
/** The kerb beside the nearest road, free of walls. Null while the street is not there. off = metres from the edge of the road. */
export function kerb(w: World, g: RoadGraph, x: number, y: number, free: (x: number, y: number, z: number) => boolean, offs: readonly number[] = [1.3, 2.2, .7], radius = 400): At | null {
  const s = g.snap(x, y, { radius }), e = s && w.edges.get(s.edge); if (!s || !e) return null; const q = w.project(e, s.x, s.y); for (const off of offs) for (const side of [q.lat < 0 ? -1 : 1, q.lat < 0 ? 1 : -1]) for (const along of [0, 6, -6, 14, -14]) { const S = Math.max(2, Math.min(e.len - 2, q.s + along)), m = w.at(e, 1, S, side * (halfAt(e, S, side) + off)); if (free(m.x, m.y, m.z + .1)) return { x: m.x, y: m.y, z: w.surface(m.x, m.y, m.z + .3).z, h: m.h }; } return null;
}
