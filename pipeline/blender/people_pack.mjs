// Packs the files of people.py. usage: node people_pack.mjs cast TMP MODELS BASISU TABLE.json | node people_pack.mjs crowd TMP OUT.glb
// cast = one file per quality level (meshopt, with small KTX2 pictures inside) and the large pictures beside them in cast/<size>/. crowd = Draco, like the other model files.
// Why not Draco for the cast: with bones, face shapes and clips the same file is 1.96 MB with meshopt, 2.77 MB with Draco and 4.6 MB with both.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { draco, reorder } from '@gltf-transform/functions';
import draco3d from 'draco3d';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [kind, tmp, out, basisu, table] = process.argv.slice(2), KB = f => (statSync(f).size / 1024).toFixed(0) + ' KB', SIZES = [4096, 2048, 1024], SMALL = 512;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder, 'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule() });
const quiet = d => d.setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error });
/** One KTX2 file from TMP/<size>/<name>.png, only when the picture is newer. Skin and hair get the best quality. */
function ktx(name, size) {
  const png = `${tmp}/${size}/${name}.png`, file = `${tmp}/${size}/${name}.ktx2`, fine = /^(face|strands|iris)/.test(name), how = name.endsWith('_n') ? ['-linear', '-separate_rg_to_color_alpha', '-q', fine ? '230' : '160'] : /^(face|arm|iris)/.test(name) ? ['-q', '255'] : ['-linear', '-q', fine ? '255' : '180'];
  if (!existsSync(file) || statSync(file).mtimeMs < statSync(png).mtimeMs) execFileSync('nice', [basisu, '-ktx2', '-mipmap', ...how, png, '-output_file', file], { stdio: 'ignore' }); return file;
}
if (kind === 'cast') {
  const native = JSON.parse(readFileSync(`${tmp}/pictures.json`, 'utf8')), cm = JSON.parse(readFileSync(`${tmp}/cm.json`, 'utf8')), sum = {};
  for (const tier of ['high', 'medium', 'low']) {
    const raw = `${tmp}/cast_${tier}_raw.glb`; if (!existsSync(raw)) continue; const doc = quiet(await io.read(raw)); doc.createExtension(KHRTextureBasisu).setRequired(true);
    for (const t of doc.getRoot().listTextures()) t.setImage(readFileSync(ktx(t.getName(), Math.min(SMALL, native[t.getName()])))).setMimeType('image/ktx2');
    await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' })); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); const f = `${out}/cast_${tier}.glb`; writeFileSync(f, await io.writeBinary(doc)); console.log(f, KB(f));
  }
  for (const s of SIZES) { mkdirSync(`${out}/cast/${s}`, { recursive: true }); for (const [n, own] of Object.entries(native)) if (own >= s) { const f = `${out}/cast/${s}/${n}.ktx2`; copyFileSync(ktx(n, s), f); sum[s] = (sum[s] ?? 0) + statSync(f).size; if (s === 4096) console.log(n.padEnd(16), KB(f)); } }
  console.log('large pictures', JSON.stringify(sum)); writeFileSync(table, JSON.stringify({ note: 'Written by pipeline/blender/people_pack.mjs. size = largest file of each picture in assets/models/cast. cm = centimetres that one unit of uv covers.', size: native, cm }, null, 1) + '\n');
} else { const doc = quiet(await io.read(`${tmp}/${kind}_raw.glb`)); await doc.transform(draco({ method: 'edgebreaker', quantizePosition: 12, quantizeNormal: 8, quantizeColor: 8, quantizeGeneric: 8 })); writeFileSync(out, await io.writeBinary(doc)); console.log(out, KB(out)); }
