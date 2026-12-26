// Step 1: run the TypeScript builders in Node and write raw meshes for Blender.
// usage: node art/export.mjs <outDir> [ids...]
import { runnerImport } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MS, reduce } from './reduce.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url))), [out, ...only] = process.argv.slice(2);
// Every module listed here exports SETS: Record<id, () => AssetDump>.
const SETS = {};
for (const f of ['export.ts', 'landmarks.export.ts', 'props.export.ts']) {
  const file = join(root, 'src/render/models', f); if (!existsSync(file)) continue;
  Object.assign(SETS, (await runnerImport(file, { root, configFile: false, logLevel: 'warn' })).module.SETS);
}
mkdirSync(out, { recursive: true }); await MS.ready;
const jobs = SETS;
for (const id of only.length ? only : Object.keys(jobs)) {
  if (!jobs[id]) throw new Error(`unknown asset "${id}". Known: ${Object.keys(jobs).join(', ')}`);
  const a = jobs[id](), chunks = []; let off = 0;
  const put = arr => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), r = { offset: off, count: arr.length }; chunks.push(b); off += b.length; return r; };
  for (const n of a.nodes) if (n.groups) { // each part of a joined mesh has its own budget
    const all = n.mesh.index, ix = [], was = all.length / 3; for (const [from, count, target, maxError, hold] of n.groups) { n.mesh.index = all.slice(from, from + count); if (count > target * 3) reduce(n.mesh, target, maxError, hold); for (const i of n.mesh.index) ix.push(i); } n.mesh.index = Uint32Array.from(ix); console.log(`  ${n.name}: ${was} -> ${ix.length / 3} triangles in ${n.groups.length} groups`); delete n.groups; }
  for (const n of a.nodes) if (n.mesh && n.target && n.mesh.index.length > n.target * 3) { const from = n.mesh.index.length / 3; let e = reduce(n.mesh, n.target, n.maxError ?? 0.03, n.hold); if (!n.maxError && n.mesh.index.length > n.target * 3.1) e = reduce(n.mesh, n.target, 0.09, 0.05); console.log(`  ${n.name}: ${from} -> ${n.mesh.index.length / 3} triangles, error ${e.toFixed(4)}`); }
  for (const n of a.nodes) if (n.mesh) { for (const k of Object.keys(n.mesh.attrs)) { const q = n.mesh.attrs[k]; n.mesh.attrs[k] = { size: q.size, ...put(q.data) }; } n.mesh.index = put(n.mesh.index); }
  writeFileSync(join(out, id + '.json'), JSON.stringify(a)); writeFileSync(join(out, id + '.bin'), Buffer.concat(chunks));
  console.log(`${id}: ${a.nodes.length} nodes, ${Math.round(off / 1024)} KiB raw`);
}
