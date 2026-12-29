/** How each thing lies in the hands: where the palms go on it, where its end meets the shoulder, how it is carried and how it is loaded. Numbers in metres in the space of the thing: x ahead, y up, z to its right, 0 = the middle of the right fist. */
import * as THREE from 'three';
import files from '../castFiles.json';
import type { ArmId } from '../../game/gang/arms';

type V3 = readonly [number, number, number];
export interface Hold {
  /** place under the right palm, and how far its fingers point down along the grip, radians */ grip: V3; slope: number;
  /** the left hand: place under the palm, where its fingers and its palm look. None = the hand is free */ fore?: { at: V3; fingers: V3; palm: V3; curl: number };
  /** end of the stock, that lies in the shoulder. None = held ahead of the eyes */ butt?: readonly [number, number];
  /** height of the line over the sights, end of the barrel */ sight: number; end: number;
  /** push of one shot: metres back, radians up */ back: number; rise: number;
  /** where a new load goes in */ load: V3; /** the load that the left hand brings is part of the picture */ mag?: V3; /** place of the wood that slides back after each shot */ pump?: number;
}
/** Off the trigger the first finger lies along the frame. */
export const HOLDS: Partial<Record<ArmId, Hold>> = {
  karak: { grip: [-.020, -.030, 0], slope: .16, fore: { at: [-.006, -.040, -.012], fingers: [.80, -.42, .30], palm: [.10, .10, 1], curl: 1.02 }, sight: .078, end: .165, back: .030, rise: .13, load: [-.034, -.105, 0], mag: [-.030, -.062, 0] },
  samoom: { grip: [-.018, -.036, 0], slope: .20, fore: { at: [.205, .006, -.006], fingers: [.50, .30, .80], palm: [.05, .92, .34], curl: .62 }, butt: [-.262, .030], sight: .104, end: .378, back: .016, rise: .030, load: [.082, -.130, 0], mag: [.082, -.060, 0] },
  haboob: { grip: [-.050, -.012, 0], slope: .52, fore: { at: [.258, -.004, -.006], fingers: [.45, .30, .84], palm: [.05, .92, .34], curl: .66 }, butt: [-.318, -.034], sight: .078, end: .650, back: .055, rise: .105, load: [.045, -.006, 0], pump: .262 },
};
const HAND = files.hand as Record<'a' | 'b', number[][]>;
/** Turn of a hand at rest that takes x = along the fingers, y = out of the palm. */
export function restHand(b: 'a' | 'b', side: 'L' | 'R', out = new THREE.Quaternion()) { const [x, y] = HAND[b], s = side === 'L' ? 1 : -1, f = new THREE.Vector3(-s * y[0], -y[1], -y[2]), p = new THREE.Vector3(x[0], s * x[1], s * x[2]).multiplyScalar(-s); return basis(f, p, out); }
const M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
/** x = first, y = second as far as it stands across it. */
export function basis(x: THREE.Vector3, y: THREE.Vector3, out: THREE.Quaternion) { A.copy(x).normalize(); C.crossVectors(A, y).normalize(); B.crossVectors(C, A); return out.setFromRotationMatrix(M.makeBasis(A, B, C)); }
