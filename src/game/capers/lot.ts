/** Closed ground: a film set or the parking of a hotel, laid over an empty piece of land. Local metres: x along it, y across it, 0,0 in the middle. */
import { inside } from '../../core/vehicle';
import type { World } from '../../core/world';

export interface Lot { x: number; y: number; h: number; l: number; w: number; /** height of the level ground, worked out when it is laid */ z: number; /** sand, not asphalt */ sand?: boolean }
export const out = (s: Lot, x: number, y: number): [number, number] => { const c = Math.cos(s.h), n = Math.sin(s.h); return [s.x + c * x - n * y, s.y + n * x + c * y]; };
export const into = (s: Lot, x: number, y: number): [number, number] => { const c = Math.cos(s.h), n = Math.sin(s.h), dx = x - s.x, dy = y - s.y; return [dx * c + dy * n, -dx * n + dy * c]; };

/** Lowest and highest ground if no road, house, pavement or water of the map lies on it, or null. */
export function free(w: World, s: Lot, slope = 1.2): { lo: number; hi: number } | null {
  let lo = 1e9, hi = -1e9;
  for (let a = -s.l / 2 - 3; a <= s.l / 2 + 3; a += 5) for (let b = -s.w / 2 - 3; b <= s.w / 2 + 3; b += 5) {
    const [px, py] = out(s, a, b), t = w.tiles.get(`${Math.floor(px / 1000)}_${Math.floor(py / 1000)}`); if (!t) return null;
    const z = w.terrain(px, py); lo = Math.min(lo, z); hi = Math.max(hi, z); if (hi - lo > slope) return null;
    for (const e of w.edgesNear(px, py)) if (w.project(e, px, py).d < e.hw + 2) return null;
    for (const { t: q, b: k } of w.buildingsNear(px, py)) if (inside(k.rings[0], px - q.ox, py - q.oy)) return null;
    for (const q of [...t.sidewalks, ...t.medians, ...t.water.map(k => k.rings)]) if (inside(q[0], px - t.ox, py - t.oy)) return null;
  }
  return { lo, hi };
}
