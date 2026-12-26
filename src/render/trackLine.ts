import * as THREE from 'three';
import type { Circuit, Plan } from '../game/play/track';
import type { Scene3 } from './scene';

/** Metres in front of the car that show the line, and pieces of it. */
const AHEAD = 260, N = Math.round(AHEAD / 4);
const GO = new THREE.Color(0x35c9b4), EASE = new THREE.Color(0xf5a623), STOP = new THREE.Color(0xff4a36), C = new THREE.Color();
/** The coloured line of a track day. Where you brake it turns into red bars across the road, so the colour alone does not carry the message. */
export class TrackLine {
  private g = new THREE.BufferGeometry(); private mesh: THREE.Mesh; private pos = new Float32Array(N * 12); private col = new Float32Array(N * 16); private v = new THREE.Vector3(); private m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, toneMapped: false });
  constructor(private s: Scene3, private c: Circuit) {
    const i: number[] = []; for (let k = 0; k < N; k++) { const a = k * 4; i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } this.g.setIndex(i); this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); this.m.side = THREE.DoubleSide; this.mesh = new THREE.Mesh(this.g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false; s.scene.add(this.mesh);
  }
  update(o: { plan: Plan; s: number; v: number; z: number } | null, dark: boolean) {
    this.mesh.visible = !!o; if (!o) return; const { c, s } = this, w = s.world, from = Math.floor(o.s / c.step) + 1, at = (q: number) => ((q % c.n) + c.n) % c.n; let z = o.z, v = o.v;
    // How fast your own car would arrive at each place without the brake: red means the plan is slower than that.
    for (let k = 0; k < N; k++) {
      const i = at(from + k), j = at(i + 1), dx = c.lx[j] - c.lx[i], dy = c.ly[j] - c.ly[i], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, plan = o.plan.v[i], brake = o.plan.slow[i] === 1 && v > plan - 1.5, ease = v > plan + 1, wide = brake ? 1.1 : .28, len = brake ? .42 : 1; v = Math.min(Math.max(v, plan), v + .4);
      z = w.surface(c.lx[i], c.ly[i], z).z; const z2 = w.surface(c.lx[j], c.ly[j], z).z; C.copy(brake ? STOP : ease ? EASE : GO); if (dark) C.multiplyScalar(.6); const fade = Math.min(1, (N - k) / 14) * Math.min(1, (k + 1) / 3) * (brake ? .85 : .7);
      for (let q = 0; q < 4; q++) { const u = q > 1 ? len : 0, side = q % 2 ? wide : -wide; s.p(c.lx[i] + dx * u + nx * side, c.ly[i] + dy * u + ny * side, z + (z2 - z) * u + .035, this.v); this.v.toArray(this.pos, (k * 4 + q) * 3); this.col.set([C.r, C.g, C.b, fade], (k * 4 + q) * 4); }
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
  dispose() { this.s.scene.remove(this.mesh); this.g.dispose(); this.m.dispose(); }
}
