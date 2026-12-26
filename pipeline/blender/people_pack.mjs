// Packs the files of people_make.py. usage: node people_pack.mjs cast TMP MODELS BASISU TABLE.json [name ...] | node people_pack.mjs crowd TMP OUT.glb
// cast = one file per head and per body and quality level, small KTX2 pictures inside, the large pictures beside them in cast/<size>/. The far figure is made here. crowd = Draco, like the other model files.
// Why not Draco for the cast: with bones, face shapes and clips the same file is 1.96 MB with meshopt, 2.77 MB with Draco and 4.6 MB with both.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { draco, reorder } from '@gltf-transform/functions';
import draco3d from 'draco3d';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [kind, tmp, out, basisu, table, ...only] = process.argv.slice(2), KB = f => (statSync(f).size / 1024).toFixed(0) + ' KB', SMALL = { high: 512, medium: 512, low: 256 }, SIZES = (process.env.SIZES ?? '4096,2048,1024').split(',').filter(Boolean).map(Number), FAR = { h: 900, b: 1300 };
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder, 'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule() });
const quiet = d => d.setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error });
/** One KTX2 file from TMP/<size>/<name>.png, only when the picture is newer. */
function ktx(name, size) {
  if (size === 256) mkdirSync(`${tmp}/256`, { recursive: true }); const png = `${tmp}/${Math.max(size, 512)}/${name}.png`, file = `${tmp}/${size}/${name}.ktx2`, skin = /^(h_|iris)/.test(name), how = name.endsWith('_n') ? ['-linear', '-separate_rg_to_color_alpha', '-q', skin ? '210' : '150'] : /^weave/.test(name) ? ['-linear', '-q', '180'] : ['-q', skin ? '250' : '210'];
  if (!existsSync(file) || statSync(file).mtimeMs < statSync(png).mtimeMs) execFileSync('nice', [basisu, '-ktx2', '-mipmap', ...(size === 256 ? ['-resample', '256', '256'] : []), ...how, png, '-output_file', file], { stdio: 'ignore' }); return file;
}
/** Largest size of a picture that the game gets: 4096 for the skin of faces near the camera, 2048 for people near it, colour only for passers-by. */
const NEAR = new Set(Object.entries(JSON.parse(readFileSync('pipeline/blender/people_cast.json', 'utf8'))).filter(([, v]) => v.near).map(([n]) => n.toLowerCase().replace(/_(fe)?male_/, (_, f) => f ? '_f' : '_m').replace(/^(fe)?male_/, (_, f) => f ? 'f_' : 'm_').replace('adult_', 'a')));
const most = (n, own) => { const m = n.match(/^[hboe]_(.+)_([cn])$/); return !m ? Math.min(own, 1024) : NEAR.has(m[1]) ? Math.min(own, /^h_.*_c$/.test(n) ? 4096 : 2048) : Math.min(own, /^[hb]_.*_c$/.test(n) ? 2048 : 1024); };
/** The figure in the distance: a share of the triangles of each mesh, without face shapes. */
function distant(doc, share) {
  const root = doc.getRoot(), scene = root.listScenes()[0]; for (const node of root.listNodes().filter(n => n.getMesh() && n.getName().endsWith('_0'))) {
    const p = node.getMesh().listPrimitives()[0], pos = p.getAttribute('POSITION'), n = pos.getCount(), P = new Float32Array(n * 3), e = [], f2 = []; for (let i = 0; i < n; i++) { pos.getElement(i, e); P.set(e, i * 3); } const uv = p.getAttribute('TEXCOORD_0'), A = new Float32Array(n * 5), no = p.getAttribute('NORMAL'); for (let i = 0; i < n; i++) { no.getElement(i, e); A.set(e, i * 5); uv.getElement(i, f2); A.set(f2, i * 5 + 3); }
    const idx = Uint32Array.from(p.getIndices().getArray()), want = Math.max(60, Math.floor(idx.length / 3 * share)) * 3; let [t] = MeshoptSimplifier.simplifyWithAttributes(idx, P, 3, A, 5, [.12, .12, .12, 1.2, 1.2], null, want, .2, []); if (t.length > want * 1.3) [t] = MeshoptSimplifier.simplifySloppy(idx, P, 3, null, want, .2);
    const map = new Map(), order = []; for (const i of t) if (!map.has(i)) { map.set(i, order.length); order.push(i); } const q = doc.createPrimitive().setMaterial(p.getMaterial()); for (const s of p.listSemantics()) { const a = p.getAttribute(s), arr = a.getArray(), k = arr.length / n, b = new arr.constructor(order.length * k); order.forEach((i, j) => { for (let c = 0; c < k; c++) b[j * k + c] = arr[i * k + c]; }); q.setAttribute(s, doc.createAccessor().setType(a.getType()).setNormalized(a.getNormalized()).setArray(b).setBuffer(root.listBuffers()[0])); }
    q.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint16Array.from(t, i => map.get(i))).setBuffer(root.listBuffers()[0])); const name = node.getName().replace('_0', '_1'); scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(q)));
  }
}
/** Fewer triangles for weak devices, the points stay. */
function thin(doc, most) {
  const P = doc.getRoot().listMeshes().map(m => m.listPrimitives()[0]), sum = P.reduce((s, p) => s + p.getIndices().getCount(), 0) / 3; if (sum <= most) return;
  for (const p of P) { const pos = p.getAttribute('POSITION'), n = pos.getCount(), V = new Float32Array(n * 3), e = []; for (let i = 0; i < n; i++) { pos.getElement(i, e); V.set(e, i * 3); } const I = Uint32Array.from(p.getIndices().getArray()), [t] = MeshoptSimplifier.simplify(I, V, 3, Math.floor(I.length / 3 * most / sum) * 3, .05, []); p.getIndices().setArray(Uint16Array.from(t)); }
}
if (kind === 'cast') {
  const native = {}, T = { note: 'Written by pipeline/blender/people_pack.mjs. size = largest file of each picture in assets/models/cast. tone = linear colour of the cheeks, hair = linear brightness of the hair, neck = linear colour at the foot of the neck, mean = linear colour of skin, top, bottom, shoes, inner shirt and fixed parts of a body, chest = linear colour of the skin at the neckline, cm = centimetres that one unit of uv covers.', ...(existsSync(table) ? JSON.parse(readFileSync(table, 'utf8')) : {}) }; T.size ??= {}; T.piece ??= {}; T.hand = JSON.parse(readFileSync(`${tmp}/hands.json`, 'utf8')); mkdirSync(`${out}/cast`, { recursive: true }); for (const s of [512, 1024, 2048, 4096]) if (existsSync(`${tmp}/${s}`)) for (const f of readdirSync(`${tmp}/${s}`)) if (f.endsWith('.png')) native[f.slice(0, -4)] = s;
  const all = readdirSync(tmp).filter(f => /_raw\.glb$/.test(f) && !/crowd|people/.test(f)).filter(f => !only.length || only.some(n => f.includes(n)));
  for (const f of all) {
    const name = f.replace('_raw.glb', ''), m = name.match(/^([hb])_(.+)_(high|medium|low)$/), doc = quiet(await io.read(`${tmp}/${f}`)); doc.createExtension(KHRTextureBasisu).setRequired(true); if (m?.[3] === 'low') thin(doc, m[1] === 'h' ? 4300 : 4800); if (m) { const tri = doc.getRoot().listMeshes().reduce((s, q) => s + q.listPrimitives()[0].getIndices().getCount() / 3, 0); distant(doc, FAR[m[1]] / tri); const { tone, hair, neck, mean, chest, cm, tris, mats } = JSON.parse(readFileSync(`${tmp}/${m[1]}_${m[2]}.json`, 'utf8')); T.piece[`${m[1]}_${m[2]}`] = { tone, hair, neck, mean, chest: chest ?? undefined, cm, tris, mats }; }
    for (const t of doc.getRoot().listTextures()) t.setImage(readFileSync(ktx(t.getName(), /^weave/.test(t.getName()) ? 256 : m?.[1] === 'h' && t.getName().startsWith('h_') && t.getName().endsWith('_c') ? 512 : Math.min(SMALL[m?.[3] ?? 'high'], native[t.getName()] ?? 512)))).setMimeType('image/ktx2');
    await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' })); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); const o = `${out}/cast/${name}.glb`; writeFileSync(o, await io.writeBinary(doc)); console.log(o.split('/').pop(), KB(o));
  }
  const sum = {}; for (const s of SIZES) { mkdirSync(`${out}/cast/${s}`, { recursive: true }); for (const [n, own] of Object.entries(native)) if (s <= most(n, own) && (!only.length || only.some(q => n.includes(q)))) { const f = `${out}/cast/${s}/${n}.ktx2`; copyFileSync(ktx(n, s), f); T.size[n] = Math.max(T.size[n] ?? 0, s); sum[s] = (sum[s] ?? 0) + statSync(f).size; if (s === own) console.log(n.padEnd(16), s, KB(f)); } }
  T.size = Object.fromEntries(Object.entries(T.size).filter(([n]) => native[n]).sort()); T.piece = Object.fromEntries(Object.entries(T.piece).sort()); console.log('large pictures', JSON.stringify(sum)); writeFileSync(table, JSON.stringify(T, null, 1) + '\n');
} else { const doc = quiet(await io.read(`${tmp}/${kind}_raw.glb`)); await doc.transform(draco({ method: 'edgebreaker', quantizePosition: 12, quantizeNormal: 8, quantizeColor: 8, quantizeGeneric: 8 })); writeFileSync(out, await io.writeBinary(doc)); console.log(out, KB(out)); }
