let next = new Int32Array(4096), cross = new Float64Array(4096), head = new Int32Array(2048).fill(-1), xs = new Float64Array(256);
/** Where the rows of a grid cross the sides of some rings, for painting polygons into cells. Row j runs through the middle of its cells of k metres, at y = (j + .5) * k, or at 1000 - (j + .5) * k when the first row lies in the north.
 *  Only rows from j0 up to j1 count. Calls back once per row with the crossings in order: inside is from the first to the second, from the third to the fourth and so on. The array is used again for the next row.
 *  Every side goes only to the rows it crosses, so the work grows with the length of the outline and not with rows times corners. */
export function scan(rings: readonly ArrayLike<number>[], k: number, north: boolean, j0: number, j1: number, row: (j: number, xs: Float64Array, n: number) => void) {
  if (j0 < 0) j0 = 0; if (!(j1 >= j0)) return; if (head.length <= j1) head = new Int32Array(j1 + 1).fill(-1); let n = 0, lo = j1 + 1, hi = -1; const at = (j: number) => north ? 1000 - (j + .5) * k : (j + .5) * k;
  for (let q = 0; q < rings.length; q++) {
    const r = rings[q], m = r.length; if (m < 2) continue; let px = r[m - 2], py = r[m - 1];
    for (let i = 0; i < m; i += 2) {
      const x = r[i], y = r[i + 1]; if (y !== py) {
        const a = y < py ? y : py, b = y < py ? py : y; /* the rows with a <= y < b: first by arithmetic, then exactly */ let s = Math.ceil((north ? 1000 - b : a) / k - .5) - 1, e = Math.ceil((north ? 1000 - a : b) / k - .5) + 1; if (s < j0) s = j0; if (e > j1) e = j1;
        while (s <= e) { const z = at(s); if (z >= a && z < b) break; s++; } while (e >= s) { const z = at(e); if (z >= a && z < b) break; e--; }
        if (s <= e) { if (s < lo) lo = s; if (e > hi) hi = e; if (n + e - s >= next.length) { const l = Math.max(next.length * 2, n + e - s + 1), u = new Int32Array(l), v = new Float64Array(l); u.set(next); v.set(cross); next = u; cross = v; }
          for (let j = s; j <= e; j++) { cross[n] = x + (at(j) - y) / (py - y) * (px - x); next[n] = head[j]; head[j] = n++; } }
      } px = x; py = y;
    }
  }
  for (let j = lo; j <= hi; j++) {
    let c = 0; for (let i = head[j]; i >= 0; i = next[i]) { if (c === xs.length) { const u = new Float64Array(c * 2); u.set(xs); xs = u; } const v = cross[i]; let q = c++; while (q > 0 && xs[q - 1] > v) { xs[q] = xs[q - 1]; q--; } xs[q] = v; }
    head[j] = -1; if (c) row(j, xs, c);
  }
}
