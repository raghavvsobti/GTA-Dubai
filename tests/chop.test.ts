import * as THREE from 'three';
import { expect, test } from 'vitest';
import { chop, N } from '../src/render/chop';
import { quarters, run } from '../src/render/quarters';
import { buildTile, type Geo } from '../src/render/mesh';
import { Tiles } from './util';

const key = (g: Geo, idx: Uint32Array, t: number) => `${idx[t * 3]},${idx[t * 3 + 1]},${idx[t * 3 + 2]}`;
test('the pavement in squares keeps every triangle and draws each one that a camera sees', () => {
  const T = new Tiles(null), t = T.get('0_0'), g = buildTile(t, 1, null, T.near('0_0')).walk!, old = g.idx.slice(), c = chop(g), n = old.length / 3;
  expect(g.idx.length).toBe(old.length); expect(c.from[N * N]).toBe(old.length);
  const all = (i: Uint32Array) => Array.from({ length: n }, (_, k) => key(g, i, k)).sort(); expect(all(g.idx)).toEqual(all(old));
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); b.setIndex(new THREE.BufferAttribute(g.idx, 1)); const meshes = quarters(b, c, new THREE.MeshBasicMaterial());
  expect(meshes.length).toBeGreaterThan(0); expect(meshes.every(m => m.geometry.index === b.index && m.geometry.attributes.position === b.attributes.position)).toBe(true);
  const cam = new THREE.PerspectiveCamera(65, 16 / 9, .1, 3000), F = new THREE.Frustum(), M = new THREE.Matrix4(), world = new THREE.Matrix4().makeTranslation(-500, 0, 500), p = new THREE.Vector3(), r = { start: 0, count: 0 }; let drawn = 0, looks = 0;
  for (let k = 0; k < 24; k++) {
    cam.position.set((k % 5 - 2) * 170, 1.5 + k % 3 * 9, (k % 4 - 1.5) * 190); cam.rotation.set(-.08, k * .9, 0, 'YXZ'); cam.updateMatrixWorld(); F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(world));
    const on = new Uint8Array(n); for (let q = 0; q < 4; q++) { run(c, q * N * N / 4, (q + 1) * N * N / 4, cam, world, r); on.fill(1, r.start / 3, (r.start + r.count) / 3); }
    let lost = 0; for (let i = 0; i < n; i++) if (!on[i]) for (let j = 0; j < 3; j++) if (F.containsPoint(p.fromArray(g.pos, g.idx[i * 3 + j] * 3))) { lost++; break; }
    expect(lost).toBe(0); drawn += on.reduce((a, v) => a + v, 0); looks++;
  }
  expect(drawn / looks).toBeLessThan(n * .6); if (process.env.SAY) require('node:fs').writeFileSync(process.env.SAY, `${n} ${drawn / looks}`);
}, 200000);
