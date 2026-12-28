/** Shots, the thing that sticks and the thing that burns: what they do to people, cars and glass. Moves the rules, tells what is to be seen and heard. */
import type { Agent } from '../../core/traffic';
import { MODELS } from '../../core/models';
import type { Unit } from '../police/units';
import type { Drive } from '../drive';
import { ARMS, isGun, isThrown, type ArmId, type Arsenal } from './arms';
import type { Board } from './dares';
import { adult } from './folk';
import type { Body, Brawl, Cop } from './brawl';
import type { Ped } from '../../core/walkers';
import type { Deed } from './heat';
import { flight, help, trace, wide, type Hit, type Part, type Shape, type V3 } from './shots';

export type Stuff = 'metal' | 'stone' | 'glass';
export type GunEvent = { t: 'shot'; arm: ArmId; x: number; y: number; z: number; /** where the rays end */ to: V3[]; mine: boolean } | { t: 'spark'; what: Stuff; x: number; y: number; z: number; n: number } | { t: 'burst'; x: number; y: number; z: number } | { t: 'click' } | { t: 'stick' } | { t: 'throw' } | { t: 'flame'; x: number; y: number; z: number } | { t: 'deed'; what: Deed; seen: boolean } | { t: 'peace' } | { t: 'mark'; b: Board };
/** Where the eye is and where it looks. */ export interface Sight { x: number; y: number; z: number; yaw: number; /** up is more than 0 */ pitch: number }
export interface Fire { x: number; y: number; z: number; t: number }
/** A car as something to hit. */ export interface Target extends Shape { a: Agent | null; u: Unit | null; own: boolean; parked: boolean; /** a board of a challenge */ mark?: Board }
/** points until an engine burns */ export const ENGINE = 13; export const /** seconds a bottle burns, and how wide */ BURNS = 8, POOL = 2.3; const HURTS = 14, THROW = 14;
const RAY = (yaw: number, pitch: number): V3 => ({ x: Math.cos(yaw) * Math.cos(pitch), y: Math.sin(yaw) * Math.cos(pitch), z: Math.sin(pitch) });

export class Guns {
  /** boards that can be hit */ marks: readonly Board[] = []; readonly events: GunEvent[] = []; readonly fires: Fire[] = []; /** in the air */ readonly bottles: { o: V3; v: V3; t: number; x: number; y: number; z: number }[] = []; /** the one that sticks, a = the car it is on */ bomb: { x: number; y: number; z: number; a: Agent | null; own: boolean; dx: number; dy: number; dz: number } | null = null;
  /** seconds in which the arm stays up after a shot */ up = 0; /** how far the view was pushed up, for the camera */ kick = 0; /** what the dot is on */ on: 'person' | 'car' | null = null; private heat = new WeakMap<object, number>(); private burst = new WeakMap<object, number>(); private was = false; private lookT = 0;
  constructor(private d: Drive, private b: Brawl, public arms: Arsenal, private peace: (x: number, y: number) => boolean, private rnd: () => number = Math.random) {}
  /** The number key; the one that sticks stays in the hand until it has gone off. */
  key(k: number) { if (k === 6 && this.bomb && !this.arms.has('halwa') && this.arms.now !== 'halwa') { this.arms.now = 'halwa'; return true; } return this.arms.key(k); }
  /** Cars that a shot can meet from here. */
  cars(o: V3, r: number, inside: boolean): Target[] {
    const d = this.d, l: Target[] = [], c = d.car; if (!inside) l.push({ x: c.x, y: c.y, z: c.z, h: c.heading, len: c.spec.length, wid: c.spec.width, high: c.spec.length > 6 ? 2.6 : 1.5, a: null, u: null, own: true, parked: false });
    for (const m of this.marks) if (!m.down && Math.abs(m.x - o.x) < r && Math.abs(m.y - o.y) < r) l.push({ x: m.x, y: m.y, z: m.z, h: m.h, len: .16, wid: .95, high: 1.75, a: null, u: null, own: false, parked: false, mark: m });
    for (const a of d.traffic.agents) if (Math.abs(a.x - o.x) < r && Math.abs(a.y - o.y) < r) l.push({ x: a.x, y: a.y, z: a.z, h: a.h, len: a.len, wid: a.wid, high: MODELS[a.model]?.h ?? 1.5, a, u: null, own: false, parked: false });
    for (const u of d.police?.units ?? []) if (Math.abs(u.x - o.x) < r && Math.abs(u.y - o.y) < r) l.push({ x: u.x, y: u.y, z: u.z, h: u.h, len: u.hl * 2, wid: u.hw * 2, high: 1.6, a: null, u, own: false, parked: false });
    for (const q of d.o.world.parked.cars(o.x, o.y, Math.min(45, r))) l.push({ x: q.x, y: q.y, z: q.z, h: q.h, len: q.len, wid: q.wid, high: MODELS[q.model]?.h ?? 1.5, a: null, u: null, own: false, parked: true }); return l;
  }
  /** The shots in your car are forgotten. */ mended() { this.heat.delete(this.d.car); }
  private folk(o: V3, r: number): Body[] { const l: Body[] = []; for (const q of this.d.traffic.peds) if (!q.seat && adult(q) && Math.abs(q.x - o.x) < r && Math.abs(q.y - o.y) < r && !this.b.lies(q)) l.push(q); for (const q of this.d.police?.officers ?? []) if (!q.out && Math.abs(q.x - o.x) < r && Math.abs(q.y - o.y) < r) l.push(q); return l; }
  private ray(o: V3, v: V3, reach: number, inside: boolean) { return trace(o, v, reach, this.d.o.world, this.folk(o, reach), this.cars(o, reach, inside)); }
  /** The turn that a thumb or a stick needs to be on somebody. */
  assist(s: Sight, cone: number) { const l: V3[] = this.folk(s, 45).filter(q => !this.peace(q.x, q.y)); for (const m of this.marks) if (!m.down) l.push(m); for (const u of this.d.police?.units ?? []) if (u.mode !== 'wreck') l.push({ x: u.x, y: u.y, z: u.z - .3 }); return help(s, s.yaw, s.pitch, l, cone, 45); }

  /** One step, 30 a second. at = the one who shoots, eye = the view, null in a car. trigger = held, calm = aimed. */
  step(dt: number, me: { x: number; y: number; z: number; h: number }, eye: Sight | null, trigger: boolean, calm: boolean, soft: boolean) {
    const fresh = trigger && !this.was; this.was = trigger; this.up = Math.max(0, this.up - dt); this.burn(dt); this.fly(dt); this.carry();
    if (this.bomb && fresh && (this.arms.now === 'halwa' || !eye)) { this.setOff(); return; }
    const A = this.arms; let now = A.now; if (!eye && !ARMS[now].car) { const g = (['samoom', 'karak'] as const).find(a => A.has(a) && A.left(a) > 0); if (!trigger || !g) { A.step(dt, false); return; } A.take(g); now = g; }
    if (eye && calm && isGun(now) && (this.lookT -= dt) <= 0) { this.lookT = .1; const h = this.fromEye(eye, me, 60); this.on = h.on === 'person' ? 'person' : h.on === 'car' ? 'car' : null; } else if (!calm) this.on = null;
    const r = A.step(dt, trigger); if (r === 'empty') this.events.push({ t: 'click' }); if (r !== 'shot') return; if (this.peace(me.x, me.y)) { const s = A.stock[now]; if (s) s[0] = Math.min(ARMS[now].clip, s[0] + 1); A.loading = -1; this.events.push({ t: 'peace' }); return; }
    this.up = 1.1; if (isThrown(now)) { if (eye) now === 'halwa' ? this.stick(eye, me) : this.toss(eye, me); return; } this.shoot(now, me, eye, calm, soft);
  }
  /** What the dot is on: a ray from the eye that begins beside the person, not behind. */
  private fromEye(eye: Sight, me: V3, reach: number): Hit<Body, Target> { const v = RAY(eye.yaw, eye.pitch), t = Math.max(0, (me.x - eye.x) * v.x + (me.y - eye.y) * v.y + .3); return this.ray({ x: eye.x + v.x * t, y: eye.y + v.y * t, z: eye.z + v.z * t }, v, reach, false); }
  private shoot(id: ArmId, me: { x: number; y: number; z: number; h: number }, eye: Sight | null, calm: boolean, soft: boolean) {
    const w = ARMS[id]; let o: V3, v: V3; if (eye) { const yaw = eye.yaw, c = Math.cos(yaw), s = Math.sin(yaw); o = { x: me.x + c * .5 + s * .16, y: me.y + s * .5 - c * .16, z: me.z + 1.42 }; let E = eye; if (soft) { const k = this.assist(eye, calm ? .07 : .16); if (k) E = { ...eye, yaw: eye.yaw + k.yaw, pitch: eye.pitch + k.pitch }; } const h = this.fromEye(E, me, w.reach), l = Math.hypot(h.x - o.x, h.y - o.y, h.z - o.z) || 1; v = l < 1 ? RAY(E.yaw, E.pitch) : { x: (h.x - o.x) / l, y: (h.y - o.y) / l, z: (h.z - o.z) / l }; }
    else { const q = this.beside(me), y = q ? Math.atan2(q.y - me.y, q.x - me.x) : me.h + Math.PI / 2, side = Math.sin(y - me.h) >= 0 ? 1 : -1, W = this.d.car.spec.width / 2 + .25; o = { x: me.x - Math.sin(me.h) * side * W, y: me.y + Math.cos(me.h) * side * W, z: me.z + 1.12 }; const X = q ? q.x - o.x : -Math.sin(me.h) * side, Y = q ? q.y - o.y : Math.cos(me.h) * side, Z = q ? q.z + 1 - o.z : 0, l = Math.hypot(X, Y, Z) || 1; v = { x: X / l, y: Y / l, z: Z / l }; }
    const to: V3[] = [], cone = this.arms.cone(calm || !eye); let whom: { q: Body; n: number; v: V3; head: boolean }[] = []; for (let i = 0; i < w.rays; i++) { const r = wide(v, cone, this.rnd), h = this.ray(o, r, w.reach, !eye); to.push(h); if (h.on === 'person') { const k = whom.find(a => a.q === h.q); if (k) { k.n += w.n; k.head ||= h.head; } else whom.push({ q: h.q, n: w.n, v: r, head: h.head }); } else if (h.on === 'car') this.car(h.q, h.part, w.n, h, r); else if (h.on === 'wall' || h.on === 'ground') this.events.push({ t: 'spark', what: 'stone', x: h.x, y: h.y, z: h.z, n: w.rays > 1 ? 3 : 6 }); }
    this.events.push({ t: 'shot', arm: id, ...o, to, mine: true }); this.kick += w.kick * (calm ? 1 : 1.4); let deed = false; for (const k of whom) { const p = Math.min(5, 1.6 + k.n * .55); if (!this.b.shot(k.q, k.v.x * p, k.v.y * p, k.head ? k.n * 1.6 : k.n)) this.events.push({ t: 'peace' }); else deed = true; }
    const heard = this.b.panic(me.x, me.y, me.z, w.loud); this.events.push({ t: 'deed', what: 'shot', seen: heard || deed });
  }
  /** Out of the window: the nearest one to either side. */
  private beside(me: { x: number; y: number; z: number; h: number }): V3 | null { let best = 38, out: V3 | null = null; const look = (q: V3) => { const X = q.x - me.x, Y = q.y - me.y, d = Math.hypot(X, Y), a = Math.abs(Math.atan2(Y, X) - me.h), u = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (d < best && d > 1.5 && u > .45 && u < 2.7 && Math.abs(q.z - me.z) < 5) { best = d; out = q; } }; for (const u of this.d.police?.units ?? []) if (u.mode !== 'wreck' && u.mode !== 'post') look({ x: u.x, y: u.y, z: u.z - .35 }); if (!out) for (const q of this.folk(me, 38)) if (!this.peace(q.x, q.y)) look(q); return out; }

  // Cars ----------------------------------------------------------------------------------------------------------------
  /** A hit on a car: sparks, a pane, a tyre, or the engine. */
  private car(q: Target, part: Part, n: number, at: V3, v: V3) {
    if (q.mark) { this.events.push({ t: 'spark', what: 'stone', x: at.x, y: at.y, z: at.z, n: 6 }); if (!q.mark.down) this.events.push({ t: 'mark', b: q.mark }); return; } const d = this.d, key = q.a ?? q.u ?? (q.own ? d.car : null); this.events.push({ t: 'spark', what: part === 'glass' ? 'glass' : 'metal', x: at.x, y: at.y, z: at.z, n: part === 'glass' ? 14 : 5 });
    if (q.parked) { const k = d.wrecks.parked(q.x, q.y); if (k) this.agent(k.a, part, n, at, v); return; } if (q.a) { this.agent(q.a, part, n, at, v); return; } const h = (this.heat.get(key!) ?? 0) + n * (part === 'engine' ? 1 : .3); this.heat.set(key!, h);
    if (q.u) { const u = q.u; u.damage = Math.min(1, u.damage + n * (part === 'engine' ? .035 : .012)); if (part === 'wheel') { u.hurt(4, 0); u.w += (this.rnd() - .5) * 1.6; } if (u.damage >= 1 && u.mode !== 'wreck') { u.mode = 'wreck'; u.siren = false; d.blasts?.at(u.x, u.y, u.z + .7, { mine: true }); } return; }
    const c = d.car; c.damage = Math.min(.95, c.damage + n * .008); if (part === 'wheel') this.events.push({ t: 'burst', ...pos(at) }); if (h >= ENGINE && d.blasts) { c.damage = Math.max(c.damage, .85); d.blasts.light(d.burn, undefined, true); }
  }
  private agent(a: Agent, part: Part, n: number, at: V3, v: V3) {
    const W = this.d.wrecks, h = (this.heat.get(a) ?? 0) + n * (part === 'engine' ? 1 : .3); this.heat.set(a, h); let q = W.cars.find(k => k.a === a) ?? null; if (part === 'glass') a.open = true; const loose = () => q ??= a.loose ? null : W.loose(a);
    if (part === 'wheel') { const b = (this.burst.get(a) ?? 0) + 1; this.burst.set(a, b); if (b === 1) { this.events.push({ t: 'burst', ...pos(at) }); if (loose()) { q!.b.w += (this.rnd() < .5 ? -1 : 1) * Math.min(1.6, Math.hypot(q!.b.vx, q!.b.vy) * .12); q!.calm = 0; } } }
    if (q) { q.hurt = Math.min(1, q.hurt + n * .012); q.b.vx += v.x * n * .02; q.b.vy += v.y * n * .02; } if (h >= ENGINE && loose() && q!.burn.t < 0) { q!.hurt = Math.max(q!.hurt, .85); q!.driver = false; this.d.blasts?.light(q!.burn, undefined, true); }
  }

  // What is thrown ---------------------------------------------------------------------------------------------------------
  private stick(eye: Sight, me: { x: number; y: number; z: number; h: number }) {
    const h = this.fromEye(eye, me, 4.6), c = Math.cos(eye.yaw), s = Math.sin(eye.yaw); this.events.push({ t: 'stick' }); if (h.on === 'car' || h.on === 'wall') { const v = RAY(eye.yaw, eye.pitch); this.put(h.x - v.x * .05, h.y - v.y * .05, h.z, h.on === 'car' ? h.q : null); return; } const x = me.x + c * .7, y = me.y + s * .7; this.put(x, y, this.d.o.world.surface(x, y, me.z + .3).z + .06, null);
  }
  private put(x: number, y: number, z: number, q: Target | null) { let a = q?.a ?? null; if (q?.parked) a = this.d.wrecks.parked(q.x, q.y)?.a ?? null; const on = a ?? (q?.own ? { x: q.x, y: q.y, z: q.z, h: q.h } : null), b = { x, y, z, a, own: !!q?.own, dx: 0, dy: 0, dz: 0 }; if (on) { const X = x - on.x, Y = y - on.y, C = Math.cos(on.h), S = Math.sin(on.h); b.dx = X * C + Y * S; b.dy = Y * C - X * S; b.dz = z - on.z; } this.bomb = b; }
  private carry() { const b = this.bomb; if (!b) return; if (b.a && !this.d.traffic.agents.includes(b.a) && !this.d.wrecks.cars.some(q => q.a === b.a)) { b.a = null; return; } const c = this.d.car, o = b.a ?? (b.own ? { x: c.x, y: c.y, z: c.z, h: c.heading } : null); if (!o) return; const C = Math.cos(o.h), S = Math.sin(o.h); b.x = o.x + b.dx * C - b.dy * S; b.y = o.y + b.dx * S + b.dy * C; b.z = o.z + b.dz; }
  setOff() {
    const b = this.bomb, B = this.d.blasts; if (!b || !B) return; this.bomb = null; if (!this.arms.left('halwa')) this.arms.now = 'fists'; if (this.peace(b.x, b.y)) { this.events.push({ t: 'peace' }); this.arms.add('halwa', 1); return; } this.events.push({ t: 'click' });
    const q = b.a && (this.d.wrecks.cars.find(k => k.a === b.a) ?? this.d.wrecks.loose(b.a)); if (q && q.burn.blown < 0) { B.light(q.burn, 0, true); } else if (b.own && this.d.burn.blown < 0) { this.d.car.damage = 1; B.light(this.d.burn, 0, true); } else B.at(b.x, b.y, b.z + .3, { mine: true, size: .85 });
  }
  private toss(eye: Sight, me: V3) { const c = Math.cos(eye.yaw), s = Math.sin(eye.yaw), p = Math.min(1.1, eye.pitch + .2); this.events.push({ t: 'throw' }); const o = { x: me.x + c * .4 + s * .2, y: me.y + s * .4 - c * .2, z: me.z + 1.7 }; if (this.bottles.length < 4) this.bottles.push({ o, v: { x: c * Math.cos(p) * THROW, y: s * Math.cos(p) * THROW, z: Math.sin(p) * THROW }, t: 0, ...o }); }
  private fly(dt: number) {
    for (let i = this.bottles.length - 1; i >= 0; i--) { const b = this.bottles[i], a = { x: b.x, y: b.y, z: b.z }; b.t += dt; const n = flight(b.o, b.v, b.t), l = Math.hypot(n.x - a.x, n.y - a.y, n.z - a.z) || 1e-6, h = this.ray(a, { x: (n.x - a.x) / l, y: (n.y - a.y) / l, z: (n.z - a.z) / l }, l, false); b.x = n.x; b.y = n.y; b.z = n.z; if (h.on === 'none' && b.t < 5) continue; this.bottles.splice(i, 1); this.pool(h.x, h.y, h.z, h.on === 'car' ? h.q : null); }
  }
  private pool(x: number, y: number, z: number, q: Target | null) {
    const w = this.d.o.world, g = w.surface(x, y, z + .3).z; this.events.push({ t: 'flame', x, y, z }); if (this.peace(x, y)) return; if (this.fires.length > 2) this.fires.shift(); this.fires.push({ x, y, z: g, t: BURNS }); this.events.push({ t: 'deed', what: 'shot', seen: this.b.panic(x, y, g, 18) });
    if (q) this.ignite(q);
  }
  private ignite(q: Target) {
    const B = this.d.blasts; if (!B) return; if (q.own) { this.d.car.damage = Math.max(this.d.car.damage, .85); B.light(this.d.burn, undefined, true); return; } const k = q.a ? this.d.wrecks.cars.find(c => c.a === q.a) ?? this.d.wrecks.loose(q.a) : q.parked ? this.d.wrecks.parked(q.x, q.y) : null; if (k) { k.hurt = Math.max(k.hurt, .85); k.driver = false; B.light(k.burn, undefined, true); } else if (q.u && q.u.mode !== 'wreck') { q.u.damage = 1; q.u.mode = 'wreck'; q.u.siren = false; B.at(q.u.x, q.u.y, q.u.z + .7, { mine: true }); }
  }
  private burn(dt: number) {
    for (let i = this.fires.length - 1; i >= 0; i--) { const f = this.fires[i], was = f.t; if ((f.t -= dt) <= 0) { this.fires.splice(i, 1); continue; } /* who stands in it for a while burns too */ if (was > BURNS - 1.5 && f.t <= BURNS - 1.5) this.catch0(f); for (const q of this.folk(f, POOL)) if (Math.hypot(q.x - f.x, q.y - f.y) < POOL && Math.abs(q.z - f.z) < 1.2) this.b.shot(q, (q.x - f.x) * .6, (q.y - f.y) * .6, 1.5); }
  }
  private catch0(f: Fire) { const c = this.cars({ x: f.x, y: f.y, z: f.z }, 12, false).find(q => { const X = f.x - q.x, Y = f.y - q.y, C = Math.cos(q.h), S = Math.sin(q.h); return Math.abs(X * C + Y * S) < q.len / 2 + 1 && Math.abs(Y * C - X * S) < q.wid / 2 + 1 && Math.abs(q.z - f.z) < 1.5; }); if (c) this.ignite(c); }
  /** What the fire on the ground takes from you in this step. */
  heatAt(p: V3, dt: number) { for (const f of this.fires) if (Math.hypot(p.x - f.x, p.y - f.y) < POOL * .8 && Math.abs(p.z - f.z) < 1.2) return HURTS * dt; return 0; }
}
const pos = (v: V3) => ({ x: v.x, y: v.y, z: v.z }); export type { Ped, Cop };
