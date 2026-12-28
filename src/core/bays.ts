import { GROUND } from './ground';
import type { Tile } from './types';

/**
 * Corners of the beach line where the map has a sharp bend of 60 degrees and more with the sea inside it: the outline was drawn in straight steps. The sea does not leave such a corner in sand.
 * Here the corner is filled with sand along a soft curve. ESTIMATED: the shape of the curve is not measured, and up to 35 m of water become beach there. x, y of each corner in metres of the map.
 */
export const CORNERS: readonly [number, number][] = [
  [-12905, -13524], [-13145, -13842], [-13677, -14360], [-17491, -16930], [-18323, -18210],
  [-19671, -21366], [-19749, -21455], [-19817, -21435], [-20412, -22232], [-20566, -22394], [-21666, -23624], [-21953, -23902], [-26094, -23874],
  [-28265, -27358], [-34667, -28129], [-34719, -28187], [-39459, -35947], [-40197, -36341], [-40238, -36309], [-41815, -37149], [-41922, -37284],
  [-41945, -37292], [-5120, -1571], [-5258, -3312], [-5341, -1789], [-7423, -4975],
  [-9237, -8793], [-9491, -9141], [-9771, -7297],
];
/** metres along the shore from the corner to where the curve leaves it, at most; and how much of the way to the next sharp bend it may use */
const REACH = 100, SHARE = .85, PIECES = 12;

/** Rounds the corners of this tile: the water loses the corner, the ground gets it as one more patch. So the picture, the wheels, swimmers and the surf all see one shore. */
export function roundBays<T extends Pick<Tile, 'ox' | 'oy' | 'water' | 'patch' | 'ground'>>(t: T): T {
  for (const [X, Y] of CORNERS) { const x = X - t.ox, y = Y - t.oy; if (x < 0 || y < 0 || x > 1000 || y > 1000) continue; for (const w of t.water) round(t, w.rings, x, y); }
  return t;
}
function round(t: Pick<Tile, 'patch' | 'ground'>, rings: Float32Array[], x: number, y: number) {
  const r = rings[0], n = r.length / 2; let c = -1, best = 1.5; for (let i = 0; i < n; i++) { const d = Math.hypot(r[i * 2] - x, r[i * 2 + 1] - y); if (d < best) { best = d; c = i; } } if (c < 0 || n < 5) return;
  const at = (i: number) => { const k = ((i % n) + n) % n; return [r[k * 2], r[k * 2 + 1]]; }, rim = (a: number[], b: number[]) => [0, 1].some(k => a[k] < .2 && b[k] < .2 || a[k] > 999.8 && b[k] > 999.8), way = (a: number[], b: number[]) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  /** Metres of shore from the corner to the next sharp bend or the edge of the tile. */
  const free = (s: 1 | -1) => { let l = 0; for (let i = 1; i < n / 2 && l < 200; i++) { const a = at(c + s * (i - 1)), b = at(c + s * i); if (rim(a, b)) break; if (i > 1) { const p = at(c + s * (i - 2)), q = way(a, b) - way(p, a); if (Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) > .8) break; } l += Math.hypot(b[0] - a[0], b[1] - a[1]); } return l; };
  const R = Math.min(REACH, SHARE * free(1), SHARE * free(-1)); if (R < 6) return;
  /** The point R metres along the shore, and the corners of the map passed on the way. */
  const walk = (s: 1 | -1) => { let left = R; const past: number[][] = []; for (let i = 1; ; i++) { const a = at(c + s * (i - 1)), b = at(c + s * i), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l >= left) return { p: [a[0] + (b[0] - a[0]) * left / l, a[1] + (b[1] - a[1]) * left / l], past, k: i - 1 }; left -= l; past.push(b); } };
  const A = walk(-1), B = walk(1), C = at(c), curve: number[][] = []; for (let i = 0; i <= PIECES; i++) { const u = i / PIECES, v = 1 - u; curve.push([0, 1].map(k => v * v * A.p[k] + 2 * u * v * C[k] + u * u * B.p[k])); }
  const o = [...curve]; for (let i = B.k + 1; i < n - A.k; i++) o.push(at(c + i)); rings[0] = Float32Array.from(o.flat());
  const fill = Float32Array.from([...curve, ...B.past.reverse(), C, ...A.past].flat()); t.patch.push([fill]); t.ground.push({ k: GROUND.sand, rings: [fill] });
}
