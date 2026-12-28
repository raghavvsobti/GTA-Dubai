import { readdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization, KHRTextureBasisu } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { SHORT, strands } from '../src/render/castStrands';

const D = 'public/assets/models/cast/', BALL = { a: [3.094, 163.6, 8.6, 1.75], b: [2.832, 152.2, 7.9, 1.47] } as const; let io: NodeIO;
async function skin(file: string) { const d = await io.read(D + file), p = d.getRoot().listMeshes().find(m => m.getName() === 'skin_0')!.listPrimitives()[0], g = new THREE.BufferGeometry(), at = (q: typeof p extends { getAttribute(n: string): infer A } ? NonNullable<A> : never) => new THREE.BufferAttribute(q.getArray()!.slice() as Float32Array, q.getElementSize(), q.getNormalized()); for (const [a, b] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['TEXCOORD_0', 'uv'], ['_X', '_x'], ['JOINTS_0', 'skinIndex'], ['WEIGHTS_0', 'skinWeight']]) g.setAttribute(b, at(p.getAttribute(a)!)); g.setIndex(Array.from(p.getIndices()!.getArray()!)); g.morphTargetsRelative = true; g.morphAttributes.position = p!.listTargets().map(t => at(t.getAttribute('POSITION')!)); return g; }
describe('single hairs', () => {
  beforeAll(async () => { await MeshoptDecoder.ready; io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, KHRTextureBasisu]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }); });
  it('stand on every head: four rows of lashes at the eyes, tufts on the scalp of men with painted hair', async () => {
    for (const f of readdirSync(D).filter(f => /^h_.*_high\.glb$/.test(f))) {
      const n = f.slice(2, -9), b = /^(f_|business_f|medical_f)/.test(n) ? 'b' : 'a', g = await skin(f), t0 = performance.now(), s = strands(g, BALL[b], SHORT.has(n)), ms = performance.now() - t0; expect(s, f).not.toBeNull(); expect(ms).toBeLessThan(900);
      const p = s!.getAttribute('position'), a = s!.getAttribute('aS'), tris = s!.index!.count / 3, blink = s!.morphAttributes.position![0]; let up = 0, low = 0, left = 0, moved = 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 200, y = p.getY(i) * 200, z = p.getZ(i) * 200; if (a.getW(i) > .5) { a.getW(i) > 1.5 ? low++ : up++; if (x > 0) left++; expect(Math.abs(y - BALL[b][1]), `${f} ${x} ${y}`).toBeLessThan(1.9); expect(z, f).toBeGreaterThan(BALL[b][2]); if (a.getW(i) < 1.5 && x > 0) moved = Math.max(moved, -blink.getY(i) * 200); } else expect(y, f).toBeGreaterThan(BALL[b][1] - 7); expect(Number.isFinite(x + y + z)).toBe(true); }
      expect(up, f).toBeGreaterThan(80); expect(low, f).toBeGreaterThan(80); expect(left / (up + low), f).toBeGreaterThan(.4); expect(moved, `${f}: a blink takes the lashes along`).toBeGreaterThan(.4); expect(tris, f).toBeLessThan(6500); if (SHORT.has(n)) expect(tris, f).toBeGreaterThan(4000);
    }
  }, 60000);
});
