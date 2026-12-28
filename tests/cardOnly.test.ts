import { expect, it } from 'vitest';
import * as THREE from 'three';
import { cardOnly } from '../src/render/cardOnly';

it('drops the copy in the page after the upload and keeps what drawing needs', () => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3)); g.setAttribute('aTone', new THREE.BufferAttribute(new Uint8Array(12), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1)); g.computeBoundingSphere();
  const r = g.boundingSphere!.radius; expect(cardOnly(g)).toBe(g); expect(g.index!.array.length).toBe(3); // nothing goes before the upload
  for (const a of [...Object.values(g.attributes) as THREE.BufferAttribute[], g.index!]) a.onUploadCallback();
  expect(g.attributes.position.array).toBeInstanceOf(Float32Array); expect(g.index!.array).toBeInstanceOf(Uint16Array);
  expect([g.attributes.position.array.length, (g.attributes.aTone as THREE.BufferAttribute).array.length, g.index!.array.length]).toEqual([0, 0, 0]);
  expect([g.attributes.position.count, g.index!.count, g.boundingSphere!.radius]).toEqual([3, 3, r]);
});
