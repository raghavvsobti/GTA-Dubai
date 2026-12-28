import * as THREE from 'three';

const F = new THREE.Frustum(), M = new THREE.Matrix4(), S = new THREE.Sphere();
/** How many of the first entries of an instanced mesh hold every one that touches the box of this shadow camera. */
export function reachOf(o: THREE.InstancedMesh, shadow: THREE.Camera): number {
  const a = o.instanceMatrix.array, g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const b = g.boundingSphere!; F.setFromProjectionMatrix(M.multiplyMatrices(shadow.projectionMatrix, shadow.matrixWorldInverse).multiply(o.matrixWorld), shadow.coordinateSystem, (shadow as { reversedDepth?: boolean }).reversedDepth);
  for (let i = o.count - 1; i >= 0; i--) { if (F.intersectsSphere(S.copy(b).applyMatrix4(M.fromArray(a, i * 16)))) return i + 1; } return 0;
}
/** For a list that is sorted by distance: a shadow ring draws it only as far as its last entry that can cast a shadow there. The picture itself draws all of it. */
export function nearShade<T extends THREE.InstancedMesh>(o: T): T { let all = 0; o.onBeforeShadow = (_r, _o, _c, shadow) => { all = o.count; o.count = reachOf(o, shadow); }; o.onAfterShadow = () => { o.count = all; }; return o; }
