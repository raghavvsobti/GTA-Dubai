import * as THREE from 'three';
import { DUNES } from '../core/dunes';
import { Item } from '../core/parked';
import type { Scene3 } from './scene';
import { sent } from './send';

/** Metres round the camera with heaps, and how many at most. */
const REACH: Partial<Record<Scene3['tier']['name'], [number, number]>> = { medium: [60, 70], high: [95, 160], ultra: [95, 160] };
const STEP = 5, P = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
/** Radius 1, height 1: steep to the wind (-x), a long tail behind the shrub (+x). */
function heap() {
  const R = 6, A = 18, p: number[] = [0, 1, 0], ix: number[] = []; for (let r = 1; r <= R; r++) for (let a = 0; a < A; a++) { const f = r / R, w = a / A * 6.2832; p.push(Math.cos(w) * f, (.5 + .5 * Math.cos(Math.PI * Math.min(1, f * 1.04))) * (1 - .10 * f), Math.sin(w) * f); }
  for (let a = 0; a < A; a++) { const b = (a + 1) % A; ix.push(0, 1 + b, 1 + a); for (let r = 0; r < R - 1; r++) { const i = 1 + r * A; ix.push(i + a, i + b, i + A + a, i + b, i + A + b, i + A + a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/** In the desert each shrub holds a heap of sand. ESTIMATED sizes. Up to 35 cm high and there to be seen only: wheels and feet read the ground of the map. One draw call. */
export class Mounds {
  readonly mesh: THREE.InstancedMesh | null = null; private r = 0; private px = 1e9; private py = 0; private dirty = true; private news: ReturnType<Scene3['world']['parked']['watch']> = () => false;
  constructor(private s: Scene3) {
    const q = REACH[s.tier.name]; if (!q) return; this.r = q[0]; const m = this.mesh = new THREE.InstancedMesh(heap(), s.mats.mound, q[1]); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 1; m.name = 'mounds'; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); s.scene.add(m); s.onRebase.push(() => { this.dirty = true; }); this.news = s.world.parked.watch();
  }
  update() {
    const m = this.mesh; if (!m) return; const s = this.s, c = s.camera.position, x = c.x + s.ox, y = s.oy - c.z; if (!this.news(x, y, this.r) && !this.dirty && Math.hypot(x - this.px, y - this.py) < STEP) return; this.dirty = false; this.px = x; this.py = y; let n = 0; const cap = m.instanceMatrix.count;
    s.world.parked.each('items', x, y, this.r, (t, d, o) => {
      if (d[o + 5] !== Item.SCRUB || n >= cap || t.buildings.length > 40 || d[o + 2] < 12) return; const px = t.ox + d[o], py = t.oy + d[o + 1]; if (Math.hypot(px - x, py - y) > this.r) return; const k = d[o + 4], w = 1.05 * k, l = 1.7 * k, h = Math.min(.35, .24 * k), g = (a: number, b: number) => s.world.terrain(a, b), e = 1.2;
      // It lies on the slope: x of the heap points with the wind, up is the normal of the ground.
      Y.set((g(px - e, py) - g(px + e, py)) / (2 * e), 1, (g(px, py + e) - g(px, py - e)) / (2 * e)).normalize(); X.set(DUNES.wx, 0, -DUNES.wy); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z); Q.setFromRotationMatrix(M);
      s.p(px + DUNES.wx * .35 * l, py + DUNES.wy * .35 * l, g(px, py) - .13, P); m.setMatrixAt(n++, M.compose(P, Q, S.set(l, h, w)));
    });
    m.count = n; m.visible = n > 0; sent(m.instanceMatrix, n);
  }
}
