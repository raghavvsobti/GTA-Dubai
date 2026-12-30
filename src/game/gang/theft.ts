/** Taking a car, one movement from the hand on the handle to the shut door: when what happens, where the hands, the hips and the feet of the player are, and what the driver does. Both bodies follow the same points, so hands stay where they hold. No renderer, no chance: a number decides who the driver is. */
import { cabOf, doorPoints, onMap, swung, type Cab, type DoorPoints, type Point } from '../../core/doorParts';
import { ELB_L, ELB_R, FOOT_L, FOOT_R, HAND_L, HAND_R, HEAD, HIP_L, HIP_R, Ragdoll, SH_L, SH_R, STAND, type Ground } from '../../core/ragdoll';
import { MODELS } from '../../core/models';
import { part } from './rand';

export type Stage = 'reach' | 'try' | 'smash' | 'open' | 'climb' | 'grab' | 'blow' | 'kick' | 'pull' | 'fling' | 'step' | 'sit' | 'shut' | 'over';
/** What the driver does when the door opens. */ export type Way = 'pulled' | 'yields' | 'fights' | 'none';
/** Seconds of each part. Every part ends by itself, so the whole always ends. */
export const TIMES: Record<Exclude<Stage, 'over'>, number> = { reach: .34, try: .42, smash: .56, open: .42, climb: 1.15, grab: .24, blow: .52, kick: .5, pull: .58, fling: .3, step: .6, sit: .26, shut: .36 };
/** Until here the player may still turn away. */ const FREE: readonly Stage[] = ['reach', 'try', 'smash', 'open'];
/** A held button takes the time by this much faster. */ export const HASTE = 1.9;
export type TheftEvent = 'latch' | 'locked' | 'glass' | 'alarm' | 'creak' | 'gasp' | 'cloth' | 'grunt' | 'hit' | 'kick' | 'thrown' | 'sill' | 'sit' | 'shut' | 'passenger' | 'yields';
/** A hand that holds something. to = middle of the palm on the map, k = how far it is there, curl = 0 open to 1 a fist. */
export interface Grasp { to: [number, number, number]; fingers: [number, number, number]; palm: [number, number, number]; k: number; curl: number }
/** The body of the player on top of his steps. hips = null: they stay over the feet. Radians and metres. */
export interface Posture { L: Grasp; R: Grasp; /** ahead */ lean: number; /** to the left */ tilt: number; twist: number; /** metres down */ low: number; hips: [number, number, number] | null; /** 0 = as he stands, 1 = where `hips` says */ in: number; heading: number; footL: [number, number, number] | null; footR: [number, number, number] | null; leg: number; /** a front kick, 0 to 1 out */ kick: number; look: [number, number, number] | null }
export interface Car { x: number; y: number; z: number; h: number; model: number }
type P = readonly [number, number, number]; type Pose = typeof STAND;

const soft = (u: number) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }, mix = (a: number, b: number, u: number) => a + (b - a) * u, part01 = (u: number, a: number, b: number) => soft((u - a) / (b - a)), bump = (u: number, a: number, b: number) => u <= a || u >= b ? 0 : Math.sin((u - a) / (b - a) * Math.PI);
const three = (a: P, b: P, u: number): [number, number, number] => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
/** On a curve from a to c that is drawn towards b. */ const curve = (a: P, b: P, c: P, u: number): [number, number, number] => three(three(a, b, u), three(b, c, u), u);
const legs: P[] = [[.41, .12, .07], [.67, .12, -.24], [.41, -.12, .07], [.67, -.12, -.24]];
/** At the wheel. The hips are at 0. */ export const WHEEL: Pose = [[0, .1, 0], [0, -.1, 0], [-.13, .19, .49], [-.13, -.19, .49], [-.11, 0, .66], [.05, .26, .29], [.29, .17, .40], [.05, -.26, .29], [.29, -.17, .40], ...legs];
/** Both hands up beside the head. */ export const HANDS: Pose = [[0, .1, 0], [0, -.1, 0], [-.13, .19, .49], [-.13, -.19, .49], [-.1, 0, .66], [.09, .30, .55], [.12, .25, .81], [.09, -.30, .55], [.12, -.25, .81], ...legs];
/** Leans away from an open door on his left; mirrored for the other one. The arm on that side is before the face. */ const AWAY: Pose = [[0, .08, 0], [0, -.12, 0], [-.08, .02, .48], [-.08, -.34, .42], [-.03, -.24, .60], [.14, .20, .42], [.2, .05, .63], [.12, -.44, .24], [.35, -.32, .33], ...legs];
/** Strikes out of the door with the hand that is nearer. */ const STRIKE: Pose = [[0, .1, 0], [0, -.1, 0], [-.02, .24, .47], [-.12, -.12, .5], [-.02, .08, .66], [.0, .5, .56], [.02, .76, .62], [.1, -.22, .28], [.3, -.1, .42], ...legs];
/** Pushes with a stretched arm at who comes in over the other seat. */ const WARD: Pose = [[0, .1, 0], [0, -.1, 0], [-.05, .23, .48], [-.12, -.14, .49], [-.1, .05, .66], [.05, .47, .42], [.14, .70, .47], [.08, -.23, .29], [.31, -.12, .40], ...legs];
/** On a saddle. */ const RIDE: Pose = [[0, .1, 0], [0, -.1, 0], [.16, .19, .48], [.16, -.19, .48], [.22, 0, .65], [.36, .28, .31], [.55, .26, .12], [.36, -.28, .31], [.55, -.26, .12], [.32, .2, -.17], [.06, .19, -.49], [.32, -.2, -.17], [.06, -.19, -.49]];
/** Half up, out of a seat: feet on the ground, hands up. The hips are at 0. */ const CROUCH: Pose = [[0, .1, 0], [0, -.1, 0], [.2, .19, .46], [.2, -.19, .46], [.28, 0, .62], [.36, .32, .52], [.42, .30, .79], [.36, -.32, .52], [.42, -.30, .79], [.36, .12, -.18], [.18, .12, -.55], [.36, -.12, -.18], [.18, -.12, -.55]];
const RAISED: Pose = STAND.map((p, i) => i === ELB_L ? [.08, .42, 1.55] as const : i === ELB_R ? [.08, -.42, 1.55] as const : i === HAND_L ? [.14, .38, 1.82] as const : i === HAND_R ? [.14, -.38, 1.82] as const : p);
const RUNG = [1, 0, 3, 2, 4, 7, 8, 5, 6, 11, 12, 9, 10] as const, mirror = (p: Pose): Pose => RUNG.map(i => [p[i][0], -p[i][1], p[i][2]] as const);
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Theft {
  stage: Stage = 'reach'; /** seconds in this part */ t = 0; /** seconds since the hand went out */ all = 0; /** 0 to 1, how far the door is open */ door = 0; readonly events: TheftEvent[] = []; readonly way: Way; readonly cab: Cab; readonly parts: DoorPoints; /** where the player should stand and look, on the map */ readonly spot = { x: 0, y: 0, h: 0 };
  /** somebody sits beside the driver */ readonly guest: boolean; /** the car is locked: only a parked one */ readonly locked: boolean; /** seconds are shorter while the button is held */ haste = false; /** the driver is out of the hands */ free = false; readonly me: Posture; private n = 0; private w: number; private seat: Point; /** how much of a change comes in this step */ private ease = .3; private s: 1 | -1; private wide: number; private high: number; private near: [number, number, number, number]; /** the point of his arm that is held */ private arm: number; private feet: [P, P] | null = null; private told = 0;
  /** side = 1: from the left. room = 0 to 1, how far the door can open before a wall. seed = who sits there. */
  constructor(readonly car: Car, side: 1 | -1, driver: boolean, readonly doll: Ragdoll | null, private ground: Ground, seed = 1, room = 1, way?: Way) {
    const m = MODELS[car.model]; this.cab = cabOf(car.model); this.s = side; this.parts = doorPoints(car.model, side); this.w = (m?.wid ?? 1.84) / 2; this.high = m?.h ?? 1.45; this.wide = Math.max(.45, Math.min(1, room)); const own = doorPoints(car.model, 1).seat; this.seat = own; /* the wheel is on the left */
    const u = part(seed, 11); this.way = !driver || !doll ? 'none' : way ?? (u < .24 ? 'yields' : u < .42 ? 'fights' : 'pulled'); this.guest = this.cab === 'low' && driver && part(seed, 12) < .3; this.locked = !driver && this.cab !== 'bike' && part(seed, 13) < .72; this.arm = side < 0 && this.cab !== 'bike' ? HAND_R : side > 0 ? ELB_L : ELB_R; this.near = side > 0 ? [SH_L, ELB_L, HAND_L, HIP_L] : [SH_R, ELB_R, HAND_R, HIP_R];
    const none = (): Grasp => ({ to: [0, 0, 0], fingers: [1, 0, 0], palm: [0, 0, -1], k: 0, curl: 0 }); this.me = { L: none(), R: none(), lean: 0, tilt: 0, twist: 0, low: 0, hips: null, in: 0, heading: car.h, footL: null, footR: null, leg: 0, kick: 0, look: null }; if (doll && driver) this.sit(1, 1); this.stand();
  }
  /** Ahead, out of the door on this side, up: from the frame of the car to the map. */ private at(f: number, o: number, u: number): [number, number, number] { return onMap(this.car, [f, o * this.s, u]); }
  private dir(f: number, o: number, u: number): [number, number, number] { const k = Math.cos(this.car.h), s = Math.sin(this.car.h), l = o * this.s, n = Math.hypot(f, l, u) || 1; return [(f * k - l * s) / n, (f * s + l * k) / n, u / n]; }
  /** How far out the seat is, seen from this side: the driver sits on the left, so from the right he is further in. */ private get deep() { return this.seat[1] * this.s; }
  /** he does not walk now: `spot` and the places of the feet carry him */ get carried() { const s = this.stage; return s === 'grab' || s === 'pull' || s === 'fling' || s === 'step' || s === 'sit' || s === 'shut'; }
  get can() { return FREE.includes(this.stage); } get done() { return this.stage === 'over'; } /** seconds this one takes at the most */ get long() { let n = 0, s: Stage = 'reach'; while (s !== 'over') { n += this.takes(s); s = this.next(s); } return n; } /** Over the other seat it takes a little longer. */ private takes(s: Exclude<Stage, 'over'>) { return TIMES[s] * (this.across ? s === 'shut' ? 2 : s === 'grab' ? 1.7 : s === 'pull' ? 1.35 : 1 : 1); } /** he gets in on the right side and slides over to the wheel */ private get across() { return this.s < 0 && this.cab !== 'bike'; }
  private next(s: Stage): Stage {
    const none = this.way === 'none', bike = this.cab === 'bike'; switch (s) {
      case 'reach': return none ? bike ? 'step' : this.locked ? 'try' : 'open' : bike ? this.seedKick ? 'kick' : 'grab' : 'open'; case 'try': return 'smash'; case 'smash': return 'open'; case 'open': return none ? 'step' : this.way === 'yields' ? 'climb' : this.way === 'fights' ? 'blow' : 'grab';
      case 'blow': return 'grab'; case 'climb': return 'step'; case 'grab': return 'pull'; case 'kick': return 'fling'; case 'pull': return 'fling'; case 'fling': return 'step'; case 'step': return 'sit'; case 'sit': return bike ? 'over' : 'shut'; default: return 'over';
    }
  }
  private get seedKick() { return this.way === 'fights'; }
  private say(e: TheftEvent) { this.events.push(e); } private once(n: number, e: TheftEvent) { if (!(this.told & n)) { this.told |= n; this.say(e); } }
  /** false = the player has turned away before he had the driver. */ away(): boolean { if (!this.can) return false; this.stage = 'over'; return true; }
  step(dt: number) {
    if (this.stage === 'over') return; const d = dt * (this.haste ? HASTE : 1); this.t += d; this.all += d; this.ease = 1 - Math.exp(-d * 20); const T = this.takes(this.stage); let u = Math.min(1, this.t / T); this.act(u, d); if (this.t >= T) { const was = this.stage, over = this.t - T; this.stage = this.next(was); this.t = Math.min(over, .05); this.told = 0; this.n++; if (this.stage !== 'over') this.enter(was); u = 0; } this.stand(); this.hands();
  }
  private enter(was: Stage) { if (this.stage === 'open') this.say('latch'); if (this.stage === 'step' && this.way === 'none' && was === 'reach') this.say('cloth'); }
  /** The driver and the door. */
  private act(u: number, dt: number) {
    const D = this.doll, S = this.stage; if (S === 'open') { /* it hangs in its rubber, then the weight goes with it and comes back a little */ this.door = this.wide * (part01(u, .12, .86) + .05 * Math.sin(Math.max(0, u - .8) * 5 * Math.PI)); if (u > .25) this.once(1, 'creak'); if (u > .3 && this.way !== 'none') this.once(2, this.way === 'yields' ? 'yields' : 'gasp'); }
    if (S === 'try' && u > .35) this.once(1, 'locked'); if (S === 'smash' && u > .52) { this.once(1, 'glass'); if (u > .62) this.once(2, 'alarm'); } if (S === 'step' && this.cab !== 'bike') this.door = this.wide * (1 - .3 * part01(u, .55, 1)); if (S === 'shut') { const end = this.across ? .5 : .8; this.door = this.wide * .5 * (1 - part01(u, .04, end) ** 1.3); if (u > end) this.once(1, 'shut'); } if (S === 'sit') { if (this.cab !== 'bike') this.door = this.wide * mix(.7, .5, soft(u)); if (u > .4) this.once(1, 'sit'); } if (S === 'step' && u > .45) this.once(1, 'cloth');
    if (!D || this.way === 'none' || this.free) return; const q = this.seat;
    if (S === 'reach') this.sit(dt * 12, 0); else if (S === 'open') this.sit(dt * 9, 1); else if (S === 'grab') { this.sit(dt * 9, 1); if (u > .6) this.once(1, 'cloth'); }
    else if (S === 'blow') { this.pose(u < .3 ? this.turn(WHEEL) : u < .62 ? this.turn(STRIKE) : this.turn(AWAY), dt * (u < .62 ? 22 : 10)); if (u > .5) this.once(1, 'hit'); }
    else if (S === 'climb') this.climb(u, dt);
    else if (S === 'kick') { this.sit(dt * 9, 1); if (u > .5 && !this.free) { this.once(1, 'kick'); const o = this.dir(-.15, -1, 0); D.push([o[0] * 1.2, o[1] * 1.2, .4], [o[0] * 3.2, o[1] * 3.2, .5]); this.let(); } }
    else if (S === 'pull') {
      /* the hips slide over the seat and out first, the head comes under the edge of the roof behind them, the feet last */ if (u > .15) this.once(1, 'grunt'); if (u > .55) this.once(2, 'sill'); const w = this.w, z = q[2], in0 = this.deep + (this.across ? .24 : 0), bike = this.cab === 'bike', hu = soft(Math.min(1, u * 1.18)), cu = soft((u - .06) / .94), roof = this.high - .32;
const hip = curve([q[0], in0, z], [q[0] + .05, mix(in0, w, .7), z + .1], [q[0] - .12, w + .40, Math.max(.56, z * .72)], hu), col = curve([q[0] - .1, in0 + .14, z + .48], [q[0] - .04, w * .72, Math.min(bike ? z + .4 : roof, z + .42)], [q[0] - .3, w + .62, Math.max(.84, z * .72 + .34)], cu); this.lead(HIP_L, hip, -.1, .55); this.lead(HIP_R, hip, .1, .55);
      const g = this.near[0], o = g === SH_L ? SH_R : SH_L; this.lead(g, col, 0, .6); const back = this.at(col[0] - .12, col[1] - .28, col[2] + .02); D.lead(o, back[0], back[1], back[2], .3); const far = this.across ? .34 * (1 - cu) + .1 : .06, el = this.at(col[0] + .16, col[1] + far, col[2] - .10); D.lead(this.arm, el[0], el[1], el[2], .5); const hd = this.at(col[0] - .02, col[1] - .12, col[2] + .13); D.lead(HEAD, hd[0], hd[1], hd[2], .35);
      const f = curve([q[0] + .67, in0, Math.max(.2, z - .24)], [q[0] + .5, w * .8, Math.max(.42, z - .05)], [q[0] + .35, w + .2, .16], soft((u - .3) / .7)); for (const i of [FOOT_L, FOOT_R]) this.lead(i, f, i === FOOT_L ? -.09 : .09, .4); this.go(dt);
    } else if (S === 'fling') {
      if (this.cab !== 'bike' || !this.free) { const w = this.w, k = soft(u / .6), a = this.at(q[0] - .3 - .42 * k, w + .62 + .06 * k, Math.max(.84, q[2] * .72 + .34) + .04 * Math.sin(k * Math.PI)); D.lead(this.near[0], a[0], a[1], a[2], .4); const e = this.at(q[0] - .14 - .42 * k, w + .7, .80); D.lead(this.arm, e[0], e[1], e[2], .4); const h = this.at(q[0] - .15 - .4 * k, w + .42 + .12 * k, .62); D.lead(HIP_L, h[0], h[1], h[2], .2); D.lead(HIP_R, h[0], h[1], h[2], .2); this.go(dt); if (u > .55) { const o = this.dir(-1, .45, 0); D.push([o[0] * .5, o[1] * .5, 0], [o[0] * 1.7, o[1] * 1.7, .1]); this.let(); } }
    }
  }
  private let() { this.free = true; this.say('thrown'); if (this.guest) this.say('passenger'); }
  private lead(i: number, p: P, f: number, k: number) { const a = this.at(p[0] + f, p[1], p[2]); this.doll!.lead(i, a[0], a[1], a[2], k); }
  private go(dt: number) { this.doll!.step(dt, this.ground); this.doll!.settle(5); }
  private turn(p: Pose): Pose { return this.s > 0 ? p : mirror(p); }
  /** Draws the driver to a pose on his seat, at its own lengths. */ private pose(p: Pose, k: number, to = 0) { const q = this.seat, a = onMap(this.car, [q[0], q[1] + this.s * to, q[2]]); this.doll!.towards(a[0], a[1], a[2], this.car.h, p, Math.min(1, k)); this.doll!.settle(3); }
  private sit(k: number, scared: number) { this.pose(this.cab === 'bike' ? RIDE : !scared || this.stage === 'reach' ? WHEEL : this.way === 'yields' ? HANDS : this.way === 'fights' ? WHEEL : this.t < .2 && this.stage === 'open' ? HANDS : this.turn(this.across && this.stage === 'grab' ? WARD : AWAY), k, this.across && this.stage === 'grab' ? .24 * soft(this.t / .3) : 0); }
  /** Comes out alone with his hands up and goes back beside the car. */
  private climb(u: number, dt: number) {
    const w = this.w, q = this.seat, out = this.car.h + this.s * Math.PI / 2, a = part01(u, 0, .3), b = part01(u, .26, .56), c = part01(u, .5, 1), in0 = this.deep; const f = q[0] - .02 - 1.05 * c, o = mix(mix(in0, w * .55, a), w + .42, b) + .3 * c, z = mix(mix(q[2], q[2] + .02, a), .64, b), h = this.car.h + angle(out - this.car.h) * soft((u - .02) / .34) + this.s * .9 * c;
    const at = this.at(f, o, c > .15 ? 0 : z); this.doll!.towards(at[0], at[1], at[2], h, b < .5 ? HANDS : c > .15 ? RAISED : CROUCH, Math.min(1, dt * (c > .15 ? 7 : 13))); this.doll!.settle(4); if (u >= .99) { this.free = true; this.say('thrown'); }
  }
  /** Where he stands: behind the swing of the door, then before the open seat, a step back in the pull. */
  private stand() {
    const p = this.parts, S = this.stage, w = this.w, bike = this.cab === 'bike', side = this.car.h - this.s * Math.PI / 2, back = -this.s; let f = p.handle[0] - .28, o = w + .38, h = side + back * -.12; const u = this.stage === 'over' ? 1 : this.t / this.takes(this.stage);
    if (bike) { f = this.seat[0] - .02; o = Math.max(.62, w + .34); } if (S === 'open') { f -= .06 * u; o += .06 * u; } else if (S === 'grab' || S === 'blow') { f = bike ? f : this.seat[0] - .16; o = w + .33; } else if (S === 'pull') { f = this.seat[0] - .18; o = w + .33 + .67 * soft((u - .12) / .88); h = side + back * -.1; } else if (S === 'fling') { f = this.seat[0] - .18 - .16 * soft(u / .6); o = w + 1.0 - .06 * u; h = side - this.s * .3 * soft(u / .5); } else if (S === 'climb') { f = this.seat[0] - .5 + .5 * part01(u, .45, .9); o = w + 1.2 - .6 * part01(u, .6, 1); } else if (S === 'step' || S === 'sit' || S === 'shut' || S === 'over') { f = this.seat[0] - .1; o = w + .55; }
    const a = this.at(f, o, 0); this.spot.x = a[0]; this.spot.y = a[1]; this.spot.h = h;
  }
  private set(g: Grasp, to: P, fingers: P, palm: P, k: number, curl: number) { g.to[0] = to[0]; g.to[1] = to[1]; g.to[2] = to[2]; g.fingers[0] = fingers[0]; g.fingers[1] = fingers[1]; g.fingers[2] = fingers[2]; g.palm[0] = palm[0]; g.palm[1] = palm[1]; g.palm[2] = palm[2]; g.k = k; g.curl = curl; }
  /** A hand is this far from what it holds: the driver comes along with it, so nothing ever hangs in the air. The hand is `S`, metres of the map. */
  meets(S: 'L' | 'R', dx: number, dy: number, dz: number) {
    const D = this.doll; if (!D || this.free || this.stage !== 'pull' && this.stage !== 'fling') return; const front = S === (this.s > 0 ? 'L' : 'R'), g = this.near[0], move = (i: number, k: number) => { const j = i * 3; D.lead(i, D.p[j] + dx, D.p[j + 1] + dy, D.p[j + 2] + dz, k); }; if (front) { move(this.arm, 1); if (this.arm !== this.near[1]) move(this.near[1], .6); } else { move(g, 1); move(g === SH_L ? SH_R : SH_L, .7); move(HEAD, .7); }
  }
  private rate(g: Grasp, to: number) { g.k += (to - g.k) * this.ease; }
  /** The hand towards the front of the car opens the door and takes the arm, the other one the collar. */
  private hands() {
    const M = this.me, S = this.stage, u = S === 'over' ? 1 : Math.min(1, this.t / this.takes(S)), F = this.s > 0 ? M.L : M.R, B = this.s > 0 ? M.R : M.L, d = this.parts, D = this.doll, w = this.w, inn = this.dir(.1, -1, 0); const handle = onMap(this.car, swung(d, d.handle, this.door)), bike = this.cab === 'bike';
    M.kick = 0; M.look = D && this.way !== 'none' && !this.free ? [D.p[HEAD * 3], D.p[HEAD * 3 + 1], D.p[HEAD * 3 + 2]] : this.at(this.seat[0] + .4, w * .3, d.seat[2] + .3); const lean = (l: number, t: number, y: number, low: number) => { const k = this.ease * .75; M.lean += (l - M.lean) * k; M.tilt += (t - M.tilt) * k; M.twist += (y - M.twist) * k; M.low += (low - M.low) * k; };
    if (S === 'reach') { if (bike) { this.rate(F, 0); lean(.1, 0, 0, .02); } else { /* four fingers behind the handle, the palm to the car */ this.set(F, handle, this.dir(.75, -.25, .35), inn, soft(u / .8), .75); lean(.3, 0, this.s * -.12, .08); } }
    else if (S === 'try') { const j = .018 * Math.sin(u * Math.PI * 4); this.set(F, onMap(this.car, [d.handle[0], d.handle[1] + this.s * Math.max(0, j), d.handle[2]]), this.dir(.75, -.25, .35), inn, 1, .9); this.rate(B, 0); lean(.17 - j * 5, 0, 0, .05); }
    else if (S === 'smash') { /* the elbow back, through the pane, and a hand in to the lock */ const e = u < .34 ? -.32 * soft(u / .34) : -.32 + 1.22 * part01(u, .34, .54), glass = this.at(d.handle[0] + .12, w * .9 + .30 - .28 * Math.max(0, e), d.handle[2] + .3); this.set(B, glass, this.dir(.1, .35, .9), this.dir(-.9, -.2, 0), 1, 1); this.set(F, handle, this.dir(.75, -.25, .35), inn, 1 - part01(u, 0, .3) + part01(u, .7, 1), .8); lean(.1 + .18 * Math.max(0, e), 0, this.s * -.6 * e, .05); }
    else if (S === 'open') { this.set(F, handle, this.dir(.6, .1, .35), inn, 1 - part01(u, .33, .5), .9); this.rate(B, 0); const p = bump(u, 0, .6); const q = 1 - part01(u, .1, .5); lean(.4 * q - .1 * p, 0, this.s * (.2 * p - .12 * q), .08 * q + .05 * p); }
    else if (S === 'climb') { this.rate(F, 0); this.rate(B, 0); lean(0, 0, 0, 0); const o = this.at(this.seat[0] - .5, w + .7, 1.35); if (u < .7) this.set(B, o, this.dir(-.3, -1, .5), this.dir(0, -.4, -1), .75, .1); }
    else if (S === 'kick') { const e = u < .3 ? 0 : u < .5 ? part01(u, .3, .5) : 1 - part01(u, .56, 1); M.kick = Math.max(.01, e); this.rate(F, 0); this.rate(B, 0); lean(-.2 * e, 0, 0, 0); }
    else if ((S === 'grab' || S === 'blow' || S === 'pull' || S === 'fling') && D) {
      const n = this.near[0] * 3, f = (n === SH_L * 3 ? SH_R : SH_L) * 3, e = this.arm * 3, p = D.p, col: P = [p[n] * .86 + p[f] * .14, p[n + 1] * .86 + p[f + 1] * .14, p[n + 2] * .86 + p[f + 2] * .14 + .02], el: P = [p[e], p[e + 1], p[e + 2]], hold = S === 'grab' ? soft(u / .75) : S === 'blow' ? 0 : S === 'pull' ? 1 : this.free ? Math.max(0, 1 - (this.t - .16) * 7) : 1;
      if (S !== 'fling' || !this.free) { const c = S === 'pull' ? part01(u, .12, .42) : hold; if (S === 'grab' || S === 'pull' && c <= 0) this.set(B, onMap(this.car, d.edge), this.dir(.2, -.7, .7), this.dir(0, -1, 0), S === 'grab' ? hold : 1 - part01(u, 0, .12), .5); else this.set(B, col, this.dir(.25, -1, .1), this.dir(.1, -.25, -1), c, .85); this.set(F, el, this.dir(.2, -1, -.2), this.dir(-1, -.1, 0), hold, .8); } else { B.k = hold; F.k = hold; } const y = S === 'pull' ? u : 0;
      if (S === 'blow') { const hit = bump(u, .45, 1); lean(-.28 * hit, 0, this.s * .3 * hit, .04); } else if (S === 'grab') lean(this.across ? 1.08 : .58, 0, this.s * .42, .10); else if (S === 'pull') lean((this.across ? .8 : .45) * (1 - soft(y * 1.5)) - .2 * soft(y), 0, this.s * (.42 - .2 * soft(y)), .13); else lean(.12, 0, this.s * (.2 - .7 * soft(u / .7)), .06);
      /* one foot before the sill, the other braced behind; then the first steps back and the body hangs in the pull */ const q = this.seat, hang = S === 'fling' ? 1 : S === 'pull' ? soft((u - .3) / .5) : 0, on = S === 'grab' ? soft(u / .7) : 1; let ff = this.at(q[0] + .06, mix(w + .24, w + 1.12, hang), .09 + .1 * bump(hang, 0, 1)), bf = this.at(q[0] - .34 - .1 * (S === 'fling' ? soft(u * 2) : 0), w + .74, .09); if (bike) { ff = this.at(q[0] + .1, mix(w + .22, w + 1.1, hang), .09); } this.feet = [ff, bf]; if (this.s > 0) { M.footL = ff; M.footR = bf; } else { M.footR = ff; M.footL = bf; } M.leg = S === 'blow' ? 0 : on;
      /* over the other seat: one knee nearly on it */ if (this.across && (S === 'grab' || S === 'pull')) { const k = S === 'grab' ? soft((u - .3) / .6) : 1 - soft(u / .55); M.hips = this.at(q[0] - .12, w + .14, .8); M.in = k; M.heading = this.car.h - this.s * Math.PI / 2; } else { M.in *= 1 - this.ease; }
    } else if (S === 'step' || S === 'sit' || S === 'shut' || S === 'over') this.enters(S, u, F, B, lean);
  }
  /** In: the foot towards the front first, the head under the roof, the hips on the seat, the other foot, the door. */
  private enters(S: Stage, u: number, F: Grasp, B: Grasp, lean: (l: number, t: number, y: number, low: number) => void) {
    const M = this.me, q = this.seat, w = this.w, bike = this.cab === 'bike', k = S === 'step' ? u : 1, z = q[2], first = this.s > 0 ? 'footR' : 'footL', last = this.s > 0 ? 'footL' : 'footR', a: P = [q[0] - .1, w + .55, .93], side0 = Math.abs(this.deep), slide = this.across ? part01(S === 'shut' ? u : S === 'over' ? 1 : 0, .52, .98) : 1, in0 = this.across ? mix(side0, this.deep, slide) : this.deep, side = this.car.h - this.s * Math.PI / 2; M.heading = side + angle(this.car.h - side) * part01(k, .1, .75); M.in = part01(k, 0, .18); M.leg = part01(k, 0, .1);
    const sill = this.cab === 'high' ? z + .1 : bike ? 1.06 : z + .16, b: P = [q[0] - .04, w + (bike ? -.05 : .02), sill], hip = k < .55 ? curve(a, [q[0] - .08, w + .36, bike ? 1.02 : Math.max(.86, z + .2)], b, soft(k / .55)) : three(b, [q[0], in0, z], soft((k - .55) / .45)); M.hips = this.at(hip[0], hip[1], hip[2]);
    const well = (n: number) => bike ? this.at(q[0] + .1, n * .2 + 0, z - .5) : this.at(q[0] + .66, in0 + n * .1, z - .22), G = this.feet ??= [this.at(q[0] + .04, w + .46, .09), this.at(q[0] - .22, w + .66, .09)], over = (g: P, t: P, v: number, up: number): [number, number, number] => { const r = three(g, t, soft(v)); r[2] += Math.sin(Math.min(1, Math.max(0, v)) * Math.PI) * up; return r; };
    if (bike) { /* the leg behind swings over the saddle */ M[first] = over(G[0], well(-1), (k - .1) / .75, .75); M[last] = over(G[1], this.at(q[0] + .05, .24, .09), (k - .6) / .4, .06); } else { M[first] = over(G[0], well(-1), k / .5, this.cab === 'high' ? .5 : .24); M[last] = over(G[1], well(1), S === 'step' ? (k - .72) / .28 * .35 : S === 'sit' ? .35 + .65 * u : 1, .26); }
    const wheel = (n: number) => bike ? this.at(q[0] + .52, n * .28, z + .16) : this.at(q[0] + .46, in0 + n * .16, z + .36);
    const duck = bike ? .25 : bump(k, .12, .95); lean(bike ? .28 : S === 'step' ? .1 + .62 * duck : S === 'sit' ? .12 : -.06, this.s * -.22 * duck, 0, 0);
    /* the hand behind rests on the roof edge, then both are at the wheel; the outer one brings the door */
    const D = this.parts; if (bike) { const g = S === 'step' ? part01(k, .12, .4) : 1, l = S === 'step' ? part01(k, .5, .7) : 1; this.set(F, wheel(1), this.dir(1, 0, -.1), this.dir(0, 0, -1), g, .8); this.set(B, wheel(-1), this.dir(1, 0, -.1), this.dir(0, 0, -1), l, .8); return; }
    const bar = (n: number, g: Grasp, v: number) => this.set(g, wheel(n), this.dir(.7, 0, .7), this.dir(.7, 0, -.5), v, .8), drive = this.across ? slide : 1;
    if (S === 'step') { const g = part01(k, .1, .32), l = part01(k, .5, .72); if (l < .5) this.set(B, onMap(this.car, D.edge), this.dir(.2, -.7, .7), this.dir(0, -1, 0), g * (1 - l * 2), .5); else if (drive) bar(-1, B, l * 2 - 1); else this.rate(B, 0); this.rate(F, 0); return; }
    /* the grip on the inside comes within reach while he sits down, and he leans out to it */ const grip = onMap(this.car, swung(D, [D.handle[0] + .16, D.handle[1] - this.s * .07, D.handle[2] - .06], this.door)); if (drive) bar(-1, B, drive); else this.rate(B, 0); if (S === 'over') { bar(1, F, 1); return; } const shut = this.across ? .52 : .82, g = S === 'sit' ? part01(u, .45, 1) : u < shut ? 1 : 1 - part01(u, shut, shut + .1), l = part01(u, shut + .08, 1); if (S === 'shut' && l > 0) bar(1, F, l); else this.set(F, grip, this.dir(.2, .5, .5), this.dir(.2, 1, 0), g, .8);
    const o = S === 'sit' ? part01(u, .3, 1) : 1 - part01(u, .1, shut); lean(.12 * o - .05, this.s * .62 * o, this.s * .3 * o, 0);
  }
}
