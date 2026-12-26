import { RULES } from '../core/rules';
import { Monitor, type Finding } from '../core/rules';
import { Navigator, type Phrase } from '../core/guidance';
import type { RoadGraph, Route, RouteOptions, Snap } from '../core/graph';
import type { ParkedCar } from '../core/parked';
import { layoutPortal, pairTime } from '../core/salik';
import { Traffic, type Agent } from '../core/traffic';
import { EF, type LanePos } from '../core/types';
import { nearest, sense, type Box, type Sense } from '../core/sensors';
import { boxHit, SPECS, Vehicle, type Controls, type Lever } from '../core/vehicle';
import { angle, type World } from '../core/world';
import type { Density, Mission, Mode } from './api';

export interface Bay { x: number; y: number; h: number; w: number; l: number }
export interface DriveOptions { world: World; graph: RoadGraph; car: string; mode: Mode; mission: Mission | null; route: Route | null; dest: { x: number; y: number } | null; via?: { x: number; y: number }[]; routeOpt?: RouteOptions; density: Density; maxTraffic?: number; seed?: number; bay?: Bay | null; /** cars that stand beside a practice bay */ parked?: { x: number; y: number; h: number }[]; schools?: { x: number; y: number }[]; practice?: boolean }
export interface Env { wet: number; night: boolean }
export type DriveEvent =
  | { t: 'say'; phrase: Phrase } | { t: 'finding'; f: Finding } | { t: 'tip'; key: string; p?: Record<string, string | number> } | { t: 'reroute'; route: Route } | { t: 'noroute' }
  | { t: 'hazard'; kind: string; ok: boolean; time: number } | { t: 'toll'; gate: string; /** the other gate of the pair was paid less than an hour ago */ paid: boolean } | { t: 'arrived' } | { t: 'impact'; speed: number; kind: string } | { t: 'parked'; score: number };

export const PHYS = 1 / 120, SIM = 1 / 30, FRAME = 7;
/** Frames keep x, y, z, heading, pitch, roll and steer at 10 Hz. */
const REC = .1;

/** One drive from start to result. Holds no renderer and no DOM, so tests run the same code as the game. */
export class Drive {
  car: Vehicle; traffic: Traffic; monitor: Monitor; nav: Navigator | null = null; route: Route | null; pos: LanePos | null = null;
  t = 0; ind: 'off' | 'left' | 'right' | 'hazard' = 'off'; belt = false; lights: 'off' | 'low' | 'high' = 'off'; wipers = false; mirror: -1 | 0 | 1 = 0;
  events: DriveEvent[] = []; frames: number[] = []; path: number[] = []; reroutes = 0; done = false; arrived = false; bay: Bay | null; holdT = 0; /** gates charged, in order */ tolls: string[] = [];
  districtsM = 0; roads = new Map<number, number>();
  /** route pieces around the car, so a fork does not flip the position to the wrong branch */
  private near = new Set<number>(); private nearAt = -1;
  private pAcc = 0; private sAcc = 0; private rAcc = 0; private pathAcc = 0; private snapT = 0; private indSteer = 0; private indHead = 0; private seen = new WeakMap<object, { t: number; v: number; done: boolean }>(); private tipT = -20; private tipKey = ''; private lastLimit = 0; private via: { x: number; y: number }[]; private maneuverPark = 0; private lampT = 0; private lamps: { x: number; y: number; r: number }[] = []; private stood: ParkedCar[] = []; private gateAt = { x: 1e9, y: 0, edge: -1 }; private passes: { gate: string; t: number; h: number; paid: boolean }[] = []; private stuck = 0;
  /** solid things of the practice yard, the pedals without the shift to reverse at a standstill, and a car that waits for a pedal */ touch: ((c: Vehicle) => void) | null = null; noReverse = false; still = false; /** cones, kerbs and walls of the yard, for the parking sensors */ solids: (() => Box[]) | null = null;
  last: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: false };

  constructor(readonly o: DriveOptions) {
    this.car = new Vehicle(SPECS[o.car] ?? SPECS.sahra, o.world); this.traffic = new Traffic(o.world, o.seed ?? 7); this.traffic.density = o.density; if (o.maxTraffic) this.traffic.max = o.maxTraffic;
    this.traffic.mistakes = o.mode === 'hazard' ? 3 : o.mode === 'school' ? .15 : .5; this.monitor = new Monitor(o.world, o.graph, this.traffic); this.monitor.schools = o.schools ?? [];
    this.route = o.route; if (o.route) this.nav = new Navigator(o.graph, o.route); this.bay = o.bay ?? null; this.via = o.via ? [...o.via] : [];
    o.world.parked.release(); if (o.bay) o.world.parked.keepClear(o.bay.x, o.bay.y, 15);
  }

  /** Put the car in the correct lane at a road position, facing the legal direction. */
  placeAt(s: Snap, lane = 99): boolean {
    const e = this.o.world.edges.get(s.edge); if (!e) return false; const n = s.dir === 1 ? e.lf : e.lb; if (!n) return false;
    const k = Math.min(lane, n - 1), left = -(e.lf + e.lb) * e.lw / 2 + (s.dir === 1 ? e.lb : e.lf) * e.lw, p = this.o.world.at(e, s.dir, Math.max(1, Math.min(Math.max(e.len / 2, e.len - 9), s.s * e.len / Math.max(this.o.graph.arcLen(s.edge * 2), .1))), left + (k + .5) * e.lw);
    this.o.world.parked.keepClear(p.x, p.y, 16); this.car.place(p.x, p.y, p.h, p.z); this.locate(); return true;
  }
  locate() { const c = this.car, prev = this.pos; this.pos = this.o.world.locate(c.x, c.y, c.z, c.heading, prev?.edge.id, this.near); }
  fill() { this.traffic.step(SIM, this.player(), true); for (let i = 0; i < 20; i++) this.traffic.step(SIM, this.player()); }
  player() { const c = this.car; return { pos: this.pos, x: c.x, y: c.y, z: c.z, v: Math.abs(c.vx), h: c.heading, len: c.spec.length, wid: c.spec.width, ind: (this.ind === 'left' ? -1 : this.ind === 'right' ? 1 : 0) as -1 | 0 | 1, gear: c.gear }; }

  indicate(d: 'left' | 'right' | 'hazard' | 'off') { this.ind = this.ind === d ? 'off' : d; this.indSteer = 0; this.indHead = this.car.heading; }

  /** Advance by a frame. Physics runs at 120 Hz, everything else at 30 Hz. */
  step(dt: number, raw: Controls, env: Env) {
    if (this.done) return; dt = Math.min(dt, .1); this.pAcc += dt; this.sAcc += dt;
    while (this.pAcc >= PHYS) {
      this.pAcc -= PHYS; if (this.still && raw.throttle < .05 && raw.brake < .05) raw = { ...raw, handbrake: true }; const c = this.noReverse ? this.car.held(raw) : this.car.autoReverse(raw, PHYS); this.last = c; this.car.step(PHYS, c, env.wet); this.collide();
    }
    while (this.sAcc >= SIM) { this.sAcc -= SIM; this.tick(SIM, raw, env); }
  }

  /** The player moves the selector. 'no' = this task or this gearbox does not have the position. */
  choose(k: Lever): 'ok' | 'fast' | 'no' { return this.noReverse && k === 'R' ? 'no' : this.car.choose(k); }
  /** What the sensors in the bumpers measure: traffic, parked cars, posts, trees, walls and the cones of the yard. */
  around(): Sense {
    const c = this.car, near = (z: number) => Math.abs(z - c.z) < 2, boxes: Box[] = [...this.stood.filter(q => near(q.z)), ...(this.o.parked ?? []).map(q => ({ x: q.x, y: q.y, h: q.h, len: 4.6, wid: 1.82 })), ...(this.solids?.() ?? [])], walls: [number, number, number, number][] = [];
    for (const a of this.traffic.near(c.x, c.y)) if (near(a.z)) boxes.push(a); for (const { t, b } of this.o.world.buildingsNear(c.x, c.y)) { const x = c.x - t.ox, y = c.y - t.oy; if (x < b.minx - 6 || x > b.maxx + 6 || y < b.miny - 6 || y > b.maxy + 6) continue; const r = b.rings[0]; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) walls.push([r[j] + t.ox, r[j + 1] + t.oy, r[i] + t.ox, r[i + 1] + t.oy]); }
    return sense(c, { boxes, posts: this.lamps, walls });
  }
  /** Metres to a thing right in front of the nose. */
  get nose() { return nearest(this.around().front); }

  /** Fault in a crash with traffic. You are clear when you stood still, or when you held your lane and the other car ran into your rear or moved across in front of you. */
  private rammed: { a: Agent; t: number } | null = null;
  private notYours(a: Agent, toward: number) {
    const c = this.car, dx = a.x - c.x, dy = a.y - c.y, f = dx * Math.cos(c.heading) + dy * Math.sin(c.heading); if (this.rammed && this.rammed.a === a && this.t - this.rammed.t < 5) return true; if (Math.abs(c.vx) < .5 && toward > .5) return true;
    if (c.vx < 0 || !this.pos || !this.monitor.clean(6)) return false; return f < -c.spec.length * .3 && toward > 0 || this.traffic.time - a.cut < 3.5 && toward > .3;
  }
  private collide() {
    const c = this.car, s = c.spec; this.touch?.(c);
    for (const a of this.traffic.near(c.x, c.y)) {
      if (Math.abs(a.z - c.z) > 2.2 || Math.hypot(a.x - c.x, a.y - c.y) > (a.len + s.length) / 2 + .5) continue;
      const q = boxHit(c.x, c.y, c.heading, s.length, s.width, a.x, a.y, a.h, a.len, a.wid); if (!q) continue;
      const vn = (Math.cos(a.h) * q.nx + Math.sin(a.h) * q.ny) * a.v, hit = c.hit(q.nx, q.ny, q.d + .005, c.x - q.nx * s.width / 2, c.y - q.ny * s.width / 2, 'vehicle', vn, .1);
      if (hit > .8 && this.notYours(a, vn)) { c.contacts[c.contacts.length - 1].other = true; if (this.rammed?.a !== a) this.events.push({ t: 'tip', key: 'other_driver_hit' }); this.rammed = { a, t: this.t }; }
      if (hit > .5) { a.crashed = Math.max(a.crashed, 3 + hit); a.v *= .4; this.events.push({ t: 'impact', speed: hit, kind: 'vehicle' }); }
    }
    for (const q of this.o.parked ?? []) { const b = boxHit(c.x, c.y, c.heading, s.length, s.width, q.x, q.y, q.h, 4.6, 1.82); if (b) { const v = c.hit(b.nx, b.ny, b.d + .005, c.x - b.nx * s.width / 2, c.y - b.ny * s.width / 2, 'vehicle'); if (v > .5) this.events.push({ t: 'impact', speed: v, kind: 'vehicle' }); } }
    for (const q of this.stood) { const b = Math.abs(q.z - c.z) < 2 && boxHit(c.x, c.y, c.heading, s.length, s.width, q.x, q.y, q.h, q.len, q.wid); if (b) { const v = c.hit(b.nx, b.ny, b.d + .005, c.x - b.nx * s.width / 2, c.y - b.ny * s.width / 2, 'vehicle'); if (v > .5) this.events.push({ t: 'impact', speed: v, kind: 'vehicle' }); } }
    for (const l of this.lamps) {
      const dx = l.x - c.x, dy = l.y - c.y, ch = Math.cos(c.heading), sh = Math.sin(c.heading), f = dx * ch + dy * sh, w = -dx * sh + dy * ch, hf = s.length / 2 + l.r, hw = s.width / 2 + l.r; if (Math.abs(f) > hf || Math.abs(w) > hw) continue;
      const a = hf - Math.abs(f), k = hw - Math.abs(w), g = a < k ? -Math.sign(f) : -Math.sign(w), nx = a < k ? ch * g : -sh * g, ny = a < k ? sh * g : ch * g, v = c.hit(nx, ny, Math.min(a, k) + .01, l.x, l.y, 'object'); if (v > .5) this.events.push({ t: 'impact', speed: v, kind: 'object' });
    }
  }

  private tick(dt: number, raw: Controls, env: Env) {
    const c = this.car; this.t += dt; this.locate(); const p = this.pos, v = Math.abs(c.vx); this.traffic.step(dt, this.player());
    if ((this.lampT -= dt) < 0) { this.lampT = .25; this.lamps = []; for (const t of this.o.world.tiles.values()) if (c.x > t.ox - 40 && c.x < t.ox + 1040 && c.y > t.oy - 40 && c.y < t.oy + 1040) for (const l of t.street ? [t.lamps] : [t.lamps, t.palms]) for (const q of l) { const x = t.ox + q.x, y = t.oy + q.y; if (Math.abs(x - c.x) < 14 && Math.abs(y - c.y) < 14 && !(l === t.lamps && this.o.world.side.replaced(q, t.ox, t.oy))) this.lamps.push({ x, y, r: .12 }); } for (const e of this.o.world.edgesNear(c.x, c.y)) { const v = this.o.world.side.of(e), at = (q: { x: number; y: number }, z: number, r: number) => { if (Math.abs(q.x - c.x) < 14 && Math.abs(q.y - c.y) < 14 && Math.abs(z - c.z) < 2) this.lamps.push({ x: q.x, y: q.y, r }); }; for (const q of v.masts) at(q, q.z, .22); for (const q of v.columns) at(q, q.g, .75); } const near = this.o.world.parked; this.stood = near.cars(c.x, c.y, 18); for (const q of near.posts(c.x, c.y, 14)) if (Math.abs(q.z - c.z) < 2) this.lamps.push(q); for (const q of this.o.graph.gantries) if (Math.abs(q.x - c.x) < 60 && Math.abs(q.y - c.y) < 60) for (const l of layoutPortal(this.o.world, q)?.legs ?? []) if (!l.deck) this.lamps.push({ x: q.x + Math.sin(q.h) * l.lat, y: q.y - Math.cos(q.h) * l.lat, r: .4 }); }
    this.selfCancel();
    if (p) { this.roads.set(p.edge.name, (this.roads.get(p.edge.name) ?? 0) + v * dt); this.salik(p.edge.id); }

    const guided = this.nav, on = guided ? !guided.now.offRoute : null, before = c.contacts.length;
    for (const f of this.monitor.update({ dt, car: c, pos: p, ind: this.ind, belt: this.belt, lights: this.lights !== 'off', night: env.night, mirror: this.mirror, throttle: raw.throttle, brake: raw.brake, onRoute: on, practice: !!this.o.practice || !!this.bay, road: p ? this.o.graph.roadName(p.edge.id) : '' })) this.events.push({ t: 'finding', f });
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

  replan() { this.reroute(); this.reroutes = 0; this.events.length = 0; }
  private reroute() {
    const o = this.o, c = this.car; if (!o.dest) return; // The road under the wheels is known. A search by distance picks the exit beside you after you missed it, and the road above a tunnel.
    const p = this.pos, f = p ? o.graph.flags[p.edge.id] : 0, ok = p && f & EF.MAIN && !(f & (EF.PRIVATE | EF.CLOSED)) && Math.cos(c.heading - o.world.at(p.edge, p.dir, p.s, 0).h) > .3;
    const s: Snap | null = ok ? { edge: p.edge.id, dir: p.dir, s: p.s, x: c.x, y: c.y, d: 0 } : o.graph.snap(c.x, c.y, { heading: c.heading, radius: 400 }), to = o.graph.snap(o.dest.x, o.dest.y, { maxCls: 8 }); if (!s || !to) { this.events.push({ t: 'noroute' }); return; }
    const stops = this.via.map(q => o.graph.snap(q.x, q.y)).filter((q): q is Snap => !!q), r = stops.length ? o.graph.routeVia([s, ...stops, to], o.routeOpt) : o.graph.route(s, to, o.routeOpt); if (!r) { this.events.push({ t: 'noroute' }); return; }
    this.route = r; this.nav = new Navigator(o.graph, r); this.near.clear(); this.reroutes++; this.events.push({ t: 'reroute', route: r });
  }

  private arrival(v: number) {
    const d = this.o.dest!, c = this.car, dd = Math.hypot(d.x - c.x, d.y - c.y); this.via = this.via.filter(q => Math.hypot(q.x - c.x, q.y - c.y) > 45);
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
