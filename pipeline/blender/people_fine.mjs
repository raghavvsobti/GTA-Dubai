// Packs the people of the streets for the high and ultra settings, made by people_fine.py. usage: node people_fine.mjs TMP OUT BASISU TABLE.json
// OUT = public/assets/models/walkers: fine.glb with four levels each, fine_c.ktx2 and fine_n.ktx2 with one layer per person, fine.bin with the poses that steps.bin does not have.
import { execFileSync } from 'node:child_process';
import { copyFileSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { draco, prune } from '@gltf-transform/functions';
import draco3d from 'draco3d';
import { MeshoptSimplifier } from 'meshoptimizer';

const [tmp, out, basisu, table] = process.argv.slice(2), KB = f => (statSync(f).size / 1024).toFixed(0) + ' KB'; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule() });
/** Most triangles of head and body on each level. The head keeps its shape longer. */
const LEVELS = [[2800, 5200], [1300, 2100], [420, 760], [150, 360]], TALL = { a: 1.52, b: 1.42, c: 1.24 };
const doc = await io.read(`${tmp}/fine_raw.glb`), root = doc.getRoot(), scene = root.listScenes()[0], rep = {}; doc.setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error });
for (const node of root.listNodes()) {
  const p = node.getMesh().listPrimitives()[0], body = node.getMesh().getExtras().body, n = p.getAttribute('POSITION').getCount(), get = (s, k) => { const a = p.getAttribute(s), e = [], o = new Float32Array(n * k); for (let i = 0; i < n; i++) { a.getElement(i, e); for (let c = 0; c < k; c++) o[i * k + c] = e[c]; } return o; };
  const P = get('POSITION', 3), N = get('NORMAL', 3), U = get('TEXCOORD_0', 2), B = get('_B', 4), M = get('_M', 4), idx = Uint32Array.from(p.getIndices().getArray()), A = new Float32Array(n * 6); for (let i = 0; i < n; i++) A.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1], B[i * 4 + 3] / 32], i * 6);
  const up = i => B[i * 4 + 3] >= 6 * 32 - 8 || P[i * 3 + 1] > TALL[body], split = [[], []], held = []; for (let i = 0; i < idx.length; i += 3) if (M[idx[i] * 4 + 2]) held.push(idx[i], idx[i + 1], idx[i + 2]); else split[[0, 1, 2].every(k => up(idx[i + k])) ? 0 : 1].push(idx[i], idx[i + 1], idx[i + 2]);
  LEVELS.forEach((most, l) => {
    const t = split.flatMap((g, h) => { const want = most[h] * 3, I = Uint32Array.from(g); if (I.length <= want) return [...I]; let r = I; for (const [e, f] of [[.02, []], [.08, ['Prune']], [.25, ['Prune', 'Permissive']], [.6, ['Prune', 'Permissive']]]) { [r] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, A, 6, l === 3 ? [.05, .05, .05, .12, .12, .02] : [.1, .1, .1, l > 1 ? .5 : 1, l > 1 ? .5 : 1, l > 1 ? .05 : .2], null, want, e, f); if (r.length <= want * 1.15) break; } return [...r]; });
    // phone and bag on the two near levels, the bag on the third too
    for (let i = 0; i < held.length; i += 3) if (l < 2 || l === 2 && M[held[i] * 4 + 2] < 200) t.push(held[i], held[i + 1], held[i + 2]);
    const map = new Map(), order = []; for (const i of t) if (!map.has(i)) { map.set(i, order.length); order.push(i); } const q = doc.createPrimitive(), buf = root.listBuffers()[0];
    for (const s of p.listSemantics()) { const a = p.getAttribute(s), arr = a.getArray(), k = arr.length / n, b = new arr.constructor(order.length * k); order.forEach((i, j) => { for (let c = 0; c < k; c++) b[j * k + c] = arr[i * k + c]; }); q.setAttribute(s, doc.createAccessor().setType(a.getType()).setNormalized(a.getNormalized()).setArray(b).setBuffer(buf)); }
    q.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint16Array.from(t, i => map.get(i))).setBuffer(buf)); const name = `${node.getName()}_${l}`; scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(q))); (rep[node.getName()] ??= []).push(t.length / 3);
  }); node.dispose();
}
await doc.transform(prune({ keepAttributes: true }), draco({ method: 'edgebreaker', quantizePosition: 13, quantizeNormal: 9, quantizeTexcoord: 12, quantizeGeneric: 8 })); writeFileSync(`${out}/fine.glb`, await io.writeBinary(doc)); copyFileSync(`${tmp}/fine/steps.bin`, `${out}/fine.bin`); console.log(JSON.stringify(rep), KB(`${out}/fine.glb`), KB(`${out}/fine.bin`));
for (const [k, how] of [['c', ['-q', '110']], ['n', ['-linear', '-separate_rg_to_color_alpha', '-q', '120']]]) { const f = `${out}/fine_${k}.ktx2`; execFileSync('nice', [basisu, '-ktx2', '-mipmap', '-tex_type', '2darray', ...how, ...readdirSync(`${tmp}/fine`).filter(q => new RegExp(`^${k}\\d\\d\\.png$`).test(q)).sort().flatMap(q => ['-file', `${tmp}/fine/${q}`]), '-output_file', f], { stdio: 'ignore' }); console.log(k, KB(f)); }
writeFileSync(table, readFileSync(`${tmp}/fine/fine.json`, 'utf8') + '\n');
