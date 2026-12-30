/** The police of one drive. At heat 0 it costs next to nothing: one patrol car in the traffic, one that is parked, and a look when you break a rule in front of them. */
import { stepBack } from '../../core/aside';
import type { Agent, PlayerState, Traffic } from '../../core/traffic';
import { MODELS } from '../../core/models';
import { hyp } from '../../core/hyp';
import type { Vehicle } from '../../core/vehicle';
import type { World } from '../../core/world';
import type { Wrecks } from '../../core/wrecks';
import { EF } from '../../core/types';
import { fenced } from '../../core/gardens';
import { Solid } from '../../core/solids';
import { carsOf, passes, plan, type Block } from './blocks';
import { look, steer, Trail, type Known, type Scene } from './driver';
import { AHEAD, clear, inView, KEEP } from './eyes';
import { AWAY, GRAB, Heli, Officer, STAY } from './foot';
import { Heat, MOVED_AT, type HeatEvent, type Level } from './heat';
import { Ground, lanes, nearestRoad, Roads, spot, Way } from './roads';
import { Hiding, Search } from './search';
import { emptyPolice, type PoliceUnit, type PoliceView, type UnitKind, type Why } from './types';
import { bump, HIT, houses, overlap, traffic, Unit, type Role } from './units';

/** You, in the car or on foot. */
export interface Me { x: number; y: number; z: number; h: number; /** along h */ v: number; len: number; wid: number; foot: boolean; lights: boolean; /** pedal down: you still want to go */ tries: boolean }
export interface Host { world: World; traffic: Traffic; wrecks: Wrecks; tell(what: HeatEvent, level: number): void; /** moves the car to a police station or a kerb */ release(): void; seed: number }
/** cars that hunt you, by level. A road block has two more */ const CARS = [0, 1, 2, 3, 4, 4], /** seconds until a car that is lost has a successor */ AGAIN = [9, 9, 7, 6, 5, 4.5], /** seconds they are late */ LATE = [.4, .45, .38, .32, .28, .24];
const KINDS: UnitKind[][] = [['saloon'], ['saloon'], ['saloon', 'saloon'], ['suv', 'saloon', 'suv'], ['suv', 'fast', 'suv', 'saloon'], ['fast', 'suv', 'fast', 'suv']];
const SEED = (a: number) => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HIST = 24, Q = spot(), NEAR: Agent[] = [], POPS = 45;

export class Police {
  readonly heat: Heat; readonly view: PoliceView; readonly units: Unit[] = []; readonly officers: Officer[] = []; /** the helicopter: one or none */ readonly sky: Heli[] = []; get heli(): Heli | null { return this.sky.length ? this.sky[0] : null; } readonly blocks: Block[] = []; readonly roads: Roads; readonly trail = new Trail(); readonly search = new Search(); private hide = new Hiding();
  private known: Known = { x: 0, y: 0, z: 0, h: 0, v: 0, g: new Ground(), len: 4.6, wid: 1.8, foot: false, age: 99 }; private me: Me | null = null; private mg = new Ground(); private list: PoliceUnit[] = []; private scene: Scene; private rnd: () => number; private seq = 0; private n = 0; private hist = new Float64Array(HIST * 5);
  /** nobody sees you; share of the speed of its cars; the helicopter stays at home */ blind = false; slow = 1; grounded = false;
  private nextT = 0; private blockT = 3; private heliT = 0; private slowT = 0; private stood = 0; private idleT = 1; private crimeT = 0; private quick = 0; private hitT = -9; private hitX = 0; private t = 0; private moved = false; private goalWay = new Way(); private roleT = 0;
  /** officers who have to stand around you on foot before you are caught: 1, in Gangster mode 3 */ grip = 1; /** the level somebody has asked for, see want() */ private least = 0; /** Setting "Police" is on: false = nothing new begins, what runs ends quietly. */ active = true;
  constructor(readonly host: Host, view?: PoliceView) {
    this.view = view ?? emptyPolice(); this.view.units = this.list; this.view.blocks = this.blocks; this.roads = new Roads(host.world); this.rnd = SEED(host.seed * 31 + 5); this.heat = new Heat((e, l) => this.told(e, l));
    this.scene = { w: host.world, roads: this.roads, trail: this.trail, known: this.known, level: 0, units: this.units, peds: host.traffic.peds, near: (x, y, o) => host.traffic.near(x, y, o), rnd: this.rnd, zone: this.search.zone, searching: false, time: 0 }; this.show();
  }
  /** The car does not listen to you while you are being caught. */ get holds() { return this.heat.state === 'caught'; }
  /** Anything of it on the road? */ get busy() { return this.heat.state !== 'none' || this.units.length > 0 && !(this.units.length === 1 && this.units[0].mode === 'post'); }
  set most(l: Level) { this.heat.max = l; if (this.heat.level > l) this.heat.level = l; }

  private told(e: HeatEvent, l: number) {
    this.host.tell(e, l); if (e === 'start' || e === 'level' && this.nextT > 2) this.nextT = Math.min(this.nextT, e === 'start' ? .5 : 1.5);
    if (e === 'start' && this.heat.state === 'search') { this.search.set(this.known, l, false); this.known.age = 9; }
    if (e === 'search') this.search.set(this.known, l); if (e === 'level' && this.heat.state === 'search') this.search.set(this.known, l);
    if (e === 'caught') { this.moved = false; for (const u of this.units) if (u.mode !== 'wreck') { u.mode = 'halt'; } }
    if (e === 'lost') { this.goAway(); }
  }
  private goAway() { for (const u of this.units) if (u.mode !== 'wreck' && u.mode !== 'post') { u.mode = 'leave'; u.siren = false; u.lookT = 0; u.t = 0; } for (const o of this.officers) o.home = true; if (this.heli) this.heli.leaves = true; for (const b of this.blocks) b.passed = true; }
  /** Ends without a word: a job, a story or a test begins. */
  quit() { this.heat.end(); this.clear(); }
  private clear() { this.units.length = this.officers.length = this.blocks.length = 0; this.sky.length = 0; this.roads.stop(); this.trail.clear(); this.host.traffic.extra.length = 0; this.known.age = 99; this.slowT = 0; this.show(); }

  // What starts it ----------------------------------------------------------------------------------------------------
  /** You have broken a rule. Counts only when police sees it. */
  crime(why: Why) {
    const h = this.heat; if (!this.active || this.blind || !this.me || h.state === 'caught' || h.state === 'lost') return; if (h.on && h.state !== 'called') { if (why === 'person') h.raise('person', 3); return; }
    const q = this.witness(); if (q) { this.begin(q, why); return; } if (why === 'person' || why === 'rammed') { if (h.state === 'none') { this.know(this.me, 0); h.call(why, this.rnd()); } }
  }
  /** Gangster mode: at least this level. Who sees it begins at once, else somebody calls and it takes some seconds. */
  want(level: number) {
    const h = this.heat; if (!this.active || !this.me || h.state === 'caught' || h.state === 'lost') return; this.least = Math.max(this.least, level); if (h.state !== 'none') return; const q = this.witness(); if (q) this.begin(q, 'person'); else { this.know(this.me, 0); h.call('person', this.rnd()); }
  }
  private witness(): Agent | Unit | null {
    if (this.blind) return null; const m = this.me!, w = this.host.world, ok = (x: number, y: number, z: number, h: number) => inView(x, y, z, h, m.x, m.y, m.z, AHEAD, false) && clear(w, x, y, z + 1.3, m.x, m.y, m.z + 1);
    for (const u of this.units) if (u.mode === 'post' && ok(u.x, u.y, u.z, u.h)) return u; for (const a of this.host.traffic.agents) if (a.kind === 'police' && !a.loose && !a.tow && !a.rear && ok(a.x, a.y, a.z, a.h)) return a; return null;
  }
  /** The one who saw it takes up the chase from where it is. */
  private begin(q: Agent | Unit, why: Why) { this.know(this.me!, 0); this.join(q); this.heat.seenDoing(why); this.nextT = AGAIN[1]; }
  private join(q: Agent | Unit): Unit {
    let u: Unit; if (q instanceof Unit) u = q; else { const T = this.host.traffic, i = T.agents.indexOf(q); if (i >= 0) T.agents.splice(i, 1); u = new Unit(++this.seq, MODELS[q.model]?.h > 1.7 ? 'suv' : 'saloon', q.x, q.y, q.z, q.h, q.v); u.way.set(q.edge, q.dir, q.s); u.lane = Math.max(0, q.lane); this.units.push(u); }
    u.mode = 'road'; u.siren = true; u.sees = true; u.shown = true; this.sync(); return u;
  }
  /** A chase of this level begins at once, for tests and for trying it out. from: a police car stands there. */
  force(me: Me, l: Level, from?: { x: number; y: number; z: number; h: number; v: number }) { this.me = me; this.know(me, 0); if (from) { const u = new Unit(++this.seq, KINDS[l][0], from.x, from.y, from.z, from.h, from.v); u.settle(this.host.world, 1); u.sees = u.shown = true; this.units.push(u); this.sync(); } this.heat.seenDoing('red'); this.heat.level = Math.min(l, this.heat.max) as Level; this.nextT = 0; }
  /** Contacts of the car in this step, before the monitor clears them. */
  contacts(c: Vehicle) {
    for (const q of c.contacts) { if (q.other || q.kind === 'vehicle' && this.t - this.hitT < .12 && Math.abs(q.x - this.hitX) < 6) continue; if (q.speed > 5 && q.kind === 'vehicle') this.crime('rammed'); else if (q.speed > 7) this.crime('crash'); }
  }
  /** Rules that the monitor has found. */
  finding(det: string) { if (det === 'red_light') this.crime('red'); else if (det === 'wrong_way') this.crime('wrongway'); }

  // One step ----------------------------------------------------------------------------------------------------------
  /** The bodies, 120 a second. c is null while you are on foot. */
  fast(dt: number, c: Vehicle | null) {
    const l = this.units; if (!l.length) return; for (let i = 0; i < l.length; i++) { const u = l[i]; u.move(dt); if (this.slow < 1) { const v = hyp(u.vx, u.vy), m = u.spec.top * this.slow; if (v > m) { u.vx *= m / v; u.vy *= m / v; } } if (!c) continue; const dx = u.x - c.x, dy = u.y - c.y; if (dx * dx + dy * dy > 49 || Math.abs(u.z - c.z) > 2.2) continue; this.touch(u, c); }
  }
  private touch(u: Unit, c: Vehicle) {
    const s = c.spec; if (!overlap(c.x, c.y, c.heading, s.length / 2, s.width / 2, u.x, u.y, u.h, u.hl, u.hw)) return; const { nx, ny } = HIT, d = HIT.d, C = Math.cos(c.heading), S = Math.sin(c.heading), mine = -((C * c.vx - S * c.vy) * nx + (S * c.vx + C * c.vy) * ny), his = u.vx * nx + u.vy * ny, n = c.contacts.length, still = u.mode === 'post' || u.mode === 'block' || u.mode === 'halt';
    const v = this.host.wrecks.meet(c, u, nx, ny, d + .003, 'vehicle'); c.touch = 1; const x = c.x - nx * s.width / 2, y = c.y - ny * s.width / 2; if (c.rub) { c.rub.x = x; c.rub.y = y; c.rub.nx = nx; c.rub.ny = ny; c.rub.kind = Solid.CAR; } else c.rub = { x, y, nx, ny, kind: Solid.CAR };
    if (v < .5) return; u.hurt(v, .7); this.hitT = this.t; this.hitX = c.x; const yours = mine > his && mine > 2.5; if (!yours && c.contacts.length > n) c.contacts[c.contacts.length - 1].other = true;
    if (this.heat.state === 'caught') return; if (u.mode === 'block' && v > 3.5) { const b = this.blocks.find(q => q.cars.includes(u.id)); if (b && !b.broken) { b.broken = true; u.mode = 'wreck'; u.siren = false; this.heat.broke(); } return; }
    // A unit that brakes in front of you is not a car that you ram.
    if (yours && v > 4 && (still || mine > his + 3) && !(u.role === 'cut' && u.mode === 'near' && mine < 9)) { if (u.mode === 'post' && this.active) this.join(u); if (this.active) { this.know(this.me, 0); this.heat.rammed(); } }
  }

  /** The brain, 30 a second. */
  tick(dt: number, me: Me, p: PlayerState) {
    this.me = me; this.t += dt; const H = this.heat; if (H.state === 'none' && this.units.length < 2 && !this.officers.length && !this.heli) { if (!this.active) { if (this.units.length) this.clear(); return; } this.quiet(dt, me, p); if (this.heat.state === 'none') return; }
    const w = this.host.world, k = this.n++, fresh = this.eyes(dt, me, k); this.scene.level = H.level; this.scene.time = H.time; this.scene.peds = this.host.traffic.peds;
    if (H.on || H.state === 'caught') { const g = this.mg.look(w, me.x, me.y, me.z, me.v < -1 ? me.h + Math.PI : me.h, this.mg.edge); this.trail.lay(me.x, me.y, this.t); this.late(me, fresh, g); this.aim(); this.roads.step(POPS); }
    H.step(dt, fresh, this.search.inside(me.x, me.y), Math.abs(me.v)); this.scene.searching = H.state === 'search' || H.state === 'called'; if (this.least && H.on && H.state !== 'called') { while (H.level < this.least && H.raise('person')); this.least = 0; }
    if (H.state === 'chase') { const still = Math.abs(me.v) < 1 && !me.foot; this.stood = still ? this.stood + dt : 0; const slow = still && this.held(me); /* who still tries to get out has longer */ this.slowT = slow ? this.slowT + dt * (me.tries ? H.level < 3 ? .5 : .67 : 1) : Math.max(0, this.slowT - dt * 2); if (this.slowT > 3) { this.slowT = 0; H.catch(); } } else this.slowT = this.stood = 0;
    if (H.state === 'caught' && !this.moved && H.t > MOVED_AT) { this.moved = true; this.units.length = this.officers.length = this.blocks.length = 0; this.sky.length = 0; this.host.release(); } if (H.state === 'none') { this.goAway(); }
    if (H.state === 'chase' || H.state === 'search') { this.staff(dt, me); if (H.level >= 4) this.barrier(dt, me); } this.air(dt, me); this.walk(dt, me); this.gates(dt, me);
    if ((this.roleT -= dt) <= 0) { this.roleT = .7; this.roles(me); }
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i]; u.t += dt; if (u.mode === 'post' && !H.on) { u.settle(w, dt); continue; } if ((k + i) % 3 === 0) look(u, this.scene, dt * 3); if (me.foot || this.stood > 2.5) this.out(u, me); steer(u, this.scene, dt); u.settle(w, dt); const d = hyp(u.x - me.x, u.y - me.y); u.far = d;
      if (u.shown || d < 130) { traffic(u, this.host.traffic.near(u.x, u.y, NEAR), this.host.wrecks); houses(u, w); for (let j = 0; j < i; j++) { const v = bump(u, this.units[j]); if (v > 1) { u.hurt(v, .5); this.units[j].hurt(v, .5); } } if (u.siren && (k + i) % 6 === 0) this.room(u, dt * 6); }
      if (this.done(u, d)) { this.units.splice(i, 1); this.nextT = Math.max(this.nextT, AGAIN[H.level]); }
    }
    this.sync(); this.show();
  }
  /** The rest of the traffic sees the bodies, the screen sees the list. */
  private sync() { const x = this.host.traffic.extra; let n = 0; for (let i = 0; i < this.units.length; i++) x[n++] = this.units[i].body; x.length = n; }
  private show() {
    const l = this.list; let n = 0; for (let i = 0; i < this.units.length; i++) l[n++] = this.units[i]; for (let i = 0; i < this.officers.length; i++) l[n++] = this.officers[i]; if (this.heli) l[n++] = this.heli; l.length = n;
    const v = this.view, h = this.heat; v.level = h.level; v.state = h.state; v.cool = h.state === 'search' ? h.cool : h.state === 'lost' ? 1 : 0; v.why = h.why; v.chase.t = h.time; v.chase.m = h.metres; const z = h.state === 'search' ? this.search.zone : null; if (v.zone !== z) v.zone = z;
  }

  /** Heat 0: patrols, and the rules that nobody else watches. */
  private quiet(dt: number, me: Me, p: PlayerState) {
    const T = this.host.traffic, w = this.host.world; for (const u of this.units) u.settle(w, dt);
    if (!me.foot && (this.crimeT -= dt) <= 0) { const e = p.pos?.edge, v = Math.abs(me.v); if (e && !(e.flags & EF.RACEWAY)) { this.quick = v * 3.6 > e.speed + 35 ? this.quick + dt : 0; if (this.quick > .8) { this.crimeT = 1; this.crime('speed'); } } else if (!e && v > 4) { this.crimeT = .5; for (const q of T.peds) if (Math.abs(q.x - me.x) + Math.abs(q.y - me.y) < 11 && Math.abs(q.z - me.z) < 1.5) { this.crime('pavement'); break; } } }
    if ((this.idleT -= dt) > 0) return; this.idleT = 4; if (T.density === 'empty') return; let n = 0; for (const a of T.agents) if (a.kind === 'police') n++; if (!n) for (let i = 0; i < 4 && !T.patrol(p); i++);
    const u = this.units[0]; if (u && hyp(u.x - me.x, u.y - me.y) > 520) { this.units.length = 0; this.sync(); this.show(); } if (!this.units.length) this.post(me);
  }
  /** One car parked near a big junction. The number of the junction decides, so it is the same place each time. */
  private post(me: Me) {
    const w = this.host.world; let best = 1e9, bx = 0, by = 0; for (const t of w.tiles.values()) for (const s of t.signals) { const d = hyp(s.x - me.x, s.y - me.y); if (d < 420 && d > 130 && Math.imul(s.id, 2654435761) >>> 30 === 0 && d < best) { best = d; bx = s.x; by = s.y; } }
    if (best > 1e8) return; let r = 85, x = 0, y = 0, z = 0, h = 0; w.parked.each('bays', bx, by, 85, (t, d, o) => { const X = t.ox + d[o], Y = t.oy + d[o + 1], q = hyp(X - bx, Y - by); if (q < r && !w.parked.cars(X, Y, 3).length) { r = q; x = X; y = Y; z = d[o + 2]; h = d[o + 3]; } }); if (r > 84 || w.solids.hit(x, y, z + .7, .9) || !this.unseen(x, y, z, me)) return;
    const u = new Unit(++this.seq, 'saloon', x, y, z, h, 0); u.mode = 'post'; u.siren = false; u.settle(w, 1); this.units.push(u); this.sync(); this.show();
  }

  // Eyes --------------------------------------------------------------------------------------------------------------
  /** Does anybody see you? One look past the houses for each step, in turns. */
  private eyes(dt: number, me: Me, k: number): boolean {
    if (this.blind) { for (const u of this.units) u.sees = false; for (const o of this.officers) o.sees = false; if (this.heli) this.heli.sees = false; return false; }
    const w = this.host.world, l = this.units, n = l.length + this.officers.length + 1; if (!me.foot) this.hide.step(w, dt, me.x, me.y, me.z, me.v, me.lights); const hid = !me.foot && this.hide.hidden && this.heat.state !== 'chase'; let any = false; const turn = k % n;
    for (let i = 0; i < l.length; i++) {
      const u = l[i]; if (u.mode === 'wreck' || u.mode === 'leave' || u.mode === 'post') { u.sees = false; if (i === turn) u.shown = this.open(u.x, u.y, u.z, me); continue; } const r = u.sees ? KEEP : AHEAD, q = inView(u.x, u.y, u.z, u.h, me.x, me.y, me.z, r, hid);
      if (i === turn) { u.shown = this.open(u.x, u.y, u.z, me); u.sees = q && u.shown; } else if (!q) u.sees = false; any ||= u.sees;
    }
    for (let i = 0; i < this.officers.length; i++) { const o = this.officers[i]; if (o.out) { o.sees = false; continue; } const q = inView(o.x, o.y, o.z, o.h, me.x, me.y, me.z, 60, hid); if (turn === l.length + i) { o.shown = this.open(o.x, o.y, o.z, me); o.sees = q && o.shown; } else if (!q) o.sees = false; any ||= o.sees; }
    if (this.heli) { if (turn === n - 1) this.heli.sees = this.heli.spots(w, me.x, me.y, me.z, hid); any ||= this.heli.sees; } return any;
  }
  private open(x: number, y: number, z: number, me: Me) { const d2 = (x - me.x) ** 2 + (y - me.y) ** 2; return d2 < 90000 && clear(this.host.world, x, y, z + 1.3, me.x, me.y, me.z + 1); }
  /** Nobody sees a car come here: far away, behind you, or houses between. */
  private unseen(x: number, y: number, z: number, me: Me) { const e = this.host.traffic.eye, h = e?.h ?? me.h, dx = x - me.x, dy = y - me.y, d = hyp(dx, dy); return d > 270 || d > 175 && dx * Math.cos(h) + dy * Math.sin(h) < d * .3 || d > 85 && !clear(this.host.world, x, y, z + 1.3, me.x, me.y, me.z + 1.6); }

  // What they know ----------------------------------------------------------------------------------------------------
  private know(me: Me | null, age: number) { if (!me) return; const k = this.known; k.x = me.x; k.y = me.y; k.z = me.z; k.h = me.h; k.v = me.v; k.len = me.len; k.wid = me.wid; k.foot = me.foot; k.age = age; k.g.look(this.host.world, k.x, k.y, k.z, k.v < -1 ? k.h + Math.PI : k.h, k.g.edge); }
  /** They see where you were a moment ago and guess on from there. */
  private late(me: Me, seen: boolean, g: Ground) {
    const H = this.hist, i = this.n % HIST * 5; H[i] = me.x; H[i + 1] = me.y; H[i + 2] = me.h; H[i + 3] = me.v; H[i + 4] = me.z; const k = this.known; k.age = seen ? 0 : k.age + 1 / 30; if (k.age > 1.2 || this.heat.state === 'called') return;
    const back = Math.min(this.n - 1, Math.round(LATE[this.heat.level] * 30)), j = ((this.n - back) % HIST + HIST) % HIST * 5, T = back / 30, dx = H[j] - me.x, dy = H[j + 1] - me.y; if (dx * dx + dy * dy > 1600) { this.know(me, k.age); return; }
    k.h = H[j + 2]; k.v = H[j + 3]; k.z = H[j + 4]; k.x = H[j] + Math.cos(k.h) * k.v * T; k.y = H[j + 1] + Math.sin(k.h) * k.v * T; k.len = me.len; k.wid = me.wid; k.foot = me.foot; const q = k.g; q.edge = g.edge; q.dir = g.dir; q.s = g.s; q.lat = g.lat; q.h = g.h; q.out = g.out; q.z = g.z;
  }
  private found = new Ground();
  /** The goal of all roads: where you will be in a moment, or the middle of the search. */
  private aim() {
    const k = this.known, w = this.host.world; if (this.n % 8) return; if (this.heat.state !== 'chase') { const z = this.search.zone; if (z.r && nearestRoad(w, z.x, z.y, k.h, this.found)) this.roads.goal(this.found.edge, this.found.dir, this.found.s); return; }
    if (k.g.edge && k.g.out < 1.5) { const W = this.goalWay, on = Math.min(170, Math.max(0, Math.abs(k.v) - 6) * 4); W.set(k.g.edge, k.g.dir, k.g.s); while (W.left < on && W.straight(w)); W.mid(w, Math.min(on, W.left - 1), Q); let s = W.s + Math.min(on, Math.max(0, W.left - 1)); for (let i = 0; i < W.i; i++) s -= W.e[i]!.len; this.roads.goal(W.e[W.i], W.d[W.i], Math.max(0, s)); return; }
    if (nearestRoad(w, k.x, k.y, k.h, this.found)) this.roads.goal(this.found.edge, this.found.dir, this.found.s);
  }

  // Cars come and go --------------------------------------------------------------------------------------------------
  private staff(dt: number, me: Me) {
    this.nextT -= dt; let have = 0; for (const u of this.units) if (u.chases) have++; const L = this.heat.level; if (have >= CARS[L] || this.nextT > 0 || this.n % 5) return;
    if (this.heat.state === 'search' && this.heat.arrived && have > 0 && this.heat.cool > .6) return; // the end of a search gets no new cars
    if (this.units.length - (this.units.some(u => u.mode === 'leave' || u.mode === 'wreck') ? 1 : 0) >= 8) return; for (const a of this.host.traffic.agents) if (a.kind === 'police' && !a.loose && !a.rear && !a.siren && hyp(a.x - me.x, a.y - me.y) < 260) { this.join(a).sees = false; this.nextT = 1.2; return; }
    const kinds = KINDS[L], kind = kinds[have % kinds.length]; for (let i = 0; i < 5; i++) if (this.spawn(kind, me)) { this.nextT = 1.2; return; }
  }
  /** On a road from which it reaches you soon, facing the legal way, where nobody looks. */
  private spawn(kind: UnitKind, me: Me): boolean {
    const R = this.roads, w = this.host.world; if (!R.size) return false; const i = Math.floor(this.rnd() * R.size), c = R.costAt(i), e = R.edgeAt(i), d = R.arcAt(i) & 1 ? -1 : 1; if (c < 7 || c > 30 || e.cls > 7 || e.len < 14 || e.flags & (EF.PRIVATE | EF.UNPAVED | EF.TUNNEL | EF.COVERED | EF.ROUNDABOUT) || d === -1 && e.flags & EF.ONEWAY || !(d === 1 ? e.lf : e.lb)) return false;
    const n = lanes(e, d), W = this.goalWay, s = 6 + this.rnd() * (e.len - 12); W.set(e, d, s); W.at(w, 0, n - 1, Q); if (hyp(Q.x - me.x, Q.y - me.y) > 520 || !this.unseen(Q.x, Q.y, Q.z, me)) return false; const g = this.found.look(w, Q.x, Q.y, Q.z, Q.h, e); if (g.edge !== e && g.out > 0) return false;
    for (const a of this.host.traffic.near(Q.x, Q.y, NEAR)) if (hyp(a.x - Q.x, a.y - Q.y) < 9 + a.len / 2 && Math.abs(a.z - Q.z) < 3) return false; if (this.walled(Q.x, Q.y)) return false;
    const u = new Unit(++this.seq, kind, Q.x, Q.y, Q.z, Q.h, Math.min(16, e.speed / 3.6 * .8)); u.way.set(e, d, s); u.lane = n - 1; u.think = this.seq; u.settle(w, 1); u.far = 200; this.units.push(u); return true;
  }
  private walled(x: number, y: number) { if (fenced(this.host.world.tiles, x, y, .9)) return true; for (const { t, b } of this.host.world.buildingsNear(x, y)) { if (b.gate || b.posts?.length) continue; const X = x - t.ox, Y = y - t.oy; if (X < b.minx - 1 || X > b.maxx + 1 || Y < b.miny - 1 || Y > b.maxy + 1) continue; const r = b.rings[0]; let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > Y !== r[j + 1] > Y && X < (r[j] - r[i]) * (Y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; if (c) return true; } return false; }
  /** May this one go? Only where you do not see it. */
  private done(u: Unit, d: number): boolean {
    if (u.mode === 'post') return false; const hidden = !u.shown && d > 60 || d > 280; if (!Number.isFinite(u.x + u.y + u.vx)) return true; if (u.mode === 'block') return false; if (!hidden) return u.mode === 'leave' && u.t > 40 && d > 90;
    if (u.mode === 'leave' || u.mode === 'wreck') return d > 85 || u.t > 25; if (u.mode === 'halt') return false; const far = this.heat.state === 'search' ? d > this.search.zone.r * 2 + 260 : d > 330; if (far && u.t > 7) return true;
    if (u.fails > 4) return true; const e = u.way.e[0]; return u.mode === 'road' && u.t > 9 && this.n % 30 === 0 && !!e && this.roads.ready && !this.scene.searching && this.roads.cost(e, u.way.d[0]) > 38;
  }
  private roles(me: Me) {
    const l = this.units, L = this.heat.level; for (const u of l) if (u.chases) { let r = 0; for (const o of l) if (o !== u && o.chases && (o.far < u.far || o.far === u.far && o.id < u.id)) r++; const role: Role = r === 0 ? 'tail' : r === 1 ? 'beside' : r === 2 && L >= 3 ? 'cut' : 'other'; u.role = role; }
    // Who is already in front of you stays there.
    if (L >= 3) for (const u of l) if (u.mode === 'near' && u.role === 'tail') { const f = (u.x - me.x) * Math.cos(me.h) + (u.y - me.y) * Math.sin(me.h); if (f > 3) { const o = l.find(q => q.role === 'cut'); u.role = 'cut'; if (o) o.role = 'tail'; } }
  }
  /** Is one of them close enough to hold you? */
  private held(me: Me) { for (const u of this.units) if (u.chases && Math.abs(u.z - me.z) < 2.5 && (u.x - me.x) ** 2 + (u.y - me.y) ** 2 < 76 && (u.sees || u.shown)) return true; for (const o of this.officers) if ((o.x - me.x) ** 2 + (o.y - me.y) ** 2 < 11) return true; return false; }
  /** Drivers pull to the right, people step back. */
  private room(u: Unit, dt: number) {
    const c = Math.cos(u.h), s = Math.sin(u.h); for (const a of this.host.traffic.near(u.x + c * 18, u.y + s * 18, NEAR)) { const dx = a.x - u.x, dy = a.y - u.y, f = dx * c + dy * s, l = dy * c - dx * s; if (a.id > 0 && !a.loose && f > 2 && f < 45 && Math.abs(l) < 6 && Math.cos(a.h - u.h) > .6 && a.lane >= 0) a.squeeze = Math.max(a.squeeze, 1.6); }
    if (u.v > 3) { stepBack(this.host.traffic.peds, u, dt, 6.5); const P = this.host.traffic.peds; for (let i = 0; i < P.length; i++) { const q = P[i], dx = q.x - u.x, dy = q.y - u.y, f = dx * c + dy * s, l = dy * c - dx * s; if (f > -u.hl && f < u.hl + u.v * .5 && Math.abs(l) < u.hw + .7 && Math.abs(q.z - u.z) < 2) { const k = (u.hw + .8 - Math.abs(l)) * (l < 0 ? -1 : 1); q.x -= s * k; q.y += c * k; } } }
  }

  // Road blocks, officers, helicopter ----------------------------------------------------------------------------------
  private barrier(dt: number, me: Me) {
    if (me.foot || this.blocks.length || (this.blockT -= dt) > 0 || this.n % 10) return; /* on the way you go. In a search on the way they saw you go */ const K = this.known, on = this.heat.state === 'chase', b = on ? me.v < 3 ? null : plan(this.host.world, this.mg, me.x, me.y, me.z, me.h, me.v, this.scene.near, this.rnd()) : plan(this.host.world, K.g, K.x, K.y, K.z, K.h, 0, this.scene.near, this.rnd()); if (!b || !this.unseen(b.x, b.y, b.z, me) || hyp(b.x - me.x, b.y - me.y) < 120) { this.blockT = .3; return; }
    this.blockT = 24 - this.heat.level * 2; for (const q of carsOf(b, this.host.world)) { const u = new Unit(++this.seq, this.heat.level > 4 ? 'suv' : 'saloon', q.x, q.y, q.z, q.h, 0); u.mode = 'block'; u.settle(this.host.world, 1); this.units.push(u); b.cars.push(u.id); } this.blocks.push(b);
  }
  private gates(dt: number, me: Me) {
    for (let i = this.blocks.length - 1; i >= 0; i--) {
      const b = this.blocks[i]; b.t += dt; const how = me.foot ? null : passes(b, me.x, me.y); if (how === 'broken' && !b.broken) { b.broken = true; if (this.heat.state === 'chase') this.heat.broke(); }
      const d = hyp(b.x - me.x, b.y - me.y), shown = d < 300 && this.n % 10 === 0 ? this.open(b.x, b.y, b.z, me) : true; if (!(b.passed && d > 80 && (!shown || d > 170) || d > 560 || b.t > 60 && !shown && d > 100)) continue;
      for (let j = this.units.length - 1; j >= 0; j--) if (b.cars.includes(this.units[j].id)) this.units.splice(j, 1); this.blocks.splice(i, 1);
    }
  }
  /** You are on foot: the car stops near you and they get out. */
  private out(u: Unit, me: Me) {
    if (this.heat.state !== 'chase') return; const d = hyp(u.x - me.x, u.y - me.y);
    // You sit in a jam and so do they: one of them comes to your door.
    if (!me.foot) { if (this.stood < 2.5 || u.officers || this.officers.length > 1 || Math.abs(u.v) > .5 || u.stuck < .4 && !u.fails && this.stood < 4 || d < 6 || d > 30 || !u.shown || Math.abs(u.z - me.z) > 2) return; u.mode = 'halt'; }
    else if ((u.mode === 'road' || u.mode === 'trail' || u.mode === 'near' || u.mode === 'search') && d < 24 && u.shown) u.mode = 'halt'; if (u.mode !== 'halt' || Math.abs(u.v) > .8 || u.officers || this.officers.length > 3 || d > 40) return;
    const a = u.id % 2 ? 1 : -1, x = u.x - Math.sin(u.h) * (u.hw + .55) * a, y = u.y + Math.cos(u.h) * (u.hw + .55) * a; u.officers = 1; const o = new Officer(++this.seq, u, x, y, u.z, u.h + a * 1.2); if (this.grip > 1) o.stop = 1.05; this.officers.push(o);
  }
  private walk(dt: number, me: Me) {
    if (!this.officers.length) { if (!me.foot && this.stood < 1) for (const u of this.units) if (u.mode === 'halt' && !u.officers && this.heat.on) u.mode = 'road'; return; } const w = this.host.world, on = this.heat.on;
    let near = 0; for (let i = this.officers.length - 1; i >= 0; i--) {
      const o = this.officers[i], c = o.car, d = hyp(o.x - me.x, o.y - me.y); if (on && (me.foot && (d < 55 || o.sees) || this.stood > 1)) o.home = false; else if (!me.foot && Math.abs(me.v) > 2 || d > 70 || !on) o.home = true; const g = this.found.look(w, o.x, o.y, o.z, o.h); o.z += (g.z + (g.edge ? 0 : .05) - o.z) * Math.min(1, dt * 10);
      const back = this.heat.state !== 'caught' && o.step(w, dt, me.x, me.y, this.trail, o.sees || o.shown); if (back || o.home && !o.out && (!o.shown || o.t > 60) || o.out && (d > 60 || o.dazed < 1e9 - 45) || !this.units.includes(c)) { this.officers.splice(i, 1); c.officers = 0; if (c.mode === 'halt') { c.mode = on ? 'road' : 'leave'; c.t = 0; } continue; }
      if (me.foot && !o.out && d < (this.grip > 1 ? 1.75 : GRAB) && this.heat.state === 'chase' && Math.abs(o.z - me.z) < 1.5 && ++near >= this.grip) this.heat.catch();
    }
  }
  private air(dt: number, me: Me) {
    const H = this.heat; if (!this.heli) { if (this.grounded || H.level < 5 || !H.on || (this.heliT -= dt) > 0) return; const a = me.h + Math.PI + (this.rnd() - .5) * 2; this.sky.push(new Heli(++this.seq, me.x + Math.cos(a) * 420, me.y + Math.sin(a) * 420, me.z + 48, a + Math.PI)); return; }
    const h = this.heli, k = this.known, s = this.scene.searching; if (this.grounded || h.t > STAY || H.state === 'caught' || !H.on) h.leaves = true; h.step(this.host.world, dt, s ? this.search.zone.x : k.x, s ? this.search.zone.y : k.y, s, this.search.zone.r); if (h.leaves) { h.sees = false; if (hyp(h.x - me.x, h.y - me.y) > 450) { this.sky.length = 0; this.heliT = AWAY; } }
  }

  // Another car -------------------------------------------------------------------------------------------------------
  /** What goes on when you change the car: the heat, not the cars. */
  keep() { const seen = this.units.some(u => u.sees) || this.officers.some(o => o.sees) || !!this.heli?.sees; if (this.heat.on && !seen) this.heat.otherCar(); return this.heat.on ? { heat: this.heat.keep(), known: { ...this.known, g: undefined }, zone: { ...this.search.zone } } : null; }
  take(k: NonNullable<ReturnType<Police['keep']>>) { this.heat.take(k.heat); const { x, y, z, h, v, len, wid, foot, age } = k.known; Object.assign(this.known, { x, y, z, h, v, len, wid, foot, age }); Object.assign(this.search.zone, k.zone); this.nextT = 1; this.show(); }
}
