/**
 * Evens out the shading normals of a car body that was sampled on a grid. Points stay where they are.
 * Neighbours count by the angle between their normals, so gaps and hard edges keep theirs.
 */
export function calm(m, rounds = 10, from = 0.72) {
  const P = m.attrs.position.data, N = m.attrs.normal.data, n = P.length / 3, cell = new Map(), id = new Int32Array(n), G = [];
  for (let i = 0; i < n; i++) { // points in one place that look the same way are one point
    const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`, l = cell.get(k) ?? cell.set(k, []).get(k), x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2];
    let g = l.find(q => G[q * 3] * x + G[q * 3 + 1] * y + G[q * 3 + 2] * z > 0.92); if (g === undefined) { g = G.length / 3; G.push(x, y, z); l.push(g); } id[i] = g;
  }
  const c = G.length / 3, E = new Set(), I = m.index; for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = id[I[t + a]], q = id[I[t + b]]; if (p !== q) E.add(p < q ? p * c + q : q * c + p); }
  const pairs = Float64Array.from(E), A = Uint32Array.from(pairs, e => Math.floor(e / c)), B = Uint32Array.from(pairs, e => e % c); let u = Float32Array.from(G);
  for (let r = 0; r < rounds; r++) {
    const s = u.slice();
    for (let e = 0; e < A.length; e++) { const p = A[e] * 3, q = B[e] * 3, d = u[p] * u[q] + u[p + 1] * u[q + 1] + u[p + 2] * u[q + 2]; if (d <= from) continue; const w = 0.5 * Math.min(1, (d - from) / 0.12); for (let k = 0; k < 3; k++) { s[p + k] += u[q + k] * w; s[q + k] += u[p + k] * w; } }
    for (let i = 0; i < s.length; i += 3) { const l = Math.hypot(s[i], s[i + 1], s[i + 2]) || 1; s[i] /= l; s[i + 1] /= l; s[i + 2] /= l; } u = s;
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) N[i * 3 + k] = u[id[i] * 3 + k];
  return m;
}
