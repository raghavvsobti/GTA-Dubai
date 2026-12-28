/** The fists of the player, laid over the walk: the spine turns first, then the chest, then the arm goes out and comes back. The blow itself is a rule, see game/gang/fists.ts. */
import * as THREE from 'three';
import type { Brawl } from '../../game/gang/brawl';
import { BLOWS, type Move } from '../../game/gang/fists';
import type { FootFigure } from '../foot/figure';
import type { ArmId } from '../../game/gang/arms';
import type { Guns } from '../../game/gang/guns';

const Q = new THREE.Quaternion(), P = new THREE.Quaternion(), W = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3(), L = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const soft = (u: number) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
/** How far a blow is out at t seconds: a little back first, fast out, a moment there, softly home. -.3 to 1. */
export function out(m: Move, t: number): number { const b = BLOWS[m]; if (t <= 0 || t >= b.t) return 0; const u = t / b.at; if (u < .4) return -.3 * soft(u / .4); if (u < 1) return -.3 + 1.3 * ((u - .4) / .6) ** 1.5; const r = (t - b.at) / (b.t - b.at); return 1 - soft((r - .12) / .88); }
/** Turn of the body to the left at full reach, radians. */ const TWIST: Record<Move, number> = { jab: -.42, cross: .72, hook: -.95, kick: .3 };
/** Fists before the chin, from the middle of the shoulders: ahead, up, to the left. */ const REST = { L: [.31, .03, .11], R: [.24, 0, -.1] } as const;
const FINGERS = ['index1', 'index2', 'index3', 'rest1', 'rest2', 'rest3', 'thumb2', 'thumb3'] as const, CURL = [1.35, 1.55, 1, 1.45, 1.6, 1, .55, .7] as const;

export class Punches {
  private n = -1; private t = 0; private up = 0; private fist = 0; private lean = 0; private of: FootFigure | null = null; private was: [THREE.Object3D, THREE.Quaternion][] = [];
  /** how far the arm is up, 0 to 1 */ gun = 0; private yaw = 0; private pitch = 0; private shots = 0; private jolt = 0;
  private turn(o: THREE.Object3D | undefined, axis: THREE.Vector3, a: number) { if (o && a) o.quaternion.premultiply(Q.setFromAxisAngle(axis, a)); }
  /** One picture, after the walk has set all bones. */
  pose(F: FootFigure, b: Brawl, p: { x: number; y: number; z: number; h: number }, dt: number, place: (x: number, y: number, z: number, o: THREE.Vector3) => void, arm: ArmId = 'fists', aim: { yaw: number; pitch: number } | null = null, guns: Guns | null = null) {
    const f = b.fists, bone = F.bones, m = f.move, root = F.f.root; if (this.of !== F) { this.of = F; this.was = []; for (const s of ['L', 'R']) for (const k of ['hand', 'twist', ...FINGERS]) { const o = bone[k + s]; if (o) this.was.push([o, o.quaternion.clone()]); } }
    if (f.n !== this.n) { this.n = f.n; this.t = 0; } else if (m && f.held <= 0) this.t = Math.max(f.t, Math.min(f.t + 1 / 30, this.t + dt));
    const ready = !!m || f.guard || !!b.aim, want = m || f.guard ? 1 : 0; this.up += (want - this.up) * (1 - Math.exp(-dt * (want ? 22 : 5))); this.fist += ((ready ? 1 : 0) - this.fist) * (1 - Math.exp(-dt * (ready ? 18 : 3))); this.lean += (b.shaken - this.lean) * (1 - Math.exp(-dt * 24)); const held = arm !== 'fists', club = arm === 'bat'; this.gun += ((aim ? 1 : 0) - this.gun) * (1 - Math.exp(-dt * (aim ? 18 : 7))); if (this.gun < .004) this.gun = 0; if (aim) { this.yaw = aim.yaw; this.pitch = aim.pitch; } if (guns && guns.arms.n !== this.shots) { this.shots = guns.arms.n; this.jolt = 1; } this.jolt *= Math.exp(-dt * 13);
    if (!held && !this.gun && this.up < .004 && this.fist < .004 && this.lean < .004) { if (this.up || this.fist) { this.up = this.fist = 0; for (const [o, q] of this.was) o.quaternion.copy(q); } return; }
    const t = this.t, e0 = m ? out(m, t + .04) : 0, e1 = m ? out(m, t + .018) : 0, e = m ? out(m, t) : 0, w = m ? club && m !== 'kick' ? 1.05 : TWIST[m] : 0, k = this.up;
    // The spine leads, the chest follows, the head stays with the other one.
    this.turn(bone.spine, Y, w * .34 * e0); this.turn(bone.mid, Y, w * .33 * e0); this.turn(bone.chest, Y, w * .33 * e1); this.turn(bone.neck, Y, -w * .45 * e1); this.turn(bone.head, Y, -w * .45 * e1); this.turn(bone.spine, X, .07 * k + (m && m !== 'kick' ? .1 * Math.max(0, e0) : 0)); this.turn(bone.neck, X, .06 * k); this.turn(bone.mid, X, -.2 * this.lean); this.turn(bone.neck, X, -.22 * this.lean); this.turn(bone.head, X, -.16 * this.lean); this.turn(bone.mid, Y, .16 * this.lean);
    if (this.gun) { this.turn(bone.spine, Y, -.16 * this.gun); this.turn(bone.neck, Y, .1 * this.gun); this.turn(bone.mid, X, -this.pitch * .35 * this.gun); this.turn(bone.head, X, -this.pitch * .5 * this.gun); }
    if (m === 'kick') { const knee = Math.sin(Math.min(1, t / BLOWS.kick.at) * Math.PI) * 1.5, lift = Math.max(0, e) * 1.32 + Math.max(0, Math.sin(Math.min(1, t / BLOWS.kick.at) * Math.PI)) * .5; this.turn(bone.legR, X, -Math.min(1.5, lift)); if (bone.shinR) bone.shinR.quaternion.slerp(P.identity(), Math.max(0, e)).premultiply(Q.setFromAxisAngle(X, knee * (1 - Math.max(0, e)))); this.turn(bone.mid, X, -.3 * Math.max(0, e)); }
    root.updateWorldMatrix(true, true); bone.armL.getWorldPosition(A); bone.armR.getWorldPosition(B); S.copy(A).add(B).multiplyScalar(.5); const c = Math.cos(p.h), s = Math.sin(p.h), tall = F.f.p.tall ?? 1, at = (fw: number, u: number, l: number, o: THREE.Vector3) => o.set(S.x + (c * fw - s * l) * tall, S.y + u * tall, S.z - (s * fw + c * l) * tall);
    if (m && m !== 'kick' && b.aim) place(b.aim.x, b.aim.y, b.aim.z + 1.4, T); else at(.8, .02, 0, T);
    for (const side of ['L', 'R'] as const) {
      const [rf, ru, rl] = REST[side], i = side === 'L' ? 1 : -1; at(rf + (f.guard ? .02 : 0), ru + (f.guard ? .05 : 0), rl * (f.guard ? .75 : 1), H); let wide = .5;
      if (m && m !== 'kick' && (club ? 'R' : BLOWS[m].side) === side) { if (e < 0) { L.set(-(c * .3 - s * i * .22), -.06, s * .3 + c * i * -.22).multiplyScalar(-e); H.add(L); wide = club || m === 'hook' ? 1.5 : .8; } else { H.lerp(T, e); /* a hook comes round from the side */ const arc = Math.sin(e * Math.PI) * (club ? .42 : m === 'hook' ? .34 : .06); H.x += -s * i * arc; H.z += -c * i * arc; wide = m === 'hook' ? 2.4 : .7; } }
      let kk = k; const G = this.gun; if (G) { /* the right hand before the eye, the left one under it; a load and the push of a shot move both */ const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), long = arm === 'haboob' || arm === 'samoom', two = long || arm === 'karak', load = guns && guns.arms.loading >= 0 ? Math.sin(Math.min(1, guns.arms.loading) * Math.PI) : 0, J = this.jolt * (arm === 'haboob' ? .11 : .05); if (side === 'R' || two) { const R = side === 'R', fw = (long ? R ? .24 : .46 : R ? .47 : .45) - J - load * .1, up = (long ? -.05 : .05) + J * .5 - load * (R ? .12 : .3) + (R ? 0 : -.045), lf = R ? long ? -.13 : -.07 : long ? -.02 : -.03; E.set(S.x + (cy * cp * fw - sy * lf - cy * sp * up) * tall, S.y + (sp * fw + cp * up) * tall, S.z - (sy * cp * fw + cy * lf - sy * sp * up) * tall); H.lerp(E, G); kk = Math.max(k, G); wide = long ? 1 : .7; } }
      this.arm(bone, side, H, kk, wide, c, s); const q = held && side === 'R' ? 1 : Math.max(this.fist * (m || f.guard ? 1 : .8), G * .8), hand = bone['hand' + side], tw = bone['twist' + side]; hand?.quaternion.slerp(P.identity(), kk * .9); tw?.quaternion.slerp(P.identity(), kk * .6); FINGERS.forEach((n, j) => { const o = bone[n + side]; if (o) o.quaternion.slerp(P.setFromAxisAngle(Z, -i * CURL[j]), q); });
    }
  }
  /** Shoulder and elbow reach for a point, the elbow hangs down and out. */
  private arm(bone: Record<string, THREE.Object3D>, side: 'L' | 'R', to: THREE.Vector3, k: number, wide: number, c: number, s: number) {
    const a = bone['arm' + side], f = bone['fore' + side], h = bone['hand' + side]; if (!a || !f || !h) return; const i = side === 'L' ? 1 : -1; a.getWorldPosition(A); f.getWorldPosition(B); h.getWorldPosition(C); D.copy(C).lerp(to, k); const l1 = A.distanceTo(B), l2 = B.distanceTo(C); E.copy(D).sub(A); let d = E.length() || 1; E.divideScalar(d); d = Math.max(Math.abs(l1 - l2) + .02, Math.min(d, (l1 + l2) * .985)); D.copy(A).addScaledVector(E, d);
    L.set(-s * i * wide - c * .15, -1, -c * i * wide + s * .15); L.addScaledVector(E, -L.dot(E)).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - x * x)); L.multiplyScalar(r).addScaledVector(E, x).add(A); /* the elbow; how much of it is the walk */ if (k < 1) L.lerp(B, (1 - k) * .6);
    this.aim(a, B.sub(A).normalize(), L.sub(A).normalize()); a.updateWorldMatrix(false, true); f.getWorldPosition(B); h.getWorldPosition(C); this.aim(f, C.sub(B).normalize(), E.copy(D).sub(B).normalize()); f.updateWorldMatrix(false, true);
  }
  private aim(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) { Q.setFromUnitVectors(from, to); o.parent!.getWorldQuaternion(P); W.copy(P).multiply(o.quaternion).premultiply(Q); o.quaternion.copy(P.invert().multiply(W)); }
}
