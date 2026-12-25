// Packs the files of people.py. usage: node people_pack.mjs cast TMP OUT.glb BASISU | node people_pack.mjs crowd TMP OUT.glb
// cast = KTX2 pictures (ETC1S) and meshopt. crowd = Draco, like the other model files.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { draco, reorder } from '@gltf-transform/functions';
import draco3d from 'draco3d';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [kind, tmp, out, basisu] = process.argv.slice(2);
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder, 'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule() });
const doc = await io.read(`${tmp}/${kind}_raw.glb`); doc.setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error });
if (kind === 'cast') {
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  for (const t of doc.getRoot().listTextures()) {
    const n = t.getName(), png = `${tmp}/${n}.png`, ktx = `${tmp}/${n}.ktx2`, fine = /^face|^arm/.test(n);
    const how = n.endsWith('_n') ? ['-linear', '-separate_rg_to_color_alpha', '-q', fine ? '255' : '190'] : n === 'dots_c' ? ['-linear', '-uastc', '-uastc_level', '2', '-uastc_rdo_l', '1'] : ['-q', '255'];
    let old = false; try { old = statSync(ktx).mtimeMs > statSync(png).mtimeMs; } catch { /* not made yet */ }
    if (!old) execFileSync(basisu, ['-ktx2', '-mipmap', '-no_multithreading', '-ktx2_zstandard_level', '18', ...how, png, '-output_file', ktx], { stdio: 'ignore' });
    const b = readFileSync(ktx); t.setImage(b).setMimeType('image/ktx2'); console.log(n.padEnd(12), (b.length / 1024).toFixed(0), 'KB');
  }
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' })); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
} else await doc.transform(draco({ method: 'edgebreaker', quantizePosition: 12, quantizeNormal: 8, quantizeColor: 8, quantizeGeneric: 8 }));
writeFileSync(out, await io.writeBinary(doc)); console.log(out, (statSync(out).size / 1024).toFixed(0), 'KB');
