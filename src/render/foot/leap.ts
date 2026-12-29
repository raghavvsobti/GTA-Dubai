/** How a jump and a climb look: how deep the knees go, how far the feet come up, where the arms swing. Only numbers of the moment, so it is the same at any frame rate. */
import type { Over } from '../../core/jump';
import { JUMP } from '../../core/jump';
import { soft } from './gait';

export interface Leaper { air: boolean; lift: number; ready: number; /** up, m/s */ speed: number; t: number; /** seconds since the feet came down, and how hard */ down: number; hard: number; over: Over | null }
export interface Shape { /** metres the hips go down over feet that stand */ squat: number; /** metres the feet come up under the body */ tuck: number; /** metres the body stays lower than the feet would ask for: it folds over the thing */ drop: number; /** swing of the arms, radians, ahead is above 0, and the bend of the elbows */ arms: number; bend: number; /** trunk ahead, radians */ lean: number; /** 0 to 1: a hand on the thing */ hand: number; /** 0 to 1: one leg far ahead, one behind, the long step of somebody who runs */ split: number }
export const REST: Shape = { squat: 0, tuck: 0, drop: 0, arms: 0, bend: 0, lean: 0, hand: 0, split: 0 };
/** v = speed over the ground, m/s. A runner uses the legs of the run and jumps flatter. */
export function shape(l: Leaper | undefined, v: number, out: Shape): Shape {
  Object.assign(out, REST); if (!l) return out; const still = 1 - Math.min(1, v / 3);
  if (l.over) { const u = Math.min(1, l.t / l.over.time), on = soft(u / .3) * soft((1 - u) / .3), high = l.over.top - l.over.z0; out.drop = on * Math.min(.5, high * .62); out.tuck = on * .1; out.lean = on * .42; out.arms = on * .75; out.bend = on * .5; out.hand = soft((u - .1) / .16) * soft((.72 - u) / .14); return out; }
  if (l.air) { const u = Math.min(1, l.t / JUMP.time), top = Math.sin(Math.PI * u); /* the knees come up, then the legs reach for the ground */ out.tuck = (.05 + .15 * still) * top ** 1.5; out.split = (1 - still) * top ** .8; const high = .45 + .3 * still, back = .45 + .1 * still; out.arms = -back + (back + high) * soft(u / .48) - .55 * high * soft((u - .55) / .45); out.bend = (.55 + .75 * still) * soft(u / .3) * (1 - .4 * u); out.lean = .1 - .04 * soft(u / .3) - .06 * soft((u - .6) / .4); /* the knees of the crouch open again */ out.squat = (.16 + .05 * still) * (1 - soft(l.t / .11)); return out; }
  if (l.ready > 0) { out.squat = (.16 + .05 * still) * soft(l.ready); out.arms = -(.45 + .1 * still) * soft(l.ready); out.lean = .1 * soft(l.ready); return out; }
  if (l.down < .5) { const k = soft(l.down / .07) * (1 - soft((l.down - .07) / (.33 + .09 * still))), hard = Math.min(1.75, l.hard / 3.3); out.squat = (.085 + .095 * still) * k * hard; out.lean = .12 * k * hard; const back = 1 - soft(l.down / .3); out.arms = .45 * (.45 + .3 * still) * back * (l.hard > 2 ? 1 : 0); out.bend = (.33 + .45 * still) * back * (l.hard > 2 ? 1 : 0); }
  return out;
}
