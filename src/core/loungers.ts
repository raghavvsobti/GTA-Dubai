/**
 * An umbrella with two loungers and a side table on a beach: one list of parts for the picture (src/render/models/sights/coast.ts) and for the outline that stops a car (tools/solidModels.mjs).
 * x points to the sea, y up, z to the side, metres. Rows of places: x and y in the frame of the landmark, turn, colour of the umbrella.
 */
export interface Part { at: [number, number, number]; size: [number, number, number]; cloth?: boolean; /** turn about z */ tilt?: number }
export const BED: readonly Part[] = [{ at: [0, .36, 0], size: [.42, .04, .42] }, ...[-.85, .85].flatMap((z): Part[] => [
  { at: [.42, .3, z], size: [1.35, .05, .62] }, { at: [-.5, .52, z], size: [.68, .05, .62], tilt: -.75 }, { at: [.42, .37, z], size: [1.33, .09, .58], cloth: true }, { at: [-.47, .59, z], size: [.66, .09, .58], cloth: true, tilt: -.75 },
  { at: [1.0, .14, z], size: [.06, .28, .56] }, { at: [-.2, .14, z], size: [.06, .28, .56] }])];
/** Pole and foot: radius above and below, height, height of the middle, sides. */ export const POLE = [.03, .035, 2.45, 1.22, 6] as const, BASE = [.24, .28, .08, .06, 8] as const;
/** The skirt of the umbrella: radius, its lower and its upper edge, and the top of the cloth. */ export const SHADE = { r: 1.45, from: 2.04, to: 2.18, top: 2.725 } as const;
/** The drawn ground lies this far under the level of a model, see GROUND_DROP: what stands on the sand goes down by it. */ export const SAND = .1;

/** The same as triangles: x forward, y up, z right. down: SAND for the places as they are drawn, 0 for heights above the sand. */
export function loungers(rows: readonly (readonly number[])[], down: number = SAND): Float32Array {
  const one: number[][] = [], quad = (a: number[], b: number[], c: number[], d: number[]) => { one.push(a, b, c, a, c, d); };
  for (const { at: [x, y, z], size: [l, h, w], tilt = 0 } of BED) {
    const c = Math.cos(tilt), s = Math.sin(tilt), p = (i: number, j: number, k: number) => { const u = i * l / 2, v = j * h / 2; return [x + u * c - v * s, y + u * s + v * c, z + k * w / 2]; };
    for (const e of [-1, 1]) { quad(p(e, -1, -1), p(e, 1, -1), p(e, 1, 1), p(e, -1, 1)); quad(p(-1, e, -1), p(1, e, -1), p(1, e, 1), p(-1, e, 1)); quad(p(-1, -1, e), p(1, -1, e), p(1, 1, e), p(-1, 1, e)); }
  }
  const tube = (r1: number, r0: number, y0: number, y1: number, n: number) => { for (let i = 0; i < n; i++) { const p = (k: number, r: number, y: number) => [r * Math.sin(k / n * 2 * Math.PI), y, r * Math.cos(k / n * 2 * Math.PI)]; quad(p(i, r0, y0), p(i + 1, r0, y0), p(i + 1, r1, y1), p(i, r1, y1)); } };
  for (const [r1, r0, h, m, n] of [POLE, BASE]) tube(r1, r0, m - h / 2, m + h / 2, n); tube(SHADE.r, SHADE.r, SHADE.from, SHADE.to, 8); tube(.05, SHADE.r, SHADE.to, SHADE.top, 8);
  const out = new Float32Array(rows.length * one.length * 3); let o = 0;
  for (const [x, y, h] of rows) { const c = Math.cos(h), s = Math.sin(h); for (const [u, v, w] of one) { out[o++] = x + u * c + w * s; out[o++] = v - down; out[o++] = -y - u * s + w * c; } }
  return out;
}
