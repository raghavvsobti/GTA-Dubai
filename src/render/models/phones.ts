/** Phones in the hands of people for the low setting. There the figures come without the one of the near model, so people who call or film would hold nothing. One box that repeats, at the bone of the right hand. */
import * as THREE from 'three';

const MOST = 12, UP = THREE.DataUtils.fromHalfFloat, M = new THREE.Matrix4(), B = new THREE.Matrix4(), HAND = 13;
/** The phone of the near model lies inside the hand: out of the palm and towards the finger tips. The shader of peds.ts uses the same numbers. */ export const OUT = [.008, -.034, .022] as const;
/** Where the phone of this figure is before the arm moves: its middle and three sides, from the vertices that belong to it. */
export function place(g: THREE.BufferGeometry): THREE.Matrix4 | null {
  const p = g.attributes.position, m = g.attributes.aM, l: THREE.Vector3[] = []; if (!m) return null; for (let i = 0; i < p.count; i++) { if (m.getZ(i) <= 200) continue; const v = new THREE.Vector3().fromBufferAttribute(p, i); if (!l.some(q => q.distanceTo(v) < .004)) l.push(v); } if (l.length !== 8) return null;
  const mid = l.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(8), e = l.slice(1).map(v => v.clone().sub(l[0])).sort((a, b) => a.length() - b.length()), n = e[0].normalize(), w = e[1].addScaledVector(n, -e[1].dot(n)).normalize(); return new THREE.Matrix4().makeBasis(n, w, new THREE.Vector3().crossVectors(n, w)).setPosition(mid.x + OUT[0], mid.y + OUT[1], mid.z + OUT[2]);
}
export class Phones {
  readonly mesh: THREE.InstancedMesh; private n = 0; private at: (THREE.Matrix4 | null)[] = [];
  constructor() { const box = (d: number, h: number, l: number, x: number, c: number) => { const g = new THREE.BoxGeometry(d, h, l).translate(x, 0, 0), k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }; const g = box(.011, .076, .155, 0, 0xc3c9d2); this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4 }), MOST); this.mesh.name = 'phones'; this.mesh.frustumCulled = false; /* one far below the ground, so the first call finds everything ready */ this.mesh.setMatrixAt(0, M.makeTranslation(0, -400, 0)); this.mesh.count = 1; }
  learn(l: readonly THREE.InstancedMesh[]) { this.at = l.map(o => place(o.geometry)); }
  begin() { this.n = 0; }
  /** body = where the person stands, rows = the picture of the bones, row = the step of the pose, w = the figure. */
  add(body: THREE.Matrix4, rows: Uint16Array, wide: number, row: number, w: number) {
    const p = this.at[w]; if (!p || this.n >= MOST) return; const o = row * wide + HAND * 12, e = (k: number) => UP(rows[o + k]); B.set(e(0), e(1), e(2), e(3), e(4), e(5), e(6), e(7), e(8), e(9), e(10), e(11), 0, 0, 0, 1); this.mesh.setMatrixAt(this.n++, M.multiplyMatrices(body, B).multiply(p));
  }
  end() { if (!this.n) { if (this.mesh.count === 1 && this.mesh.instanceMatrix.array[13] === -400) return; this.mesh.setMatrixAt(0, M.makeTranslation(0, -400, 0)); } this.mesh.count = Math.max(1, this.n); this.mesh.instanceMatrix.needsUpdate = true; }
}
