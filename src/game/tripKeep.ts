/** A reload keeps the drive: what the coach counted, the distance, the time, the way and the gates. Saved trips without it still load. */
import type { Drive } from './drive';
import type { Shift } from './shift';

const MON = ['incidents', 'lost', 'ex', 't', 'dist', 'jerk', 'steerVar', 'parking'] as const;
export interface Kept { mon: Record<string, unknown>; t: number; path: number[]; roads: [number, number][]; tolls: string[]; passes: unknown[]; districtsM: number; reroutes: number; damage: number; burn?: number; shift?: { legs: Shift['legs']; t: number } }
export function keep(d: Drive, shift?: Shift | null): Kept {
  const m = d.monitor as unknown as Record<string, unknown>, x = d as unknown as { passes: unknown[] };
  return { mon: Object.fromEntries(MON.map(k => [k, m[k]])), t: d.t, path: d.path, roads: [...d.roads], tolls: d.tolls, passes: x.passes, districtsM: d.districtsM, reroutes: d.reroutes, damage: d.car.damage, burn: d.burn.t, ...(shift ? { shift: { legs: shift.legs, t: shift.t } } : {}) };
}
export function restore(d: Drive, k: Kept | undefined, shift?: Shift | null): boolean {
  if (!k?.mon || !Number.isFinite(k.t) || !Number.isFinite(k.mon.dist as number)) return false;
  const m = d.monitor as unknown as Record<string, unknown>; for (const f of MON) if (k.mon[f] !== undefined) m[f] = k.mon[f];
  d.t = k.t; d.path.splice(0, d.path.length, ...k.path ?? []); for (const [n, l] of k.roads ?? []) d.roads.set(n, l); d.tolls.push(...k.tolls ?? []); (d as unknown as { passes: unknown[] }).passes.push(...k.passes ?? []); d.districtsM = k.districtsM ?? 0; d.reroutes = k.reroutes ?? 0; d.car.damage = k.damage ?? 0; d.burn.t = k.burn ?? -1;
  if (shift && k.shift) { shift.legs.push(...k.shift.legs); shift.t = k.shift.t; }
  return true;
}
