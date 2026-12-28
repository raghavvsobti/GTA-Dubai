/** A car on fire blows up after a while: it jumps and lands as a wreck, others near by are pushed and catch fire, people fall. Only in the open city and in Gangster mode, never where a drive counts. Rules only: the picture is render/blast.ts, the noise game/blastSound.ts. */
import { FIRE, LIT, type Burn } from './burn';
import { stepBack } from './aside';
import type { Traffic } from './traffic';
import type { Vehicle } from './vehicle';
import type { World } from './world';
import type { Car, Wrecks } from './wrecks';

/** seconds from the first flame to the blast */ export const FUSE = [8, 12] as const;
/** metres: cars are pushed, people fall, somebody on foot is hurt */ export const PUSH = 12, FALL = 8, HURT = 9;
/** cars that burn before a blast at one time, and how often a fire is handed on */ export const CHAIN = 4, HANDS = 2; /** blasts in one go, then the rest only burns out */ export const MOST = 10;
/** where = in the middle of the fire. own: the car of the player. mine: the player has set it off */
export interface Boom { x: number; y: number; z: number; own: boolean; mine: boolean; /** size of the picture, 1 = a car */ size: number; id: number }
/** share of the force at a distance */ export const share = (d: number, r: number) => d >= r ? 0 : 1 - d / r;

export class Blasts {
  /** those of the last moments, for picture and sound: who shows them takes them out */ readonly fresh: Boom[] = []; /** the same for the body of the player */ readonly felt: Boom[] = []; /** the player sat in the car that blew up */ thrown = false; /** seconds in which the own car still moves although nobody drives it */ fly = 0;
  /** no blasts for now */ off = false; private fuse = new WeakMap<Burn, number>(); private hands = new WeakMap<Burn, number>(); private by = new WeakSet<Burn>(); private n = 0;
  constructor(private w: World, private traffic: Traffic, private wrecks: Wrecks, private own: { car: Vehicle; burn: Burn }, private folk: (b: Boom) => void, private rnd: () => number = Math.random) {}
  /** seconds until this one goes off, null = no fire */
  left(b: Burn): number | null { if (b.t < 0 || b.t >= FIRE) return null; let f = this.fuse.get(b); if (f === undefined) this.fuse.set(b, f = this.row >= MOST ? Infinity : LIT + FUSE[0] + (FUSE[1] - FUSE[0]) * this.rnd()); return Math.max(0, f - b.t); }
  /** Sets a car on fire. soon = seconds to the blast. */
  light(b: Burn, soon?: number, mine = false, hands = 0) { if (b.t >= 0 && soon === undefined || b.t >= FIRE) return; if (b.t < 0) b.t = LIT * .6; if (soon !== undefined) this.fuse.set(b, b.t + soon); if (mine) this.by.add(b); this.hands.set(b, hands); }
  private burning() { let n = this.own.burn.t >= 0 && this.own.burn.t < FIRE ? 1 : 0; for (const q of this.wrecks.cars) if (q.burn.t >= 0 && q.burn.t < FIRE) n++; return n; }
  /** blasts since the last time nothing burned */ private row = 0;
  /** 30 a second. inside = the player sits in the own car. */
  step(dt: number, inside: boolean) {
    this.fly = Math.max(0, this.fly - dt); if (this.off) return; if (this.row) { /* a car that catches fire from a push while enough of them burn only smokes */ let n = this.burning(); if (!n) this.row = 0; if (n > CHAIN) for (const q of this.wrecks.cars) if (n > CHAIN && q.burn.t >= 0 && q.burn.t < .3 && !this.hands.has(q.burn)) { q.burn.t = -1; n--; } } const o = this.own, l = this.left(o.burn); if (l !== null) { this.away(o.car, l, dt); if (l <= 0) this.blow(null, inside); }
    for (let i = this.wrecks.cars.length - 1; i >= 0; i--) { const q = this.wrecks.cars[i]; if (!q) continue; const t = this.left(q.burn); if (t === null) continue; this.away(q.b, t, dt); if (t <= 0) this.blow(q, inside); }
  }
  /** The nearer the end, the further away and the faster people go. */
  private away(at: { x: number; y: number }, left: number, dt: number) { if (left < 9) stepBack(this.traffic.peds, at, dt * (left < 5 ? 2 : 1), 14); }
  /** null = the own car */
  blow(q: Car | null, inside = false) {
    const b = q ? q.burn : this.own.burn, mine = this.by.has(b), hands = this.hands.get(b) ?? 0; b.t = FIRE; b.blown = 0;
    if (q) { q.hurt = 1; q.driver = false; q.back = false; q.calm = 0; q.vz = 5.4 + this.rnd() * 1.6; q.tipW = (this.rnd() < .5 ? -1 : 1) * (.5 + this.rnd() * .5); q.b.w += (this.rnd() - .5) * 2.4; q.a.dent = 0; q.a.open = true; }
    else { const c = this.own.car; c.damage = 1; c.power = 0; c.vz = 5.6; c.z += .45; c.yaw += (this.rnd() - .5) * 1.6; this.fly = 3; this.thrown ||= inside; }
    const c = this.own.car; this.at(q ? q.b.x : c.x, q ? q.b.y : c.y, q ? q.z + .8 : c.z + .4, { own: !q, mine, size: 1, but: b, hands });
  }
  /** A blast at a place, of a car or of a thing. */
  at(x: number, y: number, z: number, o: { own?: boolean; mine?: boolean; size?: number; but?: Burn; hands?: number } = {}) {
    const size = o.size ?? 1, R = PUSH * size, hands = o.hands ?? 0, boom: Boom = { x, y, z, own: !!o.own, mine: !!o.mine, size, id: ++this.n }; this.row++;
    // Cars of the road and those that are parked become bodies.
    for (const a of [...this.traffic.agents]) if (!a.loose && Math.abs(a.z - z) < 4 && Math.hypot(a.x - x, a.y - y) < R) this.wrecks.loose(a);
    for (const p of [...this.w.parked.cars(x, y, R)]) if (Math.abs(p.z - z) < 4) this.wrecks.parked(p.x, p.y);
    let n = this.burning(); const near = this.wrecks.cars.map(q => ({ q, d: Math.hypot(q.b.x - x, q.b.y - y) })).filter(k => k.d < R && k.q.burn !== o.but && Math.abs(k.q.z - z) < 4).sort((p, q) => p.d - q.d);
    for (const { q, d } of near) {
      const k = share(d, R), v = (2 + 8 * k) * Math.min(1.4, 1500 / q.b.m), a = d < .1 ? 0 : Math.atan2(q.b.y - y, q.b.x - x); q.b.vx += Math.cos(a) * v; q.b.vy += Math.sin(a) * v; q.b.w += (this.rnd() - .5) * 3 * k; q.calm = 0; q.back = false; q.hurt = Math.min(1, q.hurt + .15 + .6 * k); if (k > .45) { q.vz = Math.max(q.vz ?? 0, 2.6 * k); q.tipW = (this.rnd() - .5) * k; } if (k > .1) q.a.open = true;
      if (k > .12) q.driver = false; if (q.burn.t < 0 && n < CHAIN && this.row + n < MOST && (hands < HANDS || o.mine && size < 1 && k > .5) && k > .12) { this.light(q.burn, 2.5 + d * .35 + this.rnd() * 2, boom.mine, hands + 1); n++; }
    }
    const c = this.own.car, d = Math.hypot(c.x - x, c.y - y); if (this.own.burn !== o.but && d < R && Math.abs(c.z - z) < 4) { const k = share(d, R), v = (1.5 + 7 * k) * Math.min(1.3, 1500 / c.spec.mass), a = Math.atan2(c.y - y, c.x - x) - c.heading; c.vx += Math.cos(a) * v; c.vy += Math.sin(a) * v; c.yaw += (this.rnd() - .5) * 2 * k; c.damage = Math.min(1, c.damage + .1 + .6 * k); this.fly = Math.max(this.fly, 1.5); if (k > .3 && n < CHAIN && this.own.burn.t < 0 && !this.own.burn.off) this.light(this.own.burn, FUSE[0], boom.mine, hands + 1); }
    // Bins, cones and boards fly.
    const things: [number, number][] = []; this.w.parked.each('items', x, y, 7 * size, (t, s, i) => { if (things.length < 6) things.push([t.ox + s[i], t.oy + s[i + 1]]); }); for (const [X, Y] of things) { const t = this.wrecks.thing(X, Y); if (t) this.wrecks.fling(t, x, y, 9 * share(Math.hypot(X - x, Y - y), 9 * size) + 2); }
    this.folk(boom); this.fresh.push(boom); if (this.fresh.length > 6) this.fresh.shift(); this.felt.push(boom); if (this.felt.length > 6) this.felt.shift(); return boom;
  }
}
