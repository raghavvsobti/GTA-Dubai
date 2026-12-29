/** The other cars of a race. A cheap but honest model: each car has the power, air, brakes and tyres of its type, follows the fast line, brakes for bends where it has to, looks for a way past, closes the door once, and makes small mistakes.
 *  Nobody gets more than the car has. On easy and normal the ones ahead of you lift, more the farther they are; on hard and expert nobody waits. */
import { ahead, drag, holdOf, pace, placeAt, pull, type Course, type Pace, type Place, type RaceCar } from './raceLine';

const G = 9.81, mulberry32 = (a: number) => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export type Level = 'easy' | 'normal' | 'hard' | 'expert';
/** skill: share of what the tyres can do. slips: mistakes in a minute. mercy: share of the speed that somebody far ahead of the player gives away. */
export const LEVELS: Record<Level, { skill: number; slips: number; mercy: number }> = { easy: { skill: .52, slips: 2, mercy: .42 }, normal: { skill: .68, slips: 1.4, mercy: .26 }, hard: { skill: .84, slips: .8, mercy: 0 }, expert: { skill: .96, slips: .4, mercy: 0 } };
/** Metres ahead of the player from which a rival lifts, and where he gives away all of his mercy. */
export const WAIT = [15, 220] as const;
export const waits = (level: Level, ahead: number) => 1 - LEVELS[level].mercy * Math.max(0, Math.min(1, (ahead - WAIT[0]) / (WAIT[1] - WAIT[0])));
export interface Entry { car: RaceCar; len: number; wid: number; /** share of the skill of the level, around 1 */ form: number }
export interface Ground { wet: number; /** share of the grip that sand leaves */ sand: number; roll: number }
/** A car on the course, a rival or the player. p = metres from the start line, over all laps. side = metres to the left of the middle. */
export interface Runner { p: number; side: number; v: number; len: number; wid: number }
export interface Rival extends Runner {
  n: number; e: Entry; pace: Pace; vs: number; /** nose against the way */ yaw: number; h: number; x: number; y: number; z: number; pitch: number; /** metres in the air and the speed upward */ air: number; up: number; /** seconds */ time: number; done: boolean; braking: boolean; hurt: number;
  want: number; think: number; /** the side it goes past on */ by: number; shut: number; closed: boolean; slip: number; late: number; loose: number; wait: number; rand: () => number;
}
export const clear = .3;

export class Field {
  readonly cars: Rival[] = []; t = 0; private q: Place; private skill: number; private all: Runner[] = [];
  constructor(readonly c: Course, /** metres from the start line to the finish, over all laps */ readonly total: number, entries: Entry[], readonly ground: Ground, readonly level: Level, seed = 1) {
    this.q = placeAt(c, 0); this.skill = LEVELS[level].skill; const known = new Map<string, Pace>();
    entries.forEach((e, n) => { const skill = this.skill * e.form, key = `${e.car.mass}|${e.car.powerKw}|${skill.toFixed(3)}`, q = known.get(key) ?? pace(c, e.car, { wet: ground.wet, skill, sand: ground.sand, roll: ground.roll * e.car.sandy }); known.set(key, q); const rand = mulberry32(seed * 31 + n * 977 + 5), s = this.slot(n);
      this.cars.push({ n, e, pace: q, p: s.p, side: s.side, v: 0, vs: 0, yaw: 0, h: 0, x: 0, y: 0, z: 0, pitch: 0, air: 0, up: 0, time: 0, done: false, braking: true, hurt: 0, want: s.side, think: rand() * .2, by: 0, shut: 0, closed: false, slip: 12 + rand() * 40, late: 0, loose: 0, wait: .12 + rand() * .3 * (1.3 - skill), rand, len: e.len, wid: e.wid }); this.lay(this.cars[n]); });
  }
  /** A place on the grid: two rows, one car behind the other with a step between them. n = 0 stands first. */
  slot(n: number) { const p = -(5 + n * 7), q = placeAt(this.c, this.c.from + p), m = Math.min(3.2, (q.l + q.r) / 4), mid = (q.l - q.r) / 2; return { p, side: mid + (n % 2 ? -m : m) }; }
  /** The place on the course of a number of metres. */ at(p: number, side = 0, o?: Place) { return placeAt(this.c, this.c.from + p, side, o); }

  /** One step. you: the player as a car on the course, or null. go: false while the lights are red. */
  step(dt: number, you: Runner | null, go = true) { const n = Math.max(1, Math.ceil(dt * 60 - 1e-6)); for (let i = 0; i < n; i++) this.one(dt / n, you, go); }
  private one(dt: number, you: Runner | null, go: boolean) {
    if (!go) return; this.t += dt; const all = this.all; all.length = 0; all.push(...this.cars); if (you) all.push(you);
    for (const r of this.cars) { if ((r.think -= dt) < 0) { r.think = .1; this.plan(r, all); } this.move(r, dt, all, you); }
    for (let k = 0; k < 3; k++) if (!this.apart(all, you)) break; for (const r of this.cars) this.lay(r);
  }
  /** Metres along the way from a to b, on a loop also over the line. */ private gap(a: Runner, b: Runner) { return this.c.loop ? ahead(this.c, a.p % this.c.len, b.p % this.c.len) : b.p - a.p; }

  /** Ten times a second: where on the road it wants to be. */
  private plan(r: Rival, all: Runner[]) {
    const q = this.at(r.p + Math.min(40, 6 + r.v * .45), 0, this.q), lo = -q.r + r.wid / 2 + clear, hi = q.l - r.wid / 2 - clear; let want = q.off; const bend = Math.abs(q.k) > 1 / 220;
    // Somebody slower in the way: past him on the side with more room, and it stays with that side.
    let front: Runner | null = null, fd = 1e9, back: Runner | null = null, bd = 1e9; for (const o of all) { if (o === r) continue; const d = this.gap(r, o); if (d > 0 && d < fd && Math.abs(o.side - (d < 25 ? r.side : want)) < (r.wid + o.wid) / 2 + .5) { fd = d; front = o; } if (d < 0 && -d < bd) { bd = -d; back = o; } }
    const near = front && fd < 9 + r.v * .9 && (front.v < r.v + 1.5 || fd < 14); if (front && near) {
      const need = (r.wid + front.wid) / 2 + .65, L = front.side + need, R = front.side - need, free = (side: number) => side >= lo && side <= hi && !all.some(o => o !== r && o !== front && Math.abs(o.side - side) < (r.wid + o.wid) / 2 + .35 && this.gap(r, o) > -r.len - 2 && this.gap(r, o) < fd + 14), l = free(L), g = free(R);
      if (l || g) { const side = l && g ? r.by || (Math.abs(L - want) < Math.abs(R - want) ? 1 : -1) : l ? 1 : -1; r.by = side; want = side > 0 ? L : R; } else r.by = 0;
    } else { r.by = 0;
      // One move to close the door on a straight. In the next bend it is forgotten.
      if (bend) r.closed = false; if (back && !r.closed && !bend && bd < 16 + r.len && bd > r.len + 2 && back.v > r.v + .8 && Math.abs(back.side - r.side) > .6 && r.rand() < .5 * this.skill) { r.closed = true; r.shut = 2.2; r.want = Math.max(lo, Math.min(hi, r.side + Math.max(-2.6, Math.min(2.6, back.side - r.side)))); } if (r.shut > 0) { want = r.want; } }
    // Never into a car that is alongside.
    for (const o of all) if (o !== r) { const d = this.gap(r, o); if (Math.abs(d) < (r.len + o.len) / 2 + 1.5) { const need = (r.wid + o.wid) / 2 + .35; if (o.side > r.side) want = Math.min(want, o.side - need); else want = Math.max(want, o.side + need); } }
    r.want = Math.max(lo, Math.min(hi, want + (r.late > 0 ? -Math.sign(q.k) * 1.6 : 0)));
  }
  private move(r: Rival, dt: number, all: Runner[], you: Runner | null) {
    const c = this.c, q = this.at(r.p, 0, this.q), car = r.e.car, i = this.i(r.p), n = this.i(r.p + r.v * .12 + c.step), over = r.p >= this.total + r.wait, hold = holdOf(car, this.ground.wet, this.ground.sand) * (r.loose > 0 ? .7 : 1);
    if (r.wait > 0 && r.v < .1) { r.wait -= dt; if (r.wait > 0) return; r.wait = 0; } r.shut -= dt; r.late -= dt; r.loose -= dt;
    if ((r.slip -= dt) < 0) { r.slip = (30 + r.rand() * 60) / Math.max(.1, LEVELS[this.level].slips); if (r.rand() < .55) r.late = 1.2; else r.loose = .9; }
    // The pace is that of the fast line: beside it the bend is tighter or longer, so it is a little less.
    let goal = Math.min(r.pace.v[i], r.pace.v[n] + 1), full = false; const off = Math.abs(r.side - q.off); if (Math.abs(q.k) > 1 / 500) goal *= 1 - Math.min(.09, off * .012); if (r.late > 0) goal *= 1.05; if (r.hurt > .3) goal *= 1 - (r.hurt - .3) * .3;
    if (you) goal *= waits(this.level, r.p - you.p); if (over) goal = Math.max(0, goal * Math.max(0, 1 - (r.p - this.total) / 170)); let draft = 0;
    for (const o of all) { if (o === r) continue; const d = this.gap(r, o) - (r.len + o.len) / 2, s = Math.abs(o.side - r.side); if (d < -1 || d > 45) continue; if (s < 1.4 && o.v > 18) draft = Math.max(draft, .36 * (1 - Math.max(0, d) / 45)); if (s < (r.wid + o.wid) / 2 + .15) { const room = d - .8 - r.v * .05, brake = Math.min(car.brake * G, hold * G * .9) * .8; const most = room <= 0 ? Math.max(0, o.v - 1.5) : Math.sqrt(o.v * o.v + 2 * brake * .7 * room); if (most < goal) { goal = most; full = true; } } }
    const side = Math.min(1, (r.v * r.v * Math.abs(q.k)) / (hold * G)), long = Math.sqrt(1 - side * side * .85); let a = 0;
    if (r.air <= 0) { const g = pull(car, r.v, hold) * long, w = drag(car, r.v, draft, this.ground.roll * car.sandy), stop = Math.min(car.brake * G, hold * G * .9); const need = (goal - r.v) / dt; a = need > 0 ? Math.min(need, g - w - G * q.up) : Math.max(need, -stop * (full ? 1 : .88) * long - w); r.braking = need < -.5 && r.v - goal > .4; } else a = -drag(car, r.v, draft, 0);
    if (r.loose > 0) a = Math.min(a, .6); r.v = Math.max(0, r.v + a * dt);
    // Sideways as fast as the tyres and a calm hand allow.
    if (r.air <= 0) { const most = Math.min(3.4, r.v * .11) * (r.loose > 0 ? .5 : 1), w = Math.max(-most, Math.min(most, (r.want - r.side) * 1.5)), da = 5.5 * Math.min(1, hold) * dt; r.vs += Math.max(-da, Math.min(da, w - r.vs)); } r.side += r.vs * dt;
    const lo = -q.r + r.wid / 2 + .12, hi = q.l - r.wid / 2 - .12; if (r.side < lo) { r.side = lo; r.vs = Math.max(0, r.vs); } if (r.side > hi) { r.side = hi; r.vs = Math.min(0, r.vs); }
    const was = r.p, z0 = q.z, up0 = q.up; r.p += r.v * dt * (1 / Math.max(.8, 1 - q.k * r.side)); const u = this.at(r.p, 0, this.q); /* the road may be narrower here */ r.side = Math.max(-u.r + r.wid / 2 + .12, Math.min(u.l - r.wid / 2 - .12, r.side));
    // Over a crest the ground can fall away faster than the car.
    if (r.air > 0 || r.up > 0) { r.up -= G * dt; r.air = r.air + (z0 - u.z) + r.up * dt; if (r.air <= 0) { if (r.up < -3) r.v *= .965; r.air = 0; r.up = 0; } } else if (c.sand && r.v > 8) { const rise = r.v * up0, next = r.v * this.at(r.p + 3, 0, this.q).up; if (rise - next > G * (3 / r.v) * 1.25 && rise > .8) { r.up = rise; r.air = .02; } }
    if (!r.done && r.p >= this.total) { r.done = true; r.time = this.t - (r.p - this.total) / Math.max(1, r.v); } void was;
  }
  private i(p: number) { const c = this.c, i = Math.floor((c.from + p) / c.step); return c.loop ? ((i % c.n) + c.n) % c.n : Math.max(0, Math.min(c.n - 1, i)); }
  /** Two cars are never in the same place: sideways when there is room, the one behind gives way when there is none. The player is moved by the game, not here. */
  private apart(all: Runner[], you: Runner | null) {
    let met = false; for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], d = this.gap(a, b), s = b.side - a.side, nd = (a.len + b.len) / 2 - Math.abs(d), ns = (a.wid + b.wid) / 2 + .06 - Math.abs(s); if (nd <= 0 || ns <= 0) continue; met = true; const A = a === you ? null : a as Rival, B = b === you ? null : b as Rival;
      if (ns < nd * .8 || Math.abs(d) < 1) { const g = s >= 0 ? 1 : -1; let left = ns; if (A && B) { left = this.push(A, -g * ns / 2, left); left = this.push(B, g * left, left); if (left > .001) left = this.push(A, -g * left, left); } else if (A) left = this.push(A, -g * ns, left); else if (B) left = this.push(B, g * ns, left); if (left < .002) continue; }
      const [rear, front, R, F] = d > 0 ? [a, b, A, B] : [b, a, B, A]; if (R) { R.p -= nd + .02; R.v = Math.min(R.v, Math.max(0, front.v - .5)); } else if (F) { F.p += nd + .02; F.v = Math.max(F.v, rear.v + .3); } // the player behind it pushes it on
    } return met;
  }
  /** Moves a car sideways inside the road and says how much was not possible. */
  private push(r: Rival, by: number, left: number) { const q = this.at(r.p, 0, this.q), lo = -q.r + r.wid / 2 + .1, hi = q.l - r.wid / 2 - .1, w = Math.max(lo, Math.min(hi, r.side + by)), did = Math.abs(w - r.side); r.side = w; r.vs *= .5; return Math.max(0, left - did); }
  private lay(r: Rival) { const q = this.at(r.p, r.side, this.q), yaw = Math.atan2(r.vs, Math.max(4, r.v)) + (r.loose > 0 ? Math.sin(r.loose * 7) * .09 : 0); r.x = q.x; r.y = q.y; r.z = q.z + r.air; r.h = q.h + yaw; r.yaw = yaw; const tip = r.air > 0 ? Math.atan2(r.up, Math.max(5, r.v)) : Math.atan(q.up); r.pitch += (tip - r.pitch) * .25; }
  /** The player touched it: metres per second along its way and to its left, and the size of the hit. */
  knock(r: Rival, along: number, left: number, hit: number) { r.v = Math.max(0, r.v + along); r.vs = Math.max(-5, Math.min(5, r.vs + left)); r.hurt = Math.min(1, r.hurt + Math.max(0, hit - 2) ** 1.4 / 90); if (hit > 3) r.loose = Math.max(r.loose, .8); }
  /** Order now, first car first: numbers of the rivals, -1 = the player. */
  order(you: { p: number; done: boolean; time: number } | null) { const l = this.cars.map(r => ({ n: r.n, p: r.p, done: r.done, time: r.time })); if (you) l.push({ n: -1, ...you }); return l.sort((a, b) => a.done && b.done ? a.time - b.time : a.done ? -1 : b.done ? 1 : b.p - a.p); }
  /** The rest of the race without a picture, for the result list. */
  rest() { for (let i = 0; i < 60 * 60 * 15 && this.cars.some(r => !r.done); i++) this.one(1 / 30, null, true); for (const r of this.cars) if (!r.done) { r.done = true; r.time = this.t + (this.total - r.p) / 20; } }
}
