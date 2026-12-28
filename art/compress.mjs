// Step 3: pack attributes, share duplicate meshes and write Draco compressed GLBs.
// usage: node art/compress.mjs <glbDir> <outDir> [ids...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, draco, prune } from '@gltf-transform/functions';
import draco3d from 'draco3d';
import { mkdirSync, readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const verbose = process.argv.includes('-v'), [src, out, ...only] = process.argv.slice(2).filter(a => a !== '-v');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule() });
mkdirSync(out, { recursive: true });
const ids = only.length ? only : readdirSync(src).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)), report = [];
for (const id of ids) {
  const inFile = join(src, id + '.glb'), outFile = join(out, id + '.glb'), doc = await io.read(inFile); let tris = 0, calls = 0; const by = {};
  const u8 = (a, norm) => { const s = a.getArray(), d = new Uint8Array(s.length); for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, Math.round(s[i] * (norm ? 255 : 1)))); a.setArray(d).setNormalized(norm); };
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    // colour travels as the standard COLOR_0, everything else as application attributes; all of them fit in bytes
    const c = p.getAttribute('_COL'); if (c) { let opaque = true; const s = c.getArray(), n = c.getElementSize(); if (n === 4) { for (let i = 3; i < s.length; i += 4) if (s[i] < 0.999) { opaque = false; break; } if (opaque) { const d = new Float32Array(s.length / 4 * 3); for (let i = 0; i < d.length / 3; i++) for (let k = 0; k < 3; k++) d[i * 3 + k] = s[i * 4 + k]; c.setType('VEC3').setArray(d); } }
      // linear bytes band in the darks, so store 16 bits
      const f = c.getArray(), d = new Uint16Array(f.length); for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(65535, Math.round(f[i] * 65535))); c.setArray(d).setNormalized(true); p.setAttribute('_COL', null).setAttribute('COLOR_0', c); }
    const o = p.getAttribute('_ORM'); if (o) u8(o, true); const q = p.getAttribute('_PART'); if (q) u8(q, false);
  }
  await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }), dedup());
  const size = {}; for (const m of doc.getRoot().listMeshes()) { let b = 0; for (const p of m.listPrimitives()) { b += p.getIndices().getByteLength(); for (const a of p.listAttributes()) b += a.getByteLength(); } size[m.getName()] = b; } const packed = (await io.writeBinary(doc)).byteLength;
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) { const t = p.getIndices().getCount() / 3; tris += t; calls++; by[n.getName()] = t; }
  await doc.transform(draco({ method: 'edgebreaker', encodeSpeed: 1, decodeSpeed: 5, quantizePosition: id.startsWith('landmarks') ? 16 : 14, quantizeNormal: 10, quantizeColor: 10, quantizeTexcoord: doc.getRoot().listNodes().some(n => n.getExtras().lamps) ? 14 : 12, quantizeGeneric: 12, quantizationVolume: 'mesh' }));
  await io.write(outFile, doc);
  const r = { id, blender: statSync(inFile).size, packed, draco: statSync(outFile).size, tris, calls }; report.push(r);
  console.log(`${id.padEnd(16)} ${String(tris).padStart(7)} tris ${String(calls).padStart(4)} draws  ${(r.blender / 1024).toFixed(0).padStart(6)} KiB from Blender  ${(r.packed / 1024).toFixed(0).padStart(6)} packed  ${(r.draco / 1024).toFixed(0).padStart(5)} Draco`);
  if (verbose) console.log('   ', JSON.stringify(by));
}
const file = join(out, 'manifest.json'); let old = []; try { old = JSON.parse(readFileSync(file, 'utf8')); } catch { /* first build */ }
writeFileSync(file, JSON.stringify([...old.filter(o => !report.some(r => r.id === o.id)), ...report].sort((a, b) => a.id < b.id ? -1 : 1), null, 1) + '\n');
