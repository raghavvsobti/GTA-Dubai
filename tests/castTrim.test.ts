import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization, KHRTextureBasisu } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { neckOf, outside, trimNeck, tuck } from '../src/render/castTrim';

const D = 'public/assets/models/cast/'; let io: NodeIO;
/** The skin of a head as the game gets it. */
async function skin(file: string) { const d = await io.read(D + file), out: THREE.BufferGeometry[] = []; for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) { if (!m.getName().startsWith('skin')) continue; const g = new THREE.BufferGeometry(); for (const [a, b] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['TEXCOORD_0', 'uv'], ['_X', '_x']]) { const q = p.getAttribute(a)!; g.setAttribute(b, new THREE.BufferAttribute(q.getArray()!.slice() as Float32Array, q.getElementSize(), q.getNormalized())); } g.setIndex(Array.from(p.getIndices()!.getArray()!)); out.push(g); } return out; }
/** How far a point of the neck piece stands out of the skin of the head that covers it, metres. */
function out(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), I = g.index!.array, neck = neckOf(p, g.getAttribute('uv'), I); if (!neck) return 0; const used = new Set(Array.from(I)); let top = -9, most = 0; for (const i of neck) top = Math.max(top, p.getY(i));
  for (const i of neck) { if (!used.has(i) || p.getY(i) < -.0365 + (globalTop.get(g) ?? top)) continue; let d = 9, q = -1; for (let j = 0; j < p.count; j++) if (!neck.has(j) && g.getAttribute('_x').getW(j) < .5) { const r = Math.hypot(p.getX(j) - p.getX(i), p.getY(j) - p.getY(i), p.getZ(j) - p.getZ(i)); if (r < d) { d = r; q = j; } } if (d < .028) most = Math.max(most, 2 * ((p.getX(i) - p.getX(q)) * n.getX(q) + (p.getY(i) - p.getY(q)) * n.getY(q) + (p.getZ(i) - p.getZ(q)) * n.getZ(q))); } return most;
}
const globalTop = new Map<THREE.BufferGeometry, number>();
describe('the neck under a head', () => {
  beforeAll(async () => { await MeshoptDecoder.ready; io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, KHRTextureBasisu]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); });
  it('showed through the chin of the friend, and does not any more', async () => { const [g] = await skin('h_m_a17_high.glb'), p = g.getAttribute('position'); let top = -9; for (const i of neckOf(p, g.getAttribute('uv'), g.index!.array)!) top = Math.max(top, p.getY(i)); globalTop.set(g, top); expect(out(g)).toBeGreaterThan(.004); expect(trimNeck(g)).toBeGreaterThan(60); expect(out(g)).toBeLessThan(.001); });
  it('is found in every head that has one, and what a collar can show stays', async () => {
    let some = 0, kept = 0; for (const f of readdirSync(D).filter(f => /^h_.*_(high|low)\.glb$/.test(f))) for (const g of await skin(f)) { const was = g.index!.count / 3, neck = neckOf(g.getAttribute('position'), g.getAttribute('uv'), g.index!.array), n = trimNeck(g); if (!n) continue; some++; expect(n, f).toBeLessThan(was * .15); const p = g.getAttribute('position'), used = new Set(Array.from(g.index!.array)), left = [...(neck ?? [])].filter(i => used.has(i)); for (const i of left) { expect(p.getY(i) > .7515 && p.getZ(i) > .02, `${f}: chin`).toBe(false); } if (left.length > 40) kept++; } expect(some).toBeGreaterThan(30); expect(kept / some).toBeGreaterThan(.7);
  }, 60000);
  it('the cloak of the guest lies under his headcloth', async () => {
    const mesh = async (f: string, k: RegExp) => { const d = await io.read(D + f), p = d.getRoot().listMeshes().filter(m => k.test(m.getName())).map(m => { const p = m.listPrimitives()[0], g = new THREE.BufferGeometry(); for (const [a, b] of [['POSITION', 'position'], ['NORMAL', 'normal']]) { const q = p.getAttribute(a)!; g.setAttribute(b, new THREE.BufferAttribute(new Float32Array(Array.from({ length: q.getCount() }, (_, i) => q.getElement(i, [])).flat()), 3)); } return g; }); return p; };
    const [cloth] = await mesh('h_guest_msheikh_high.glb', /^cloth_0/); let had = 0; for (const c of await mesh('b_guest_msheikh_high.glb', /_0$/)) { const was = outside(c, cloth, .022, 0).length; had += was; tuck(c, cloth); expect(outside(c, cloth, .022, 0).length).toBeLessThanOrEqual(was * .1); expect(tuck(c, cloth)).toBe(0); } expect(had).toBeGreaterThan(10);
  });
});
