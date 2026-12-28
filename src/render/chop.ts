import type { Geo } from './mesh';

/**
 * The pavement of a tile has up to 120,000 triangles, more than all its houses, and only a part of it is in the picture. Its triangles are put in the order of 64 squares of 125 m,
 * and the squares in the order of a Z curve, so squares side by side are mostly one run in the list. The tile then has four meshes that share one set of buffers, one for each quarter,
 * and each draws only from its first square in view to its last one. The triangles, and their order inside a square, stay as they are.
 */
/** Squares along one side. */ export const N = 8;
const SIDE = 1000 / N, spread = (v: number) => v & 1 | (v & 2) << 1 | (v & 4) << 2, at = (v: number) => Math.min(N - 1, Math.max(0, Math.floor(v / SIDE)));
/** 65 places in the list of corners where a square begins, and six numbers for the box round each square. */
export interface Cuts { from: Uint32Array; box: Float32Array }

/** In the worker: sorts the triangles. */
export function chop(g: Geo): Cuts {
  const { pos, idx } = g, T = idx.length / 3, cell = new Uint8Array(T), from = new Uint32Array(N * N + 1), box = new Float32Array(N * N * 6), out = new Uint32Array(idx.length);
  for (let k = 0; k < N * N; k++) { box.fill(1e9, k * 6, k * 6 + 3); box.fill(-1e9, k * 6 + 3, k * 6 + 6); }
  for (let t = 0; t < T; t++) {
    const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3, k = cell[t] = spread(at((pos[a] + pos[b] + pos[c]) / 3)) | spread(at(-(pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3)) << 1, o = k * 6; from[k + 1] += 3;
    for (let d = 0; d < 3; d++) { box[o + d] = Math.min(box[o + d], pos[a + d], pos[b + d], pos[c + d]); box[o + d + 3] = Math.max(box[o + d + 3], pos[a + d], pos[b + d], pos[c + d]); }
  }
  for (let k = 0; k < N * N; k++) from[k + 1] += from[k]; const next = from.slice(); for (let t = 0; t < T; t++) { const n = next[cell[t]]; next[cell[t]] += 3; out[n] = idx[t * 3]; out[n + 1] = idx[t * 3 + 1]; out[n + 2] = idx[t * 3 + 2]; }
  g.idx = out; return { from, box };
}
