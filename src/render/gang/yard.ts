/** The things on waste ground: boards on posts that fall over, and a ramp of painted sheet metal. Two shapes that repeat, there from the loading picture on. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Board } from '../../game/gang/dares';
import { RAMP, rise } from '../../game/gang/jumps';
import type { Scene3 } from '../scene';

const MOST = 16, M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1);
const paint = (g: THREE.BufferGeometry, colour: number) => { const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
/** A post and a round board with rings on both sides; its face looks along x. */
const board = () => { const disc = (r: number, t: number, colour: number) => paint(new THREE.CylinderGeometry(r, r, t, 24).rotateZ(Math.PI / 2).translate(0, 1.25, 0), colour); return mergeGeometries([paint(new THREE.BoxGeometry(.07, 1.2, .09).translate(0, .6, 0), 0x6b4a2c), disc(.48, .05, 0xf3ead2), disc(.36, .06, 0x1f6f6a), disc(.24, .07, 0xf3ead2), disc(.12, .08, 0xf06a3c)])!; };
/** The way up along x, striped, with closed sides and a back. */
const ramp = () => {
  const pos: number[] = [], col: number[] = [], N = 16, w = RAMP.w / 2, C = [new THREE.Color(0xf0a02c), new THREE.Color(0x2a3036), new THREE.Color(0x59616a)], at = (i: number): [number, number] => [(i / N - .5) * RAMP.l, rise(i / N)];
  const quad = (a: number[], b: number[], c: number[], d: number[], k: number) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); col.push(...C[k].toArray()); } };
  for (let i = 0; i < N; i++) { const [x0, y0] = at(i), [x1, y1] = at(i + 1), k = i >> 1 & 1; quad([x0, y0, w], [x1, y1, w], [x1, y1, -w], [x0, y0, -w], k); quad([x0, -.6, w], [x1, -.6, w], [x1, y1, w], [x0, y0, w], 2); quad([x1, -.6, -w], [x0, -.6, -w], [x0, y0, -w], [x1, y1, -w], 2); }
  const [x, y] = at(N); quad([x, -.6, w], [x, -.6, -w], [x, y, -w], [x, y, w], 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
};
export class YardShow {
  private boards: THREE.InstancedMesh; private ramp: THREE.InstancedMesh;
  constructor(private s: Scene3, group: THREE.Group) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, emissive: 0x20201c, emissiveIntensity: .5 }); this.boards = new THREE.InstancedMesh(board(), m, MOST); this.ramp = new THREE.InstancedMesh(ramp(), m, 1); this.boards.name = 'boards'; this.ramp.name = 'ramp'; for (const o of [this.boards, this.ramp]) { o.frustumCulled = false; o.visible = false; group.add(o); } }
  warm() { this.boards.visible = this.ramp.visible = true; }
  show(l: readonly Board[], r: { x: number; y: number; z: number; h: number } | null) {
    const n = Math.min(MOST, l.length); if (this.boards.visible = n > 0) { for (let i = 0; i < n; i++) { const b = l[i], k = b.fall * b.fall; this.s.p(b.x, b.y, b.z, P); M.compose(P, Q.setFromEuler(E.set(0, b.h, k * 1.5)), ONE); this.boards.setMatrixAt(i, M); } this.boards.count = n; this.boards.instanceMatrix.needsUpdate = true; }
    if (this.ramp.visible = !!r) { this.s.p(r.x, r.y, r.z, P); M.compose(P, Q.setFromEuler(E.set(0, r.h, 0)), ONE); this.ramp.setMatrixAt(0, M); this.ramp.instanceMatrix.needsUpdate = true; }
  }
}
