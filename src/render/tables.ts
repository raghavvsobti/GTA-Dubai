/** Small round tables with two chairs in front of places to eat: one shape that repeats, there from the first picture on. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Table } from '../core/daily';
import type { Scene3 } from './scene';

const MANY = 6, M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const dye = (g: THREE.BufferGeometry, c: number) => { const o = g.toNonIndexed(), n = o.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o; };
const box = (l: number, h: number, w: number, x: number, y: number, z: number, c: number) => dye(new THREE.BoxGeometry(l, h, w).translate(x, y, z), c);
/** x along the wall. The seats are as high as those of a bench, see Walkers.bench. */
export function tableShape() {
  const l = [dye(new THREE.CylinderGeometry(.31, .31, .03, 18).translate(0, .72, 0), 0xd9c7a2), dye(new THREE.CylinderGeometry(.028, .028, .7, 8).translate(0, .36, 0), 0x2b2d31), dye(new THREE.CylinderGeometry(.19, .21, .025, 14).translate(0, .015, 0), 0x2b2d31), dye(new THREE.CylinderGeometry(.034, .026, .07, 10).translate(.13, .77, .06), 0xb5582a), dye(new THREE.CylinderGeometry(.034, .026, .07, 10).translate(-.14, .77, -.07), 0xb5582a)];
  for (const s of [1, -1]) { l.push(box(.4, .03, .4, .7 * s, .43, 0, 0x2f6f63), box(.03, .36, .38, .9 * s, .68, 0, 0x2f6f63)); for (const a of [.54, .88]) for (const z of [-.17, .17]) l.push(box(.025, .43, .025, a * s, .215, z, 0x2b2d31)); } return mergeGeometries(l)!;
}
export class Tables {
  private o: THREE.InstancedMesh; private key = '';
  constructor(private s: Scene3) { this.o = new THREE.InstancedMesh(tableShape(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), MANY); this.o.name = 'tables'; this.o.frustumCulled = false; this.o.castShadow = this.o.receiveShadow = true; for (let i = 0; i < MANY; i++) this.o.setMatrixAt(i, M.makeTranslation(0, -400, 0)); s.scene.add(this.o); s.onRebase.push(() => { this.key = ''; }); }
  update(l: readonly Table[]) { const k = l.map(t => `${t.x | 0}_${t.y | 0}`).join(); if (k === this.key) return; this.key = k; for (let i = 0; i < MANY; i++) { const t = l[i]; if (t) M.compose(this.s.p(t.x, t.y, t.z, P), Q.setFromAxisAngle(UP, t.h), ONE); else M.makeTranslation(0, -400, 0); this.o.setMatrixAt(i, M); } this.o.instanceMatrix.needsUpdate = true; }
}
