// Joins the vehicles of transit_road.py to one file for the traffic library.
// usage: node pipeline/blender/transit_join.mjs <dir with id.glb> <out.glb>
import { Document, NodeIO } from '@gltf-transform/core';
import { mergeDocuments, unpartition } from '@gltf-transform/functions';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
const [dir, out] = process.argv.slice(2), io = new NodeIO(), doc = new Document(), scene = doc.createScene('traffic_heavy');
for (const f of readdirSync(dir).filter(q => q.endsWith('.glb')).sort()) mergeDocuments(doc, await io.read(join(dir, f)));
for (const s of doc.getRoot().listScenes()) if (s !== scene) { for (const n of s.listChildren()) scene.addChild(n); s.dispose(); }
doc.getRoot().setDefaultScene(scene); await doc.transform(unpartition()); await io.write(out, doc); console.log(scene.listChildren().map(n => n.getName()).join(' '));
