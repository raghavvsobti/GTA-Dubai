// Packs one room: node rooms_pack.mjs RAW.glb OUT.glb. The kit runs it from the main folder, where node finds the packages.
import { statSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { draco, prune, weld } from '@gltf-transform/functions';
import draco3d from 'draco3d';
const [raw, out] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule() });
const doc = await io.read(raw); doc.setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error }); let tris = 0, calls = 0;
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { calls++; tris += p.getIndices().getCount() / 3; const kind = p.getMaterial()?.getName() ?? ''; if (/^(emit|view|screen)/.test(kind)) p.setAttribute('TEXCOORD_1', null); }
await doc.transform(weld(), prune({ keepExtras: true, keepLeaves: true, keepAttributes: true }), draco({ method: 'edgebreaker', quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 14 }));
writeFileSync(out, await io.writeBinary(doc)); console.log(out, (statSync(out).size / 1024).toFixed(0), 'KB', Math.round(tris), 'triangles', calls, 'draw calls');
