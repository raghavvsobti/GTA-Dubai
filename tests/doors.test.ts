import { readFileSync } from 'node:fs';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { NodeIO, type Node } from '@gltf-transform/core';
// @ts-expect-error draco3d has no types
import draco3d from 'draco3d';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cabOf } from '../src/core/doorParts';
import { MODELS } from '../src/core/models';
import { cutDoor, doorShape, hasDoor, leavesOf, swing } from '../src/render/models/doors';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const read = async (f: string) => { const m = new Map<string, Node>(); for (const n of (await io.readBinary(new Uint8Array(readFileSync(new URL(`../public/assets/models/${f}.glb`, import.meta.url))))).getRoot().listNodes()) m.set(n.getName(), n); return m; };
const close = await read('traffic_close'), heavy = await read('traffic_heavy'), police = await read('police_close');
const geometry = (n: Node) => { const p = n.getMesh()!.listPrimitives()[0], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.getAttribute('POSITION')!.getArray()!), 3)); g.setIndex(Array.from(p.getIndices()!.getArray()!)); return g.applyMatrix4(new THREE.Matrix4().fromArray(n.getWorldMatrix())); };
const area = (g: THREE.BufferGeometry) => { let s = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), P = g.getAttribute('position'), I = g.index!; for (let i = 0; i < I.count; i += 3) { a.fromBufferAttribute(P, I.getX(i)); b.fromBufferAttribute(P, I.getX(i + 1)).sub(a); c.fromBufferAttribute(P, I.getX(i + 2)).sub(a); s += b.cross(c).length() / 2; } return s; };
const shape = (id: string) => close.get(`${id}_close`) ?? police.get(`${id}_close`) ?? heavy.get(`${id}_near`);
const CARS = MODELS.filter(m => cabOf(MODELS.indexOf(m)) !== 'bike' && m.kind !== 'cyclist' && m.kind !== 'motorcycle' && m.kind !== 'delivery').map(m => m.id), edges = () => ({ color: [1, 1, 1] });

describe('front doors', () => {
  it('exist on every vehicle with a cabin, and not on two wheels', () => { for (const id of CARS) expect(hasDoor(id, 1) || hasDoor(id, -1), id).toBe(true); for (const id of ['bike_touring', 'bike_delivery', 'cyclist', 'scooter']) expect(doorShape(id), id).toBeNull(); });
  it.each(CARS)('%s: opens and shuts, stays off the body and the ground, and its handle lies on the skin', id => {
    const s = doorShape(id)!, n = shape(id)!; expect(n, 'shape').toBeTruthy(); const g = geometry(n), whole = area(g), v = new THREE.Vector3(), p = new THREE.Vector3(), m = new THREE.Matrix4();
    for (const side of [1, -1]) {
      if (!hasDoor(id, side)) continue; const bare = cutDoor(g, null, s, side)!, c = cutDoor(g, null, s, side, edges)!; expect(bare, 'something to open').toBeTruthy();
      // nothing is lost and nothing is there twice
      expect(area(bare.rest) + area(bare.bits) + bare.leaves.reduce((a, l) => a + area(l), 0)).toBeCloseTo(whole, 2);
      const L = leavesOf(s, side); expect(c.leaves).toHaveLength(L.length); let near = 9;
      c.leaves.forEach((l, k) => {
        const P = l.getAttribute('position'), y0 = s.rows[0][0], out = -side; expect(l.index!.count).toBeGreaterThan(60); let far = 0;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i); const mirror = v.z * out > Math.abs(L[k].z);
          p.copy(v).applyMatrix4(swing(L[k], 0, m)); expect(p.distanceTo(v)).toBeLessThan(1e-5); // shut is shut
          for (const o of [.25, .6, 1]) { p.copy(v).applyMatrix4(swing(L[k], o, m)); if (p.y < y0 - .01 || p.y < .2) expect.fail(`${id}: ${p.y} above the ground`); if (!mirror && (k ? L[k].x - p.x : p.x - L[k].x) > .012) expect.fail(`${id}: ${p.x} enters the body at ${o}`); if (o === 1) far = Math.max(far, p.z * out - Math.abs(L[k].z)); }
        }
        for (const h of new THREE.Raycaster(new THREE.Vector3(s.handle[0], s.handle[1], out * 3), new THREE.Vector3(0, 0, -out)).intersectObject(new THREE.Mesh(l, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))) near = Math.min(near, Math.abs(h.point.z * out - s.handle[2]));
        expect(far, 'stands open').toBeGreaterThan(L.length === 2 ? .3 : .6);
      });
      expect(near, 'handle').toBeLessThan(.03);
    }
  });
});
