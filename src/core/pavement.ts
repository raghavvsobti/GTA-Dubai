import earcut from 'earcut';
/** Paved shapes of a tile in flat arrays, so that the tile worker can hand them over without a copy. d = points x, y of all rings in metres in the tile, z = height of the paving at each point (empty when nobody measured it), ring = where each ring starts in d, shape = where each shape starts in ring. The first ring of a shape is its edge, the others are holes. The first `walk` shapes are sidewalks, then come rounded road corners and islands between carriageways, which only tell their height. */
export interface Pavement { d: Float32Array; z: Float32Array; ring: Uint32Array; shape: Uint32Array; walk: number }

export function packPavement(walks: readonly (readonly Float32Array[])[], corners: readonly (readonly Float32Array[])[] = [], top?: (x: number, y: number, corner: boolean) => number, islands: readonly (readonly Float32Array[])[] = []): Pavement {
  const shapes = [...walks, ...corners, ...islands], walk = walks.length;
  let n = 0, r = 0; for (const s of shapes) for (const q of s) { n += q.length; r++; }
  const d = new Float32Array(n), ring = new Uint32Array(r + 1), shape = new Uint32Array(shapes.length + 1); n = r = 0;
  shapes.forEach((s, i) => { shape[i] = r; for (const q of s) { ring[r++] = n; d.set(q, n); n += q.length; } }); ring[r] = n; shape[shapes.length] = r;
  const z = new Float32Array(top ? n / 2 : 0); if (top) for (let i = 0, e = ring[shape[walk]] / 2, f = ring[shape[walk + corners.length]] / 2; i < z.length; i++) z[i] = top(d[i * 2], d[i * 2 + 1], i >= e && i < f); return { d, z, ring, shape, walk };
}
/** One paved shape. Its triangles are the ones src/render/mesh.ts draws, made when somebody first walks on it. */
export class Slab {
  rings: Float32Array[] = []; private tri: number[] | null = null; private last = 0; private from: number; private to: number; readonly walk: boolean; box: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9];
  constructor(private p: Pavement, i: number) { this.walk = i < p.walk; for (let r = p.shape[i]; r < p.shape[i + 1]; r++) this.rings.push(p.d.subarray(p.ring[r], p.ring[r + 1])); this.from = p.ring[p.shape[i]]; this.to = p.ring[p.shape[i + 1]]; const o = this.rings[0], b = this.box; for (let i = 0; i < o.length; i += 2) { b[0] = Math.min(b[0], o[i]); b[1] = Math.min(b[1], o[i + 1]); b[2] = Math.max(b[2], o[i]); b[3] = Math.max(b[3], o[i + 1]); } }
  /** Height of the drawn paving under a place, null beside it. */
  height(x: number, y: number): number | null {
    const b = this.box; if (!this.p.z.length || x < b[0] || y < b[1] || x > b[2] || y > b[3]) return null; const d = this.p.d, z = this.p.z, f = this.from; if (!this.tri) { const h: number[] = []; let k = 0; for (const r of this.rings) { if (k) h.push(k / 2); k += r.length; } this.tri = earcut(d.subarray(f, this.to), h); }
    const t = this.tri, n = t.length; for (let j = 0; j < n; j += 3) {
      const i = (this.last + j) % n, a = f + t[i] * 2, b = f + t[i + 1] * 2, c = f + t[i + 2] * 2, cx = d[c], cy = d[c + 1], ax = d[a] - cx, ay = d[a + 1] - cy, bx = d[b] - cx, by = d[b + 1] - cy, D = ax * by - ay * bx; if (Math.abs(D) < 1e-6) continue;
      const u = ((x - cx) * by - (y - cy) * bx) / D, v = (ax * (y - cy) - ay * (x - cx)) / D; if (u < -1e-5 || v < -1e-5 || u + v > 1 + 1e-5) continue; this.last = i; return u * z[a / 2] + v * z[b / 2] + (1 - u - v) * z[c / 2];
    } return null;
  }
}
