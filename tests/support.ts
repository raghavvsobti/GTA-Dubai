import type { Seg } from '../src/core/cuts';

/** Which parts of a model lost their support through the openings. A part holds when a path leads from it down to the ground that goes sideways or hangs by no more than a little. Used by tools/landmarkCuts.ts and tests/intact.test.ts. */
const C = .6, /** decimetres: sideways a part may stand out 6 m from its support, but hang only 1.2 m below it */ STEP = 6, DIAG = 8, HANG = 30, REACH = 60, HELD = 45, NONE = 65535, /** metres of the model over its ground that stands on it */ GROUND = .7, HIGH = 48, P = .03, SMALL = 40;
/** By hand: a footbridge spans the road here from side to side and stays whole, though its beam stands out further than the rule below allows. */ export const SPANNED = new Set(['dubai_mall']);

export function unsupported(before: Float32Array, after: Float32Array): { count: number; boxes: Seg[] } {
  // Only around what has changed: elsewhere nothing can have lost its support.
  const seen = new Set<string>(); for (let q = 0; q < after.length; q += 9) seen.add(after.subarray(q, q + 9).join()); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y1 = 0;
  for (let q = 0; q < before.length; q += 9) if (!seen.has(before.subarray(q, q + 9).join())) for (let i = q; i < q + 9; i += 3) { x0 = Math.min(x0, before[i]); x1 = Math.max(x1, before[i]); z0 = Math.min(z0, before[i + 2]); z1 = Math.max(z1, before[i + 2]); }
  if (x1 < x0) return { count: 0, boxes: [] };
  x0 -= 24; z0 -= 24; x1 += 24; z1 += 24; for (let i = 1; i < before.length; i += 3) y1 = Math.max(y1, before[i]); y1 = Math.min(y1, HIGH);
  const W = Math.ceil((x1 - x0) / C) + 1, D = Math.ceil((z1 - z0) / C) + 1, H = Math.ceil(y1 / C) + 2, N = W * D * H, G = Math.ceil(GROUND / C);
  const voxels = (t: Float32Array) => {
    const g = new Uint8Array(N);
    for (let q = 0; q < t.length; q += 9) {
      if (Math.max(t[q], t[q + 3], t[q + 6]) < x0 || Math.min(t[q], t[q + 3], t[q + 6]) > x1 || Math.max(t[q + 2], t[q + 5], t[q + 8]) < z0 || Math.min(t[q + 2], t[q + 5], t[q + 8]) > z1 || Math.min(t[q + 1], t[q + 4], t[q + 7]) > y1) continue;
      const a = [t[q], t[q + 1], t[q + 2]], u = [t[q + 3] - a[0], t[q + 4] - a[1], t[q + 5] - a[2]], v = [t[q + 6] - a[0], t[q + 7] - a[1], t[q + 8] - a[2]], n = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2])) / (C * .7))), m = Math.max(1, Math.ceil(Math.hypot(...v) / (C * .7)));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const A = i / n, B = j / m * (1 - A), x = Math.floor((a[0] + u[0] * A + v[0] * B - x0) / C), y = Math.floor(Math.max(0, a[1] + u[1] * A + v[1] * B) / C), z = Math.floor((a[2] + u[2] * A + v[2] * B - z0) / C); if (x >= 0 && z >= 0 && x < W && z < D && y < H) g[(y * D + z) * W + x] = 1; }
    }
    return g;
  };
  /** How far each voxel is from the ground: sideways and downwards count, upwards is free. */
  const reach = (g: Uint8Array) => {
    const d = new Uint16Array(N).fill(NONE), B: number[][] = Array.from({ length: REACH + 1 }, () => []);
    for (let k = 0; k < G * D * W; k++) if (g[k]) { d[k] = 0; B[0].push(k); }
    for (let c = 0; c <= REACH; c++) for (let i = 0; i < B[c].length; i++) {
      const k = B[c][i]; if (d[k] !== c) continue; const x = k % W, z = Math.floor(k / W) % D, y = Math.floor(k / W / D);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) { const X = x + a, Z = z + b, Y = y + e; if (X < 0 || Z < 0 || Y < 0 || X >= W || Z >= D || Y >= H) continue; const n = (Y * D + Z) * W + X; if (!g[n]) continue; const side = a && b ? DIAG : a || b ? STEP : 0, cost = c + side + (e < 0 ? HANG : 0); if (cost <= REACH && cost < d[n]) { d[n] = cost; B[cost].push(n); } }
    }
    return d;
  };
  const g0 = voxels(before), g1 = voxels(after), d0 = reach(g0), d1 = reach(g1), lost = new Uint8Array(N); let count = 0;
  for (let k = 0; k < N; k++) if (g1[k] && d1[k] === NONE && d0[k] <= HELD) { lost[k] = 1; count++; }
  // Nothing of it stays behind: what hangs together with a lost part goes as a whole, if it is small (less than SMALL across) or thin (a beam, a rail, a cable).
  const loose = (k: number) => g1[k] && d1[k] === NONE, thin = (k: number) => { const x = k % W, z = Math.floor(k / W) % D; let n = 0; for (let a = -3; a < 4; a++) for (let b = -3; b < 4; b++) if (x + a >= 0 && x + a < W && z + b >= 0 && z + b < D && g1[k + a + b * W]) n++; return n <= 18; }, seenPart = new Uint8Array(N);
  const around = (k: number, f: (n: number) => void) => { const x = k % W, z = Math.floor(k / W) % D, y = Math.floor(k / W / D); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) { const X = x + a, Z = z + b, Y = y + e; if (X >= 0 && Z >= 0 && Y >= 0 && X < W && Z < D && Y < H) f((Y * D + Z) * W + X); } };
  for (let k = 0; k < N; k++) if (lost[k] && !seenPart[k]) {
    const part = [k]; seenPart[k] = 1; let a0 = W, a1 = 0, b0 = D, b1 = 0; for (let i = 0; i < part.length; i++) { const q = part[i], x = q % W, z = Math.floor(q / W) % D; a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, z); b1 = Math.max(b1, z); around(q, n => { if (!seenPart[n] && loose(n)) { seenPart[n] = 1; part.push(n); } }); }
    if (Math.max(a1 - a0, b1 - b0) * C < SMALL) for (const q of part) { if (!lost[q]) { lost[q] = 1; count++; } } else { const grow = part.filter(q => lost[q]); for (let i = 0; i < grow.length; i++) around(grow[i], n => { if (!lost[n] && loose(n) && thin(n)) { lost[n] = 1; count++; grow.push(n); } }); }
  }
  // Boxes around what is lost, as large as they can be without taking anything that holds.
  const free = (k: number) => !g1[k] || lost[k], boxes: Seg[] = [], done = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const k = (y * D + z) * W + x; if (!lost[k] || done[k]) continue;
    const ok = (ax: number, bx: number, az: number, bz: number, ay: number, by: number) => { for (let j = ay; j <= by; j++) for (let l = az; l <= bz; l++) for (let i = ax; i <= bx; i++) if (!free((j * D + l) * W + i)) return false; return true; };
    let X = x, Z = z, Y = y; while (X + 1 < W && ok(X + 1, X + 1, z, z, y, y)) X++; while (Z + 1 < D && ok(x, X, Z + 1, Z + 1, y, y)) Z++; while (Y + 1 < H && ok(x, X, z, Z, Y + 1, Y + 1)) Y++;
    let mx = x, mz = z, my = y; for (let j = y; j <= Y; j++) for (let l = z; l <= Z; l++) for (let i = x; i <= X; i++) { const n = (j * D + l) * W + i; if (lost[n] && !done[n]) { done[n] = 1; mx = Math.max(mx, i); mz = Math.max(mz, l); my = Math.max(my, j); } }
    /* a little larger than the voxels: a face that lies on their side goes with them */ const v = z0 + (z + mz + 1) / 2 * C, low = y * C - P;
    boxes.push([x0 + x * C - P, v, low, x0 + (mx + 1) * C + P, v, low, (mz + 1 - z) * C / 2 + P, (my + 1 - y) * C + 2 * P, 1]);
  }
  return { count, boxes };
}
