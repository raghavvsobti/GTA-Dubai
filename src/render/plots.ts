import * as THREE from 'three';
import { FENCE, PANEL, PIECE, TRACK } from './plotLayout';
import type { Scene3 } from './scene';
import { hoardingMaterial, rutMaterial } from './streetMat';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YZX'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
/** Sheet metal round sites in the city: printed boards in three colours, or plain green. A negative red names the picture of the print, see hoardingMaterial(). */
const GREEN = new THREE.Color(0x3f6b52);

/** Fences round building sites and tyre tracks on open sand. One draw call each; plotLayout.ts says where. */
export class PlotLook {
  readonly group = new THREE.Group(); private fence: THREE.InstancedMesh; private ruts: THREE.InstancedMesh; private px = 1e9; private py = 0; private dirty = true;
  private news: ReturnType<Scene3['world']['parked']['watch']> = () => false;
  constructor(private s: Scene3) {
    const k = Math.max(.4, s.tier.props / 700); this.fence = new THREE.InstancedMesh(panel(), hoardingMaterial(), Math.round(620 * k)); this.ruts = new THREE.InstancedMesh(new THREE.PlaneGeometry(PIECE + .3, 2.6).rotateX(-Math.PI / 2), rutMaterial(), Math.round(900 * k));
    for (const m of [this.fence, this.ruts]) { m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; } this.fence.castShadow = true; this.fence.setColorAt(0, GREEN); this.ruts.setColorAt(0, GREEN);
    this.group.add(this.fence, this.ruts); s.scene.add(this.group); const d = () => { this.dirty = true; }; s.onRebase.push(d); this.news = s.world.parked.watch();
  }
  update() {
    const s = this.s, c = s.camera.position, x = c.x + s.ox, y = s.oy - c.z; if (!this.news(x, y, 420 * Math.min(1.45, .25 + s.tier.props * .00107)) && !this.dirty && Math.hypot(x - this.px, y - this.py) < 12) return; this.dirty = false; this.px = x; this.py = y;
    const k = Math.min(1.45, .25 + s.tier.props * .00107), one = new THREE.Color();
    const fill = (mesh: THREE.InstancedMesh, what: 'fence' | 'tracks', step: number, far: number, put: (d: Float32Array, o: number, x: number, y: number, r: number) => void) => {
      const l: { d: Float32Array; o: number; x: number; y: number; r: number }[] = []; for (const t of s.world.tiles.values()) { const d = t.street?.plots?.[what]; if (!d || x < t.ox - far || y < t.oy - far || x > t.ox + 1000 + far || y > t.oy + 1000 + far) continue; for (let o = 0; o < d.length; o += step) { const px = t.ox + d[o], py = t.oy + d[o + 1], r = Math.hypot(px - x, py - y); if (r < far) l.push({ d, o, x: px, y: py, r }); } }
      const cap = mesh.instanceMatrix.count; if (l.length > cap) { l.sort((a, b) => a.r - b.r); l.length = cap; } l.forEach((q, i) => { put(q.d, q.o, q.x, q.y, q.r); mesh.setMatrixAt(i, M); mesh.setColorAt(i, one); }); mesh.count = l.length; mesh.visible = l.length > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    };
    fill(this.fence, 'fence', FENCE, 420 * k, (d, o, px, py) => { M.compose(s.p(px, py, d[o + 2], P), Q.setFromEuler(E.set(0, d[o + 3], 0)), S); const n = d[o + 4]; if (n < 9) one.setRGB(-1 - n, 0, 0); else one.copy(GREEN); });
    const reach = 260 * k; fill(this.ruts, 'tracks', TRACK, reach, (d, o, px, py, r) => { M.compose(s.p(px, py, d[o + 2], P), Q.setFromEuler(E.set(0, d[o + 3], d[o + 4])), S); one.setScalar(d[o + 5] * Math.min(1, (reach - r) / 60)); });
  }
  get stats() { return { fence: this.fence.count, ruts: this.ruts.count }; }
}

/** One panel of hoarding: a sheet, a cap, two posts and their concrete feet. 60 triangles. The ribs of the sheet are in the material. */
function panel() {
  const pos: number[] = [], nor: number[] = [], kind: number[] = [], idx: number[] = [], w = PANEL / 2 + .02;
  const box = (x: number, y: number, z: number, a: number, b: number, c: number, k: number) => { for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]] as const) { const i = pos.length / 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + (n[0] + u[0] * p + v[0] * q) * a, y + (n[1] + u[1] * p + v[1] * q) * b, z + (n[2] + u[2] * p + v[2] * q) * c); nor.push(...n); kind.push(k); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); } };
  box(0, 1.2, 0, w, 1.2, .02, 0); box(0, 2.42, 0, w, .035, .035, 1); for (const x of [-1.2, 1.2]) { box(x, 1.2, .07, .035, 1.2, .035, 1); box(x, .16, .28, .22, .16, .3, 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aKind', new THREE.BufferAttribute(new Float32Array(kind), 1)); g.setIndex(idx); return g;
}
