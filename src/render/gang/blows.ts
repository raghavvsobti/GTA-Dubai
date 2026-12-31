/** The body behind the newer blows: hips, trunk and the second hand. Laid over the walk by punch.ts. */
import * as THREE from 'three';
import type { Move } from '../../game/gang/fists';
type Bones = Record<string, THREE.Object3D>; type Turn = (o: THREE.Object3D | undefined, axis: 'x' | 'y' | 'z', a: number) => void;
/** Blows that need both hands. */ export const TWO: Partial<Record<Move, true>> = { shove: true, throw: true, knee: true };
/** Trunk and shoulders. e0 leads, e1 follows. */
export function fistMoves(m: Move, e0: number, e1: number, b: Bones, turn: Turn) {
  const o = Math.max(0, e0), back = Math.max(0, -e0) / .3;
  if (m === 'upper') { /* down in the knees first, then up through it */ turn(b.spine, 'x', .22 * back - .1 * o); turn(b.chest, 'x', .1 * back - .16 * Math.max(0, e1)); turn(b.spine, 'z', .16 * back); }
  else if (m === 'body') { turn(b.spine, 'x', .24 * Math.max(o, back * .5)); turn(b.mid, 'x', .16 * o); turn(b.neck, 'x', -.24 * o); }
  else if (m === 'shove') { turn(b.spine, 'x', .2 * o - .1 * back); turn(b.mid, 'x', .1 * o); turn(b.neck, 'x', -.16 * o); }
  else if (m === 'throw') { turn(b.spine, 'y', -.5 * back); turn(b.spine, 'x', .16 * o); }
  else if (m === 'finish') { turn(b.spine, 'x', -.16 * back + .2 * o); turn(b.chest, 'y', -.4 * back); turn(b.clavR, 'z', -.2 * back); }
  else if (m === 'knee') { turn(b.spine, 'x', -.14 * o); turn(b.neck, 'x', .1 * o); }
}
/** The legs of a blow that is not a kick: a knee goes up, the rear heel turns out under a heavy hand. */
export function legMove(m: Move, e: number, b: Bones, turn: Turn) {
  const o = Math.max(0, e); if (m === 'knee') { turn(b.legR, 'x', -1.35 * o); turn(b.shinR, 'x', 1.75 * o); turn(b.footR, 'x', .4 * o); }
  else if (m === 'cross' || m === 'finish' || m === 'body') { turn(b.legR, 'x', .1 * o); turn(b.footR, 'x', .3 * o); }
}
const D = new THREE.Vector3(), E = new THREE.Vector3();
/** Front of the closed fist: on the line of the fore-arm, 9 cm before the wrist. */
export function knuckles(b: Bones, side: 'L' | 'R', tall: number, o: THREE.Vector3) { const h = b['hand' + side]; b['fore' + side].updateWorldMatrix(true, true); h.getWorldPosition(o); b['fore' + side].getWorldPosition(D); return o.add(E.copy(o).sub(D).normalize().multiplyScalar(.09 * tall)); }
