/** The player on two wheels: he sits on the saddle, hands on the bar, feet on the pegs, helmet on. The clip only breathes, everything else is set here in every picture. */
import * as THREE from 'three';
import type { BikeState } from '../../core/bike';
import type { Figure } from '../cast';
import { Buf, rbox, sphere, T } from '../models/geo';
import { trimMaterial } from '../models/materials';
import { HOLD, type BikeParts, type Hold } from './model';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), Q = new THREE.Quaternion(), P = new THREE.Quaternion(), W = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), F = new THREE.Vector3(), G = new THREE.Vector3(), H = new THREE.Vector3();
const FINGERS = ['index1', 'index2', 'index3', 'rest1', 'rest2', 'rest3', 'thumb2', 'thumb3'] as const, CURL = [1.1, 1.3, .8, 1.2, 1.35, .8, .5, .6] as const, SIDES = ['L', 'R'] as const;
const point = (o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) => { Q.setFromUnitVectors(from, to); o.parent!.getWorldQuaternion(P); W.copy(P).multiply(o.quaternion).premultiply(Q); o.quaternion.copy(P.invert().multiply(W)); o.updateWorldMatrix(false, true); };
/** Two bones reach for a point, the joint between them bends to the pole. All in render space. */
export function limb(a: THREE.Object3D, b: THREE.Object3D, c: THREE.Object3D, to: THREE.Vector3, pole: THREE.Vector3) {
  a.getWorldPosition(A); b.getWorldPosition(B); c.getWorldPosition(C); const l1 = A.distanceTo(B), l2 = B.distanceTo(C); E.copy(to).sub(A); let d = E.length() || 1; E.divideScalar(d); d = Math.max(Math.abs(l1 - l2) + .02, Math.min(d, (l1 + l2) * .995)); D.copy(A).addScaledVector(E, d);
  F.copy(pole).addScaledVector(E, -pole.dot(E)).normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), r = Math.sqrt(Math.max(0, l1 * l1 - x * x)); F.multiplyScalar(r).addScaledVector(E, x).add(A);
  point(a, B.sub(A).normalize(), F.sub(A).normalize()); b.getWorldPosition(B); c.getWorldPosition(C); point(b, C.sub(B).normalize(), G.copy(D).sub(B).normalize());
}
let hat: THREE.BufferGeometry | null = null;
/** An open face would show a face behind glass; this one is closed, white with a dark visor. */
function helmet() { if (!hat) { const b = new Buf(), shell = { c: 0xe9e6dd, r: .22, m: .05 }; b.add(sphere(1, 26, 18), shell, T(0, .012, -.008, 0, 0, 0, .134, .15, .158)); b.add(rbox(.17, .085, .13, .04, 3), shell, T(0, -.085, .075)); b.add(sphere(1, 24, 14, .95, 1.72), { c: 0x101316, r: .08, m: .3 }, T(0, .01, .006, 0, 0, 0, .1325, .147, .163)); b.add(rbox(.02, .012, .2, .005), { c: 0xb23a2a, r: .3, m: .1 }, T(0, .16, -.03)); hat = b.geo({ rm: true }); } const m = new THREE.Mesh(hat, trimMaterial()); m.castShadow = true; m.frustumCulled = false; return m; }

export class Rider {
  private bone: Record<string, THREE.Object3D> = {}; private kept: [THREE.Object3D, THREE.Quaternion][] = []; private hip = new THREE.Vector3(); private hipY: number; private tall: number;
  constructor(readonly f: Figure) {
    const b = f.p.body; f.root.traverse(o => { if (o.name.endsWith('_' + b)) this.bone[o.name.slice(0, -2)] = o; }); this.tall = f.p.tall ?? 1; this.hip.copy(this.bone.hips.position); this.hipY = this.hip.y; f.setPose('stand', false); f.grounded = false; f.free = false; f.mover = () => {};
    for (const n in this.bone) this.kept.push([this.bone[n], this.bone[n].quaternion.clone()]); const m = helmet(); m.position.set(0, .085, .022); this.bone.head.add(m); f.helmet = true;
  }
  private turn(n: string, axis: THREE.Vector3, a: number) { this.bone[n]?.quaternion.premultiply(Q.setFromAxisAngle(axis, a)); }
  /** root = the bike itself: the rider leans and rises with it. */
  pose(root: THREE.Object3D, id: BikeParts['id'], s: BikeState, steer: number, dt: number, v: number) {
    const f = this.f, h: Hold = HOLD[id], r = f.root, b = this.bone, pedal = id === 'bike_pedal'; if (r.parent !== root) root.add(r); r.visible = true; f.update(dt, true); for (const [o, q] of this.kept) o.quaternion.copy(q);
    // The rider hangs a little to the inside of the bend, and tucks in with speed.
    const k = h.crouch + (pedal ? 0 : Math.min(.12, v * .003)) - s.nose * .25, hang = s.lean * .07; r.rotation.set(0, Math.PI / 2, 0); r.position.set(h.seat[0] - .02, h.seat[1] + .075 - this.hipY * this.tall, -hang); b.hips.position.copy(this.hip);
    this.turn('hips', X, k * .42); this.turn('spine', X, k * .2); this.turn('mid', X, k * .2); this.turn('chest', X, k * .18 + .04); this.turn('neck', X, -k * .42); this.turn('head', X, -k * .4 - .04); this.turn('spine', Z, -s.lean * .12); this.turn('neck', Z, s.lean * .22); this.turn('head', Z, s.lean * .3); this.turn('head', Y, steer * .5 + s.lean * .25);
    root.updateWorldMatrix(true, true); const at = (x: number, y: number, z: number, o: THREE.Vector3) => o.set(x, y, z).applyMatrix4(root.matrixWorld), dir = (x: number, y: number, z: number, o: THREE.Vector3) => o.set(x, y, z).transformDirection(root.matrixWorld);
    for (const side of SIDES) {
      const i = side === 'L' ? -1 : 1, foot = b['foot' + side]; let px = h.peg[0], py = h.peg[1], pz = h.peg[2] * i, tilt = pedal ? .12 : id === 'bike_sport' ? .42 : .08;
      if (pedal) { const a = -s.crank + (i > 0 ? 0 : Math.PI); px = .02 + Math.cos(a) * .165; py = .29 + Math.sin(a) * .165; }
      if (side === 'L' && s.foot > .02) { /* he stands: the left foot is on the ground */ const u = s.foot * s.foot * (3 - 2 * s.foot); px += (h.seat[0] + .12 - px) * u; py += (-.0 - py) * u; pz += (-.33 - pz) * u; tilt *= 1 - u; }
      at(px - .07, py + .1 + Math.sin(tilt) * .06, pz, H); dir(1, .35, i * (id === 'bike_scooter' ? .12 : .3), G); limb(b['leg' + side], b['shin' + side], foot, H, G); r.getWorldQuaternion(W).multiply(Q.setFromAxisAngle(X, tilt)); foot.quaternion.copy(foot.parent!.getWorldQuaternion(P).invert().multiply(W)); foot.updateWorldMatrix(false, true);
      // The hands turn with the bar.
      const c = Math.cos(steer), n = Math.sin(steer), bx = h.bar[0] - .02, bz = h.bar[2] * i, gx = bx + n * bz, gz = bz * c; at(gx - .055, h.bar[1] + .045, gz, H); dir(-.35, -.75, i * (id === 'bike_sport' ? .75 : .45), G); limb(b['arm' + side], b['fore' + side], b['hand' + side], H, G); FINGERS.forEach((q, j) => { const o = b[q + side]; if (o) o.quaternion.slerp(P.setFromAxisAngle(Z, i * CURL[j]), 1); });
    }
  }
  hide() { this.f.root.visible = false; }
  dispose() { this.f.dispose(); }
}
