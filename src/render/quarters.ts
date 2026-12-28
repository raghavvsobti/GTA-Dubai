import * as THREE from 'three';
import { N, type Cuts } from './chop';

const F = new THREE.Frustum(), M = new THREE.Matrix4(), B = new THREE.Box3();
/** The run of squares from a up to b that this camera sees, written to out as first corner and number of corners. */
export function run(c: Cuts, a: number, b: number, camera: THREE.Camera, world: THREE.Matrix4, out: { start: number; count: number }) {
  F.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(world), camera.coordinateSystem, (camera as { reversedDepth?: boolean }).reversedDepth); let lo = -1, hi = 0;
  for (let k = a; k < b; k++) { if (c.from[k + 1] === c.from[k]) continue; const o = k * 6, q = c.box; B.min.set(q[o], q[o + 1], q[o + 2]); B.max.set(q[o + 3], q[o + 4], q[o + 5]); if (F.intersectsBox(B)) { if (lo < 0) lo = c.from[k]; hi = c.from[k + 1]; } }
  out.start = Math.max(0, lo); out.count = lo < 0 ? 0 : hi - lo;
}
/** The four meshes. g has all buffers. */
export function quarters(g: THREE.BufferGeometry, c: Cuts, mat: THREE.Material): THREE.Mesh[] {
  const l: THREE.Mesh[] = [], Q = N * N / 4; for (let k = 0; k < 4; k++) {
    const a = k * Q, b = a + Q; if (c.from[a] === c.from[b]) continue; const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(g.index);
    const box = q.boundingBox = new THREE.Box3(); for (let i = a; i < b; i++) if (c.from[i + 1] > c.from[i]) box.union(B.set(new THREE.Vector3().fromArray(c.box, i * 6), new THREE.Vector3().fromArray(c.box, i * 6 + 3))); q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); q.setDrawRange(c.from[a], c.from[b] - c.from[a]);
    const o = new THREE.Mesh(q, mat); o.onBeforeRender = (_r, _s, camera) => run(c, a, b, camera, o.matrixWorld, q.drawRange); l.push(o);
  } return l;
}
