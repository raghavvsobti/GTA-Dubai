import { Moods } from '../core/moods';
import { Nerves } from '../core/moodsPeople';
import { Between } from '../core/between';
import { RULES } from '../core/rules';
import { Monitor, type Finding } from '../core/rules';
import { Navigator, type Phrase } from '../core/guidance';
import { some, type RoadGraph, type Route, type RouteOptions, type Snap } from '../core/graph';
import { Solid, SOLID_N } from '../core/solids';
import { stepBack } from '../core/aside';
import { People } from './people';
import { crush } from '../core/crush';
import { glance } from '../core/glance';
import { Wrecks } from '../core/wrecks';
import { Burn } from '../core/burn';
import { Blasts, type Boom } from '../core/blast';
import { pairTime } from '../core/salik';
import { Traffic, type Agent } from '../core/traffic';
import { EF, type Edge, type LanePos } from '../core/types';
import { nearest, sense, type Box, type Sense } from '../core/sensors';
import { boxHit, SPECS, Vehicle, type Controls, type Lever } from '../core/vehicle';
import type { Ped } from '../core/walkers';
import { angle, type World } from '../core/world';
import { Police, type Me } from './police/police';
import type { HeatEvent } from './police/heat';
import type { PoliceView } from './police/types';
import type { Density, Mission, Mode } from './api';

export interface Bay { x: number; y: number; h: number; w: number; l: number }
export interface DriveOptions { world: World; graph: RoadGraph; car: string; mode: Mode; mission: Mission | null; route: Route | null; dest: { x: number; y: number } | null; via?: { x: number; y: number }[]; /** the via points are doors: each stays until collected() is called, so the drive does not end without them */ collect?: boolean; routeOpt?: RouteOptions; density: Density; maxTraffic?: number; seed?: number; bay?: Bay | null; /** cars that stand beside a practice bay */ parked?: { x: number; y: number; h: number }[]; schools?: { x: number; y: number }[]; practice?: boolean; /** police that chases you, see police/police.ts: only in Explore and free drives. calm = never above level 2 */ police?: { calm: boolean; stations: readonly { x: number; y: number }[]; /** the object the screen reads */ view?: PoliceView } }
export interface Env { wet: number; night: boolean }
export type DriveEvent =
  | { t: 'say'; phrase: Phrase } | { t: 'finding'; f: Finding } | { t: 'tip'; key: string; p?: Record<string, string | number> } | { t: 'reroute'; route: Route } | { t: 'noroute' }
  | { t: 'hazard'; kind: string; ok: boolean; time: number } | { t: 'toll'; gate: string; /** the other gate of the pair was paid less than an hour ago */ paid: boolean } | { t: 'arrived' } | { t: 'impact'; speed: number; kind: string; /** where the car was touched */ x?: number; y?: number } | { t: 'person'; what: 'jump' | 'hit' | 'hard' | 'out' | 'scold' } | /** the car goes through bushes or flowers */ { t: 'bush'; speed: number; x: number; y: number } | /** the car was inside something or off the map, and stands on the road again */ { t: 'back'; why: Lost } | /** the car in the water */ { t: 'water'; what: WaterNews['t']; speed: number } | { t: 'parked'; score: number } | { t: 'police'; what: HeatEvent; level: number };

import { Afloat, flood, type WaterNews } from '../core/water';
export type Lost = 'wall' | 'water' | 'edge';
export const PHYS = 1 / 120, SIM = 1 / 30, FRAME = 7;
/** Frames keep x, y, z, heading, pitch, roll and steer at 10 Hz. */
const HELD: Controls = { steer: 0, throttle: 0, brake: 1, handbrake: true }, REC = .1;

/** One drive from start to result. Holds no renderer and no DOM, so tests run the same code as the game. */
export class Drive {
  car: Vehicle; traffic: Traffic; monitor: Monitor; nav: Navigator | null = null; route: Route | null; pos: LanePos | null = null;
  t = 0; ind: 'off' | 'left' | 'right' | 'hazard' = 'off'; belt = false; lights: 'off' | 'low' | 'high' = 'off'; wipers = false; mirror: -1 | 0 | 1 = 0;
  events: DriveEvent[] = []; frames: number[] = []; path: number[] = []; reroutes = 0; done = false; arrived = false; bay: Bay | null; holdT = 0; /** gates charged, in order */ tolls: string[] = [];
  districtsM = 0; roads = new Map<number, number>();
  /** route pieces around the car, so a fork does not flip the position to the wrong branch */
  private near = new Set<number>(); private nearAt = -1;
  private pAcc = 0; private sAcc = 0; private rAcc = 0; private pathAcc = 0; private snapT = 0; private indSteer = 0; private indHead = 0; private seen = new WeakMap<object, { t: number; v: number; done: boolean }>(); private tipT = -20; private tipKey = ''; private lastLimit = 0; private via: { x: number; y: number }[]; private maneuverPark = 0; private gateAt = { x: 1e9, y: 0, edge: -1 }; private passes: { gate: string; t: number; h: number; paid: boolean }[] = []; private stuck = 0;
  /** solid things of the practice yard, the pedals without the shift to reverse at a standstill, and a car that waits for a pedal */ touch: ((c: Vehicle) => void) | null = null; noReverse = false; still = false; /** cones, kerbs and walls of the yard, for the parking sensors */ solids: (() => Box[]) | null = null;
  last: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: false };

  constructor(readonly o: DriveOptions) {
    flood(o.world); this.afloat = new Afloat(o.world); this.car = new Vehicle(SPECS[o.car] ?? SPECS.sahra, o.world); this.me.push(this.car); this.car.creep = o.mode === 'school' || o.mode === 'assessment' || o.mode === 'parking'; this.traffic = new Traffic(o.world, o.seed ?? 7); this.wrecks = new Wrecks(o.world, this.traffic); this.car.gives = (x, y, k, v) => this.wrecks.knock(x, y, k, v, Math.atan2(y - this.car.y, x - this.car.x)); this.traffic.density = o.density; if (o.maxTraffic) this.traffic.max = o.maxTraffic;
    this.traffic.mistakes = o.mode === 'hazard' ? 3 : o.mode === 'school' ? .15 : .5; this.monitor = new Monitor(o.world, o.graph, this.traffic); this.monitor.schools = o.schools ?? [];
    this.route = o.route; if (o.route) this.nav = new Navigator(o.graph, o.route); this.bay = o.bay ?? null; this.via = this.roadStops(o.via ?? []);
    if (o.police) { this.police = new Police({ world: o.world, traffic: this.traffic, wrecks: this.wrecks, seed: o.seed ?? 7, tell: (what, level) => this.events.push({ t: 'police', what, level }), release: () => this.release() }, o.police.view); this.police.most = o.police.calm ? 2 : 5; }
    o.world.parked.release(); if (o.bay) o.world.parked.keepClear(o.bay.x, o.bay.y, 15);
  }

  /** Put the car in the correct lane at a road position, facing the legal direction. */
  placeAt(s: Snap, lane = 99): boolean {
    const e = this.o.world.edges.get(s.edge); if (!e) return false; const n = s.dir === 1 ? e.lf : e.lb; if (!n) return false;
    const k = Math.min(lane, n - 1), left = -(e.lf + e.lb) * e.lw / 2 + (s.dir === 1 ? e.lb : e.lf) * e.lw, p = this.o.world.at(e, s.dir, Math.max(Math.min(3.2, e.len / 2), Math.min(Math.max(e.len / 2, e.len - 9), s.s * e.len / Math.max(this.o.graph.arcLen(s.edge * 2), .1))), left + (k + .5) * e.lw);
    this.o.world.parked.keepClear(p.x, p.y, 16); this.car.place(p.x, p.y, p.h, p.z); this.locate(); return true;
  }
  locate() { const c = this.car, prev = this.pos; this.pos = this.o.world.locate(c.x, c.y, c.z, c.heading, prev?.edge.id, this.near); }
  fill() { this.traffic.step(SIM, this.player(), true); for (let i = 0; i < 20; i++) this.traffic.step(SIM, this.player()); }
  player() { const c = this.car; return { pos: this.pos, x: c.x, y: c.y, z: c.z, v: Math.abs(c.vx), h: c.heading, len: c.spec.length, wid: c.spec.width, ind: (this.ind === 'left' ? -1 : this.ind === 'right' ? 1 : 0) as -1 | 0 | 1, gear: c.gear }; }

  indicate(d: 'left' | 'right' | 'hazard' | 'off') { this.ind = this.ind === d ? 'off' : d; this.indSteer = 0; this.indHead = this.car.heading; }

  private own = new Between(['x', 'y', 'z', 'heading', 'steer', 'pitch', 'roll']); private rest = new Between(['x', 'y', 'z', 'h', 'phase']); private units = new Between(['x', 'y', 'z', 'h', 'steer']); private me: Vehicle[] = [];
  /** For the picture: your car, the others and the people at the moment of this picture, which lies between two steps. t: time since the last step of the traffic. back() ends it, step() does so by itself. */
  show(t = this.sAcc, own = true) {
    this.back(); const T = this.traffic, k = this.pAcc / PHYS; if (own) this.own.show(this.me, k); const s = 1 + (t - PHYS) / SIM; this.loose.length = this.held.length = 0; for (const a of T.agents) (a.loose ? this.loose : this.held).push(a); this.rest.show(this.held, s); this.rest.show(this.loose, own ? k : 1); this.rest.show(T.peds, s);
    const P = this.police; if (P && (P.units.length || P.officers.length || P.sky.length)) { this.units.show(P.units, own ? k : 1); this.rest.show(P.officers, s); this.rest.show(P.sky, s); }
  }
  private loose: Agent[] = []; private held: Agent[] = [];
  back() { this.own.back(); this.rest.back(); this.units.back(); }
  /** right before a step of the traffic */ mark() { this.rest.before(this.traffic.agents); this.rest.before(this.traffic.peds); const P = this.police; if (P && (P.officers.length || P.sky.length)) { this.rest.before(P.officers); this.rest.before(P.sky); } }

  /** Advance by a frame. Physics runs at 120 Hz, everything else at 30 Hz. */
  step(dt: number, raw: Controls, env: Env) {
    this.back(); if (this.done) return; dt = Math.min(dt, .1); this.pAcc += dt; this.sAcc += dt;
    while (this.pAcc >= PHYS) {
      this.pAcc -= PHYS; if (this.still && raw.throttle < .05 && raw.brake < .05) raw = { ...raw, handbrake: true }; const c = this.fly ? { ...raw, handbrake: false } : this.police?.holds ? HELD : this.noReverse ? this.car.held(raw) : this.car.autoReverse(raw, PHYS); this.last = c; this.own.before(this.me); if (this.wrecks.cars.length) { this.loose.length = 0; for (const a of this.traffic.agents) if (a.loose) this.loose.push(a); this.rest.before(this.loose); } if (this.police?.units.length) this.units.before(this.police.units); if (this.fly) this.fly.step(PHYS, raw); else this.wade(c, env.wet); this.wrecks.step(this.car, PHYS); this.police?.fast(PHYS, this.car); if (!this.fly?.high()) this.collide();
    }
    while (this.sAcc >= SIM) { this.sAcc -= SIM; this.mark(); this.tick(SIM, raw, env); }
  }

  /** the car in the water, see core/water.ts */ readonly afloat: Afloat; private drops = 0; /** the game itself says what happens to a sunk car, else it stands on the road again after a moment */ keepsSunk = false;
  /** something else than its wheels moves the car, see cheats/mount.ts. high: not on the ground */ fly: { step(dt: number, raw: Controls): void; high(): boolean } | null = null;
  private wade(c: Controls, wet: number) { const A = this.afloat; if (!A.on) this.car.step(PHYS, c, wet); A.step(PHYS, this.car, ++this.drops % 4 === 0); if (A.news.length) { for (const n of A.news) this.events.push({ t: 'water', what: n.t, speed: n.v }); A.news.length = 0; } }
  /** The car swims and sinks while nobody sits in it. */
  drift(dt: number) { for (let i = 0, n = Math.max(1, Math.round(Math.min(dt, .1) / PHYS)); i < n && this.afloat.on; i++) this.afloat.step(PHYS, this.car, false); this.afloat.news.splice(0).forEach(n => this.events.push({ t: 'water', what: n.t, speed: n.v })); if (this.afloat.dark) this.lights = 'off'; if (this.afloat.dead) this.car.power = 0; }
  /** Out of the water: back on the road that is nearest. */
  fished() { this.afloat.clear(); this.car.power = this.burn.power(this.car.damage); this.good.length = 0; const c = this.car, s = this.o.graph.snap(c.x, c.y, { radius: 1500 }); if (s && this.placeAt(s) || this.shore()) { this.further(4); this.locate(); this.stuck = 0; this.lost = 0; this.last1 = { t: this.t, v: 0 }; this.events.push({ t: 'back', why: 'water' }); } }

  /** The nearest road of the pieces that are there. */
  private shore(): boolean {
    const c = this.car, w = this.o.world, seen = new Set<Edge>(); for (let r = 0; r < 2000; r += 48) for (let i = 0, n = Math.max(1, Math.ceil(r / 8)); i < n; i++) { const a = i / n * 6.283; let best: Edge | null = null, bd = 1e9; for (const e of w.edgesNear(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r)) { if (seen.has(e)) continue; seen.add(e); if (e.len < 12 || e.cls > 8 || e.flags & (EF.TUNNEL | EF.COVERED | EF.CLOSED)) continue; const d = w.project(e, c.x, c.y).d; if (d < bd) { bd = d; best = e; } }
      if (best) { const dir = best.lf ? 1 : -1, s = w.project(best, c.x, c.y).s, at = dir === 1 ? s : best.len - s, m = w.at(best, dir, at, 0); if (this.placeAt({ edge: best.id, dir, s: at * this.o.graph.arcLen(best.id * 2) / best.len, x: m.x, y: m.y, d: 0 })) return true; } } return false;
  }
  /** The player moves the selector. 'no' = this task or this gearbox does not have the position. */
  choose(k: Lever): 'ok' | 'fast' | 'no' { return this.noReverse && k === 'R' ? 'no' : this.car.choose(k); }
  /** What the sensors in the bumpers measure: traffic, parked cars, posts, trees, walls and the cones of the yard. */
  around(): Sense {
    const c = this.car, near = (z: number) => Math.abs(z - c.z) < 2, boxes: Box[] = [...(this.o.parked ?? []).map(q => ({ x: q.x, y: q.y, h: q.h, len: 4.6, wid: 1.82 })), ...(this.solids?.() ?? [])], posts: { x: number; y: number; r: number }[] = [], { n, d } = this.o.world.solids.near(c.x, c.y);
    for (const a of this.traffic.near(c.x, c.y)) if (near(a.z)) boxes.push(a);
    for (let i = 0, q = 0; i < n; i++, q += SOLID_N) { if (d[q + 7] < c.z + .25 || d[q + 6] > c.z + 1.3) continue; if (!d[q + 2] && !d[q + 3]) posts.push({ x: d[q], y: d[q + 1], r: d[q + 4] }); else boxes.push({ x: d[q], y: d[q + 1], h: Math.atan2(d[q + 3], d[q + 2]), len: d[q + 4] * 2, wid: d[q + 5] * 2 }); }
    return sense(c, { boxes, posts, walls: [] });
  }
  /** Metres to a thing right in front of the nose. */
  get nose() { return nearest(this.around().front); }

  /** Fault in a crash with traffic. You are clear when you stood still, or when you held your lane and the other car ran into your rear or moved across in front of you. */
  private rammed: { a: Agent; t: number } | null = null;
  private notYours(a: Agent, toward: number) {
    const c = this.car, dx = a.x - c.x, dy = a.y - c.y, f = dx * Math.cos(c.heading) + dy * Math.sin(c.heading); if (this.rammed && this.rammed.a === a && this.t - this.rammed.t < 5) return true; if (Math.abs(c.vx) < .5 && toward > .5) return true;
    if (c.vx < 0 || !this.pos || !this.monitor.clean(6)) return false; return f < -c.spec.length * .3 && toward > 0 || this.traffic.time - a.cut < 3.5 && toward > .3;
  }
  /** Contacts with things that stand still, once each: a car that rubs along a wall does not crash 120 times a second. */
  private heard = 0; private last1 = { t: -9, v: 0 };
  private hear() { const l = this.car.contacts; for (let i = Math.min(this.heard, l.length); i < l.length; i++) { const q = l[i]; this.burn.hit(this.car.damage, q.speed); if (this.t - this.last1.t < .3 && q.speed < this.last1.v * 1.3) continue; this.last1 = { t: this.t, v: q.speed }; this.events.push({ t: 'impact', speed: q.speed, kind: q.kind, x: q.x, y: q.y }); } this.heard = l.length; }
  /** fire after a heavy crash, see core/burn.ts */ readonly burn = new Burn(); wrecks!: Wrecks; people: People | null = null;
  private collide() {
    const c = this.car, s = c.spec; this.hear(); this.touch?.(c);
    for (const a of this.traffic.near(c.x, c.y)) {
      if (Math.abs(a.z - c.z) > 2.2 || Math.hypot(a.x - c.x, a.y - c.y) > (a.len + s.length) / 2 + .5) continue;
      if (a.loose) continue; const q = boxHit(c.x, c.y, c.heading, s.length, s.width, a.x, a.y, a.h, a.len, a.wid); if (!q) continue;
      /* a real crash: both are bodies from here on, see wrecks.ts */ const ch = Math.cos(c.heading), sh = Math.sin(c.heading), met = -((ch * c.vx - sh * c.vy - Math.cos(a.h) * a.v) * q.nx + (sh * c.vx + ch * c.vy - Math.sin(a.h) * a.v) * q.ny);
      const toward = (Math.cos(a.h) * q.nx + Math.sin(a.h) * q.ny) * a.v; if (met > 1.2 && this.wrecks.loose(a)) { const mine = this.notYours(a, toward), n = c.contacts.length; this.wrecks.step(c, 0); if (mine && c.contacts.length > n) { c.contacts[c.contacts.length - 1].other = true; this.events.push({ t: 'tip', key: 'other_driver_hit' }); this.rammed = { a, t: this.t }; } continue; }
      const vn = (Math.cos(a.h) * q.nx + Math.sin(a.h) * q.ny) * a.v, hit = c.hit(q.nx, q.ny, q.d + .005, c.x - q.nx * s.width / 2, c.y - q.ny * s.width / 2, 'vehicle', vn, .1);
      if (hit > .8 && this.notYours(a, vn)) { c.contacts[c.contacts.length - 1].other = true; if (this.rammed?.a !== a) this.events.push({ t: 'tip', key: 'other_driver_hit' }); this.rammed = { a, t: this.t }; }
      c.touch = 1; c.rub = { x: c.x - q.nx * s.width / 2, y: c.y - q.ny * s.width / 2, nx: q.nx, ny: q.ny, kind: Solid.CAR }; glance(c, q.nx, q.ny, PHYS);
      if (hit > .5) { a.crashed = Math.max(a.crashed, 3 + hit); a.v *= .4; this.events.push({ t: 'impact', speed: hit, kind: 'vehicle' }); }
    }
    this.heard = c.contacts.length;
    for (const q of this.o.parked ?? []) { const b = boxHit(c.x, c.y, c.heading, s.length, s.width, q.x, q.y, q.h, 4.6, 1.82); if (b) { c.hit(b.nx, b.ny, b.d + .005, c.x - b.nx * s.width / 2, c.y - b.ny * s.width / 2, 'vehicle'); c.touch = 1; c.rub = { x: c.x - b.nx * s.width / 2, y: c.y - b.ny * s.width / 2, nx: b.nx, ny: b.ny, kind: Solid.CAR }; } }
    this.hear();
  }

  /** places on the road where the car drove well, the newest last */ private good: { x: number; y: number; z: number; h: number; t: number }[] = []; private lost = 0; private backs: { x: number; y: number; t: number }[] = []; private home: { x: number; y: number } | null = null;
  /** Why the car can not go on by itself, or null. */
  private trapped(): Lost | null {
    const c = this.car, w = this.o.world; if (!Number.isFinite(c.x + c.y + c.z + c.heading + c.vx + c.vy)) { this.lost = 9; return 'edge'; } if (typeof w.overlay?.(c.x, c.y) === 'number') return null;
    if (!w.tiles.has(`${Math.floor(c.x / 1000)}_${Math.floor(c.y / 1000)}`)) return 'edge'; return c.wedged > .1 || w.solids.inside(c.x, c.y, c.z) ? 'wall' : null;
  }
  /** Places where a solid stood in a lane and gave way after 20 seconds: faults of the map, to be repaired. */ readonly gaveWay: { x: number; y: number; edge: number; s: number }[] = []; private shove = 0;
  private rescue(dt: number, gas: number) {
    if (this.fly) { this.lost = this.stuck = 0; return; }
    const c = this.car, p = this.pos, why = this.trapped(), l = this.good; this.lost = why ? this.lost + dt : 0;
    if (!why && p && p.lane >= 0 && Math.abs(p.dh) < .5 && !c.offWheels && !c.airborne && this.t - this.last1.t > 1 && this.t - (l[l.length - 1]?.t ?? -1) > .5) { l.push({ x: c.x, y: c.y, z: c.z, h: c.heading, t: this.t }); this.home = { x: c.x, y: c.y }; if (l.length > 12) l.shift(); }
    if (why && this.lost > 1.2) this.putBack(why);
    // Nobody is ever held for good: in a lane, in its direction, with a foot on the pedal and nothing but a solid before the car.
    this.shove = p && p.lane >= 0 && Math.abs(p.dh) < .7 && c.touch > 0 && c.speed < .5 && gas > .05 ? this.shove + dt : Math.max(0, this.shove - dt * 2); if (this.shove > 20) { this.shove = 0; c.pass = { x: c.x, y: c.y }; this.gaveWay.push({ x: c.x, y: c.y, edge: p!.edge.id, s: p!.s }); }
  }
  /** The next free place along the route, or along the road, at least d metres on. */
  private further(d: number): boolean {
    const w = this.o.world, g = this.o.graph, p = this.pos; if (!p) return false; const r = this.nav?.route.arcs, k = p.edge.id * 2 + (p.dir === 1 ? 0 : 1); let i = r ? r.indexOf(k, Math.max(0, this.nav!.now.arcIndex - 1)) : -1, e = p.edge, dir = p.dir, s = p.s;
    for (let left = d, n = 0; n < 40; n++) {
      while (s + left > e.len - 4) { left -= e.len - s; let q: { edge: Edge; dir: 1 | -1 } | undefined; if (r && i >= 0) { const a = r[++i], o = a === undefined ? undefined : w.edges.get(a >> 1); if (o) q = { edge: o, dir: a & 1 ? -1 : 1 }; } else q = w.next(e, dir).sort((a, b) => Math.abs(a.turn) - Math.abs(b.turn))[0]; if (!q) return false; e = q.edge; dir = q.dir; s = 0; left = Math.max(0, left); if (++n > 40) return false; }
      s += left; left = 8; const q = w.at(e, dir, s, 0), o: Snap = { edge: e.id, dir, s: s * g.arcLen(e.id * 2) / e.len, x: q.x, y: q.y, d: 0 }; if (!this.traffic.agents.some(a => Math.hypot(a.x - q.x, a.y - q.y) < a.len / 2 + 7) && !w.solids.hit(q.x, q.y, q.z + .7, 1) && this.placeAt(o)) return true;
    } return false;
  }
  /** "Put car back on road": at least 8 m further on, in a free lane, facing the way the lane goes. */
  onward(): boolean {
    const c = this.car, x = c.x, y = c.y, h = c.heading, s = this.o.graph.snap(x, y, { heading: h }); if (!s || !this.placeAt(s)) return false;
    this.further(8 + Math.max(0, (x - c.x) * Math.cos(h) + (y - c.y) * Math.sin(h))); this.lost = 0; this.stuck = 0; this.good.length = 0; return true;
  }
  /** Back to the last good place on the road that is free, or to the nearest road. */
  putBack(why: Lost) {
    const c = this.car, w = this.o.world, l = this.good, L = c.spec.length, b = this.backs; this.lost = 0; let ok = false, again = 0;
    // The second time at one place the same place would only trap the car again: then it goes on along the way.
    if (Number.isFinite(c.x + c.y)) { while (b.length && this.t - b[0].t > 120) b.shift(); again = b.filter(q => Math.hypot(q.x - c.x, q.y - c.y) < 30).length; b.push({ x: c.x, y: c.y, t: this.t }); } if (again) { l.length = 0; ok = this.further(25 * again); }
    while (!ok && l.length) { const q = l.pop()!; if (this.t - q.t < 1.5 || !w.edgesNear(q.x, q.y).length || this.traffic.agents.some(a => Math.hypot(a.x - q.x, a.y - q.y) < (a.len + L) / 2 + 1.5) || w.solids.hit(q.x, q.y, q.z + .7, 1)) continue; c.place(q.x, q.y, q.h, q.z); ok = true; }
    for (const q of [c, this.home]) if (!ok && q && Number.isFinite(q.x + q.y)) { const s = this.o.graph.snap(q.x, q.y); ok = !!s && this.placeAt(s); } if (ok) { this.locate(); this.stuck = 0; this.last1 = { t: this.t, v: 0 }; this.events.push({ t: 'back', why }); }
  }

  private tick(dt: number, raw: Controls, env: Env) {
    const c = this.car; this.t += dt; this.locate(); this.rescue(dt, raw.throttle); const p = this.pos, v = Math.abs(c.vx); this.traffic.step(dt, this.player()); this.feel(dt, null); this.burn.step(dt, this.car.damage); this.car.power = this.afloat.dead ? 0 : this.burn.power(this.car.damage); if (this.afloat.stage === 'gone' && this.afloat.under > 1.4 && !this.keepsSunk) this.fished(); this.soft(dt); this.wrecks.cones(this.car);
    this.selfCancel();
    if (p) { this.roads.set(p.edge.name, (this.roads.get(p.edge.name) ?? 0) + v * dt); this.salik(p.edge.id); }

    this.seeking(); const guided = this.nav, on = guided ? !guided.now.offRoute : null, before = c.contacts.length; this.police?.contacts(c);
    for (const f of this.monitor.update({ dt, car: c, pos: p, ind: this.ind, belt: this.belt, lights: this.lights !== 'off', night: env.night, mirror: this.mirror, throttle: raw.throttle, brake: raw.brake, onRoute: on, practice: !!this.o.practice || !!this.bay, road: p ? this.o.graph.roadName(p.edge.id) : '' })) { this.events.push({ t: 'finding', f }); if (!f.estimated) this.police?.finding(f.det); } this.heard = c.contacts.length; if (this.police || this.gang || this.blasts) this.watch(dt, null);
    if (before && !c.contacts.length) for (const e of this.events) if (e.t === 'impact') this.stuck = 0;
    this.hazards(raw, v);

    if (guided) {
      const k = guided.now.arcIndex; if (k !== this.nearAt || !this.near.size) { this.nearAt = k; this.near = new Set(guided.now.offRoute ? [] : guided.route.arcs.slice(Math.max(0, k - 1), k + 8)); }
      const arc = p ? p.edge.id * 2 + (p.dir === 1 ? 0 : 1) : null, r = guided.update(dt, arc, p ? p.s : 0, p ? p.lane : -1, v, { empty: 0, light: .2, normal: .4, peak: .7, jam: 1 }[this.o.density]);
      for (const s of r.say) this.events.push({ t: 'say', phrase: s });
      if (r.missed) this.snapT = .01; if (guided.now.offRoute && (this.snapT -= dt) <= 0) { this.snapT = 4; this.reroute(); }
      if (this.o.dest && !this.bay) this.arrival(v);
    }
    this.tips(v); if (this.bay) this.parking(dt, v);
    this.rAcc += dt; if (this.rAcc >= REC) { this.rAcc -= REC; this.frames.push(c.x, c.y, c.z, c.heading, c.pitch, c.roll, c.steer); if (this.frames.length > FRAME * 36000) this.frames.splice(0, FRAME * 600); }
    this.pathAcc += v * dt; if (this.pathAcc > 12 || !this.path.length) { this.pathAcc = 0; this.path.push(Math.round(c.x * 10) / 10, Math.round(c.y * 10) / 10); }
  }

  /** The police of this drive, or null. */ police: Police | null = null; /** you were caught on foot: your place is beside the car now */ freed = false; /** Gangster mode, see gang/mode.ts. Null in every other drive. */ gang: { step(dt: number, who: { x: number; y: number; z: number; h: number; v: number } | null): void; struck(q: Ped, c: { x: number; y: number; heading: number; vx: number }): boolean; blast(b: Boom): void } | null = null; /** cars blow up in this drive, null = never */ blasts: Blasts | null = null; /** fires on the ground, drawn like those of cars */ fires: readonly { x: number; y: number; z: number; t: number }[] = []; private hunted: Me = { x: .5, y: .5, z: .5, h: .5, v: .5, len: .5, wid: .5, foot: false, lights: false, tries: false };
  /** what the drivers and the people near you think of you, see core/moods.ts. Both are made with the first step. */ moods: Moods | null = null; nerves: Nerves | null = null; private fireT = 0; private car0 = { x: .5, y: .5, z: .5, h: .5, v: .5, len: .5, wid: .5 };
  /** One step of these two. who = you on foot. */
  private feel(dt: number, who: { x: number; y: number; z: number; h: number; v: number } | null) {
    const T = this.traffic, c = this.car, M = this.moods ??= new Moods(this.o.world, T, this.o.seed ?? 1), N = this.nerves ??= new Nerves(this.o.world, T.walkers, this.o.seed ?? 1), b = this.car0; b.x = c.x; b.y = c.y; b.z = c.z; b.h = c.heading; b.v = c.vx; b.len = c.spec.length; b.wid = c.spec.width; M.step(dt, this.player(), who); N.step(dt, who ? null : b);
    if (!who) for (const e of this.events) if (e.t === 'impact' && e.kind !== 'person' && !this.felt.has(e)) { this.felt.add(e); N.crash(e.x ?? c.x, e.y ?? c.y, c.z, e.speed); if (e.speed > 1.5) { const x = e.x ?? c.x, y = e.y ?? c.y; M.bump(x, y, e.speed, e.kind === 'vehicle' && !T.near(x, y).some(a => a.id >= 0 && !a.loose && Math.hypot(a.x - x, a.y - y) < 4)); } }
    if ((this.fireT -= dt) <= 0) { this.fireT = 1; if (this.burn.t >= 0 && this.burn.t < 40) N.fire(c.x, c.y, c.z); for (const q of this.wrecks.cars) if (q.burn.t >= 0 && q.burn.t < 40) N.fire(q.b.x, q.b.y, q.a.z); }
  }
  private felt = new WeakSet<object>();
  /** One step of the police. who = you on foot; in the car the bodies have moved with the physics already. */
  watch(dt: number, who: { x: number; y: number; z: number; h: number; v: number } | null) {
    const P = this.police, c = this.car, m = this.hunted; if (who && dt > 0) this.feel(dt, who); this.gang?.step(dt, who); if (this.blasts) this.boom(dt, !!who); if (!P) return; if (who) { for (let i = 0; i < 4; i++) P.fast(dt / 4, c); c.vx = c.vy = c.yaw = 0; c.contacts.length = 0; }
    m.foot = !!who; m.x = (who ?? c).x; m.y = (who ?? c).y; m.z = (who ?? c).z; m.h = who ? who.h : c.heading; m.v = who ? who.v : c.vx; m.len = who ? .6 : c.spec.length; m.wid = who ? .6 : c.spec.width; m.lights = this.lights !== 'off'; m.tries = !who && c.power > 0 && (this.last.throttle > .3 || c.gear < 0 && this.last.brake > .3); P.tick(dt, m, this.player());
  }
  /** From here on burning cars blow up. */
  explosive() { return this.blasts ??= new Blasts(this.o.world, this.traffic, this.wrecks, this, b => { if (this.gang) this.gang.blast(b); else (this.people ??= new People(this)).blast(b); }); }
  /** Fires and blasts. While you are on foot nothing else moves the cars that were hit. */
  private boom(dt: number, foot: boolean) {
    const B = this.blasts!, c = this.car; if (foot) { if (this.wrecks.cars.length || this.wrecks.tips.length) for (let i = 0; i < 4; i++) this.wrecks.step(c, dt / 4); if (this.afloat.on || B.fly > 0) for (let i = 0; i < 4; i++) this.wade(HELD, 0); if (!this.gang) this.people?.rest(dt); } B.step(dt, !foot);
  }
  /** For tests: a chase begins here. */ chase(level: 1 | 2 | 3 | 4 | 5, from?: { x: number; y: number; z: number; h: number; v: number }) { this.watch(0, null); this.police?.force(this.hunted, level, from); }
  /** After you were caught: the car stands at the next police station, or at a kerb near by. */
  private release() {
    const c = this.car, w = this.o.world, g = this.o.graph, x = c.x, y = c.y, ok = (s: Snap | null) => { if (!s || !w.edges.has(s.edge) || Math.hypot(s.x - x, s.y - y) < 40 || this.traffic.agents.some(a => Math.hypot(a.x - s.x, a.y - s.y) < 14 + a.len / 2)) return false; return this.placeAt(s) && !w.solids.hit(c.x, c.y, c.z + .7, 1); };
    let done = false; const near = (this.o.police?.stations ?? []).filter(q => Math.hypot(q.x - x, q.y - y) < 900).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)); for (const q of near) if (ok(g.snap(q.x, q.y, { radius: 300 }))) { done = true; break; }
    for (const maxCls of [0, 1]) for (let i = 0; i < 24 && !done; i++) { const a = i * 2.4 + this.t, r = 70 + i * 7, s = g.snap(x + Math.cos(a) * r, y + Math.sin(a) * r, { radius: 300 }); if (s && (maxCls || g.cls[s.edge] >= 4 && g.cls[s.edge] <= 7) && ok(s)) done = true; }
    if (!done) this.onward(); if (c.power === 0 || c.damage > .6) c.damage = c.power === 0 ? 0 : .6; this.lost = this.stuck = 0; this.good.length = 0; this.last1 = { t: this.t, v: 0 }; this.locate(); this.freed = true;
  }

  /** Bushes bend under the car, people step out of its way. */
  private soft(dt: number) { const c = this.car, q = crush(this.o.world.parked, c, dt); if (q.fresh) this.events.push({ t: 'bush', speed: c.speed, x: q.x, y: q.y }); (this.people ??= new People(this)).step(dt); if (this.burn.t >= 0 && this.burn.t < 40) stepBack(this.traffic.peds, c, dt); for (const q of this.wrecks.cars) if (q.burn.t >= 0 && q.burn.t < 40) stepBack(this.traffic.peds, q.b, dt); }

  /** The gate reads the tag when the car crosses the line under the gantry, on a road that passes below it. */
  private salik(edge: number) {
    const c = this.car, a = this.gateAt; this.gateAt = { x: c.x, y: c.y, edge }; if (Math.hypot(c.x - a.x, c.y - a.y) > 12) return;
    for (const q of this.o.graph.gantries) {
      if (Math.abs(c.x - q.x) > 60 || Math.abs(c.y - q.y) > 60) continue; const ch = Math.cos(q.h), sh = Math.sin(q.h); if ((a.x - q.x) * ch + (a.y - q.y) * sh >= 0 || (c.x - q.x) * ch + (c.y - q.y) * sh < 0 || !q.edges.some(e => e[0] === edge || e[0] === a.edge)) continue;
      const same = this.passes.filter(o => Math.cos(o.h - q.h) > 0); if (same.some(o => o.gate === q.gate && this.t - o.t < 20)) continue;
      const paid = same.some(o => !o.paid && this.t - o.t < pairTime(o.gate, q.gate)); this.passes.push({ gate: q.gate, t: this.t, h: q.h, paid }); if (!paid) this.tolls.push(q.gate); this.events.push({ t: 'toll', gate: q.gate, paid });
    }
  }

  /** The stalk springs back after a completed turn, like a real one. */
  private selfCancel() {
    if (this.ind !== 'left' && this.ind !== 'right') return; const s = this.ind === 'left' ? 1 : -1, turned = angle(this.car.heading - this.indHead) * s; if (turned > .55) this.indSteer = 1; if (this.indSteer && Math.abs(this.car.steer) < .05) { this.ind = 'off'; this.indSteer = 0; }
  }

  /** A landmark pin can be deep inside its grounds. Match the same public
   * road point used by routeVia, retaining the label for saved trips.
   * Collection jobs manage their own doors and explicit confirmations. */
  private roadStops(stops: { x: number; y: number }[]) {
    if (this.o.collect) return [...stops];
    return stops.map(stop => {
      const road = this.o.graph.snap(stop.x, stop.y);
      return road ? { ...stop, x: road.x, y: road.y } : stop;
    });
  }

  /** Another goal for the running drive. The car stays where it is. null = no goal. */
  guide(route: Route | null, dest: { x: number; y: number } | null, via: { x: number; y: number }[] = []) { this.drop(); this.o.dest = dest; this.route = route; this.nav = route ? new Navigator(this.o.graph, route) : null; this.via = this.roadStops(via); this.near.clear(); this.nearAt = -1; this.arrived = false; }
  /** Stops that are still ahead. */ get stops(): readonly { x: number; y: number }[] { return this.via; }
  replan() { this.reroute(true); this.reroutes = 0; this.events.length = 0; }
  /** A way that is being looked for, a few slices in every step: to a far goal it takes hundreds of milliseconds. */ private seek: Generator<void, Route | null, void> | null = null;
  private drop() { this.seek?.return(null); this.seek = null; }
  private seeking(all = false) { if (this.seek) some(this.seek, r => { this.seek = null; this.found(r); }, all ? Infinity : undefined, all ? Infinity : undefined); }
  private found(r: Route | null) {
    if (!r) { this.events.push({ t: 'noroute' }); return; }
    this.route = r; this.nav = new Navigator(this.o.graph, r); this.near.clear(); this.reroutes++; this.events.push({ t: 'reroute', route: r });
  }
  private reroute(all = false) {
    this.drop();
    const o = this.o, c = this.car; if (!o.dest) return; // The road under the wheels is known. A search by distance picks the exit beside you after you missed it, and the road above a tunnel.
    const p = this.pos, f = p ? o.graph.flags[p.edge.id] : 0, ok = p && f & EF.MAIN && !(f & (EF.PRIVATE | EF.CLOSED)) && Math.cos(c.heading - o.world.at(p.edge, p.dir, p.s, 0).h) > .3;
    const s: Snap | null = ok ? { edge: p.edge.id, dir: p.dir, s: p.s, x: c.x, y: c.y, d: 0 } : o.graph.snap(c.x, c.y, { heading: c.heading, radius: 400 }), to = o.graph.snap(o.dest.x, o.dest.y, { maxCls: 8 }); if (!s || !to) { this.events.push({ t: 'noroute' }); return; }
    const stops = this.via.map(q => o.graph.snap(q.x, q.y)).filter((q): q is Snap => !!q), it = stops.length ? o.graph.searchVia([s, ...stops, to], o.routeOpt) : o.graph.search(s, to, o.routeOpt); this.seek = it; this.seeking(all);
  }

  /** The door the car has to stop at next, and the call that it did. */ get door() { return this.o.collect ? this.via[0] : undefined; } collected() { this.via.shift(); }

  private arrival(v: number) {
    const d = this.o.dest!, c = this.car, dd = Math.hypot(d.x - c.x, d.y - c.y); if (!this.o.collect) this.via = this.via.filter(q => Math.hypot(q.x - c.x, q.y - c.y) > 45);
    if (this.via.length || this.arrived) return; if ((dd < 40 && v < 1) || (this.nav!.now.remaining < 12 && dd < 60)) { this.arrived = true; this.events.push({ t: 'arrived' }); }
  }

  /** Did the driver respond to a simulated hazard in time? */
  private hazards(raw: Controls, v: number) {
    for (const e of this.traffic.events) {
      let s = this.seen.get(e); if (!s) { s = { t: this.t, v, done: false }; this.seen.set(e, s); if (e.kind === 'emergency') s.done = true; }
      if (s.done) continue; const dt = this.t - s.t, reacted = raw.brake > .08 || v < s.v - 1.4 || (raw.throttle < .05 && dt > .3 && v < s.v - .4);
      if (reacted) { s.done = true; this.monitor.react(dt < 2.2); this.events.push({ t: 'hazard', kind: e.kind, ok: dt < 2.2, time: dt }); }
      else if (dt > 3) { s.done = true; const a = e.agent, near = Math.hypot(a.x - this.car.x, a.y - this.car.y) < 6 + v * .9; if (near) { this.monitor.react(false); this.events.push({ t: 'hazard', kind: e.kind, ok: false, time: dt }); } }
    }
  }

  /** Instructor hints that come before a mistake. One at a time, never within eight seconds of the last one. */
  private tips(v: number) {
    const p = this.pos; if (!p || this.t - this.tipT < 8) return; const say = (key: string, q?: Record<string, string | number>) => { if (key === this.tipKey && this.t - this.tipT < 40) return; this.tipT = this.t; this.tipKey = key; this.events.push({ t: 'tip', key, p: q }); };
    const e = p.edge, ahead = e.len - p.s; if (this.lastLimit && e.speed !== this.lastLimit && v > 4) { const l = e.speed; const lower = l < this.lastLimit; this.lastLimit = l; if (lower && v * 3.6 > l + 3) return say('limit_down', { n: l }); } this.lastLimit = e.speed;
    const G = this.o.graph.gantryAt, arc = (q: { edge: { id: number }; dir: number }) => q.edge.id * 2 + (q.dir === 1 ? 0 : 1); if (v > 5) { const at = G.get(arc(p)); if (at !== undefined && at > p.s && at - p.s < v * 8) return say('salik_gate'); }
    if (v > 5) for (const n of this.o.world.next(e, p.dir)) if (ahead < v * 7) {
      if (n.edge.flags & EF.ROUNDABOUT && !(e.flags & EF.ROUNDABOUT)) return say('roundabout_ahead'); if (this.nav?.route.arcs[this.nav.now.arcIndex + 1] === n.edge.id * 2 + (n.dir === 1 ? 0 : 1) && n.edge.speed < e.speed - 15 && v * 3.6 > n.edge.speed + 5) return say('limit_ahead', { n: n.edge.speed });
      if (ahead + (G.get(arc(n)) ?? 1e9) < v * 8) return say('salik_gate'); }
    const g = this.nav?.now; if (g?.shift && g.dist < v * 16 + 80 && this.ind === 'off') return say('mirror_check');
    if (v > 14 && this.traffic.events.some(q => q.kind === 'emergency' && this.traffic.time - q.t < 10)) return say('emergency_yield');
  }

  private parking(dt: number, v: number) {
    const b = this.bay!, c = this.car, q = bayState(b, c.x, c.y, c.heading, c.spec.length, c.spec.width); if (Math.hypot(b.x - c.x, b.y - c.y) < 18) this.maneuverPark += dt;
    if (q.inside && v < .15) this.holdT += dt; else this.holdT = 0;
    if (this.holdT > 2 && !this.arrived) { const hits = this.monitor.incidents.filter(i => i.rule === (RULES.find(r => r.detector === 'collision')?.id ?? '')).reduce((n, i) => n + i.count, 0); const sc = Math.max(0, Math.round(100 - Math.abs(q.off) * 40 - Math.abs(q.angle) * 57.3 * 2 - Math.max(0, this.maneuverPark - 45) * .5 - hits * 25)); this.monitor.parking = sc; this.arrived = true; this.events.push({ t: 'parked', score: sc }, { t: 'arrived' }); }
  }
  get duration() { return this.t; }
}

/** Fit of a car in a bay. Reversing in counts the same as driving in. */
export function bayState(b: Bay, x: number, y: number, h: number, len: number, wid: number) {
  const dx = x - b.x, dy = y - b.y, c = Math.cos(b.h), s = Math.sin(b.h), f = dx * c + dy * s, off = -dx * s + dy * c; let a = angle(h - b.h); if (Math.abs(a) > Math.PI / 2) a = angle(a + Math.PI);
  const ex = Math.abs(Math.sin(a)) * len / 2 + Math.cos(a) * wid / 2, ey = Math.cos(a) * len / 2 + Math.abs(Math.sin(a)) * wid / 2; return { dist: Math.hypot(dx, dy), off, angle: a, inside: Math.abs(off) + ex < b.w / 2 + .05 && Math.abs(f) + ey < b.l / 2 + .25 };
}
export type { Agent };
