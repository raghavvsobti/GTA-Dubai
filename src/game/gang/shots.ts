/** Where a shot goes: people as posts, cars as boxes with wheels, panes and an engine, houses, and the ground. No picture. */
import type { Solids } from '../../core/solids';
import type { World } from '../../core/world';

export interface V3 { x: number; y: number; z: number }
export interface Shape { x: number; y: number; z: number; h: number; len: number; wid: number; high: number }
export type Part = 'body' | 'glass' | 'wheel' | 'engine';
export type Hit<P, C> = { d: number; x: number; y: number; z: number } & ({ on: 'person'; q: P; head: boolean } | { on: 'car'; q: C; part: Part } | { on: 'wall' } | { on: 'ground' } | { on: 'none' });
/** A ray against an upright post. Metres, or Infinity. */
export function post(o: V3, v: V3, x: number, y: number, z: number, r: number, high: number): number {
  const a = v.x * v.x + v.y * v.y, X = o.x - x, Y = o.y - y, b = X * v.x + Y * v.y, c = X * X + Y * Y - r * r, D = b * b - a * c; if (a < 1e-9 || D < 0) return Infinity; const s = Math.sqrt(D); let t = (-b - s) / a; if (t < 0) t = c < 0 ? 0 : Infinity; const h = o.z + v.z * t - z; return h > 0 && h < high ? t : Infinity;
}
/** A ray against a turned box that stands on z. */
export function crate(o: V3, v: V3, b: Shape): number {
  const c = Math.cos(b.h), s = Math.sin(b.h), X = o.x - b.x, Y = o.y - b.y, p = [X * c + Y * s, Y * c - X * s, o.z - b.z - b.high / 2], u = [v.x * c + v.y * s, v.y * c - v.x * s, v.z], e = [b.len / 2, b.wid / 2, b.high / 2]; let t0 = 0, t1 = Infinity;
  for (let i = 0; i < 3; i++) { if (Math.abs(u[i]) < 1e-9) { if (Math.abs(p[i]) > e[i]) return Infinity; continue; } const a = (-e[i] - p[i]) / u[i], q = (e[i] - p[i]) / u[i]; t0 = Math.max(t0, Math.min(a, q)); t1 = Math.min(t1, Math.max(a, q)); } return t0 <= t1 ? t0 : Infinity;
}
/** Which part of a car a point belongs to. */
export function partOf(b: Shape, x: number, y: number, z: number): Part { const X = (x - b.x) * Math.cos(b.h) + (y - b.y) * Math.sin(b.h), h = z - b.z; if (h < .62 && Math.abs(Math.abs(X) - b.len * .31) < .36) return 'wheel'; if (h > b.high * .62) return 'glass'; return X > b.len * .26 ? 'engine' : 'body'; }
export function trace<P extends V3, C extends Shape>(o: V3, v: V3, reach: number, w: Pick<World, 'surface'> & { solids: Pick<Solids, 'hit' | 'inside'> }, people: readonly P[], cars: readonly C[]): Hit<P, C> {
  let d = reach, q: P | null = null, car: C | null = null; for (const p of people) { const t = post(o, v, p.x, p.y, p.z, .3, 1.8); if (t < d) { d = t; q = p; } } for (const c of cars) { const t = crate(o, v, c); if (t < d) { d = t; q = null; car = c; } }
  const at = (t: number) => ({ x: o.x + v.x * t, y: o.y + v.y * t, z: o.z + v.z * t }); /* walls and ground in steps, then exact to a hand */ let last = 0; const shut = (t: number) => { const p = at(t); if (p.z < w.surface(p.x, p.y, p.z + .4).z) return 2; return w.solids.hit(p.x, p.y, p.z, .03) || w.solids.inside(p.x, p.y, p.z) ? 1 : 0; };
  for (let t = .15; t < d; last = t, t += t < 12 ? .16 : .3) { let s = shut(t); if (!s) continue; let a = last, b = t; for (let i = 0; i < 4; i++) { const m = (a + b) / 2, k = shut(m); if (k) { b = m; s = k; } else a = m; } return { d: b, ...at(b), on: s === 2 ? 'ground' : 'wall' }; }
  const p = at(d); if (q) return { d, ...p, on: 'person', q, head: p.z - q.z > 1.48 }; if (car) return { d, ...p, on: 'car', q: car, part: partOf(car, p.x, p.y, p.z) }; return { d: reach, ...p, on: 'none' };
}
/** A direction inside a cone. */
export function wide(v: V3, cone: number, rnd: () => number): V3 { if (!cone) return v; const r = cone * Math.sqrt(rnd()), a = rnd() * 6.2832, l = Math.hypot(v.x, v.y) || 1e-6, rx = v.y / l, ry = -v.x / l, ux = -v.x * v.z / l, uy = -v.y * v.z / l, c = Math.cos(a) * r, s = Math.sin(a) * r, x = v.x + rx * c + ux * s, y = v.y + ry * c + uy * s, z = v.z + l * s, n = Math.hypot(x, y, z); return { x: x / n, y: y / n, z: z / n }; }
/** Help for a thumb: the one nearest to the line of sight inside a cone. Returns the turn that is missing, or null. */
export function help(o: V3, yaw: number, pitch: number, l: readonly V3[], cone: number, reach: number): { yaw: number; pitch: number; d: number } | null {
  let best = cone, out: { yaw: number; pitch: number; d: number } | null = null; for (const q of l) { const x = q.x - o.x, y = q.y - o.y, d = Math.hypot(x, y); if (d > reach || d < 1) continue; const a = Math.atan2(y, x) - yaw, dy = Math.atan2(Math.sin(a), Math.cos(a)), dp = Math.atan2(q.z + 1.15 - o.z, d) - pitch, k = Math.hypot(dy, dp * .6) * (.8 + d / reach * .4); if (k < best) { best = k; out = { yaw: dy, pitch: dp, d }; } } return out;
}
/** The place of a thrown thing after t seconds, thrown at v m/s. */
export const flight = (o: V3, v: V3, t: number): V3 => ({ x: o.x + v.x * t, y: o.y + v.y * t, z: o.z + v.z * t - 4.905 * t * t });
