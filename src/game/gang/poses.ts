/** Figures of a fight as the 13 points of core/ragdoll.ts: metres ahead, to the left, above the ground. Lengths of arms and legs are those of STAND, so nobody stretches. */
import { STAND } from '../../core/ragdoll';
type Pose = typeof STAND; type P = readonly [number, number, number];
// 0 hip L, 1 hip R, 2 shoulder L, 3 shoulder R, 4 head, 5 elbow L, 6 hand L, 7 elbow R, 8 hand R, 9 knee L, 10 foot L, 11 knee R, 12 foot R
const legs: P[] = [[.13, .13, .5], [.24, .13, .09], [-.03, -.14, .49], [-.2, -.17, .09]];
/** Left foot ahead, fists before the chin. */
export const GUARD: Pose = [[.03, .1, .88], [-.03, -.1, .88], [.1, .17, 1.37], [.02, -.18, 1.37], [.12, 0, 1.55], [.2, .22, 1.13], [.34, .1, 1.36], [.12, -.23, 1.12], [.27, -.08, 1.33], ...legs];
/** The right fist out, hip and shoulder behind it. */
export const STRIKE: Pose = [[-.02, .1, .88], [.05, -.09, .88], [-.01, .2, 1.35], [.17, -.15, 1.36], [.14, .02, 1.54], [.1, .25, 1.1], [.25, .12, 1.32], [.44, -.12, 1.38], [.7, -.05, 1.42], ...legs];
/** Drawn back before it: the arc starts behind the shoulder. */
export const WIND: Pose = [[.05, .09, .87], [-.05, -.1, .87], [.13, .13, 1.35], [-.04, -.2, 1.35], [.07, 0, 1.53], [.22, .2, 1.11], [.35, .08, 1.35], [-.13, -.33, 1.13], [.1, -.27, 1.24], ...legs];
/** Hit: the head goes back first, the chest follows, one foot behind catches the weight. */
export const FLINCH: Pose = [[-.04, .1, .88], [-.04, -.1, .88], [-.17, .19, 1.36], [-.17, -.19, 1.36], [-.27, .03, 1.5], [-.06, .33, 1.13], [.14, .27, 1.27], [-.04, -.33, 1.14], [.17, -.24, 1.3], [.08, .11, .5], [.1, .12, .09], [-.16, -.13, .5], [-.38, -.15, .09]];
/** Both arms ahead, at the height of the eyes. */
export const AIM: Pose = [[-.02, .1, .9], [.02, -.1, .9], [.03, .17, 1.4], [.03, -.17, 1.4], [.07, 0, 1.58], [.27, .13, 1.31], [.53, .04, 1.41], [.28, -.14, 1.34], [.54, -.02, 1.44], [.1, .13, .5], [.08, .15, .09], [-.03, -.12, .5], [-.14, -.14, .09]];
/** Something in the right hand, held low beside the leg. */
export const LOW: Pose = STAND.map((p, i) => i === 7 ? [-.05, -.26, 1.15] as const : i === 8 ? [.1, -.27, .94] as const : i === 6 ? [.05, .27, .89] as const : p);
/** Hands up. */
export const UP: Pose = STAND.map((p, i) => i === 5 ? [.06, .4, 1.55] as const : i === 7 ? [.06, -.4, 1.55] as const : i === 6 ? [.12, .36, 1.82] as const : i === 8 ? [.12, -.36, 1.82] as const : p);
