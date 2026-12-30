/** What comes after: springs that make a body heavy. The forearm and the hand follow the upper arm late, the trunk swings on after a stop, and loose cloth hangs behind. Exact for any length of a picture. */
import * as THREE from 'three';

const X = new THREE.Vector3(1, 0, 0), Q = new THREE.Quaternion(), P = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
/** A weight on a spring. w = how quick, z = how much it is held back, below 1 it swings over once. */
export class Spring {
  x = 0; v = 0; constructor(private w: number, private z: number) {}
  to(goal: number, dt: number) { const { w, z } = this, d = this.x - goal, s = z * w, W = w * Math.sqrt(1 - z * z), e = Math.exp(-s * dt), c = Math.cos(W * dt), n = Math.sin(W * dt), k = (this.v + s * d) / W; this.x = goal + e * (d * c + k * n); this.v = e * (this.v * c - (s * k + W * d) * n); return this.x; }
  clear(at = 0) { this.x = at; this.v = 0; }
}
type Bones = Record<string, THREE.Object3D>;
/** Radians a bone looks ahead, in the space of its parent. */
const swing = (b: THREE.Object3D, down: THREE.Object3D) => { A.copy(down.position).applyQuaternion(b.quaternion); return Math.atan2(A.z, Math.hypot(A.x, A.y)); };
/** The loose arm: elbow and wrist come later than the shoulder. */
export class Loose {
  private at = { L: { a: NaN, b: 0 }, R: { a: NaN, b: 0 } };
  /** much = 0 stiff, 1 as loose as in an easy walk. */
  step(b: Bones, dt: number, much: number) {
    for (const s of ['L', 'R'] as const) { const q = this.at[s], arm = b['arm' + s], fore = b['fore' + s], hand = b['hand' + s], now = swing(arm, fore); if (Number.isNaN(q.a)) { q.a = q.b = now; } q.a += (now - q.a) * (1 - Math.exp(-dt * 6.5)); const late = clamp((q.a - now) * 1.05, -.34, .45) * much; q.b += (now + late - q.b) * (1 - Math.exp(-dt * 7)); const more = clamp((q.b - now - late) * 1.3, -.35, .35) * much; if (!much) continue; /* ahead is a turn against the axis; the elbow does not bend the wrong way */ fore.quaternion.premultiply(Q.setFromAxisAngle(X, -late)); hand.quaternion.premultiply(Q.setFromAxisAngle(X, -more)); }
  }
}
/** Bones named cloth_*: each one is a small pendulum that wants back to where the model has it. Nothing happens in a figure that has none. */
export class Cloth {
  private l: { o: THREE.Object3D; rest: THREE.Quaternion; tip: THREE.Vector3; at: THREE.Vector3; v: THREE.Vector3; long: number }[] = []; private fresh = true;
  constructor(root: THREE.Object3D) { root.traverse(o => { if (!o.name.startsWith('cloth_')) return; const c = o.children.find(k => k.name.startsWith('cloth_')), tip = c ? c.position.clone() : o.parent?.name.startsWith('cloth_') ? o.position.clone() : /* one bone alone on the body: its cloth hangs down from it */ new THREE.Vector3(0, -.2, 0); if (tip.lengthSq() < 1e-6) tip.set(0, -.1, 0); if (!c) tip.setLength(clamp(tip.length(), .05, .25)); this.l.push({ o, rest: o.quaternion.clone(), tip, at: new THREE.Vector3(), v: new THREE.Vector3(), long: tip.length() }); }); }
  get any() { return this.l.length > 0; }
  reset() { this.fresh = true; }
  /** After the body has its pose. calm = no swing. */
  step(dt: number, calm = false) {
    if (!this.l.length || dt <= 0) return; const n = Math.min(4, Math.ceil(dt / .012)), h = Math.min(dt, .05) / n;
    for (const q of this.l) {
      q.o.quaternion.copy(q.rest); if (calm) continue; q.o.updateWorldMatrix(true, false); const O = A.setFromMatrixPosition(q.o.matrixWorld), goal = B.copy(q.tip).applyMatrix4(q.o.matrixWorld), far = goal.distanceTo(O); if (this.fresh || q.at.distanceTo(goal) > .6) { q.at.copy(goal); q.v.set(0, 0, 0); continue; }
      /* the spring pulls home, the weight pulls down, the air holds back */ for (let i = 0; i < n; i++) { q.v.addScaledVector(C.copy(goal).sub(q.at), 190 * h); q.v.y -= 1.6 * h; q.v.multiplyScalar(Math.exp(-13 * h)); q.at.addScaledVector(q.v, h); C.copy(q.at).sub(O).setLength(far); q.at.copy(O).add(C); }
      const from = goal.sub(O).normalize(), dir = C.copy(q.at).sub(O).normalize(), a = from.angleTo(dir); Q.setFromUnitVectors(from, dir); if (a > .6) Q.slerp(P.identity(), 1 - .6 / a); q.o.parent!.getWorldQuaternion(P); const w = P.clone().multiply(q.rest).premultiply(Q); q.o.quaternion.copy(P.invert().multiply(w)); q.o.updateMatrixWorld(true);
    } this.fresh = false;
  }
}
