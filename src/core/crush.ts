/** Bushes and flower beds give way: a car that leaves the road into one flattens it. It stays flat for a while and stands up again. Trunks are solid, see SOLID in parked.ts. */
import { Item, type Parked } from './parked';
import type { Vehicle } from './vehicle';

export const soft = (k: number) => k === Item.BOUGAINVILLEA || k === Item.HEDGE || k === Item.SHRUB || k === Item.FLOWERS || k === Item.SCRUB || k === Item.DRY_GRASS;
/** seconds a plant stays flat, then seconds in which it rises again */
export const FLAT = 25, RISE = 8;
export interface Lay { /** 0 upright, 1 flat */ k: number; /** which way it was pushed, radians from east */ h: number }
const down = new WeakMap<Float32Array, Map<number, { t: number; h: number }>>();
let hits = 0, last = -1e9;
const clock = () => performance.now() / 1000;
/** Changes when plants have to be drawn again: at once after a hit, once a second while some rise. */
export function crushRev(now = clock()) { return now - last > FLAT + RISE + 1 ? hits : hits + (now - last > FLAT ? Math.floor(now - last) / 100 : 0); }
export function laid(d: Float32Array, o: number, now = clock()): Lay | null {
  const q = down.get(d)?.get(o); if (!q) return null; const k = Math.min(1, 1 - (now - q.t - FLAT) / RISE); if (k <= 0) { down.get(d)!.delete(o); return null; } return { k, h: q.h };
}
/** How a car meets the plants: how many it flattens now (for the rustle) and in how many it stands (they brake). */
export function crush(parked: Parked, c: Vehicle, dt: number, now = clock()): { fresh: number; in: number; x: number; y: number } {
  const out = { fresh: 0, in: 0, x: 0, y: 0 }, v = Math.hypot(c.vx, c.vy); if (v < .3 || c.airborne) return out;
  const ch = Math.cos(c.heading), sh = Math.sin(c.heading), l = c.spec.length / 2, w = c.spec.width / 2, way = Math.atan2(sh * c.vx + ch * c.vy, ch * c.vx - sh * c.vy);
  parked.each('items', c.x, c.y, l + 2, (t, d, o) => {
    if (!soft(d[o + 5]) || Math.abs(d[o + 2] - c.z) > 1.5) return; const x = t.ox + d[o], y = t.oy + d[o + 1], dx = x - c.x, dy = y - c.y, r = .45 * Math.min(1.4, d[o + 4]);
    if (Math.abs(dx * ch + dy * sh) > l + r || Math.abs(dy * ch - dx * sh) > w + r) return; out.in++; out.x = x; out.y = y;
    let m = down.get(d); if (!m) down.set(d, m = new Map()); const was = m.get(o); if (!was || now - was.t > 3) { m.set(o, { t: now, h: way }); hits++; last = now; out.fresh++; } else { was.t = now; last = now; }
  });
  // Leaves and twigs hold the car back: some at once for each plant, then as long as it stands in them. Never to a stop.
  if (out.in && Math.abs(c.vx) > 2.5) { const s = Math.sign(c.vx), take = Math.min(Math.abs(c.vx) - 2.5, Math.min(3, out.in) * 1.1 * dt + out.fresh * .35); c.vx -= s * take; }
  return out;
}
