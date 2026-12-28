/** Waste ground of the real map: free strips with a ramp, and plots for the challenges. tests/gangFun.test.ts checks that no road, house or water lies under them; the game looks again when the ground is loaded. */
import { Solid, SOLID_N } from '../../core/solids';
import type { World } from '../../core/world';
import { into, out, type Lot } from '../capers/lot';
/** No fence, tree or wall stands on it, a margin around it included. What only stands about, such as a parked car, is moved away before. */
export function bare(w: World, L: Lot, m = 1, /** a tree on a wide plot is no harm */ trees = false): boolean {
  for (let a = -L.l / 2; a <= L.l / 2 + 12; a += 12.5) for (let b = -L.w / 2; b <= L.w / 2 + 12; b += 12.5) { const { n, d } = w.solids.near(...out(L, a, b)); for (let i = 0, q = 0; i < n; i++, q += SOLID_N) { if (d[q + 8] === Solid.CAR || trees && d[q + 8] === Solid.TREE) continue; const [x, y] = into(L, d[q], d[q + 1]), r = Math.max(1, Math.min(3, d[q + 4])); if (Math.abs(x) < L.l / 2 + m + r && Math.abs(y) < L.w / 2 + m + r) return false; } } return true;
}
const strip = (x: number, y: number, h: number): Lot => ({ x, y, h, l: 130, w: 12, z: 0 }), plot = (x: number, y: number, h: number): Lot => ({ x, y, h, l: 74, w: 60, z: 0 });
/** The ground is there with all that stands on it. */ export const known = (w: World, L: Lot) => !!w.tiles.get(`${Math.floor(L.x / 1000)}_${Math.floor(L.y / 1000)}`)?.street;
/** The nearest place around a point that is clear of trees. */
export function clear(w: World, x: number, y: number, m: number): [number, number] { for (let i = 0; i < 24; i++) { const r = i * .45, a = i * 2.4, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (!w.solids.hit(X, Y, w.terrain(X, Y) + 1, m)) return [X, Y]; } return [x, y]; }
export const JUMPS: readonly Lot[] = [strip(3130, -7670, 2.02), strip(-586, -6310, 1.613), strip(7130, -9670, -.883), strip(4090, -11230, -1.538), strip(-7510, -11230, -.634), strip(6091.3, -19473.8, .339)];
export const PLOTS: readonly Lot[] = [plot(2530, -8190, 2.536), plot(7810, -10110, -.497), plot(-510, -6710, 2.21), plot(8330, -13710, -.532), plot(-7310, -11350, -2.2)];
