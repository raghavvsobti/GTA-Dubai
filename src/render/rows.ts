import type { Building, Tile } from '../core/types';
import { clip, convex, fr, look, shopUnits } from './grammar';

/** The map draws a whole row of houses as one long block. In the picture it becomes houses of 15 to 25 m, each with a paint, windows and a height of its own. They meet at the borders of the shop units, so the fronts and the boards on them stay where they are.
 *  Only the worker that builds the picture sees them: outlines, collisions and the data keep the block of the map. */
export function rowHouses(b: Building): Building[] | null {
  if (b.kind !== 0 && b.kind !== 4 && b.kind !== 6 && b.kind !== 7 || b.h < 8.2 || b.h > 46 || b.mh > 1 || b.flags & 4 || b.gate || b.posts?.length || b.rings.length > 1 || b.paint !== undefined) return null; const r = b.rings[0]; if (r.length > 28 || !convex(r, 4)) return null;
  let L = 0, x = 0, y = 0, dx = 1, dy = 0, A = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const ux = r[i] - r[k], uy = r[i + 1] - r[k + 1], l = Math.hypot(ux, uy); A += r[k] * r[i + 1] - r[i] * r[k + 1]; if (l > L) { L = l; x = r[k]; y = r[k + 1]; dx = ux / l; dy = uy / l; } }
  const deep = Math.abs(A) / 2 / L; if (L < 33 || deep < 9 || deep > 45) return null; const s = b.seed / 65536, { n, w } = shopUnits(L), m = Math.max(2, Math.round(L / (17 + 6 * fr(s * 331.7)))), cuts: number[] = [];
  for (let i = 1; i < m; i++) { const k = Math.round(n * i / m + (fr(s * 57.3 * i + i * .618) - .5) * 1.4), p = cuts[cuts.length - 1] ?? 0; if (k - p > 1 && n - k > 1) cuts.push(k); } if (!cuts.length) return null;
  const { fh } = look(b.kind, s, b.h).st, out: Building[] = [], at = x * dx + y * dy; let prev = 0;
  for (let i = 0; i <= cuts.length; i++) { const a = i ? cuts[i - 1] * w : -1e4, e = i < cuts.length ? cuts[i] * w : 1e4, ring = clip(clip(r, dx, dy, at + a), -dx, -dy, -at - e); if (ring.length < 6) return null;
    let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9; for (let k = 0; k < ring.length; k += 2) { minx = Math.min(minx, ring[k]); maxx = Math.max(maxx, ring[k]); miny = Math.min(miny, ring[k + 1]); maxy = Math.max(maxy, ring[k + 1]); }
    let step = i ? Math.floor(fr(s * 811.9 + i * .377) * 3) - 1 : 0; if (i && step === prev) step = prev ? 0 : -1; if (b.h + step * fh < 9.2 || b.h + step * fh > 46) step = 0; prev = step; out.push({ ...b, rings: [ring], minx, miny, maxx, maxy, h: b.h + step * fh, seed: i ? (b.seed + Math.floor(i * 24593 + s * 7919)) % 65536 : b.seed }); }
  return out;
}
/** The tile as it is drawn. */
export const withRows = <T extends Tile>(t: T): T => ({ ...t, buildings: t.buildings.flatMap(b => rowHouses(b) ?? b) });
