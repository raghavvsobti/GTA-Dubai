/** What a blow does to a body: which way the head goes, how the trunk folds, who stumbles, and how somebody gets up again. Figures are the 13 points of core/ragdoll.ts: metres ahead, to the left, above the ground. No renderer, no chance. */
import { HAND_L, HAND_R, HEAD, HIP_L, HIP_R, Ragdoll, SH_L, SH_R, STAND } from '../../core/ragdoll';
import type { Move } from './fists';
type Pose = typeof STAND; type P = readonly [number, number, number];

/** back = straight on the face, left and right = the head is thrown there (his own left), up = under the chin, fold = in the belly, shove = on both shoulders, rear = from behind */
export type Hurt = 'back' | 'left' | 'right' | 'up' | 'fold' | 'shove' | 'rear';
const step: P[] = [[.10, .12, .5], [.14, .13, .09], [-.16, -.13, .5], [-.38, -.16, .09]], wide: P[] = [[.12, .2, .5], [.1, .27, .09], [-.05, -.18, .5], [-.12, -.29, .09]], bent: P[] = [[.2, .13, .47], [.06, .14, .09], [.1, -.14, .47], [-.14, -.16, .09]];
export const REACT: Record<Hurt, Pose> = {
  back: [[-.02, .1, .88], [-.06, -.1, .88], [-.12, .2, 1.37], [-.18, -.18, 1.36], [-.27, .02, 1.5], [-.02, .34, 1.14], [.18, .25, 1.28], [-.1, -.34, 1.12], [.08, -.30, 1.32], ...step],
  left: [[0, .12, .88], [-.04, -.08, .88], [-.1, .28, 1.3], [.02, -.08, 1.42], [-.04, .27, 1.52], [-.12, .42, 1.07], [.08, .38, 1.26], [.14, -.22, 1.19], [.26, -.04, 1.38], ...wide],
  right: [[-.04, .08, .88], [0, -.12, .88], [.02, .08, 1.42], [-.1, -.28, 1.3], [-.04, -.27, 1.52], [.14, .22, 1.19], [.26, .04, 1.38], [-.12, -.42, 1.07], [.08, -.38, 1.26], [.12, .13, .5], [.14, .17, .09], [-.1, -.25, .5], [-.16, -.36, .09]],
  up: [[.02, .1, .93], [0, -.1, .93], [-.12, .2, 1.43], [-.14, -.19, 1.42], [-.27, 0, 1.55], [-.02, .42, 1.27], [.16, .48, 1.07], [-.06, -.42, 1.26], [.12, -.46, 1.05], ...step],
  fold: [[-.16, .1, .84], [-.16, -.1, .84], [.2, .18, 1.18], [.2, -.18, 1.18], [.36, 0, 1.24], [.16, .3, .93], [.12, .07, .97], [.16, -.3, .93], [.12, -.08, .99], ...bent],
  shove: [[-.06, .1, .88], [-.06, -.1, .88], [-.2, .2, 1.35], [-.2, -.2, 1.35], [-.18, 0, 1.53], [.02, .38, 1.22], [.24, .46, 1.32], [.02, -.38, 1.24], [.22, -.48, 1.36], ...step],
  rear: [[.04, .1, .89], [.04, -.1, .89], [.24, .19, 1.35], [.24, -.19, 1.35], [.28, 0, 1.53], [.3, .32, 1.1], [.52, .28, 1.2], [.32, -.32, 1.12], [.54, -.26, 1.24], [.3, .12, .52], [.34, .13, .1], [-.1, -.12, .5], [-.32, -.13, .11]],
};
/** Which way a blow throws who is hit. facing = cosine between where he looks and where it comes from. */
export const hurtBy = (m: Move, facing = 1): Hurt => facing < -.35 ? 'rear' : m === 'hook' ? 'right' : m === 'finish' ? 'left' : m === 'upper' ? 'up' : m === 'body' || m === 'knee' || m === 'kick' ? 'fold' : m === 'shove' || m === 'throw' ? 'shove' : 'back';
/** Between standing and a full reaction: a light blow only turns the head. */
export function reaction(h: Hurt, force: number, out: [number, number, number][]): Pose { const R = REACT[h], k = Math.max(0, Math.min(1, force)); for (let i = 0; i < R.length; i++) { const q = out[i] ??= [0, 0, 0], u = i === HEAD ? Math.min(1, k * 1.3 + .1) : k; for (let a = 0; a < 3; a++) q[a] = STAND[i][a] + (R[i][a] - STAND[i][a]) * u; } return out; }

/** On hands and knees. */ export const FOURS: Pose = [[-.22, .1, .46], [-.22, -.1, .46], [.26, .19, .61], [.26, -.19, .61], [.42, 0, .67], [.3, .24, .33], [.36, .24, .08], [.3, -.24, .33], [.36, -.24, .08], [-.16, .13, .1], [-.55, .13, .1], [-.16, -.13, .1], [-.55, -.13, .1]];
/** One foot under him, a hand on the knee. */ export const KNEEL: Pose = [[0, .1, .5], [0, -.1, .5], [.16, .19, .98], [.12, -.19, 1], [.22, 0, 1.16], [.24, .28, .72], [.36, .15, .52], [.02, -.27, .72], [.1, -.26, .45], [.38, .12, .5], [.36, .12, .09], [-.06, -.13, .1], [-.46, -.13, .1]];
/** Sits, one hand behind him on the ground. */ export const PROP: Pose = [[-.05, .1, .12], [-.05, -.1, .12], [-.2, .19, .61], [-.24, -.18, .59], [-.18, .02, .78], [.0, .28, .42], [.18, .2, .3], [-.38, -.28, .35], [-.46, -.3, .09], [.3, .14, .4], [.56, .14, .09], [.36, -.12, .3], [.72, -.14, .09]];
/** Shakes a fist at who has done this. */ export const FIST: Pose = STAND.map((p, i) => i === 7 ? [.13, -.3, 1.26] as const : i === HAND_R ? [.24, -.25, 1.5] as const : i === 5 ? [.02, .27, 1.16] as const : i === HAND_L ? [.18, .22, .97] as const : p);
/** Seconds to get up, and which figure at which part of it: over the hands and knees when he lies on his face, over the seat when on his back. */
export const RISE = 1.75;
export function rising(front: boolean, u: number): Pose { return u < (front ? .34 : .36) ? front ? FOURS : PROP : u < .72 ? KNEEL : STAND; }
/** Does he lie on his face? */
export function onFront(d: Ragdoll): boolean { const p = d.p, a = (i: number, j: number, k: number) => p[i * 3 + k] - p[j * 3 + k], lx = a(SH_L, SH_R, 0) + a(HIP_L, HIP_R, 0), ly = a(SH_L, SH_R, 1) + a(HIP_L, HIP_R, 1), ux = a(SH_L, HIP_L, 0) + a(SH_R, HIP_R, 0), uy = a(SH_L, HIP_L, 1) + a(SH_R, HIP_R, 1); /* ahead = left x up, its height */ return lx * uy - ly * ux < 0; }

/** Where a blow meets the body: a point on the skin on the side it comes from. d = the points of the body or null for somebody who stands; dx, dy = way from the one who strikes, length 1. */
export function skin(m: Move, d: ArrayLike<number> | null | undefined, q: { x: number; y: number; z: number }, dx: number, dy: number, o: { x: number; y: number; z: number }) {
  const at = (i: number, a: number) => d ? d[i * 3 + a] : a === 0 ? q.x : a === 1 ? q.y : q.z + STAND[i][2], low = m === 'body' || m === 'knee' || m === 'kick', both = m === 'shove' || m === 'throw';
  if (low || both) { const k = m === 'kick' ? .45 : m === 'knee' ? .35 : m === 'body' ? .5 : .85, r = both ? .10 : .12; for (const [n, a] of [['x', 0], ['y', 1], ['z', 2]] as const) o[n] = (at(HIP_L, a) + at(HIP_R, a)) / 2 * (1 - k) + (at(SH_L, a) + at(SH_R, a)) / 2 * k; o.x -= dx * r; o.y -= dy * r; return o; }
  o.x = at(HEAD, 0); o.y = at(HEAD, 1); o.z = at(HEAD, 2); if (m === 'hook' || m === 'finish') { const s = m === 'hook' ? 1 : -1; o.x -= dx * .05 + dy * s * .075; o.y -= dy * .05 - dx * s * .075; o.z -= .02; } else if (m === 'upper') { o.x -= dx * .07; o.y -= dy * .07; o.z -= .09; } else { o.x -= dx * .1; o.y -= dy * .1; o.z -= .01; } return o;
}
