// Step 1 of the riders and drivers: reads the small meshes of the cast (public/assets/models/cast, MIT avatars, see docs/CHARACTERS.md) and writes them as plain arrays for transit_people.py.
// usage (from the root of the project): node pipeline/blender/transit_people.mjs <workDir> <basisu> body:head:wear...
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [work, basisu, ...who] = process.argv.slice(2), C = resolve('public/assets/models/cast'); await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); mkdirSync(work, { recursive: true });
const all = a => { const o = [], n = a.getCount(), e = []; for (let i = 0; i < n; i++) { a.getElement(i, e); o.push(...e); } return o; }, out = { rig: {}, people: {} };
const rig = (await io.read(join(C, 'rig.glb'))).getRoot();
for (const k of ['a', 'b']) {
  const sk = rig.listNodes().find(n => n.getName() === 'rig_' + k).getSkin(), J = sk.listJoints(), I = sk.getInverseBindMatrices(), names = J.map(j => j.getName()); const up = j => J.findIndex(p => p.listChildren().includes(j)), clip = {};
  for (const a of rig.listAnimations()) if (a.getName() === 'sit_' + k || a.getName() === 'stand_' + k) { const c = clip[a.getName().slice(0, -2)] = {}; for (const ch of a.listChannels()) { const i = names.indexOf(ch.getTargetNode()?.getName()); if (i >= 0) c[`${i}_${ch.getTargetPath()}`] = ch.getSampler().getOutput().getElement(0, []); } }
  out.rig[k] = { names: names.map(n => n.slice(0, -2)), parent: J.map(up), at: J.map(j => j.getTranslation()), rot: J.map(j => j.getRotation()), inverse: J.map((_, i) => I.getElement(i, [])), clip };
}
const picture = f => { const src = join(C, '1024', f + '.ktx2'), to = join(work, f + '.png'); if (!existsSync(src)) return null; if (!existsSync(to)) { const d = join(work, 'u_' + f); mkdirSync(d, { recursive: true }); execFileSync(basisu, ['-unpack', '-no_ktx', src], { cwd: d, stdio: 'ignore' }); const l = readdirSync(d).filter(q => q.endsWith('.png')), q = l.find(q => /unpacked_rgb_(BC7_RGBA|ETC1_RGB)_0_0_0000/.test(q)); if (!q) throw new Error('no picture from ' + f); renameSync(join(d, q), to); rmSync(d, { recursive: true }); } return to; };
for (const w of who) {
  const [k, head, wear] = w.split(':'), parts = []; for (const [f, keep] of [[`h_${head}_low`, /_1$/], [`b_${wear}_low`, /_1$/]]) for (const n of (await io.read(join(C, f + '.glb'))).getRoot().listNodes()) {
    if (!n.getMesh() || !keep.test(n.getName())) continue; const M = n.getWorldMatrix(); for (const p of n.getMesh().listPrimitives()) { const A = q => all(p.getAttribute(q)), P = A('POSITION'); for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]]; for (let c = 0; c < 3; c++) P[i + c] = M[c] * x + M[4 + c] * y + M[8 + c] * z + M[12 + c]; }
      const mat = p.getMaterial()?.getName() ?? ''; parts.push({ name: n.getName(), mat, picture: picture(mat + '_c'), P, N: A('NORMAL'), T: A('TEXCOORD_0'), X: A('_X'), J: A('JOINTS_0'), W: A('WEIGHTS_0'), F: Array.from(p.getIndices().getArray()) }); } }
  out.people[w] = { rig: k, parts }; console.log(w, parts.map(p => `${p.name} ${p.F.length / 3} ${p.mat} ${p.picture ? 'ok' : 'no picture'}`).join(', '));
}
// Drivers behind glass: the same people with fewer triangles (L)
await MeshoptSimplifier.ready; for (const p of Object.values(out.people)) for (const q of p.parts) q.L = q.name[0] === 'h' ? [] : Array.from(MeshoptSimplifier.simplify(Uint32Array.from(q.F), Float32Array.from(q.P), 3, 3 * Math.round(q.F.length / 3 * (q.name[0] === 'b' ? .48 : .62)), .05)[0]);
writeFileSync(join(work, 'people.json'), JSON.stringify(out));
