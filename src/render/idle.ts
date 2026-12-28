/** How somebody stands who waits: the weight on one leg, the other knee loose, shoulders against the hips, breath, a look to the side. It goes on top of the recorded clip, and the feet stay where the clip put them. */
import * as THREE from 'three';

type Bones = Record<string, THREE.Object3D>;
/** Bones that this layer turns. The clip writes a bone only when its value changes, so they get their own turn back before the next step. */
const USED = ['hips', 'spine', 'mid', 'chest', 'neck', 'clavL', 'clavR', 'legL', 'legR', 'shinL', 'shinR', 'footL', 'footR'] as const;
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), v = () => new THREE.Vector3(), A = v(), B = v(), C = v(), D = v(), E = v(), H = v(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
const smooth = (u: number) => u * u * (3 - 2 * u), clamp = (a: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, a));
/** Turns a bone about an axis of the figure, which stands along y and looks along z. */
function about(b: THREE.Object3D, axis: THREE.Vector3, angle: number, root: THREE.Quaternion) { if (Math.abs(angle) < 1e-5) return; q1.setFromAxisAngle(A.copy(axis).applyQuaternion(root), angle); b.parent!.getWorldQuaternion(q2); b.quaternion.premultiply(q0.copy(q2).invert().multiply(q1).multiply(q2)); b.updateMatrixWorld(true); }

export class Idle {
  private was = new Map<THREE.Object3D, THREE.Quaternion>(); private at = v(); private k = 0; private side = 1; private from = 1; private shift = 1; private t = 0; private next: number; private look = 0; private lookAt: number; private turn = 0; private feet = { L: v(), R: v(), l: new THREE.Quaternion(), r: new THREE.Quaternion() };
  /** how far the head leaves what it looks at, and to where: radians to the left */ glance = 0; aside = 0;
  constructor(private b: Bones, private root: THREE.Object3D, private rnd: () => number) { this.side = this.from = rnd() < .5 ? 1 : -1; this.next = 6 + rnd() * 6; this.lookAt = 3 + rnd() * 4; for (const n of USED) if (b[n]) this.was.set(b[n], new THREE.Quaternion()); this.save(); }
  private save() { for (const [o, q] of this.was) q.copy(o.quaternion); this.at.copy(this.b.hips.position); }
  /** Before the clip moves on. */
  before() { if (!this.k) return; for (const [o, q] of this.was) o.quaternion.copy(q); this.b.hips.position.copy(this.at); }
  /** After the clip. on = this person only stands. */
  after(dt: number, on: boolean) {
    this.save(); this.k = clamp(this.k + (on ? dt : -dt) / .9, 0, 1); if (!this.k) { this.glance = 0; return; } this.t += dt;
    if ((this.next -= dt) < 0) { this.next = 8 + this.rnd() * 9; this.from = this.side; this.side = -this.side; this.shift = 0; } this.shift = Math.min(1, this.shift + dt / 1.3);
    if ((this.lookAt -= dt) < 0) { if (this.look) { this.look = 0; this.lookAt = 5 + this.rnd() * 6; } else { this.look = 1; this.turn = (this.rnd() < .5 ? -1 : 1) * (.45 + this.rnd() * .45); this.lookAt = 1.6 + this.rnd() * 1.8; } }
    this.glance += ((on ? this.look : 0) - this.glance) * (1 - Math.exp(-3.2 * dt)); this.aside = this.turn;
    const { b, root, k } = this, s = (this.from + (this.side - this.from) * smooth(this.shift)) * smooth(k), sway = Math.sin(this.t * .55) * .12 + Math.sin(this.t * .23 + 2) * .10, w = s * (1 + sway * .4), breath = Math.sin(this.t * 1.65), R = root.getWorldQuaternion(new THREE.Quaternion());
    root.updateWorldMatrix(true, true); for (const f of ['L', 'R'] as const) { b['foot' + f].getWorldPosition(this.feet[f]); b['foot' + f].getWorldQuaternion(f === 'L' ? this.feet.l : this.feet.r); }
    // The hips go over the leg that carries (s above 0 = the left one, on the side of +x) and drop on the other side.
    const drop = Math.abs(s) * .006, h = b.hips; h.position.x += w * .034; h.position.y -= drop; h.position.z -= .006 * Math.abs(s); h.updateMatrixWorld(true);
    about(h, Z, w * .058, R); about(h, Y, -w * .05, R); about(b.spine, Z, -w * .050, R); about(b.chest, Z, -w * .052, R); about(b.chest, Y, w * .06, R); about(b.mid, X, -breath * .006 * k - .010 * k, R); about(b.chest, X, -breath * .010 * k, R); about(b.neck, Z, w * .036, R); about(b.neck, X, breath * .012 * k, R); about(b.clavL, Z, (breath * .012 + .01) * k, R); about(b.clavR, Z, -(breath * .012 + .01) * k, R);
    this.leg('L', this.feet.L, this.feet.l, R); this.leg('R', this.feet.R, this.feet.r, R);
  }
  /** Hip, knee and ankle: the foot stays, the knee goes ahead. */
  private leg(f: 'L' | 'R', to: THREE.Vector3, turn: THREE.Quaternion, R: THREE.Quaternion) {
    const { b } = this, u = b['leg' + f], l = b['shin' + f], a = b['foot' + f]; u.getWorldPosition(B); l.getWorldPosition(C); a.getWorldPosition(D); const l1 = B.distanceTo(C), l2 = C.distanceTo(D); E.copy(to).sub(B); const d = clamp(E.length(), .1, (l1 + l2) * .9995); E.normalize(); H.copy(C).sub(B); H.addScaledVector(E, -H.dot(E)); if (H.lengthSq() < 4e-6) H.copy(Z).applyQuaternion(R).addScaledVector(E, -A.copy(Z).applyQuaternion(R).dot(E)); H.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), knee = A.copy(B).addScaledVector(E, x).addScaledVector(H, Math.sqrt(Math.max(0, l1 * l1 - x * x))); q1.setFromUnitVectors(C.sub(B).normalize(), E.copy(knee).sub(B).normalize()); this.world(u, q1); l.getWorldPosition(C); a.getWorldPosition(D); q1.setFromUnitVectors(D.sub(C).normalize(), E.copy(to).sub(C).normalize()); this.world(l, q1);
    b['foot' + f].quaternion.copy(l.getWorldQuaternion(q2).invert().multiply(turn)); a.updateMatrixWorld(true);
  }
  /** Turns a bone in the world. */
  private world(o: THREE.Object3D, q: THREE.Quaternion) { o.getWorldQuaternion(q2); q2.premultiply(q); o.quaternion.copy(o.parent!.getWorldQuaternion(q0).invert().multiply(q2)); o.updateMatrixWorld(true); }
}
