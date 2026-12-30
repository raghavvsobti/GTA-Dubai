/** The body of the player while he takes a car, laid over his steps: hands at the handle, the collar and the wheel, hips onto the seat, feet over the sill. Where they go is a rule, see game/gang/theft.ts. Everything is worked out from where the bones are, never from a number of one model. */
import * as THREE from 'three';
import type { Grasp, Posture, Theft } from '../../game/gang/theft';
import type { FootFigure } from '../foot/figure';
import { PALM, PALM_L, Punches } from './punch';

const Q = new THREE.Quaternion(), P = new THREE.Quaternion(), W = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), L = new THREE.Vector3(), T = new THREE.Vector3(), FI = new THREE.Vector3(), PA = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
type Bones = Record<string, THREE.Object3D>; type Place = (x: number, y: number, z: number, o: THREE.Vector3) => void;
const HANDS = ['hand', 'twist', 'index1', 'index2', 'index3', 'rest1', 'rest2', 'rest3', 'thumb2', 'thumb3'] as const, angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
/** Turns a bone in the world so that `from` points along `to`. */
function aim(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) { Q.setFromUnitVectors(from, to); o.parent!.getWorldQuaternion(P); W.copy(P).multiply(o.quaternion).premultiply(Q); o.quaternion.copy(P.invert().multiply(W)); }
/** A leg to a place of its ankle. The knee looks where `ahead` looks. yaw = heading of the foot, or null to leave it. */
export function leg(bone: Bones, side: 'L' | 'R', to: THREE.Vector3, ahead: THREE.Vector3, yaw: number | null, k = 1) {
  const a = bone['leg' + side], f = bone['shin' + side], h = bone['foot' + side]; if (!a || !f || !h) return; a.updateWorldMatrix(true, true); a.getWorldPosition(A); f.getWorldPosition(B); h.getWorldPosition(C); D.copy(C).lerp(to, k); const l1 = A.distanceTo(B), l2 = B.distanceTo(C); E.copy(D).sub(A); let d = E.length() || 1; E.divideScalar(d); d = clamp(d, Math.abs(l1 - l2) + .02, (l1 + l2) * .998); D.copy(A).addScaledVector(E, d);
  L.copy(ahead); L.y += .15; L.addScaledVector(E, -L.dot(E)).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - x * x)); L.multiplyScalar(r).addScaledVector(E, x).add(A); aim(a, B.sub(A).normalize(), L.sub(A).normalize()); a.updateWorldMatrix(false, true); f.getWorldPosition(B); h.getWorldPosition(C); aim(f, C.sub(B).normalize(), E.copy(D).sub(B).normalize()); f.updateWorldMatrix(false, true);
  if (yaw !== null) { Q.setFromAxisAngle(Y, yaw + Math.PI / 2); f.getWorldQuaternion(P).invert(); h.quaternion.slerp(P.multiply(Q), k); }
}
export class StealPose {
  private of: FootFigure | null = null; private was: [THREE.Object3D, THREE.Quaternion][] = []; private k = 0; private last: Posture | null = null; private feet = { L: new THREE.Vector3(), R: new THREE.Vector3() };
  constructor(private hands: Punches) {}
  apply(F: FootFigure, t: Theft | null, p: { x: number; y: number; z: number; h: number }, dt: number, place: Place) {
    const bone = F.bones as Bones, H = this.hands, turn = (n: string, axis: THREE.Vector3, a: number) => { if (bone[n] && a) bone[n].quaternion.premultiply(Q.setFromAxisAngle(axis, a)); }; if (this.of !== F) { this.of = F; this.was = []; for (const s of ['L', 'R']) for (const n of HANDS) if (bone[n + s]) this.was.push([bone[n + s], bone[n + s].quaternion.clone()]); }
    if (t) this.last = t.me; this.k += ((t ? 1 : 0) - this.k) * (1 - Math.exp(-dt * (t ? 30 : 9))); const M = this.last; if (!M) return; if (!t && this.k < .02) { this.last = null; this.k = 0; for (const [o, q] of this.was) o.quaternion.copy(q); return; } const K = this.k, root = F.f.root, tall = F.f.p.tall ?? 1; F.busy = F.firm = !!t; H.ready(F);
    root.updateWorldMatrix(true, true); for (const S of ['L', 'R'] as const) bone['foot' + S].getWorldPosition(this.feet[S]); const hips = bone.hips, inn = M.in * K, low = M.low * K; let yaw = p.h;
    if (M.kick) H.kick(bone, .25 * M.kick, M.kick);
    if (M.hips && inn) { place(M.hips[0], M.hips[1], M.hips[2], T); hips.getWorldPosition(A); A.lerp(T, inn); hips.position.copy(hips.parent!.worldToLocal(A)); const d = angle(M.heading - p.h) * inn; yaw = p.h + d; hips.quaternion.premultiply(Q.setFromAxisAngle(Y, d)); } else if (low) hips.position.y -= low / tall;
    const l = M.lean * K, tw = M.twist * K, ti = M.tilt * K; for (const [n, a] of [['spine', .36], ['mid', .34], ['chest', .3]] as const) { turn(n, X, l * a); turn(n, Y, tw * a); turn(n, Z, -ti * a); } turn('neck', X, -l * .3); turn('head', X, -l * .22); turn('neck', Y, -tw * .35); turn('head', Y, -tw * .35); if (M.kick) turn('mid', X, -.1);
    hips.updateWorldMatrix(true, true);
    /* the feet keep their place under a body that sinks; in the car they go to where the pedals are */ const cy = Math.cos(yaw), sy = Math.sin(yaw); if (!M.kick && (low || inn)) for (const S of ['L', 'R'] as const) { const to = S === 'L' ? M.footL : M.footR, u = M.leg * K; T.copy(this.feet[S]); if (to && u) { place(to[0], to[1], to[2], C); T.lerp(C, u); } leg(bone, S, T, FI.set(cy, 0, -sy), to && u > .5 ? yaw : null); }
    if (M.look && !M.in) { /* the eyes stay with him */ place(M.look[0], M.look[1], M.look[2], T); bone.head.getWorldPosition(A); T.sub(A); const a = clamp(angle(Math.atan2(-T.z, T.x) - p.h - tw * .3), -.7, .7), b = clamp(Math.atan2(-T.y, Math.hypot(T.x, T.z)) - l * .5, -.35, .5); turn('neck', Y, a * .35 * K); turn('head', Y, a * .45 * K); turn('neck', X, b * .35 * K); turn('head', X, b * .4 * K); }
    for (const S of ['L', 'R'] as const) { this.hold(bone, S, M[S], K, tall, cy, sy, place); if (t && M[S].k > .97) { this.hands.palm(F, S, A); place(M[S].to[0], M[S].to[1], M[S].to[2], B); A.sub(B); if (A.lengthSq() > 1e-5) t.meets(S, A.x, -A.z, A.y); } }
  }
  /** The palm goes to the thing, the fingers close round it. */
  private hold(bone: Bones, S: 'L' | 'R', g: Grasp, K: number, tall: number, c: number, s: number, place: Place) {
    const k = g.k * K; if (k < .004) return; const H = this.hands, off = S === 'L' ? PALM_L : PALM; place(0, 0, 0, A); place(g.fingers[0], g.fingers[1], g.fingers[2], FI); FI.sub(A).normalize(); place(g.palm[0], g.palm[1], g.palm[2], PA); PA.sub(A); PA.addScaledVector(FI, -PA.dot(FI)).normalize(); place(g.to[0], g.to[1], g.to[2], T); T.addScaledVector(FI, -off[0] * tall).addScaledVector(PA, -off[1] * tall); H.arm(bone, S, T, k, .55, c, s); H.wrist(bone, S, FI, PA, k); H.close(bone, S, k, null, g.curl);
  }
  /** Where the middle of a palm is now. */
  palm(F: FootFigure, S: 'L' | 'R', o: THREE.Vector3) { return this.hands.palm(F, S, o); }
}
