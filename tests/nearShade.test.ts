import * as THREE from 'three';
import { expect, test } from 'vitest';
import { nearShade, reachOf } from '../src/render/nearShade';

test('a shadow ring draws every entry that can cast a shadow in it, and leaves out the far end of the list', () => {
  let seed = 5; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, n = 200, g = new THREE.CylinderGeometry(.2, .2, 9).translate(0, 4.5, 0), o = nearShade(new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), n)), at = Array.from({ length: n }, () => new THREE.Vector3((rnd() - .5) * 700, 0, (rnd() - .5) * 700)).sort((a, b) => a.length() - b.length());
  const m = new THREE.Matrix4(); at.forEach((p, i) => o.setMatrixAt(i, m.makeScale(1, .8 + rnd() * .4, 1).setPosition(p))); o.updateMatrixWorld(); const v = new THREE.Vector3(), i4 = new THREE.Matrix4();
  for (const [r, el] of [[24, .2], [24, .9], [105, .5], [105, 1.4]]) {
    const c = new THREE.OrthographicCamera(-r, r, r, -r, 1, 3200); c.position.set(Math.cos(el), Math.sin(el), .3).normalize().multiplyScalar(1700).add(v.set(10, 0, -12)); c.lookAt(10, 0, -12); c.updateMatrixWorld(); c.updateProjectionMatrix();
    const k = reachOf(o, c), F = new THREE.Frustum().setFromProjectionMatrix(m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), p = g.attributes.position; let last = 0;
    for (let i = 0; i < n; i++) { o.getMatrixAt(i, i4); for (let j = 0; j < p.count; j++) if (F.containsPoint(v.fromBufferAttribute(p, j).applyMatrix4(i4))) { last = i + 1; break; } } expect(k).toBeGreaterThanOrEqual(last); expect(k).toBeLessThan(n);
    const call = [null, null, null, c, null, null, null] as unknown as Parameters<THREE.Mesh['onBeforeShadow']>; o.onBeforeShadow(...call); expect(o.count).toBe(k); o.onAfterShadow(...call); expect(o.count).toBe(n);
  }
});
