/** Ground that a model of a place brings with it: the sand of its beach goes on under the water, a jetty stands over it. Heights on a small grid, made once from the triangles of the model. */
export interface Shoal { id: string; x: number; y: number; n: number; m: number; cell: number; /** height of the map, -1e9 = nothing here */ h: Float32Array }
export const NONE = -1e9, CELL = 1.5;
/** p = corners x, y, z in metres of the map (z up), ix = triangles, lo and hi = only what lies between these heights counts. */
export function shoalOf(id: string, p: ArrayLike<number>, ix: ArrayLike<number> | null, lo: number, hi: number): Shoal | null {
  const n0 = ix ? ix.length : p.length / 3, at = (i: number) => (ix ? ix[i] : i) * 3; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const keep: number[] = [];
  for (let i = 0; i + 2 < n0; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2), top = Math.max(p[a + 2], p[b + 2], p[c + 2]), low = Math.min(p[a + 2], p[b + 2], p[c + 2]); if (top < lo || top > hi || low < lo - 4) continue; const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], nz = Math.abs(ux * vy - vx * uy); /* steep or tiny: no ground */ if (nz < .05 || nz < .7 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, nz)) continue; keep.push(a, b, c); for (const q of [a, b, c]) { x0 = Math.min(x0, p[q]); x1 = Math.max(x1, p[q]); y0 = Math.min(y0, p[q + 1]); y1 = Math.max(y1, p[q + 1]); } }
  if (!keep.length) return null; const n = Math.ceil((x1 - x0) / CELL) + 1, m = Math.ceil((y1 - y0) / CELL) + 1; if (n * m > 4e6) return null; const h = new Float32Array(n * m).fill(NONE);
  for (let k = 0; k < keep.length; k += 3) { const a = keep[k], b = keep[k + 1], c = keep[k + 2], ax = (p[a] - x0) / CELL, ay = (p[a + 1] - y0) / CELL, bx = (p[b] - x0) / CELL, by = (p[b + 1] - y0) / CELL, cx = (p[c] - x0) / CELL, cy = (p[c + 1] - y0) / CELL, d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    for (let j = Math.max(0, Math.ceil(Math.min(ay, by, cy))); j <= Math.min(m - 1, Math.floor(Math.max(ay, by, cy))); j++) for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); i <= Math.min(n - 1, Math.floor(Math.max(ax, bx, cx))); i++) { const u = ((by - cy) * (i - cx) + (cx - bx) * (j - cy)) / d, v = ((cy - ay) * (i - cx) + (ax - cx) * (j - cy)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; const z = u * p[a + 2] + v * p[b + 2] + (1 - u - v) * p[c + 2], o = j * n + i; if (z > h[o]) h[o] = z; } }
  return { id, x: x0, y: y0, n, m, cell: CELL, h };
}
/** Height at a place, or NONE. */
export function shoalAt(s: Shoal, x: number, y: number): number {
  const u = (x - s.x) / s.cell, v = (y - s.y) / s.cell, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= s.n - 1 || j >= s.m - 1) return NONE; const f = u - i, g = v - j, o = j * s.n + i, a = s.h[o], b = s.h[o + 1], c = s.h[o + s.n], d = s.h[o + s.n + 1];
  if (a > NONE && b > NONE && c > NONE && d > NONE) return (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g; return f < .5 ? g < .5 ? a : c : g < .5 ? b : d;
}
