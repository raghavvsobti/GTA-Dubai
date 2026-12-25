// Step 1: run the TypeScript builders in Node and write raw meshes for Blender.
// usage: node art/export.mjs <outDir> [ids...]
import { runnerImport } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';

const root = dirname(dirname(fileURLToPath(import.meta.url))), [out, ...only] = process.argv.slice(2);
// Every module listed here exports SETS: Record<id, () => AssetDump>.
const SETS = {};
for (const f of ['export.ts', 'landmarks.export.ts', 'props.export.ts']) {
  const file = join(root, 'src/render/models', f); if (!existsSync(file)) continue;
  Object.assign(SETS, (await runnerImport(file, { root, configFile: false, logLevel: 'warn' })).module.SETS);
}
mkdirSync(out, { recursive: true }); await MS.ready;
/** Edge collapse that respects normals, colours and part ids. */
function reduce(m, target, maxError, hold = 0.35) {
  const P = m.attrs.position.data, N = m.attrs.normal.data, C = m.attrs.color, Q = m.attrs.aPart, n = P.length / 3, w = 7, A = new Float32Array(n * w);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { A[i * w + k] = N[i * 3 + k]; A[i * w + 3 + k] = C.data[i * C.size + k]; } A[i * w + 6] = Q ? Q.data[i] : 0; }
  // exact duplicates first, otherwise every triangle fan would count as a seam
  const seen = new Map(), re = new Uint32Array(n); for (let i = 0; i < n; i++) { let k = ''; for (let q = 0; q < 3; q++) k += Math.round(P[i * 3 + q] * 1e5) + ','; for (let q = 0; q < w; q++) k += Math.round(A[i * w + q] * 200) + ','; const h = seen.get(k); re[i] = h ?? i; if (h === undefined) seen.set(k, i); }
  let ix = m.index.map(i => re[i]); const keep = []; for (let t = 0; t < ix.length; t += 3) if (ix[t] !== ix[t + 1] && ix[t + 1] !== ix[t + 2] && ix[t] !== ix[t + 2]) keep.push(ix[t], ix[t + 1], ix[t + 2]);
  const [r, err] = MS.simplifyWithAttributes(new Uint32Array(keep), P, 3, A, w, [hold, hold, hold, 0.6, 0.6, 0.6, 1], null, target * 3, maxError, []);
  m.index = r; return err;
}
const jobs = SETS;
for (const id of only.length ? only : Object.keys(jobs)) {
  if (!jobs[id]) throw new Error(`unknown asset "${id}". Known: ${Object.keys(jobs).join(', ')}`);
  const a = jobs[id](), chunks = []; let off = 0;
  const put = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), r = { offset: off, count: arr.length }; chunks.push(b); off += b.length; return r; };
  for (const n of a.nodes) if (n.mesh && n.target && n.mesh.index.length > n.target * 3) { const from = n.mesh.index.length / 3, e = reduce(n.mesh, n.target, n.maxError ?? 0.03, n.hold); console.log(`  ${n.name}: ${from} -> ${n.mesh.index.length / 3} triangles, error ${e.toFixed(4)}`); }
  for (const n of a.nodes) if (n.mesh) { for (const k of Object.keys(n.mesh.attrs)) { const q = n.mesh.attrs[k]; n.mesh.attrs[k] = { size: q.size, ...put(q.data) }; } n.mesh.index = put(n.mesh.index); }
  writeFileSync(join(out, id + '.json'), JSON.stringify(a)); writeFileSync(join(out, id + '.bin'), Buffer.concat(chunks));
  console.log(`${id}: ${a.nodes.length} nodes, ${Math.round(off / 1024)} KiB raw`);
}
