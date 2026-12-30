// Collapses edges of a raw mesh { attrs, index }. Used by export.mjs and bake.mjs.
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';

export { MS };
/** Edge collapse that respects normals, colours and part ids. lock: 1 for each point that has to stay. */
export function reduce(m, target, maxError, hold = 0.35, lock = null) {
  const P = m.attrs.position.data, N = m.attrs.normal.data, C = m.attrs.color, Q = m.attrs.aPart, n = P.length / 3, w = 7, A = new Float32Array(n * w);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { A[i * w + k] = N[i * 3 + k]; A[i * w + 3 + k] = C.data[i * C.size + k]; } A[i * w + 6] = Q ? Q.data[i] : 0; }
  // exact duplicates first, otherwise every triangle fan would count as a seam
  const seen = new Map(), re = new Uint32Array(n); for (let i = 0; i < n; i++) { let k = ''; for (let q = 0; q < 3; q++) k += Math.round(P[i * 3 + q] * 1e5) + ','; for (let q = 0; q < w; q++) k += Math.round(A[i * w + q] * 200) + ','; const h = seen.get(k); re[i] = h ?? i; if (h === undefined) seen.set(k, i); }
  let ix = m.index.map(i => re[i]); const keep = []; for (let t = 0; t < ix.length; t += 3) if (ix[t] !== ix[t + 1] && ix[t + 1] !== ix[t + 2] && ix[t] !== ix[t + 2]) keep.push(ix[t], ix[t + 1], ix[t + 2]);
  const [r, err] = MS.simplifyWithAttributes(new Uint32Array(keep), P, 3, A, w, [hold, hold, hold, 0.6, 0.6, 0.6, 1], lock, Math.min(target * 3, keep.length), maxError, []);
  m.index = r; return err;
}
