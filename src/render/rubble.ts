import * as THREE from 'three';
import { LAWN } from '../core/parked';
import type { Scene3 } from './scene';

/** Metres round the camera with loose stones, and how many at most. */
const REACH: Partial<Record<Scene3['tier']['name'], [number, number]>> = { medium: [20, 160], high: [32, 420], ultra: [44, 800] };
const GAP = .8, STEP = 4;
const hash = (i: number, j: number) => { let h = Math.imul(i, 668265263) + Math.imul(j, 374761393) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), COL = new THREE.Color();
/** Grey, sand coloured and pale broken stone, and lumps of old concrete. Linear. */
const TINT = [[.24, .215, .18], [.33, .27, .195], [.40, .36, .30], [.17, .15, .13], [.46, .44, .40]] as const;

/** Stones of 4 to 16 cm on the bare soil that turf.ts found. They only stand there to be seen: nothing hits them. One draw call. */
export class Rubble {
  readonly mesh: THREE.InstancedMesh | null = null; private px = 1e9; private py = 0; private dirty = true; private reach = 0;
  private news: ReturnType<Scene3['world']['parked']['watch']> = () => false;
  constructor(private s: Scene3) {
    const q = REACH[s.tier.name]; if (!q) return; this.reach = q[0]; const m = this.mesh = new THREE.InstancedMesh(stone(), s.mats.stone, q[1]); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.setColorAt(0, COL); m.name = 'rubble'; s.scene.add(m); const d = () => { this.dirty = true; }; s.onRebase.push(d); this.news = s.world.parked.watch();
  }
  update() {
    const m = this.mesh; if (!m) return; const s = this.s, c = s.camera.position, x = c.x + s.ox, y = s.oy - c.z; if (!this.news(x, y, this.reach) && !this.dirty && Math.hypot(x - this.px, y - this.py) < STEP) return; this.dirty = false; this.px = x; this.py = y;
    const R = this.reach, i0 = Math.round(x / GAP), j0 = Math.round(y / GAP), N = Math.ceil(R / GAP), cap = m.instanceMatrix.count; let n = 0;
    for (let r = 0; r <= N && n < cap; r++) for (let a = -r; a <= r && n < cap; a++) for (let b = -r; b <= r && n < cap; b += Math.abs(a) === r ? 1 : Math.max(1, 2 * r)) {
      const i = i0 + a, j = j0 + b, h = hash(i, j), near = hash(Math.floor(i / 7), Math.floor(j / 7)); if (h > .015 + .17 * Math.max(0, near - .55)) continue; const X = (i + hash(j, i + 7)) * GAP, Y = (j + hash(i + 31, j + 17)) * GAP, d = Math.hypot(X - x, Y - y); if (d > R) continue;
      const tx = Math.floor(X / 1000), ty = Math.floor(Y / 1000), t = s.world.tiles.get(`${tx}_${ty}`); if (t?.street?.lawn[Math.floor(Y - ty * 1000) * LAWN + Math.floor(X - tx * 1000)] !== 3) continue;
      const u = hash(i + 5, j + 91), v = hash(i - 13, j + 3), k = (.02 + .06 * u ** 3) * Math.min(1, (R - d) / 5); s.p(X, Y, s.world.terrain(X, Y) - .125 + k * .28, P); M.compose(P, Q.setFromEuler(E.set((v - .5) * .5, u * 40, (h * 60 % 1 - .5) * .5)), S.set(k * (1 + .5 * v), k * (.55 + .35 * u), k)); m.setMatrixAt(n, M);
      const q = TINT[Math.floor(v * TINT.length)], w = .8 + .4 * u; m.setColorAt(n++, COL.setRGB(q[0] * w, q[1] * w, q[2] * w));
    }
    m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = true;
  }
}
/** A broken stone with flat faces, about one metre from middle to corner. 80 triangles would be round, 20 look broken. */
function stone() {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .28 * Math.sin(x * 5.1 + y * 3.3 + z * 7.7); p.setXYZ(i, x * k, y * k, z * k); } g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
