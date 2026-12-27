/** Writes the bones of fallen people into free rows of the walkers' picture of bones, from the points of core/ragdoll.ts. */
import * as THREE from 'three';
import { ELB_L, ELB_R, FOOT_L, FOOT_R, HAND_L, HAND_R, HEAD, HIP_L, HIP_R, KNEE_L, KNEE_R, N, SH_L, SH_R } from '../core/ragdoll';

/** Bones in the order of pipeline/blender/people_crowd.py, with their parents. */
const PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20];
/** Bones that point from one point of the doll to another: bone, child bone, from, to. */
const LIMB: [number, number, number, number][] = [[14, 15, HIP_L, KNEE_L], [15, 16, KNEE_L, FOOT_L], [18, 19, HIP_R, KNEE_R], [19, 20, KNEE_R, FOOT_R], [7, 8, SH_L, ELB_L], [8, 9, ELB_L, HAND_L], [11, 12, SH_R, ELB_R], [12, 13, ELB_R, HAND_R]];
const FOLLOW: [number, number][] = [[9, 8], [13, 12], [16, 15], [17, 15], [20, 19], [21, 19]], TORSO = [0, 1, 2, 3, 6, 10];

/** Where the joints are in the figure at rest, from the vertices that two bones share. */
export function joints(geo: THREE.BufferGeometry): Float32Array {
  const P = geo.getAttribute('position'), B = geo.getAttribute('aB'), out = new Float32Array(22 * 3), sum = new Float64Array(22);
  for (let v = 0; v < P.count; v++) {
    const i = Math.floor(B.getX(v) / 8), j = Math.floor(B.getY(v) / 8), w = Math.min(B.getZ(v), 255 - B.getZ(v)); if (!w || i === j) continue;
    const c = PARENT[i] === j ? i : PARENT[j] === i ? j : -1; if (c < 0) continue; out[c * 3] += P.getX(v) * w; out[c * 3 + 1] += P.getY(v) * w; out[c * 3 + 2] += P.getZ(v) * w; sum[c] += w;
  }
  for (let c = 0; c < 22; c++) for (let a = 0; a < 3; a++) out[c * 3 + a] = sum[c] ? out[c * 3 + a] / sum[c] : c ? out[PARENT[c] * 3 + a] : 0;
  return out;
}

const v = () => new THREE.Vector3(), a = v(), b = v(), c = v(), d = v(), e = v(), M = new THREE.Matrix4(), M0 = new THREE.Matrix4(), QT = new THREE.Quaternion();
const D = Array.from({ length: 22 }, () => new THREE.Quaternion()), AT = Array.from({ length: 22 }, v), IN = Array.from({ length: N }, v);
const joint = (J: Float32Array, i: number, out: THREE.Vector3) => out.fromArray(J, i * 3);
/** The turn of a trunk: left shoulder to right, hips to shoulders. */
function frame(hl: THREE.Vector3, hr: THREE.Vector3, sl: THREE.Vector3, sr: THREE.Vector3, out: THREE.Matrix4) { const up = c.copy(sl).add(sr).sub(hl).sub(hr).normalize(), left = d.copy(sl).sub(sr).add(hl).sub(hr); left.addScaledVector(up, -left.dot(up)).normalize(); return out.makeBasis(e.crossVectors(left, up), up, left); }

/** One row: 22 bones, 3 pixels each, as half floats. `p` = points of the doll relative to the place of the figure, in the axes of the render space, at the size of the figure. */
export function pose(J: Float32Array, p: readonly THREE.Vector3[], out: Uint16Array, row: number) {
  frame(joint(J, 14, a.set(0, 0, 0)), joint(J, 18, b), joint(J, 7, AT[0]), joint(J, 11, AT[1]), M0); frame(p[HIP_L], p[HIP_R], p[SH_L], p[SH_R], M); const T = D[0].setFromRotationMatrix(M.multiply(M0.transpose()));
  for (const i of TORSO) D[i].copy(T);
  // The head turns from the trunk towards where the head point lies.
  a.copy(joint(J, 5, b)).sub(joint(J, 4, c)).normalize(); if (a.lengthSq() < .5) a.set(0, 1, 0); a.applyQuaternion(T); b.copy(p[HEAD]).sub(d.copy(p[SH_L]).add(p[SH_R]).multiplyScalar(.5)).normalize(); D[4].setFromUnitVectors(a, b).multiply(T); D[5].copy(D[4]);
  for (const [bone, child, from, to] of LIMB) { joint(J, child, a).sub(joint(J, bone, b)).normalize().applyQuaternion(T); b.copy(p[to]).sub(p[from]).normalize(); D[bone].copy(QT.setFromUnitVectors(a, b)).multiply(T); }
  for (const [bone, like] of FOLLOW) D[bone].copy(D[like]);
  // Places: the hips between their points, the rest down the chain from their parents, the tops of the limbs at their points.
  joint(J, 0, a); b.copy(joint(J, 14, c)).add(joint(J, 18, d)).multiplyScalar(.5); AT[0].copy(p[HIP_L]).add(p[HIP_R]).multiplyScalar(.5).add(a.sub(b).applyQuaternion(T));
  for (let i = 1; i < 22; i++) { const up = PARENT[i]; AT[i].copy(joint(J, i, a)).sub(joint(J, up, b)).applyQuaternion(D[up]).add(AT[up]); }
  for (let i = 0; i < 22; i++) {
    const at = a.copy(AT[i]).sub(joint(J, i, b).applyQuaternion(D[i])), m = M.makeRotationFromQuaternion(D[i]).elements, o = (row * 22 + i) * 12;
    for (let k = 0; k < 3; k++) { out[o + k * 4] = THREE.DataUtils.toHalfFloat(m[k]); out[o + k * 4 + 1] = THREE.DataUtils.toHalfFloat(m[k + 4]); out[o + k * 4 + 2] = THREE.DataUtils.toHalfFloat(m[k + 8]); out[o + k * 4 + 3] = THREE.DataUtils.toHalfFloat(at.getComponent(k)); }
  }
}
/** The points of a doll for the picture: game metres (x, y, z up) to render axes around (ox, oy, oz), divided by the height of the figure. */
export function local(p: Float32Array, ox: number, oy: number, oz: number, tall: number): readonly THREE.Vector3[] { for (let i = 0; i < N; i++) IN[i].set((p[i * 3] - ox) / tall, (p[i * 3 + 2] - oz) / tall, -(p[i * 3 + 1] - oy) / tall); return IN; }
