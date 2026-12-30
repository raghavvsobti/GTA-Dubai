import type { Tile } from './types';

/** Garden walls of villas: where they stand, how long and high they are, and where the gate is. The picture (src/render/lived.ts) and the collisions (solids.ts, walkers.ts, parked.ts) both take them from here, so nobody drives through a wall he sees or hits one he does not see. The low tier draws none and has none. */
export interface Garden { /** metres before the house to its middle */ D: number; /** height, and that of the solid part under the bars */ H: number; low: number; /** pieces of wall, metres along the house */ runs: [number, number][]; /** a closed gate, from and to */ gate: [number, number] | null }
/** Half of the thickness. */ export const HALF = .1;
const fr = (v: number) => v - Math.floor(v);
/** Height of a garden wall over the ground, by house. s: its seed */ export const fenceHeight = (s: number) => 1.75 + .5 * fr(s * 823.1);
/** L: length of the wall of the house. ca, cb: its ends are outer corners. door: where the front door is, or -1. near: a road runs in front of it. open: nothing stands, no paving lies and no road runs u metres along and d before the house. */
export function gardenAt(L: number, ca: boolean, cb: boolean, s: number, door: number, near: () => boolean, open: (u: number, d: number) => boolean, /** the outline of a house crosses the line from a to b */ crossed: (a: number, b: number, d: number) => boolean = () => false): Garden | null {
  if (L < 6 || !near()) return null; const H = fenceHeight(s), low = fr(s * 677.3) < .4 ? .95 : H; let D = 0; for (const d of [3, 2.5, 2.1]) if ([.15, .5, .85].every(v => open(L * v, d))) { D = d; break; } if (!D) return null;
  const from = ca ? -D + .5 : .2, to = cb ? L + D - .5 : L - .2, n = Math.max(1, Math.round((to - from) / .6)), step = (to - from) / n, way = door < 0 ? L * (.25 + .5 * fr(s * 389.1)) : door, wide = L > 11 && door < 0 ? 3.4 : 1.5, g0 = way - wide / 2, g1 = way + wide / 2, runs: [number, number][] = []; let gate: Garden['gate'] = null;
  for (let i = 0, a = -1; i <= n + 1; i++) { if (i <= n && open(from + i * step, D)) { if (a < 0) a = i; continue; } if (a < 0) continue; const x = from + a * step, y = from + (i - 1) * step; a = -1; if (y - x < .7 || crossed(x, y, D)) continue; if (g0 > x + .7 && g1 < y - .7) { runs.push([x, g0], [g1, y]); gate = [g0, g1]; } else runs.push([x, y]); }
  return runs.length ? { D, H, low, runs, gate } : null;
}

/** Numbers per wall in `fences` of a tile: x and y in the tile, ground, direction, length, thickness, height. A gate is a row of its own. */
export const FENCE = 7;
const C = 25, grids = new WeakMap<Float32Array, Map<number, number[]>>();
function grid(f: Float32Array) { let g = grids.get(f); if (!g) { grids.set(f, g = new Map()); for (let o = 0; o < f.length; o += FENCE) { const r = f[o + 4] / 2 + 1; for (let i = Math.floor((f[o] - r) / C); i <= Math.floor((f[o] + r) / C); i++) for (let j = Math.floor((f[o + 1] - r) / C); j <= Math.floor((f[o + 1] + r) / C); j++) { const k = i * 1000 + j, l = g.get(k); if (l) l.push(o); else g.set(k, [o]); } } } return g; }
/** A garden wall stands within r metres, 1 at most, of a point of the tile. */
export function fencedIn(f: Float32Array | undefined, x: number, y: number, r: number): boolean {
  if (!f?.length) return false; for (const o of grid(f).get(Math.floor(x / C) * 1000 + Math.floor(y / C)) ?? []) { const dx = x - f[o], dy = y - f[o + 1], c = Math.cos(f[o + 3]), s = Math.sin(f[o + 3]); if (Math.abs(dx * c + dy * s) < f[o + 4] / 2 + r && Math.abs(dy * c - dx * s) < f[o + 5] / 2 + r) return true; } return false;
}
/** The same in the world. */
export function fenced(tiles: ReadonlyMap<string, Tile>, x: number, y: number, r: number): boolean { const t = tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`); return !!t && fencedIn(t.fences, x - t.ox, y - t.oy, r); }
