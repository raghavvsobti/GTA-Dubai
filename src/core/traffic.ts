import { temperament } from './rhythm';
import { STRUCK } from './struck';
import { Guests } from './guest';
import { hyp, steady } from './hyp';
import { EF, type Dir, type Edge, type LanePos } from './types';
import { angle, laneCentre, type World } from './world';
import { light } from './signals';
import { boxHit } from './vehicle';
import { MODELS, pickModel } from './models';
import heavy from '../../data/vehicles_heavy.json';
import { crowd, Walkers, type Ped } from './walkers';
import { follow, key, lanesOf, rank, Ways, type Corner, type Join, type Move, type Pose, type Signal, type Step, type Way } from './ways';
export { mapLane } from './ways';
export type { Ped } from './walkers';

/** m/s: slower than this a car always stops before a person */ const BUMP = STRUCK.push / 3.6;
export type Kind = 'sedan' | 'suv' | 'hatch' | 'pickup' | 'van' | 'taxi' | 'bus' | 'truck' | 'motorcycle' | 'delivery' | 'police' | 'ambulance' | 'cyclist' | 'fire' | 'service' | /** the part of a truck or bus behind its hinge, never picked on its own */ 'trailer';
export const DIMS: Record<Kind, [len: number, wid: number]> = { sedan: [4.8, 1.84], suv: [4.95, 1.98], hatch: [4.0, 1.74], pickup: [5.35, 1.95], van: [5.2, 1.95], taxi: [4.85, 1.84], bus: [12, 2.55], truck: [8.6, 2.5], motorcycle: [2.1, .8], delivery: [2.1, .85], police: [4.95, 1.98], ambulance: [6, 2.1], cyclist: [1.8, .6], fire: [8.3, 2.5], service: [4.6, 1.8], trailer: [12, 2.55] };
/** Share of each kind on the road. Which model of a kind comes is up to data/vehicles.json and data/vehicles_heavy.json. */
const MIX: [Kind, number][] = [['suv', 34], ['sedan', 32], ['taxi', 9], ['pickup', 6], ['van', 6], ['delivery', 5], ['bus', 3], ['truck', 3], ['hatch', 2], ['motorcycle', 1], ['cyclist', .4], ['police', .4], ['service', .3], ['fire', .1]];
const BANS = (heavy as unknown as { bans: { id: string; roads: string[]; hours: [number, number][]; days?: number[] }[] }).bans;

/** A car's way through one junction, asked for in time to stop calmly. */
/** Random numbers from a seed. People and cars have their own, so a change in one does not change the other. */
const dice = (a: number) => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export interface Claim { e: Edge; d: Dir; w: Way; sig: Signal | null; /** odometer reading when the front is at the hold line */ start: number; go: boolean; /** let in because another car will be out in time; checked again until it is too late to stop */ soft: boolean; /** a long vehicle waits for a car it would touch */ wide?: boolean; /** what it waits for */ why: '' | 'light' | 'cars' | 'room' | 'you'; /** the car that is in the way */ by: Agent | null; /** when it was let in, and until when it stands back for others after it did not move */ at: number; not: number; /** since when it stands at the line and only other cars keep it there */ since: number; /** the car and this claim, for the lists of a step */ own: { a: Agent; c: Claim } | null }
export interface Agent {
  /** a part in a caper: the arcs it goes along, and its paint */ want?: Set<number>; rgb?: string;
  /** the driver flashes the lamps until then, performance.now() */ flash?: number; /** the driver is a body of his own now, so none is drawn in it */ nobody?: boolean; /** pushed by a crash: wrecks.ts moves it */ loose?: boolean; /** colour of a car that was parked, and its own number for the paint */ tint?: number; u?: number; /** where it is dented and how deep, see wrecks.ts */ dent?: number; /** stage of the damage, see burn.ts */ stage?: number; /** a blast has taken the panes */ open?: boolean;
  id: number; kind: Kind; /** index into MODELS, -1 without one */ model: number; /** the part behind the hinge; it is in `agents` too, as a car of its own that this one pulls. x, y, h and len of this one are the part in front */ rear: Agent | null; tow: Agent | null; /** roads just left, for the part behind */ trail: { e: Edge; d: Dir; l: number }[]; colour: number; edge: Edge; dir: Dir; s: number; lane: number; lat: number; v: number; a: number; len: number; wid: number;
  /** the roads that follow, planned far enough ahead to stop before each junction */ path: Step[]; claims: Claim[]; /** metres driven */ odo: number; tail: { e: Edge; d: Dir; l: number; at: number }; /** lanes of this road that lead where it goes */ ok: boolean[] | null; fixed: Edge | null;
  target: number; changing: number; wait: number; cool: number;
  /** driver: speed factor, headway s, max accel, politeness */ f: number; T: number; am: number; sloppy: boolean;
  x: number; y: number; z: number; h: number; pitch: number; rx: number; ry: number; braking: boolean; ind: -1 | 0 | 1; siren: boolean; hold: number; crashed: number; /** no sideways movement until then */ stay: number; /** has backed up a moment ago */ rest: number; /** speed and metres of making room for a player in R, and whether it used the horn for it */ give: number; gave: number; honked: boolean; /** when it last stood right behind or beside you because you stand in its way */ held: number; /** the car it waits for at a merge */ mon: Agent | null; /** who this car waits for while it stands, for finding rings */ on: Agent | null; /** goes first until then, because it was in a ring of cars that wait for each other */ pass: number; /** its path from here on, see along() */ run: { t: number; i: number; e: Edge; d: Dir; l: number; s: number; lat: number; h: number; rx: number; ry: number; /** poses worked out so far; the rest of p is from an earlier step */ n: number; p: Pose[] } | null; /** when it last moved across other lanes */ cut: number; /** stands for a red light or for people on a crossing */ due: boolean; /** what front() found last */ sees: { gap: number; v: number; o: Agent } | null;
  /** seconds left of passing a player who stands still */ slip: number; /** seconds left of pulling right for a player who faces it */ squeeze: number; /** seconds left of backing up for a player who stands in the way */ back: number; /** the car that holds this one up */ by: Agent | null; /** seconds left of leaving a stand-off */ free: number; /** may squeeze past the car that holds it up until then */ thin?: number; /** joins another lane until then, whoever comes has to let it in */ into: number;
}
export interface PlayerState { pos: LanePos | null; x: number; y: number; z: number; v: number; h: number; len: number; wid: number; ind: -1 | 0 | 1; /** -1 in R */ gear?: number }
export interface HazardEvent { kind: 'cut_in' | 'hard_brake' | 'late_exit' | 'emergency'; agent: Agent; t: number }
/** What a driver behind you keeps: when you stand, and when you are in R. */ const KEEP = 4.3, KEEP_R = 8;
interface Lead { gap: number; v: number; o: Agent | null }

const RATE = { empty: 0, light: .3, normal: .62, peak: 1, jam: 1.5 } as const;
/** how much traffic each road class draws */ const DRAW = [10, 9, 8, 6, 4, 1.2, .5, 1, .02], PULL = [9, 8, 7, 5, 3.2, .7, .4, .7];

/** A car whose way ends where the other one starts stands behind it. */ const behind = (w: Way, of: Way) => key(w.out.edge, w.out.dir) * 8 + w.lane === of.from;
/** Both leave by the same lane: one follows the other. */ const joins = (w: Way, of: Way) => w.lane === of.lane && w.out.edge === of.out.edge && w.out.dir === of.out.dir;
/** It stands and waits for a, or for the queue behind a. */ const mine = (o: Agent, a: Agent) => !!o.by && o.wait > 3 && (o.by === a || o.by.edge === a.edge && o.by.dir === a.dir && o.by.lane === a.lane && o.by.s < a.s);
/** what junctions() found */ const AHEAD = [0, 0]; const waits = (a: Agent) => { for (const c of a.claims) if (!c.go) return c; return undefined; };
/** Local microsimulation: IDM following, gap-checked lane changes, junctions entered only when the way through is free, signals, merges and pedestrians. Everything here is simulated, never live data. */
export class Traffic {
  /** What rain, fog and sand do to the drivers: share of speed they take off, seconds of distance they add. */ air = { slow: 0, gap: 0 };
  agents: Agent[] = []; events: HazardEvent[] = []; density: keyof typeof RATE = 'normal'; /** road names in the order of Edge.name: with them, and the hour and weekday (0 Sunday) of the game, trucks keep out of roads where they are banned */ names: readonly (readonly string[])[] | null = null; clock = { hour: 12, day: 2 }; /** cars at the busiest hour, see RATE */ max = 80; /** share of them who are out at this hour, see core/daily.ts */ out = 1; /** people on foot near you */ people = 60; /** every new car is one of these, null = the mix of the city */ only: Kind | null = null; radius = 360; mistakes = .4; readonly ways: Ways; readonly walkers: Walkers; private began = false;
  private lanes = new Map<number, Agent[]>(); private grid = new Map<number, Agent[]>(); private seq = 0; private t = 0; private emergencyT = 70; private live = new Map<number, { a: Agent; c: Claim }[]>(); private queue = new Map<number, { a: Agent; c: Claim }[]>(); private xing = new Map<number, Ped[]>();
  private rnd: () => number;
  constructor(private w: World, seed = 7) { this.ways = new Ways(w); this.rnd = dice(seed); this.walkers = new Walkers(w, dice(seed ^ 0x5bd1e995)); }
  /** children may walk with their parents: only where there are figures for them */ set families(v: boolean) { this.walkers.families = v; }
  get peds(): Ped[] { return this.walkers.peds; }
  set peds(l: Ped[]) { this.walkers.peds = l; }
  private feet(p: PlayerState) { return { clear: (q: Ped) => this.crossable(q, p) }; }

  signalFor(e: Edge, d: Dir) { return this.ways.signal(e, d); }
  lightFor(e: Edge, d: Dir) { const s = this.ways.signal(e, d); return s ? { ...light(s.c, s.phase, this.t), s: s.s, id: s.c.id } : null; }
  get time() { return this.t; }
  reset() { this.agents = []; this.peds = []; this.events = []; this.horns = []; this.began = false; this.mine = null; }

  private stays(o: Agent, me: { x: number; y: number }) { const a = o.tow ?? o; return this.w.edges.get(a.edge.id) === a.edge && hyp(a.x - me.x, a.y - me.y) < this.radius * 1.08 && (!o.tow || this.w.edges.get(o.edge.id) === o.edge); }
  private index(p: PlayerState) {
    this.ways.sync(); this.lanes.clear(); this.grid.clear(); this.live.clear(); this.queue.clear(); this.xing.clear();
    const me = this.eye ?? p; for (const o of this.agents) if (!this.stays(o, me)) { this.agents = this.agents.filter(o => this.stays(o, me)); break; }
    for (const a of this.agents) { if (!a.loose || a.lane >= 0) put(this.lanes, key(a.edge, a.dir), a); put(this.grid, gk(a.x, a.y), a); for (const c of a.claims) if (c.go) put(this.live, c.w.zone.id, c.own ??= { a, c }); else if (c.start - a.odo < 90) put(this.queue, c.w.zone.id, c.own ??= { a, c }); else break; }
    for (const l of this.lanes.values()) for (let i = 1; i < l.length; i++) { const a = l[i]; let j = i; while (j > 0 && l[j - 1].s > a.s) { l[j] = l[j - 1]; j--; } l[j] = a; } for (const q of this.peds) if (q.cross && q.waitT < 0) put(this.xing, q.e.id, q);
    const G = this.guests; if (G.at) { put(this.grid, gk(G.body.x, G.body.y), G.body); for (const [id, q] of G.cross) put(this.xing, id, q); }
    for (const b of this.extra) put(this.grid, gk(b.x, b.y), b);
  }
  /** all cars in the squares round this one, for one step of one car */ private beside: Agent[] = [];
  near(x: number, y: number, o: Agent[] = []): Agent[] { /* a list cut to nothing first would grow from the start each time */ let n = 0; const i = Math.floor(x / 30), j = Math.floor(y / 30); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const l = this.grid.get(a * 100003 + b); if (l) for (let c = 0; c < l.length; c++) o[n++] = l[c]; } if (o.length !== n) o.length = n; return o; }
  /** a car that cannot stop in time does hit you on foot, see struck.ts. Off: it always stops */ strikes = false;
  /** You on foot, see guest.ts, and the place that the streets fill up around: yours, not that of your car. */ readonly guests = new Guests(); eye: { x: number; y: number; h: number } | null = null;
  /** Far enough away, or behind your back, so nobody sees a car come or go. */
  private thin = false;
  private unseen(x: number, y: number, p: { x: number; y: number; h: number }) { p = this.eye ?? p; const dx = x - p.x, dy = y - p.y, d = hyp(dx, dy); return d > 175 && (d > 270 || (dx * Math.cos(p.h) + dy * Math.sin(p.h)) / d < .5); }

  /** short horn of a car that cannot make room for a player in R. Not a hazard, so it is not in `events` */ horns: { agent: Agent; t: number }[] = [];
  /** you are in R, and how fast you drive backwards */ private inR = false; private rv = 0;
  step(dt: number, p: PlayerState, fill = false) {
    this.t += dt; this.inR = (p.gear ?? 1) < 0; this.rv = this.inR ? p.v : 0; if (this.inR) p = { ...p, v: 0 }; const M = this.mine; if (M) { if (this.t - M.t > dt * 1.5) { M.a.odo += p.v * dt; M.a.v = Math.max(0, p.v); } if (M.a.odo - M.c.start > M.c.w.n || M.a.odo < M.c.start && this.t - M.t > dt * 2.5 || this.t - M.t > 25) this.mine = null; } this.index(p); if (this.mine) put(this.live, this.mine.c.w.zone.id, this.mine); const want = Math.round(this.max * RATE[this.density]);
    for (let i = 0; i < (fill ? want * 8 : 3) && this.agents.length < want; i++) this.spawn(p, fill);
    if (fill) { // Nobody starts right behind you: you may want to back out first.
      this.index(p); const q = p.pos; if (q) for (let l = 0; l < lanesOf(q.edge, q.dir); l++) for (let b; (b = this.behind(q.edge, q.dir, l, q.s, null, p, 60 + p.len, undefined, true)?.o);) { const g = b.tow ?? b; this.agents = this.agents.filter(a => a !== g && a !== g.rear); this.index(p); }
    } else if (this.agents.length > want + 6) { const i = this.agents.findIndex(a => !a.want && !a.rear && !a.tow && this.unseen(a.x, a.y, p)); if (i >= 0) this.agents.splice(i, 1); }
    // Once a second: is the road you look at too empty? Then new cars start there, and one far behind you makes room.
    if (!fill && Math.floor(this.t) !== Math.floor(this.t - dt)) { const o = this.eye ?? p, cx = Math.cos(o.h), cy = Math.sin(o.h); let n = 0; for (const a of this.agents) { const dx = a.x - o.x, dy = a.y - o.y, d = hyp(dx, dy); if (d < 250 && (dx * cx + dy * cy) > d * .83) n++; } this.thin = n < want * .12; if (this.thin && this.agents.length >= want - 2) { const i = this.agents.findIndex(a => !a.want && !a.rear && !a.tow && (a.x - o.x) * cx + (a.y - o.y) * cy < 0 && hyp(a.x - o.x, a.y - o.y) > 220); if (i >= 0) this.agents.splice(i, 1); } }
    this.emergencyT -= dt; if (this.emergencyT < 0 && this.density !== 'empty') { this.emergencyT = 150 + this.rnd() * 160; this.emergency(p); }
    this.turnNo++; for (const a of this.agents) if (!a.tow && !a.loose) { if (this.rests(a, p)) a.wait += dt; else this.drive(a, dt, p); } if (Math.floor(this.t) !== Math.floor(this.t - dt)) this.rings(p);
    const on = p.pos ? p.pos.edge.cls : 9; this.walkers.guests = this.guests.walk; this.walkers.step(dt, this.eye ?? p, Math.round(this.density === 'empty' ? Math.min(6, this.people) : this.people * this.out * crowd((this.eye ?? p).x, (this.eye ?? p).y) * (on < 2 ? .5 : 1)), fill || !this.began, this.feet(p)); this.began = true;
    while (this.events.length && this.t - this.events[0].t > 12) this.events.shift(); while (this.horns.length && this.t - this.horns[0].t > 12) this.horns.shift();
  }

  /** A car with a part to play: this model at this place of the road, and it goes along these arcs. It keeps every rule of the others. */
  cast(p: PlayerState, o: { model: number; e: Edge; dir: Dir; s: number; arcs: Iterable<number>; f?: number; rgb?: string }): Agent | null { const a = this.spawn(p, true, undefined, o); if (!a) return null; a.want = new Set(o.arcs); if (o.f) a.f = o.f; a.rgb = o.rgb; a.sloppy = false; this.route(a, false); return a; }
  /** Another way for a car with a part, from where it is. */ aim(a: Agent, arcs: Iterable<number>) { a.want = new Set(arcs); if (!a.loose) this.route(a, false); }
  /** Bodies of others that the drivers stop for: police cars in a chase, see src/game/police. They are not in `agents`. */ extra: Agent[] = [];
  /** One patrol car among the others, out of sight. */ patrol(p: PlayerState): Agent | null { return this.spawn(p, false, 'police'); }
  private spawn(p: PlayerState, fill: boolean, forced?: Kind, part?: { model: number; e: Edge; dir: Dir; s: number }): Agent | null {
    const me = this.eye ?? p; // Half of the new cars start on the road ahead, out of clear sight, and most of them come towards you, so the road you look at is as full as the one behind you.
    const front = this.rnd() < (this.thin ? .9 : .5), ang = front ? me.h + (this.rnd() - .5) * 1.3 : this.rnd() * 6.283, m = fill ? 18 : 175, r = m + this.rnd() * (this.radius - m), c = this.w.edgesNear(me.x + Math.cos(ang) * r, me.y + Math.sin(ang) * r).filter(e => e.cls <= 7 && !(e.flags & (EF.PRIVATE | EF.UNPAVED)) && e.len > 14);
    const comes = (e: Edge, d: Dir) => { const q = this.w.at(e, d, e.len / 2, 0); return (me.x - q.x) * Math.cos(q.h) + (me.y - q.y) * Math.sin(q.h) > 0; };
    if (!c.length && !part) return null; let sum = 0; const mine = p.pos ? p.pos.edge.name : -1, wt = c.map(e => { const q = PULL[e.cls] * (e.lf + e.lb) * Math.min(e.len, 120) * (mine >= 0 && e.name === mine ? 5 : 1) * (front && e.flags & EF.ONEWAY && !comes(e, 1) ? .3 : 1); sum += q; return q; }); let u = this.rnd() * sum, k = 0; while ((u -= wt[k]) > 0 && k < c.length - 1) k++;
    const e = part?.e ?? c[k], dir: Dir = part ? part.dir : e.flags & EF.ONEWAY || this.rnd() < (front ? comes(e, 1) ? .85 : .15 : .5) ? 1 : -1, n = dir === 1 ? e.lf : e.lb; if (!n || this.ways.interior(e) || this.ways.flat(e) || this.ways.blind(e, dir)) return null;
    let kind: Kind = forced ?? this.only ?? pick(MIX, this.rnd()); if (e.cls < 3 && kind === 'cyclist') kind = 'sedan'; let model = pickModel(kind, this.seq + 1, e.cls); if (part) { model = part.model; kind = 'van'; } else if (this.shut(e, model)) model = pickModel(kind = 'van', this.seq + 1);
    const S = MODELS[model], wid = S?.wid ?? DIMS[kind][1], all = S?.len ?? DIMS[kind][0], len = S?.hinge ?? all, tail = all - len, heavy = all > 6.5, slowKind = heavy || kind === 'cyclist' || kind === 'delivery', lane = slowKind ? n - 1 : Math.floor(this.rnd() * n), z = this.ways.zoneAt(e, dir), room = e.len - len / 2 - (z ? this.ways.hold(e, dir) + 2 : 0), s = part?.s ?? all + this.rnd() * (e.len - all), pose = this.w.at(e, dir, s, laneCentre(e, dir, lane)), d = hyp(pose.x - me.x, pose.y - me.y), own = this.ways.own(e, dir, lane); if (s > room || s < own[0] + len / 2 + tail || s > own[1] - len / 2 || !part && (d < m || d > this.radius) || !fill && !this.unseen(pose.x, pose.y, p)) return null;
    const f = heavy ? .78 : kind === 'cyclist' ? .3 : kind === 'delivery' ? .85 : .88 + this.rnd() * .2; let v = Math.min(this.limit(e) * f, kind === 'cyclist' ? 5 : 99) * (this.density === 'jam' ? .3 : this.density === 'peak' ? .6 : .85); if (z) v = Math.min(v, Math.sqrt(3 * (room - s)));
    const A = this.ahead(e, dir, lane, s, null, [], p, 60), B = this.behind(e, dir, lane, s, null, p, 60); if (A && A.gap < len / 2 + 5 + v * .7 + Math.max(0, v - A.v) * 2 || B && B.gap < len / 2 + tail + 5 + B.v * .7 + Math.max(0, B.v - v) * 2) return null; const back = tail ? this.w.at(e, dir, s - all / 2, laneCentre(e, dir, lane)) : null; for (const q of back ? [pose, back] : [pose]) for (const o of this.near(q.x, q.y)) if (Math.abs(o.z - q.z) < 3 && boxHit(o.x, o.y, o.h, o.len + 2, o.wid + .3, q.x, q.y, q.h, (q === back ? tail : len) + 2, wid + .3)) return null;
    /* a ramp lies on the road beside it long before both meet: nobody starts close behind or in front of a car that drives there on the other road */ { const hx = Math.cos(pose.h), hy = Math.sin(pose.h); for (const o of this.near(pose.x, pose.y)) { if (o.edge === e || Math.abs(o.z - pose.z) > 3 || Math.cos(o.h - pose.h) < .9) continue; const dx = o.x - pose.x, dy = o.y - pose.y, f = dx * hx + dy * hy, l = Math.abs(dy * hx - dx * hy), gap = Math.abs(f) - (o.len + len) / 2 - (f < 0 ? tail : 0); if (l < (o.wid + wid) / 2 + .4 && gap < 5 + v * .7 + Math.max(0, f > 0 ? v - o.v : o.v - v) * 2) return null; } }
    const a: Agent = { id: ++this.seq, kind, model, rear: null, tow: null, trail: [], colour: paint(this.rnd()), edge: e, dir, s, lane, lat: laneCentre(e, dir, lane), v, a: 0, len, wid, path: [], claims: [], odo: 0, tail: { e, d: dir, l: lane, at: e.len - s }, ok: null, fixed: null, target: lane, changing: 0, wait: 0, cool: 2 + this.rnd() * 5, f, T: .95 + this.rnd() * .7, am: heavy ? .9 : kind === 'cyclist' ? .6 : 1.6 + this.rnd() * .9, sloppy: this.rnd() < .12, x: pose.x, y: pose.y, z: pose.z, h: pose.h, pitch: 0, rx: pose.x - Math.cos(pose.h) * len * .3, ry: pose.y - Math.sin(pose.h) * len * .3, braking: false, ind: 0, siren: false, hold: 0, crashed: 0, run: null, due: false, sees: null, stay: 0, rest: 0, give: 0, gave: 0, honked: false, held: -9, mon: null, on: null, pass: 0, cut: -99, slip: 0, squeeze: 0, back: 0, by: null, free: 0, thin: 0, into: 0 };
    this.grow(a, 60 + v * 4); const C = this.ahead(e, dir, lane, s, a, a.path, p, 90); if (C && C.gap < len / 2 + 6 + v * .7 + Math.max(0, v * v - C.v * C.v) / 4) return null; if (a.claims[0]) a.v = Math.min(v, Math.sqrt(3 * Math.max(0, a.claims[0].start - 2)));
    steady('car', a); this.settle(a); this.agents.push(a); const l = put(this.lanes, key(e, dir), a); l.sort((q, w) => q.s - w.s); put(this.grid, gk(a.x, a.y), a);
    if (back) { const r: Agent = { ...a, id: ++this.seq, kind: 'trailer', model: -1, tow: a, path: [], claims: [], trail: [], tail: { ...a.tail }, s: s - all / 2, len: tail, x: back.x, y: back.y, z: back.z, h: back.h, rx: back.x - Math.cos(back.h) * tail * .25, ry: back.y - Math.sin(back.h) * tail * .25 }; a.rear = r; this.agents.push(r); l.push(r); l.sort((q, w) => q.s - w.s); put(this.grid, gk(r.x, r.y), r); } return a;
  }
  /** A road this vehicle keeps out of: too small for it, or closed to trucks at this hour. */
  private shut(e: Edge, model: number): boolean { if (this.ways.flat(e)) return true; const m = MODELS[model]; if (!m) return false; if (m.roads && (e.cls < m.roads[0] || e.cls > m.roads[1])) return true; if (!m.ban || !this.names || e.name < 0) return false; const { hour, day } = this.clock, n = this.names[e.name]?.[0]; return !!n && BANS.some(b => b.id === m.ban && b.roads.includes(n) && (!b.days || b.days.includes(day)) && b.hours.some(([a, z]) => hour >= a && hour < z)); }
  /** The part behind the hinge follows the one in front, its wheels cut the corner a little. */
  private haul(a: Agent) {
    const r = a.rear!, K = r.len * .75, hx = a.x - Math.cos(a.h) * a.len / 2, hy = a.y - Math.sin(a.h) * a.len / 2, h = Math.atan2(hy - r.ry, hx - r.rx); r.rx = hx - Math.cos(h) * K; r.ry = hy - Math.sin(h) * K; r.x = hx - Math.cos(h) * r.len / 2; r.y = hy - Math.sin(h) * r.len / 2; r.h = h; r.z = a.z; r.pitch = a.pitch; r.v = a.v; r.a = a.a; r.wait = a.wait; r.braking = a.braking; r.ind = a.ind; r.crashed = a.crashed;
    let s = a.s - (a.len + r.len) / 2, e = a.edge, d = a.dir, l = a.lane; for (const t of a.trail) { if (s >= 0) break; e = t.e; d = t.d; l = t.l; s += e.len; } r.edge = e; r.dir = d; r.lane = l; r.s = Math.max(0, s); const q = this.w.project(e, r.x, r.y); r.lat = d === 1 ? q.lat : -q.lat; r.changing = a.changing;
  }
  private limit(e: Edge) { return Math.max(e.speed, 20) / 3.6 * (e.flags & EF.ROUNDABOUT ? .6 : e.cls >= 5 ? .8 : 1); }

  /** Choose where to go next. The lane a car is in counts, and more so the closer the junction is. */
  private pick(a: Agent, M: Move[], e: Edge, l: number, left: number): Move {
    if (M.length === 1) return M[0]; let sum = 0; const wt = M.map(m => { const x = m.hops[m.hops.length - 1], q = x.edge; let k = DRAW[Math.min(8, q.cls)] * Math.exp(-Math.abs(m.turn) * .9); if (q.name >= 0 && q.name === e.name && !(e.flags & EF.ROUNDABOUT)) k *= 3; if (q.flags & EF.LINK && !(e.flags & EF.LINK)) k *= .35; if (Math.abs(m.turn) > 2.4) k *= .06; if (this.ways.blind(q, x.dir)) k *= e === a.edge && left < 60 ? .001 : 1e-7; else if (this.shut(q, a.model)) k *= .001; if (a.want?.has(q.id * 2 + (x.dir === 1 ? 0 : 1))) k *= 1e6; if (a.rear && Math.abs(m.turn) > 1) k *= .2; if (this.packed(q, x.dir)) k *= .1;
      if (m.ok[l] === false) { let n = 9; m.ok.forEach((g, i) => { if (g) n = Math.min(n, Math.abs(i - l)); }); k *= left < 40 + n * 50 || e !== a.edge ? .0001 : .5 ** n; } sum += k; return k; });
    let u = this.rnd() * sum, k = 0; while ((u -= wt[k]) > 0 && k < M.length - 1) k++; return M[k];
  }
  /** A road full of cars that stand: drivers who have the choice take another one. */
  private packed(e: Edge, d: Dir) { const L = this.lanes.get(key(e, d)); if (!L) return false; let m = 0; for (const o of L) if (o.v < 1) m += o.len + 3; return m > Math.min(e.len, 90) * lanesOf(e, d) * .5; }
  /** Plans on until the path is H metres long. Keeps to `feed`, the plan from before, as far as the lane allows it. */
  private grow(a: Agent, H: number, feed?: Step[], had?: Claim[]) {
    const T = a.tail, bare = !a.path.length; while (T.at - a.odo < H && a.path.length < 40) {
      const { e, d, l } = T, M = this.ways.moves(e, d); if (!M.length) break; let m: Move | undefined;
      if (feed?.length) { const F = feed; m = M.find(q => (q.ok[l] || e === a.edge) && q.hops.every((s, i) => F[i]?.edge === s.edge && F[i].dir === s.dir)); feed = m ? F.slice(m.hops.length) : undefined; } m ??= this.pick(a, M, e, l, T.at - a.odo);
      const z = this.ways.zoneAt(e, d); if (z) { const hold = this.ways.hold(e, d), w = this.ways.way(e, d, l, m.hops, z, hold, a.len, a.wid, a.rear?.len), start = T.at - hold - a.len / 2; a.claims.push(steady('claim', { e, d, w, sig: this.ways.main(e, d) ?? null, start, go: !!had?.some(c => c.go && c.w === w && Math.abs(c.start - start) < 3), soft: true, wide: false, why: '', by: null, at: this.t, not: 0, since: Infinity, own: null })); }
      for (const s of m.hops) { a.path.push(s); T.l = this.ways.hop(T.e, T.d, T.l, s); T.e = s.edge; T.d = s.dir; T.at += s.edge.len; }
    }
    if (bare && a.path.length) this.settle(a); /* a long road is entered before the plan for its end is made */
  }
  /** Plans again from this road on, after a lane change or when the lane does not fit the plan. */
  private route(a: Agent, keep: boolean) { const feed = keep ? a.path : undefined, had = a.claims; a.path = []; a.claims = had.filter(c => c.go && c.start <= a.odo); a.tail = { e: a.edge, d: a.dir, l: a.lane, at: a.odo + a.edge.len - a.s }; this.grow(a, 60 + a.v * 2, feed, had); this.settle(a); }
  /** Which lanes of this road serve the plan, and the lane to aim for. */
  private settle(a: Agent) {
    a.ok = null; a.target = a.lane; if (a.claims.some(c => c.go && c.start <= a.odo) || !a.path.length) return; const m = this.ways.moves(a.edge, a.dir).find(q => q.hops.every((s, i) => a.path[i]?.edge === s.edge && a.path[i].dir === s.dir)); if (!m) return; a.ok = m.ok;
    // A lane that ends: move over to the one that goes on.
    let to = a.lane; if (!this.ways.zoneAt(a.edge, a.dir)) for (const f of this.ways.joins(a.edge, a.dir, a.lane, a.path[0])) if (f.edge === a.edge && f.dir === a.dir && !f.first) to = f.lane;
    if (!a.ok[to]) { let b = 99; a.ok.forEach((g, i) => { if (g && Math.abs(i - a.lane) < Math.abs(b - a.lane)) b = i; }); if (b < 99) to = b; } a.target = to;
  }

  /** The next car or the player in a lane, along the planned path. gap runs from s to the rear of that car. */
  private ahead(e: Edge, d: Dir, lane: number, s: number, self: Agent | null, path: Step[], p: PlayerState, reach: number): Lead | null {
    let off = -s, ce = e, cd = d, cl = lane, from = s;
    for (let hop = 0; hop < 12; hop++) {
      let best: Lead | null = null; const L = this.lanes.get(key(ce, cd)), y = laneCentre(ce, cd, cl);
      if (L) for (const o of L) if (o !== self && (!self || o.tow !== self) && o.s > from && (o.lane === cl || o.changing && Math.abs(o.lat - y) < (o.wid + 1.9) / 2)) { best = { gap: off + o.s - o.len / 2, v: o.v, o }; break; }
      const q = p.pos; if (q && q.edge === ce && q.dir === cd && q.s > from && Math.abs(q.lat - y) < (p.wid + 1.9) / 2) { const g = off + q.s - p.len / 2; if (!best || g < best.gap) best = { gap: g, v: p.v, o: null }; }
      if (best) return best; off += ce.len; if (off > reach) return null; const nx = path[hop] ?? this.ways.succ(ce, cd)[0]; if (!nx) return null; cl = this.ways.hop(ce, cd, cl, nx); ce = nx.edge; cd = nx.dir; from = -20;
    }
    return null;
  }
  /** The next car or the player behind a point in a lane, on any road that leads there. gap runs from its front to s. */
  private behind(e: Edge, d: Dir, lane: number, s: number, self: Agent | null, p: PlayerState, reach: number, to?: Edge, cars = false): Lead | null {
    let best: Lead | null = null; const L = this.lanes.get(key(e, d)), y = laneCentre(e, d, lane); if (L) for (let i = L.length - 1; i >= 0; i--) { const o = L[i]; if (o !== self && (!self || o.tow !== self) && o.s <= s && (o.lane === lane || o.changing && Math.abs(o.lat - y) < (o.wid + 1.9) / 2) && (!to || o.path[0]?.edge === to)) { best = { gap: s - o.s - o.len / 2, v: o.v, o }; break; } }
    const q = p.pos; if (!cars && q && q.edge === e && q.dir === d && q.s <= s && Math.abs(q.lat - y) < (p.wid + 1.9) / 2) { const g = s - q.s - p.len / 2; if (!best || g < best.gap) best = { gap: g, v: p.v, o: null }; }
    if (best || s > reach) return best && best.gap < reach ? best : null; for (const q of this.ways.pred(e, d)) { const st = this.ways.succ(q.edge, q.dir).find(k => k.edge === e && k.dir === d); if (st) for (let j = 0; j < lanesOf(q.edge, q.dir); j++) if (this.ways.hop(q.edge, q.dir, j, st) === lane) { const r = this.behind(q.edge, q.dir, j, q.edge.len, self, p, reach - s, e, cars); if (r && (!best || r.gap + s < best.gap)) best = { ...r, gap: r.gap + s }; } } return best;
  }

  /** May this car enter the junction? Its whole way through must be free of cars that are in it or have the right of way, with room to stand behind it. `d` is the way to the hold line. */
  /** It has stood for long and is not on your way: it waits for something else, or for you. */ private idle(a: Agent, w: Way, o: Agent) { return a.wait > 12 && o.v < .3 && o.wait > 12 && !this.lies(w, o); }
  private admit(a: Agent, c: Claim, d: number, p: PlayerState): boolean {
    const z = c.w.zone, W = this.ways, can = d > a.v * a.v / 5; c.soft = c.wide = false; c.by = null; c.why = 'light'; if (a.id >= 0 && this.stopLight(a, c.sig, d)) { c.since = Infinity; return false; } c.why = 'cars'; if (d < 4 && c.since === Infinity) c.since = this.t; /* -1 is you, who read the light yourself */ if (a.id >= 0 ? this.t < a.pass : this.t < this.pass) { c.why = ''; return true; }
    for (const g of this.live.get(z.id) ?? []) { if (g.a.id === a.id) continue; /* the car before you goes round a tight corner: its tail still swings back over the place behind it */ if (g.c.w.from === c.w.from && a.id >= 0 && d > 0 && Math.abs(g.c.w.turn) > 1 && !(c.e.flags & EF.ROUNDABOUT) && g.a.odo - g.c.start < g.c.w.outAt + g.a.len / 2 + 3) { if (g.a.v < 2.5) { c.by = g.a; return false; } c.soft = true; }
      if (g.c.w.from === c.w.from || behind(g.c.w, c.w) || mine(g.a, a)) continue; const k = W.clash(c.w, g.c.w); if (!k) continue; const at = g.a.odo - g.c.start; if (at > k.b1 || g.a.v < .3 && g.a.wait > 3 && at < k.b0 - 1 && at > 0 && g.a.id >= 0 /* it stands before the place where you cross */ || this.idle(a, c.w, g.a)) continue; /* it goes where you go and has passed the place where you join: drive in behind it */ if (joins(g.c.w, c.w) && g.a.v > 2.5 && at > k.b0 + g.a.len + (g.a.rear?.len ?? 0) + 3) { c.soft = true; continue; } if (g.a.v > 2.5 && (k.b1 - at) / Math.min(g.a.v, Math.abs(g.c.w.turn) > .6 ? 3.5 : 9) + 1.5 < (Math.max(0, d) + k.a0) / Math.max(a.v, 3.5)) { c.soft = true; continue; } c.by = g.a.id < 0 ? this.me : g.a; return false; }
    // Somebody who waits at this junction stands right in front of you: that car goes first.
    const b = a.by; if (b && b.v < .3 && b.by !== a && d > 0 && b.claims.some(q => !q.go && q.w.zone === z) && !this.idle(a, c.w, b)) { c.by = b; return false; }
    // You have waited at the line for some time: who can still stop lets you in.
    const w = this.asks; if (w && a.id >= 0 && !a.siren && can && this.t - w.t < .5 && this.turn(w.since, 10) && w.w.zone === z && w.w.from !== c.w.from && !behind(w.w, c.w) && W.clash(c.w, w.w)) { c.by = this.me; return false; }
    // Who is nearer in your lane goes first, unless it still waits at the junction before this one.
    for (const g of this.queue.get(z.id) ?? []) {
      if (g.a === a || g.c.go || g.c.wide && g.c.by === a || behind(g.c.w, c.w) || g.c.w.from !== c.w.from && mine(g.a, a)) continue; const o = g.a, far = g.c.start - o.odo; if (g.c.w.from === c.w.from) { if (far < d - .1 && o.claims.find(q => !q.go) === g.c) { c.by = o; return false; } continue; } if (g.c.sig && !o.siren && light(g.c.sig.c, g.c.sig.phase, this.t).state !== 'green') continue;
      // Who has waited much longer goes first: at a junction the one who wants the same lane, even from a small road, and after 40 s anybody; in a roundabout anybody at its edge, as long as there is room for that car in the ring, or the ring would lock itself.
      const stood = this.t - g.c.since, ringed = !!(g.c.e.flags & EF.ROUNDABOUT); /* a car in the ring that had to stop keeps its right */ if (ringed && !(c.e.flags & EF.ROUNDABOUT) && can && !a.siren && far < 4 && stood > 1 && stood < 60 && g.c.why === 'cars' && W.clash(c.w, g.c.w) && !this.lies(g.c.w, a)) { c.by = o; return false; }
      if (can && !a.siren && far < 4 && stood > 15 && (stood < 90 || stood % 30 < 15) && g.c.since < c.since - 8 && o.hold <= 0 && o.crashed <= 0 && o.back <= 0 && (c.e.flags & EF.ROUNDABOUT ? stood > 20 && stood % 20 < (o.len > 7 && stood > 60 ? 16 : 10) /* a bus needs a long gap */ && g.c.why === 'cars' && W.clash(c.w, g.c.w) && this.space(g.c.w, o, p) : joins(g.c.w, c.w) || stood > 40 && W.clash(c.w, g.c.w)) && !this.lies(g.c.w, a)) { c.by = o; return false; }
      /* a long vehicle would sweep over the place where that car waits: the car goes first */ if (a.len > 7 && can && a.wait < 25 && far < 4 && o.v < 1 && this.brush(c.w, o)) { c.by = o; c.wide = true; return false; }
      const old = !(c.e.flags & EF.ROUNDABOUT) && !(a.id < 0 && w && this.turn(w.since, 10)) && this.turn(g.c.since, g.c.sig ? 5 : 15) && far < 4 && g.c.why === 'cars' && (g.c.since < c.since || g.c.since === c.since && o.id < a.id), own = c.w.rank, his = g.c.w.rank, beside = g.c.e === c.e && g.c.d === c.d; if (beside && a.len > 7 && this.brush(c.w, o)) { c.by = o; return false; } const major = o.siren || beside && g.c.w.from > c.w.from && c.w.turn < g.c.w.turn - .2 || !a.siren && a.wait < 18 && !beside && (his < own - .4 || his <= own && c.w.turn > .6 && Math.abs(g.c.w.turn) < .6); if (!(old && can) && !major) continue;
      const k = W.clash(c.w, g.c.w); if (!k) continue; if (old && can && !this.idle(a, c.w, o)) { c.by = o; return false; } if (o.v < .5 && o.wait > 2 || g.c.why === 'room') continue;
      const me = (Math.max(0, d) + (joins(g.c.w, c.w) ? Math.min(k.a1, k.a0 + a.len + (a.rear?.len ?? 0) + 4) : k.a1)) / Math.max(a.v + 1.5, 4) + (a.v < 1 ? 1 : 0), him = (Math.max(0, far) + k.b0) / Math.max(o.v, 2); if (him < me + .7 && him < 7) { c.by = o; return false; }
    }
    c.why = 'you'; if (a.id >= 0 && this.yours(a, c, d, p)) { c.by = this.me; return false; } for (const s of c.w.hops) if (this.xing.get(s.edge.id)?.some(q => Math.abs(q.to - q.lat) > .8)) return false;
    // A roundabout that fills up locks itself: into it only with room to stand, and with some more while it stands still.
    c.why = 'room'; const ring = c.w.hops.some(q => q.edge.flags & EF.ROUNDABOUT) && !(c.e.flags & EF.ROUNDABOUT), out = c.w.out, tight = ring || out.edge.len < 45 && !!W.zoneAt(out.edge, out.dir); /* a short piece before the next junction: a queue there reaches back into this one */ let need = a.len + (a.rear?.len ?? 0) + 2.5 - (tight ? 0 : Math.min(18, a.v)); for (const g of this.live.get(z.id) ?? []) if (g.a.id !== a.id && g.c.w.out.edge === c.w.out.edge && g.c.w.lane === c.w.lane && g.a.odo - g.c.start < g.c.w.outAt + g.a.len / 2) need += g.a.len + (g.a.rear?.len ?? 0) + 2.5;
    const r = this.ahead(c.w.out.edge, c.w.out.dir, c.w.lane, 0, a, [], p, 45); if (r && r.gap + (ring && r.v < 1 ? -8 : tight ? Math.min(3, r.v) : Math.min(20, r.v * 2.5)) < need) { c.by = r.o ?? this.me; return false; } c.why = ''; return true;
  }
  /** Is there room for this car, and some more, where its way ends? */
  private space(w: Way, o: Agent, p: PlayerState) { const r = this.ahead(w.out.edge, w.out.dir, w.lane, 0, o, [], p, 45); return !r || r.gap > o.len + (o.rear?.len ?? 0) + 8; }
  /** For a careful driver at the wheel of your car: how far the front is from the line of the junction at the end of this road, and whether the whole way through is free, room behind it included. `far` is the way from the car to the end of the road, `on` the roads that follow on the route. null where nobody has to wait. */
  way(e: Edge, d: Dir, lane: number, on: Step[], far: number, p: PlayerState, wait: number): { hold: number; free: boolean; why: Claim['why'] } | null {
    const z = this.ways.zoneAt(e, d); if (!z || !on.length) return null; if (this.ways.inside(e, z)) return { hold: -9, free: true, why: '' }; /* you are in it: get out */ let n = 0; while (n < on.length && this.ways.inside(on[n].edge, z)) n++; if (n >= on.length) return null;
    const hold = this.ways.hold(e, d), w = this.ways.way(e, d, Math.max(0, Math.min(lanesOf(e, d) - 1, lane)), on.slice(0, n + 1), z, hold, p.len, p.wid), start = far - hold - p.len / 2;
    const c: Claim = { e, d, w, sig: this.ways.main(e, d) ?? null, start, go: false, soft: false, wide: false, why: '', by: null, at: this.t, not: 0, since: wait > .5 ? this.t - wait : Infinity, own: null }, me = this.me; me.odo = 0; me.v = Math.max(0, p.v); me.wait = wait; me.len = p.len; me.wid = p.wid;
    let free = this.admit(me, c, start, p); if (!free && c.why === 'cars' && wait > 8 && (!c.by || c.by.v < .3 && c.by.wait > 8 && !this.lies(w, c.by))) free = true; /* eight seconds without a reason */ if (!free && start < 4) this.held0 = { o: c.by, t: this.t };
    if (p.v > .3) this.tried.clear(); else if (!free) this.tried.delete(z.id); else if (!this.tried.has(z.id)) this.tried.set(z.id, this.t); /* let in, but something else holds you: the others go on meanwhile */ const idle = this.t - (this.tried.get(z.id) ?? this.t);
    if (free && start < 12 + p.v * p.v / 4 && (start < .3 || idle % 12 < 4)) this.mine = { a: { ...me }, c, t: this.t }; const A = this.asks?.w === w && this.t - this.asks.t < 2 ? this.asks : null, green = !c.sig || light(c.sig.c, c.sig.phase, this.t).state === 'green'; if (!free && green && start < 4 && p.v < .5 && (c.why === 'cars' || c.why === 'you')) this.asks = { w, t: this.t, since: A?.since ?? this.t - (c.sig ? 0 : Math.min(wait, 9)) }; else if (A && (free || !green)) this.asks = null; return { hold: start, free, why: c.why };
  }
  /** A long vehicle cuts the bend: does it touch a car that stands in the lane beside it? That car goes first. */
  private brush(w: Way, o: Agent) { for (let i = 0; i < w.n && i < 24; i += 2) if (Math.abs(w.x[i] - o.x) < 12 && Math.abs(w.y[i] - o.y) < 12 && boxHit(w.x[i], w.y[i], w.h[i], w.len, w.wid, o.x, o.y, o.h, o.len, o.wid)) return true; return false; }
  /** The way the careful driver was let in on. Other cars respect it until your car is out of the junction. */
  private mine: { a: Agent; c: Claim; t: number } | null = null;
  /** Since when you stand although the junction would let you in. */
  private tried = new Map<number, number>();
  /** The way the careful driver has waited for. */
  private asks: { w: Way; t: number; since: number } | null = null;
  /** You, as the junction rules see you. */
  private me = { id: -1, odo: 0, v: 0, wait: 0, siren: false, claims: [] as Claim[], x: 1e9, y: 0, on: null, by: null } as unknown as Agent;
  private pass = 0; private held0: { o: Agent | null; t: number } = { o: null, t: -9 };
  /** Does this car stand on the way? */
  private lies(w: Way, o: Agent) { if (o.id < 0) return false; const R = (w.len + o.len) / 2 + 1; for (let i = 0; i < w.n; i += 2) if ((w.x[i] - o.x) ** 2 + (w.y[i] - o.y) ** 2 < R * R && boxHit(w.x[i], w.y[i], w.h[i], w.len, w.wid, o.x, o.y, o.h, o.len, o.wid)) return true; return false; }
  /** Cars that wait for each other in a ring would wait for ever. One of them goes: the first with a free path in front of it, or else one backs up.
   *  The first of a queue that has stood for 20 s without anything to wait for goes too. */
  private rings(p: PlayerState) {
    const me = this.me; me.x = p.x; me.y = p.y; me.v = p.v; me.on = p.v > .3 ? null : this.t - this.held0.t < .5 ? this.held0.o : p.pos ? this.ahead(p.pos.edge, p.pos.dir, Math.max(0, p.pos.lane), p.pos.s, null, [], { ...p, pos: null }, 12)?.o ?? null : null;
    const done = new Set<Agent>(); for (const a0 of this.agents) {
      if (a0.wait < 8 || done.has(a0)) continue; const seen: Agent[] = []; let a: Agent | null = a0; while (a && !done.has(a)) { done.add(a); seen.push(a); a = a.id < 0 || a.wait > 5 ? a.on : null; }
      const free = (q: Agent) => { const l = this.near(q.x, q.y); for (let u = .8; u < 7; u += 1.2) { const o = this.along(q, u); if (l.some(k => k !== q && k !== q.rear && Math.abs(k.z - q.z) < 3 && boxHit(o.x, o.y, o.h, q.len, q.wid, k.x, k.y, k.h, k.len, k.wid)) || boxHit(o.x, o.y, o.h, q.len, q.wid + .2, p.x, p.y, p.h, p.len, p.wid)) return false; } return true; };
      const i = a ? seen.indexOf(a) : -1; if (i < 0) { const z = seen[seen.length - 1]; if (z.id >= 0 && !z.tow && z.wait > 20 && !z.on && !z.due && !z.siren && this.t > z.pass + 6 && z.hold <= 0 && z.crashed <= 0 && free(z)) { z.pass = this.t + 12; for (const c of z.claims) c.not = 0; } continue; }
      const ring = seen.slice(i).sort((x, y) => x.id - y.id); if (ring.some(q => this.t < q.pass)) continue;

      const go = ring.find(q => q.id >= 0 && !q.tow && free(q)); if (go) { go.pass = this.t + 12; for (const c of go.claims) c.not = 0; continue; } if (ring.includes(me)) this.pass = this.t + 8;
      if (!ring.some(q => q.back > 0)) ring.find(q => this.backUp(q, p));
    }
  }
  /** Who has waited long goes first, but not for ever: when it cannot use its turn, the others go on for a while. */
  private turn(since: number, after: number) { const u = this.t - since - after; return u > 0 && u % 36 < 12; }
  private release(c: Claim) { c.go = false; const l = this.live.get(c.w.zone.id), i = l?.findIndex(g => g.c === c) ?? -1; if (i >= 0) l!.splice(i, 1); }
  private stopLight(a: Agent, s: Signal | null, d: number) { if (!s || a.siren) return false; const l = light(s.c, s.phase, this.t); return l.state === 'red' && d > -1 || l.state === 'amber' && d > a.v * l.left - 1; }
  /** The player has the right of way, or stands on the path. */
  private yours(a: Agent, c: Claim, d: number, p: PlayerState): boolean {
    const w = c.w, m = w.n >> 1; if (Math.abs(p.z - w.z) > 5 || (w.x[m] - p.x) ** 2 + (w.y[m] - p.y) ** 2 > 90 * 90) return false; const q = p.pos, ch = Math.cos(p.h), sh = Math.sin(p.h);
    for (let t = 0; t < 3; t += .5) { const u = q && q.s + p.v * t < q.edge.len && Math.abs(q.dh) < .2 ? this.ways.pose(q.edge, q.dir, q.s + p.v * t, q.lat) : { x: p.x + ch * p.v * t, y: p.y + sh * p.v * t, h: p.h }; for (let i = 0; i < w.n; i += 2) if ((w.x[i] - u.x) ** 2 + (w.y[i] - u.y) ** 2 < 49 && boxHit(w.x[i], w.y[i], w.h[i], w.len + 1, w.wid + .4, u.x, u.y, u.h, p.len + .6, p.wid + .3)) return true; if (p.v < .3) break; }
    if (!q || p.v < .6 || a.wait > 18 || c.sig || q.edge === c.e) return false; const n = q.dir === 1 ? q.edge.b : q.edge.a; if (!w.zone.nodes.has(n)) return false; const l = this.lightFor(q.edge, q.dir); if (l && l.state !== 'green') return false; const r = rank(q.edge); if (!(r < w.rank - .4 || r <= w.rank && w.turn > .6)) return false;
    return (q.edge.len - q.s) / Math.max(p.v, 2) < Math.min(7, (Math.max(0, d) + w.n * .7) / Math.max(a.v + 1.5, 4) + 1.5);
  }

  /** Free metres to a car that lies across the path, found by moving this car's body along it. Cars in lanes beside it do not count. */
  private front(a: Agent, half: number, near: Agent[], bend: number): { gap: number; v: number; o: Agent } | null {
    const e = a.edge, reach = 3 + a.v * .6 + a.v * a.v / 6; let best: { gap: number; v: number; o: Agent } | null = null; const long = a.len > 7; /* its tail cuts the bend, over the lane beside it */ const ch = Math.cos(a.h), sh = Math.sin(a.h), n = Math.ceil(reach / 1.2 - 1e-9); let lane: [number, number] | null | undefined;
    for (const o of near) {
      if (o === a || o === a.rear || Math.abs(o.z - a.z) > 3) continue; const dx = o.x - a.x, dy = o.y - a.y, D = hyp(dx, dy); if (D > reach + half + o.len / 2 + 1 || dx * ch + dy * sh < (long ? -a.len / 2 : -1)) continue;
      /* It goes round a hairpin in front of you: its tail comes back over your lane. Stay behind the place where it is a moment later. */ if (o.v > 1 && a.v > .3 && swings(o, e, a.dir)) { const u = this.along(o, Math.min(10, o.v * 1.6)); if (Math.cos(u.h - a.h) < -.3) for (let i = 0; i < n; i++) { const g = i * 1.2; if (best && g >= best.gap) break; const q = this.along(a, .8 + g); if (boxHit(q.x, q.y, q.h, a.len, a.wid + .4, u.x, u.y, u.h, o.len, o.wid)) { best = { gap: g, v: 0, o }; break; } } }
      if (o.edge === e && (o.dir !== a.dir && bend < .5 || o.dir === a.dir && !a.changing && !o.changing && !(long && o.lane !== a.lane))) continue;
      if (lane === undefined) lane = this.swept(a, reach, bend); if (lane) { const l = dy * ch - dx * sh, c = Math.abs(Math.cos(o.h - a.h)), m = (a.wid + o.wid * c + o.len * Math.sqrt(1 - c * c)) / 2 + .5; if (l < lane[0] - m || l > lane[1] + m) continue; }
      if (boxHit(a.x, a.y, a.h, a.len, a.wid, o.x, o.y, o.h, o.len, o.wid) && (dx * ch + dy * sh < 0 || a.id < o.id)) continue;
      const R = (a.len + o.len) / 2 + 1, slim = this.t < (a.thin ?? 0) ? 2.2 : 1; /* not before the way there is long enough */ for (let i = Math.max(0, Math.floor(((D - R - 2) / 1.2 - .8) / 1.2)); i < n; i++) { const g = i * 1.2; if (best && g >= best.gap) break; const q = this.along(a, .8 + g); if ((q.x - o.x) ** 2 + (q.y - o.y) ** 2 > R * R) continue; const hit = boxHit(q.x, q.y, q.h, a.len, a.wid + .2, o.x, o.y, o.h, o.len, o.wid); if (hit) { if (hit.d < (bend > .5 ? .3 : .8) && Math.cos(o.h - q.h) < -.85) continue; if (a.free > 0 && o.v < .4 && !boxHit(q.x, q.y, q.h, a.len - .5 * slim, a.wid - .45 * slim, o.x, o.y, o.h, o.len - .5 * slim, o.wid - .45 * slim)) continue; best = { gap: g, v: Math.max(0, o.v * Math.cos(o.h - a.h)), o }; break; } }
    }
    return best;
  }
  /** On a straight piece: how far the car's middle moves sideways over the next metres, to its left. null where the way bends. Saves the look at every car in the lanes beside. */
  private swept(a: Agent, reach: number, bend: number): [number, number] | null {
    const u = reach + a.len + 2, e = a.edge; if (bend > .03 || a.s + u > e.len - 16) return null; const h = a.h, ch = Math.cos(h), sh = Math.sin(h), g = laneCentre(e, a.dir, a.lane) + this.ways.aside(e, a.dir, a.lane, a.s); let lo = 0, hi = 0;
    for (let i = 0; i < 5; i++) { const q = this.ways.pose(e, a.dir, i < 2 ? a.s : i === 2 ? a.s + u / 2 : a.s + u, i % 4 ? g : a.lat, AX); if (Math.abs(angle(q.h - h)) > .06) return null; const y = (q.y - a.y) * ch - (q.x - a.x) * sh; if (y < lo) lo = y; if (y > hi) hi = y; } SWEPT[0] = lo; SWEPT[1] = hi; return SWEPT;
  }
  /** A corner is longer or shorter than the two roads add up to: everything after it moves. */
  private longer(a: Agent, m: number, odo = a.odo) { a.tail.at += m; for (const c of a.claims) if (c.start > odo) c.start += m; }
  /** The point u metres further along the planned path. */
  private along(a: Agent, u: number) {
    const wb = a.len * .6, D = .6; let r = a.run; if (!r) a.run = r = steady('run', { t: -1, i: 0, e: a.edge, d: a.dir, l: a.lane, s: a.s, lat: a.lat, h: a.h, rx: a.rx, ry: a.ry, n: 0, p: [] }); if (r.t !== this.t || !r.n) { r.t = this.t; r.i = 0; r.e = a.edge; r.d = a.dir; r.l = a.lane; r.s = a.s; r.lat = a.lat; r.h = a.h; r.rx = a.rx; r.ry = a.ry; r.n = 1; const q = r.p[0] ??= { x: .5, y: .5, h: .5 }; q.x = a.x; q.y = a.y; q.h = a.h; }
    const n = Math.round(u / D); while (r.n <= n) {
      r.s += D; const nx = a.path[r.i], nl = nx && r.s > r.e.len - 16 ? this.ways.hop(r.e, r.d, r.l, nx) : 0, c = nx && r.s > r.e.len - 16 ? this.ways.corner(r.e, r.d, r.lat, nx, nl, CO) : null; if (c && r.s >= r.e.len + c.out) { r.s += c.into - r.e.len - c.out; r.e = nx.edge; r.d = nx.dir; r.l = nl; r.lat = c.lat; r.i++; }
      const goal = laneCentre(r.e, r.d, r.l) + this.ways.aside(r.e, r.d, r.l, r.s) + (r.e.len - r.s < 16 ? this.ways.shift(r.e, r.d, r.l, a.path[r.i] ?? null) : 0), g = goal - r.lat, G = (Math.abs(g) > 4 ? .35 : .16) * D; r.lat += Math.max(-G, Math.min(G, g));
      const f = this.ways.axle(r.e, r.d, r.l, r.s + wb / 2, r.lat, a.path, r.i, AX); r.h = follow(f.x, f.y, r.rx, r.ry, wb, r.h, f.h, D); r.rx = f.x - Math.cos(r.h) * wb; r.ry = f.y - Math.sin(r.h) * wb; const q = r.p[r.n++] ??= { x: .5, y: .5, h: .5 }; q.x = (f.x + r.rx) / 2; q.y = (f.y + r.ry) / 2; q.h = r.h;
    } return r.p[n];
  }

  /** Lanes that join side by side. The lane that goes on has priority; the other one looks for a gap and waits where the lanes meet. Returns acceleration and the way to a stop. */
  private merge(a: Agent, half: number, p: PlayerState): [acc: number, stop: number] {
    a.mon = null; MERGE[0] = 99; MERGE[1] = Infinity; if (this.t < a.pass) return MERGE; let e = a.edge, d = a.dir, l = a.lane, rem = e.len - a.s; const D = Math.max(35, a.v * 4.5), far = Math.max(D, a.v * a.v / 4 + 25);
    for (let i = 0; i < a.path.length && rem < D + 260; i++) {
      const s = a.path[i]; if (!this.ways.zoneAt(e, d)) for (const f of this.ways.joins(e, d, l, s)) if (rem - f.len <= (f.first ? far : D)) { if (f.first) this.joined(a, half, p, e, d, l, rem, s, f); else this.joining(a, half, p, e, rem, s, f); }
      rem += s.edge.len; l = this.ways.hop(e, d, l, s); e = s.edge; d = s.dir;
    }
    return MERGE;
  }
  /* The next four belong to merge() and write into MERGE. They stand alone because the engine builds a function anew each time a rare part of it runs first, and this one was built eight times in a minute. */
  /** You have the right of way where the lane f comes in. */
  private joined(a: Agent, half: number, p: PlayerState, e: Edge, d: Dir, l: number, rem: number, s: Step, f: Join) {
    // Where the other one has to stop, as it sees it: up to there it is not in your way.
    const its = this.ways.joins(f.edge, f.dir, f.lane, s).find(g => g.edge === e && g.dir === d && g.lane === l)?.len ?? f.len;
    const L = this.lanes.get(key(f.edge, f.dir)); if (L) for (const o of L) if (o.lane === f.lane) this.comes(a, half, o, its, rem, e.cls, f); if (p.pos) this.yourLane(a, half, p, p.pos, rem, f);
  }
  private comes(a: Agent, half: number, o: Agent, its: number, rem: number, cls: number, f: Join) {
    const r = f.edge.len - o.s, room = rem - r - half - o.len / 2 - 20; /* who has waited long is let in: at speed you slow down for it as far as that is comfortable, nobody stops on a fast road */ if (o.wait > 12 && a.v > 8 && cls > 0 && r - its < o.len / 2 + 3 && r - its >= o.len / 2 - .5 && room > 0) { const need = (a.v * a.v - 36) / 2 / room; if (need > .7 && need < 2) MERGE[0] = Math.min(MERGE[0], -need); return; } if (r >= rem || !(r - its < o.len / 2 - .5 || (o.wait > 5 || o.into > this.t) && a.v < 7 && r - its < o.len / 2 + 4 && rem - r > half + o.len / 2 + .5 || o.wait > 12 && r - its < o.len / 2 + 3 && rem - r > half + o.len / 2 + 3 + a.v * a.v / 4)) return; const q = Math.max(-4.5, a.am + this.idm(a, rem - r - o.len / 2 - half, o.v)); if (q < MERGE[0]) { MERGE[0] = q; if (q < .3) a.mon = o; }
  }
  private yourLane(a: Agent, half: number, p: PlayerState, q: NonNullable<PlayerState['pos']>, rem: number, f: Join) {
    if (q.edge === f.edge && q.dir === f.dir && f.edge.len - q.s < rem && f.edge.len - q.s - f.len < p.len / 2) { const u = Math.max(-4.5, a.am + this.idm(a, rem - (f.edge.len - q.s) - p.len / 2 - half, p.v)); if (u < .3 && p.v < .3) a.held = this.t; MERGE[0] = Math.min(MERGE[0], u); }
  }
  /** The others have the right of way where your lane ends in theirs. */
  private joining(a: Agent, half: number, p: PlayerState, e: Edge, rem: number, s: Step, f: Join) {
    const at = f.edge.len - rem, hold = rem - f.len - half, A = this.ahead(f.edge, f.dir, f.lane, at, a, [s], p, 90), B = this.behind(f.edge, f.dir, f.lane, at, a, p, 110); if (A) { const q = Math.max(-3, a.am + this.idm(a, A.gap - half, A.v)); if (q < MERGE[0]) { MERGE[0] = q; if (q < .3) a.mon = A.o; } }
    const other = (L: Lead | null) => !!L?.o && f.edge === e && !L.o.path.some(k => k.edge === s.edge); /* it does not go there at all */ const ok = (!A || other(A) || A.gap - half > 1.2 + Math.max(0, a.v - A.v)) && (!B || other(B) || B.o && (this.held(B.o) || B.v < .3 && B.o.by === a) || B.gap - half > 1.5 + B.v * .6 + Math.max(0, B.v * B.v - a.v * a.v) / 4.5 || B.o !== null && a.wait > 5 && B.v < 5 && B.gap - half > .5); if (ok && a.wait > 5 && hold < 3) a.into = this.t + 6; if (!ok && hold > -1.5 && hold < a.v * a.v / 3 + 12) { MERGE[1] = Math.min(MERGE[1], Math.max(.1, hold)); if (hold < 4) { a.mon = B?.o ?? A?.o ?? null; if (!a.mon && p.v < .3) a.held = this.t; } }
  }
  /** Stands at a hold line and has no way through yet. */
  private held(o: Agent) { if (o.v > .3) return false; const c = waits(o); return !!c && c.start - o.odo < 3; }

  /** Who stands in a queue away from you looks up every fourth step only. That is a reaction time of a tenth of a second, and saves work. */
  private turnNo = 0;
  private rests(a: Agent, p: PlayerState) { return a.v === 0 && a.wait > 1.5 && (this.turnNo + a.id & 3) !== 0 && a.a < .2 && a.back <= 0 && a.give <= 0 && a.free <= 0 && a.slip <= 0 && a.squeeze <= 0 && a.hold <= 0 && a.crashed <= 0 && a.x < 1e8 && Math.abs(a.x - p.x) + Math.abs(a.y - p.y) > 25; }
  /** How hard it brakes for something gap metres ahead that drives vl. */
  private idm(a: Agent, gap: number, vl: number) { const s0 = 2.2 + a.len * .02, dv = a.v - vl, st = s0 + Math.max(0, a.v * (a.T + this.air.gap) + a.v * dv / (2 * Math.sqrt(a.am * 2.2))); return -a.am * (st / Math.max(gap, .4)) ** 2; }
  /* The next ones belong to drive(). They stand alone for the same reason as those of merge(): a rare part does not make the engine build the whole again. */
  private slowFor(a: Agent, left: number, H: number, v0: number): number {
    for (let i = 0, far = left; i < a.path.length && far < H; i++) { const s = a.path[i], t = Math.abs(s.turn); if (t > .3) { const vt = t > 1 ? 5.2 : 11 - 6 * t; v0 = Math.min(v0, Math.sqrt(vt * vt + 3.4 * Math.max(0, far - 2))); } const nl = Math.max(3, this.limit(s.edge) * (a.kind === 'cyclist' ? 1 : a.f * (1 - this.air.slow))); if (nl < v0) v0 = Math.min(v0, Math.sqrt(nl * nl + 2.8 * Math.max(0, far))); far += s.edge.len; }
    return v0;
  }
  /** Into AHEAD: metres to the place to stop at, and the speed. */
  private junctions(a: Agent, p: PlayerState, mg: readonly number[], calm: number, stop: number, v0: number) {
    for (let i = 0; i < a.claims.length; i++) { const c = a.claims[i], d = c.start - a.odo; if (d > calm && !c.go) break; if (c.go) { const idle = d > 0 && a.v < .3 && this.t - c.at > 4; if (idle) c.not = this.t + 3; if (d > 0 && (idle || mg[1] < d && a.v < 1 || this.stopLight(a, c.sig, d) || d > a.v * a.v / 5 + .5 && (c.soft ? !this.admit(a, c, d, p) : a.wait < 18 && this.yours(a, c, d, p)))) this.release(c); else continue; }
      // Where the next junction is too close to wait between the two, both must be free.
      const c2 = a.claims[i + 1], both = c2 && !c2.go && !c2.sig && c2.start < c.start + c.w.n - 1;
      if (d < -1.2 || mg[1] >= d && (this.t >= c.not || a.v > 1) && this.admit(a, c, d, p) && (!both || this.t < a.pass || this.admit(a, c2, c2.start - a.odo, p))) { c.go = true; c.at = this.t; put(this.live, c.w.zone.id, { a, c }); if (both && !c2.go && d >= -1.2) { c2.go = true; c2.at = this.t; put(this.live, c2.w.zone.id, { a, c: c2 }); } } else { if (!c.why && both) c.why = c2.why; if (d < 6 && (c.why === 'light' || this.stopLight(a, c.sig, d))) a.due = true; stop = Math.min(stop, Math.max(d, .05)); if (!c.sig && c.w.rank > c.w.zone.best + .4) v0 = Math.min(v0, Math.sqrt(16 + 3.4 * Math.max(0, d))); /* who waits here holds no junction after this one */ for (let j = i + 1; j < a.claims.length; j++) if (a.claims[j].go) this.release(a.claims[j]); break; } }
    AHEAD[0] = stop; AHEAD[1] = v0;
  }
  private midLights(a: Agent, half: number, calm: number, stop: number): number {
    for (let i = -1, u = -a.s; i < a.path.length && u < calm; i++) { const q = i < 0 ? a : a.path[i], m = this.ways.mid(q.edge, q.dir); if (m) { const d = u + m.s - 1 - half; if (d > -1 && d < calm && this.stopLight(a, m, d)) { stop = Math.min(stop, Math.max(d, .05)); a.due = true; } } u += q.edge.len; }
    return stop;
  }
  private walkersAhead(a: Agent, half: number, stop: number): number {
    const e = a.edge;
    for (let i = -1, far = -a.s; i < Math.min(3, a.path.length) && far < 45; i++) { const r = i < 0 ? e : a.path[i].edge, rd = i < 0 ? a.dir : a.path[i].dir; for (const q of this.xing.get(r.id) ?? NOBODY) { if (!q.cross) continue; const d = far + (rd === 1 ? q.cross.s : r.len - q.cross.s) - half - 3; if (d > -1 && d < 40 && d > a.v * a.v / 9) { stop = Math.min(stop, d); a.due = true; } } far += r.len; }
    return stop;
  }
  /** The front is over the end of its road: on with the next one. Returns the metres the way became longer. */
  private onto(a: Agent, nx: Step, pl: number, co: { out: number; into: number; lat: number }): number {
      a.path.shift(); const e = a.edge, L = e.len, more = co.out - co.into; this.longer(a, more); if (a.rear) { a.trail.unshift({ e, d: a.dir, l: a.lane }); if (a.trail.length > 9) a.trail.pop(); } a.edge = nx.edge; a.dir = nx.dir; a.s += co.into - L - co.out; a.lane = pl; a.lat = co.lat; a.changing = 0; a.ind = 0; a.fixed = null; if (Math.abs(nx.turn) > .4) a.cut = this.t; this.settle(a); return more;
  }
  private signals(a: Agent) {
    a.ind = 0; if (!a.sloppy) for (let i = 0, far = a.edge.len - a.s; i < a.path.length && far < 55; i++) { const s = a.path[i], from = i ? a.path[i - 1].edge : a.edge; if (Math.abs(s.turn) > .5 || s.edge.flags & EF.LINK && !(from.flags & EF.LINK)) { a.ind = s.turn < 0 ? 1 : -1; break; } far += s.edge.len; }
  }
  /** Where the body is, once the front has moved. */
  private stand(a: Agent, rev: boolean, odo0: number, dt: number) {
    const w = this.w; const wb = a.len * .6, q = this.ways.axle(a.edge, a.dir, a.lane, a.s + wb / 2, a.lat, a.path, 0, AX), fx = q.x, fy = q.y; if (rev) { /* straight back */ const m = odo0 - a.odo; a.rx -= Math.cos(a.h) * m; a.ry -= Math.sin(a.h) * m; a.x -= Math.cos(a.h) * m; a.y -= Math.sin(a.h) * m; const o = w.project(a.edge, a.x, a.y); a.lat = a.dir === 1 ? o.lat : -o.lat; } else { a.h = follow(fx, fy, a.rx, a.ry, wb, a.h, q.h, Math.abs(a.odo - odo0)); a.rx = fx - Math.cos(a.h) * wb; a.ry = fy - Math.sin(a.h) * wb; a.x = (fx + a.rx) / 2; a.y = (fy + a.ry) / 2; } const zf = w.at(a.edge, a.dir, a.s + 1.5, a.lat, AT).z, zb = w.at(a.edge, a.dir, a.s - 1.5, a.lat, AT).z; a.z += ((zf + zb) / 2 - a.z) * Math.min(1, dt * 14); a.pitch += (Math.atan2(zf - zb, 3) - a.pitch) * Math.min(1, dt * 8);
  }
  /** Is it further inside the other one than a moment ago, see WAS? */
  private into(a: Agent, o: Agent): boolean {
    const n = boxHit(a.x, a.y, a.h, a.len, a.wid, o.x, o.y, o.h, o.len, o.wid); if (!n || n.d < .12 || a.free > 0 && n.d < (this.t < (a.thin ?? 0) ? 1.1 : .5) || n.d < .6 && Math.cos(o.h - a.h) < -.85) return false; const b = boxHit(WAS[0], WAS[1], WAS[2], a.len, a.wid, o.x, o.y, o.h, o.len, o.wid); if (b && b.d >= n.d) return false; return true;
  }
  /** Whom it waits for. */ private stuckBy(a: Agent, half: number, lead: Lead | null) { const wc = waits(a); a.on = a.by ?? (lead && lead.gap - half < 5 ? lead.o ?? this.me : a.mon ?? (wc && wc.start - a.odo < 4 && wc.why !== 'light' ? wc.by : null) ?? (a.held === this.t ? this.me : null)); }
  private makesRoom(a: Agent, dt: number, rev: boolean) { if (a.back > 0) { a.back -= dt; a.v = 0; if (rev) { a.s -= 1.3 * dt; a.odo -= 1.3 * dt; } } else if (a.give > 0) { a.v = 0; if (rev) { a.s -= a.give * dt; a.odo -= a.give * dt; a.gave += a.give * dt; } } }
  private undo(a: Agent, over: Step, more: number, odo0: number, lane0: number, chg0: number) {
    this.longer(a, -more, odo0); a.path.unshift({ edge: a.edge, dir: a.dir, turn: over.turn }); a.edge = over.edge; a.dir = over.dir; a.lane = lane0; if (a.rear) a.trail.shift(); a.changing = chg0; this.settle(a);
  }
  private drive(a: Agent, dt: number, p: PlayerState) {
    const e = a.edge, L = e.len, w = this.w, half = a.len / 2, left = L - a.s; let v0 = this.limit(e) * a.f * (1 - this.air.slow); if (a.kind === 'cyclist') v0 = Math.min(v0, 5.2); if (a.siren) v0 *= 1.25; const H = 50 + a.v * 2 + a.v * a.v / 3; if (a.tail.at - a.odo < H) this.grow(a, H + 20); else if (!a.path.length && left < 280) this.grow(a, left + 5);
    // In the wrong lane close to the junction: go where this lane leads.
    if (a.ok && !a.ok[a.lane] && a.fixed !== e && left < 24 + a.v * 2 && !a.changing) { a.fixed = e; this.route(a, false); }
    // Slow for bends and turns ahead.
    v0 = this.slowFor(a, left, H, v0);
    const bend = this.ways.turns(e, a.dir, a.s, Math.min(L, a.s + 12)); if (bend > .12) v0 = Math.min(v0, Math.sqrt(2.6 * 12 / bend));
    const lead = this.ahead(e, a.dir, a.lane, a.s, a, a.path, p, 25 + a.v * 4.5); let acc = Infinity; if (lead) acc = a.am + this.idm(a, lead.gap - half - (lead.o ? 0 : this.keep(a)), lead.v);
    // Junctions ahead, one after the other. A light that changes takes the permission back while there is room to stop.
    const mg = this.merge(a, half, p); acc = Math.min(acc, mg[0]); let stop = mg[1]; a.due = false; while (a.claims.length && a.claims[0].go && a.odo - a.claims[0].start > a.claims[0].w.n) a.claims.shift(); const calm = a.v * a.v / 3.2 + a.v * 1.2 + 6;
    if (a.claims.length) { this.junctions(a, p, mg, calm, stop, v0); stop = AHEAD[0]; v0 = AHEAD[1]; }
    // A light in the middle of a road, far before the junction.
    stop = this.midLights(a, half, calm, stop);
    // Pedestrians on a crossing of this road or the next one
    if (this.xing.size) stop = this.walkersAhead(a, half, stop);
    acc = Math.min(acc, a.am * (1 - (a.v / Math.max(v0, .5)) ** 4)); if (stop < Infinity) acc = Math.min(acc, a.am + this.idm(a, Math.max(stop + 1.6, .3), 0));
    // Anything physically in the way, whatever lane it belongs to
    const near = this.near(a.x, a.y, this.beside), far = Math.abs(a.x - p.x) + Math.abs(a.y - p.y) > 60, f = far && a.v > 2 && (this.turnNo + a.id & 1) !== 0 ? a.sees : this.front(a, half, near, bend); if (f && f === a.sees) f.gap -= Math.max(0, a.v - f.v) * dt; a.sees = f; /* far from you every second step will do */ a.by = null; if (f) { if (f.gap < 3) a.by = f.o; acc = Math.min(acc, a.am + this.idm(a, f.gap + .6, f.v)); if (a.free <= 0 && a.wait > 12 && f.v < .4) a.free = 6; } if (a.free > 0) a.free -= dt;
    acc = Math.min(acc, this.player(a, dt, p, half));
    if (a.hold > 0) { a.hold -= dt; acc = Math.min(acc, -5.5); } if (a.crashed > 0) { a.crashed -= dt; acc = -6; }
    acc = Math.max(-8, Math.min(a.am, acc)); a.a += (acc - a.a) * Math.min(1, dt * 6); a.v = Math.max(0, a.v + a.a * dt); if (a.v < .05 && acc < 0) a.v = 0; a.braking = a.a < -.6 || a.v < .1; a.wait = a.v < .4 ? a.wait + dt : 0;
    this.changeLane(a, dt, p, lead, v0);
    const s0 = a.s, lat0 = a.lat, odo0 = a.odo, lane0 = a.lane, chg0 = a.changing; const rev = (a.back > 5 && a.s > this.floor(a) + .2 || a.give > 0) && this.clearBack(a, p, BACK);
    // Nose to side with somebody who stands still: the driver backs up to give room, then waits for the other one to go.
    if (a.back > 0 || a.give > 0) this.makesRoom(a, dt, rev);
    let over: Step | null = null, more = 0; a.s += a.v * dt; a.odo += a.v * dt;
    const nx = a.path[0], pl = nx && a.s > L - 16 ? this.ways.hop(e, a.dir, a.lane, nx) : 0, co = nx && a.s > L - 16 ? this.ways.corner(e, a.dir, a.lat, nx, pl, CO) : null; if (co ? a.s >= L + co.out : a.s >= L) {
      if (!nx) { a.s = L; a.v = 0; if (this.unseen(a.x, a.y, p)) a.x = 1e9; return; }
      over = { edge: e, dir: a.dir, turn: nx.turn }; more = this.onto(a, nx, pl, co!);
    }
    if (a.squeeze > 0) a.squeeze -= dt; if (a.slip > 0) a.slip -= dt; const goal = laneCentre(a.edge, a.dir, a.lane) + (a.squeeze > 0 && !a.changing ? 1.3 : 0) + (a.changing ? 0 : this.shift(a) + this.ways.aside(a.edge, a.dir, a.lane, a.s)), g = goal - a.lat, wide = a.len > 7 || Math.abs(g) > 1, mv = this.t < a.stay ? 0 : Math.max(a.squeeze > 0 ? a.changing ? Math.min(2.5, .25 + a.v * .13) : .25 : 0, Math.abs(g) > 4 ? a.v * .35 : Math.min(1.2, a.v * .16, .25 + Math.abs(g))) * dt; // a car that stands does not slide sideways
     a.lat += Math.abs(g) < mv ? g : Math.sign(g) * mv; if (Math.abs(goal - a.lat) < .1) a.changing = 0;
    if (!a.changing) this.signals(a);
    const was = WAS; was[0] = a.x; was[1] = a.y; was[2] = a.h; was[3] = a.rx; was[4] = a.ry;
    // The rear axle trails the front point, which gives smooth headings through corners.
    this.stand(a, rev, odo0, dt);
    // Last guard: nobody drives further into another car. The one behind gives way.
    const ch = Math.cos(a.h), sh = Math.sin(a.h); for (const o of near) { const dx = o.x - a.x, dy = o.y - a.y; if (o === a || o === a.rear || /* the driver has braked as hard as he can, and it was not enough */ this.strikes && o === this.guests.body && !rev && a.v > BUMP || dx * ch + dy * sh < (wide && !rev ? -a.len * .4 : 0) !== rev || Math.abs(dx) + Math.abs(dy) > a.len + o.len || Math.abs(o.z - a.z) > 3) continue; if (!this.into(a, o)) continue; if (a.len <= 7 && !rev && dx * ch + dy * sh < 0) { a.stay = this.t + 1; continue; } /* beside you: go on straight, and move over later */ a.v = Math.min(a.v, Math.max(0, o.v * Math.cos(o.h - a.h) - .3)); a.a = 0; a.by = o; if (a.wait > 3 && Math.cos(o.h - a.h) < -.5) a.squeeze = 4; if (over) this.undo(a, over, more, odo0, lane0, chg0); a.s = s0; a.lat = lat0; a.odo = odo0; a.x = was[0]; a.y = was[1]; a.h = was[2]; a.rx = was[3]; a.ry = was[4]; break; }
    if (a.v > .3) a.on = null; else this.stuckBy(a, half, lead);
    if (a.by && a.by !== this.guests.body && !this.extra.includes(a.by) && a.wait > 8) this.untie(a, a.by, p);
    if (a.rear) this.haul(a);
    if (a.wait > 100 && this.unseen(a.x, a.y, p)) a.x = 1e9;
  }
  /** Two cars hold each other up. The one that is not inside a junction backs up, or the one that has the room for it. */
  private untie(a: Agent, o: Agent, p: PlayerState) {
    if (o.v > .3 || a.back > 0 || o.back > 0 || o.tow === a || o.by !== a && (a.wait < 14 || a.a > .2 || Math.cos(o.h - a.h) > .94)) return; const inside = (q: Agent) => q.claims.some(c => c.go && c.start < q.odo), can = (q: Agent) => this.roomBehind(q, p);
    const q = [o, a].filter(can).sort((x, y) => +inside(x) - +inside(y) || y.id - x.id)[0]; if (q) { q.back = 9; q.rest = this.t + 25; } else if (a.wait > 30 && !this.backUp(o, p) && !this.backUp(a, p)) { a.free = 6; /* long queues behind both and a minute gone: one goes back the metre or two it has, the other squeezes by */ if (a.wait > 60) { a.thin = this.t + 10; const b = [o, a].find(k => k.id >= 0 && this.roomBehind(k, p, [.6, 1.2])); if (b) { const c = b === a ? o : a; b.back = 9; b.rest = this.t + 25; c.free = 9; c.thin = this.t + 10; } } }
  }
  /** How far back on its road a car may go: not into a junction, unless all have stood for long. */
  private floor(a: Agent) { return a.wait < 30 && this.ways.zoneAt(a.edge, a.dir === 1 ? -1 : 1) ? a.len / 2 + .3 : .3; }
  /** Backs up, or first the cars that stand behind it, the last one first. */
  private backUp(q: Agent, p: PlayerState, n = 0): boolean {
    if (q.id < 0 || q.back > 0) return false; if (this.roomBehind(q, p)) { q.back = 9; q.rest = this.t + 25; return true; } if (n > 7 || q.rear || q.tow || this.t < q.rest) return false;
    const c = Math.cos(q.h), s = Math.sin(q.h); let b: Agent | null = null, g = 6; for (const o of this.near(q.x, q.y)) { const x = o.x - q.x, y = o.y - q.y, f = -(x * c + y * s) - (o.len + q.len) / 2; if (o !== q && f > -1 && f < g && Math.abs(y * c - x * s) < (o.wid + q.wid) / 2 && Math.cos(o.h - q.h) > .8 && o.v < .3 && Math.abs(o.z - q.z) < 3) { g = f; b = o; } } return !!b && this.backUp(b, p, n + 1);
  }
  /** Room behind it to back up once. */
  private roomBehind(q: Agent, p: PlayerState, far = [1, 2, 3, 4], from = this.floor(q) + 1.2) {
    return !q.rear && !q.tow && this.t >= q.rest && q.s >= from && this.clearBack(q, p, far);
  }
  private clearBack(q: Agent, p: PlayerState, far: number[]) {
    const c = Math.cos(q.h), s = Math.sin(q.h), l = [...this.near(q.x, q.y), p]; for (const u of far) { const x = q.x - c * u, y = q.y - s * u; if (l.some(o => o !== q && (o.x - q.x) * c + (o.y - q.y) * s < 0 && Math.abs(o.z - q.z) < 3 && boxHit(x, y, q.h, q.len, q.wid + .1, o.x, o.y, o.h, o.len, o.wid))) return false; } return true;
  }
  private shift(a: Agent) { return a.edge.len - a.s < 16 ? this.ways.shift(a.edge, a.dir, a.lane, a.path[0] ?? null) : 0; }

  /** The player is a car this simulation does not steer. It can stand anywhere and do anything. Returns how hard this one brakes for it. */
  private player(a: Agent, dt: number, p: PlayerState, half: number): number {
    const dx = p.x - a.x, dy = p.y - a.y; if (dx * dx + dy * dy > 3600 || Math.abs(p.z - a.z) > 3) { a.give = 0; return Infinity; } let acc = Infinity; const ch = Math.cos(a.h), sh = Math.sin(a.h), f = dx * ch + dy * sh, s = -dx * sh + dy * ch, cr = Math.abs(Math.sin(p.h - a.h));
    if (!this.inR) { a.gave = 0; a.honked = false; } a.give = this.makeRoom(a, p, half, f, s, dt);
    if (f >= half && f < 13 + a.v * .9) {
      let clear = false; if (this.inR) { a.slip = 0; } else if (p.v < .5 && a.wait > 8 && cr > .7 && f < half + 6 && a.back <= 0 && this.roomBehind(a, p)) { a.back = 9; a.rest = this.t + 25; } if (!this.inR && p.v < .5 && a.wait > 3 && f < half + 8 && Math.cos(p.h - a.h) < -.7) { a.squeeze = 6; clear = Math.abs(s) > (a.wid + p.wid) / 2 - .15; }
      if (!clear && !this.inR && p.v < .4 && f < 9 + a.v * .9 && (a.wait > 4 || a.slip > 0) && this.fits(a, p)) { if (a.slip <= 0) a.slip = 5; clear = true; }
      if (!clear && Math.abs(s) < (a.wid + p.wid) / 2 + .15 + cr * p.len * .35) { if (p.v < .3 && f < half + 7) a.held = this.t; acc = Math.min(acc, a.am + this.idm(a, f - half - (p.len / 2 * (1 - cr) + p.wid / 2 * cr) - (Math.cos(p.h - a.h) > .7 ? this.keep(a) : 0), Math.max(0, p.v * Math.cos(p.h - a.h)))); }
    }
    // You signal towards this lane from beside or in front: a polite driver eases off and opens a gap.
    const q = p.pos; if (p.ind && q && !a.sloppy && !a.siren && p.v > 2 && q.edge === a.edge && q.dir === a.dir && a.lane === q.lane + p.ind) { const u = q.s - a.s; if (u > half && u < 14 + a.v * 1.6) acc = Math.min(acc, Math.max(-1.6, a.am + this.idm(a, Math.max(1, u - half - p.len / 2), p.v))); }
    const near = this.conflict(a, p, half); if (near < Infinity) acc = Math.min(acc, -a.v * a.v / (2 * Math.max(.4, a.v * near - 1.2)) - .5);
    return acc;
  }
  /** What it keeps to you on top of the gap to any car. */
  private keep(a: Agent) { return (this.inR ? KEEP_R : KEEP) - 2.2 - a.len * .02; }
  /** You are in R and it stands behind you: it backs up slowly, ten metres at most, with a clear road behind it. Otherwise it uses the horn once and stays. Returns its speed backwards. */
  private makeRoom(a: Agent, p: PlayerState, half: number, f: number, s: number, dt: number): number {
    const g = f - half - p.len / 2; if (!this.inR || f <= 0 || g > KEEP_R - .2 || a.v > .3 || Math.cos(p.h - a.h) < .7 || Math.abs(s) > (a.wid + p.wid) / 2 + .4) return 0;
    const c = Math.cos(a.h), n = Math.sin(a.h), floor = this.floor(a); if (a.gave < 10 && a.s > floor && this.roomBehind(a, p, [.6, 1.3], floor) && !this.peds.some(q => { const u = (q.x - a.x) * c + (q.y - a.y) * n; return u < 0 && u > -half - 3 && Math.abs((q.y - a.y) * c - (q.x - a.x) * n) < a.wid / 2 + .8; })) return Math.min(1.6, a.give + dt * 1.6);
    if (!a.honked) {
      // The reverse warning may come earlier for a cautious driver. Don't
      // change calibrated acceleration or headway after the spawn speed
      // and approach gap have been computed for the junction solver.
      const voice = { kind: a.kind, f: a.f, T: a.T, am: a.am, sloppy: a.sloppy };
      temperament(voice);
      const warn = 6 + Math.max(0, voice.T - a.T) * 2 + Math.max(0, voice.am - a.am);
      if (g < warn) { a.honked = true; this.horns.push({ agent: a, t: this.t }); }
    }
    return 0;
  }
  /** Room to pass a player who stands still, along the planned path. */
  private fits(a: Agent, p: PlayerState): boolean { for (let d = .5; d < 9; d += .7) { const q = this.along(a, d); if (boxHit(q.x, q.y, q.h, a.len, a.wid + .1, p.x, p.y, p.h, p.len, p.wid + .1)) return false; } return true; }
  /** Seconds until this car would drive into the player's path, looking 1.8 s ahead along both paths, 3 s when both go the same way and the car comes up from behind. A player who follows or leads in the same lane is left to the gap keeping. */
  private conflict(a: Agent, p: PlayerState, half: number): number {
    const dx = p.x - a.x, dy = p.y - a.y; if (a.v < .3 && a.wait < .1 || Math.abs(p.z - a.z) > 3 || dx * dx + dy * dy > 55 * 55 || a.wait > 5 && p.v < .4) return Infinity;
    if (p.v < .4 && a.v < 3 && (a.x - p.x) * Math.cos(p.h) + (a.y - p.y) * Math.sin(p.h) > 2) return Infinity; // it is already ahead of a player who stands still
    const c = Math.cos(a.h), s = Math.sin(a.h), f = dx * c + dy * s, w = Math.abs(-dx * s + dy * c), same = Math.abs(angle(p.h - a.h)) < .5; if (f < -half && w < 1.6 || same && (w < 1.2 || f < -half - 1.5) || f < -half - p.len / 2 && a.v > p.v) return Infinity;
    if (!a.changing && Math.abs(this.shift(a)) > .8) a.cut = this.t; const pe = p.pos && p.pos.dir ? p.pos : null, ch = Math.cos(p.h), sh = Math.sin(p.h), v = Math.max(a.v, 1.5);
    const mine = MINE, yours = YOURS; let k = 0;
    const far = same && f > 0 && a.v > p.v ? 10 : 6; for (let t = .3; t < (far > 6 ? 3.8 : 2.6); t += .3) {
      mine[k] = this.along(a, v * t); const y = YOURS[k++] ??= { x: .5, y: .5, h: .5 }; if (this.inR) { y.x = p.x - ch * this.rv * t; y.y = p.y - sh * this.rv * t; y.h = p.h; } else if (pe && pe.s + p.v * t < pe.edge.len && Math.abs(angle(p.h - this.ways.pose(pe.edge, pe.dir, pe.s, 0, AX).h)) < .15) this.ways.pose(pe.edge, pe.dir, pe.s + p.v * t, pe.lat, y); else { y.x = p.x + ch * p.v * t; y.y = p.y + sh * p.v * t; y.h = p.h; }
    }
    // The one who reaches the shared space clearly first goes first.
    for (let i = 0; i < far; i++) for (let j = 0; j < k; j++) if (boxHit(mine[i].x, mine[i].y, mine[i].h, a.len, a.wid + .3, yours[j].x, yours[j].y, yours[j].h, p.len + .6, p.wid + .3)) { if (p.v > 1 && j - i >= 4) return Infinity; if (j <= i + 3) return (i + 1) * .3; break; }
    return Infinity;
  }

  /** Out of the way of somebody who comes the wrong way in this lane: into the next one where it is free, first on the side away from them. side > 0 = they are to the left. */
  swerve(a: Agent, p: PlayerState, side: number): boolean {
    const n = lanesOf(a.edge, a.dir); if (n < 2 || a.changing || a.tow || a.v < 2 || a.claims.some(c => c.go && c.start - a.odo < 6) || a.edge.len - a.s < 6 + a.v * .8) return false;
    for (const d of side >= 0 ? [1, -1] : [-1, 1]) { const to = a.lane + d; if (to < 0 || to >= n) continue; const own = this.ways.own(a.edge, a.dir, to); if (a.s - a.len / 2 < own[0] || a.s + a.len / 2 + a.v > own[1]) continue; const A = this.ahead(a.edge, a.dir, to, a.s - a.len, a, a.path, p, 40 + a.len), B = this.behind(a.edge, a.dir, to, a.s, a, p, 40); if (A && A.gap - a.len < a.len / 2 + 2 + Math.max(0, a.v - A.v) * 1.2 || B && B.gap < a.len / 2 + 2 + Math.max(0, B.v - a.v) * 1.5) continue; a.ind = d as 1 | -1; a.lane = to; a.changing = 1; a.cut = this.t; a.cool = 6; a.squeeze = Math.max(a.squeeze, 2.5); this.route(a, true); return true; } return false;
  }
  private changeLane(a: Agent, dt: number, p: PlayerState, lead: Lead | null, v0: number) {
    a.cool -= dt; const n = lanesOf(a.edge, a.dir), left = a.edge.len - a.s; if (a.changing || a.cool > 0 || n < 2) return; const c0 = a.claims[0]; if (c0 && (c0.go ? c0.start - a.odo < 8 + a.v : c0.start - a.odo < 3) || a.s < a.len / 2 || left < 12) return; let to = a.lane;
    // Someone stands in the lane and will not move: go round.
    const round = lead && (a.siren ? lead.v < 4 && lead.gap < 35 : !this.inR && !lead.o && lead.v < .3 && a.wait > 3 && lead.gap < 14); /* with a siren at once */
    if (a.target !== a.lane && a.target < n) to = a.lane + Math.sign(a.target - a.lane); else if (round || lead && lead.v < v0 * .75 && lead.gap < 45 && left > 90 && a.len < 7 && !a.rear) { let bg = lead.gap + 12; for (const l of [a.lane - 1, a.lane + 1]) if (l >= 0 && l < n && (round || !a.ok || a.ok[l])) { const q = this.ahead(a.edge, a.dir, l, a.s, a, a.path, p, 90), g = q ? q.gap : 90; if (g > bg) { bg = g; to = l; } } }
    // Player proximity can trigger a deliberate mistake, used to train hazard awareness.
    const dp = p.pos && p.pos.edge === a.edge && p.pos.dir === a.dir ? a.s - p.pos.s : 0; let bad = false; if (to === a.lane && this.mistakes > 0 && dp > 9 && dp < 30 && p.v > 9 && dp - a.len > (p.v - a.v) * 2.6 && a.v > 5 && p.pos!.lane >= 0 && Math.abs(p.pos!.lane - a.lane) === 1 && this.rnd() < this.mistakes * dt * .06) { to = p.pos!.lane; bad = true; }
    if (to === a.lane && p.pos?.lane === a.lane && dp > 14 && dp < 40 && a.v > 9 && this.rnd() < this.mistakes * dt * .02) { a.hold = 1.1; this.events.push({ kind: 'hard_brake', agent: a, t: this.t }); a.cool = 25; return; }
    if (to === a.lane) return; const own = this.ways.own(a.edge, a.dir, to); if (a.s - a.len / 2 < own[0] || a.s + a.len / 2 + a.v * 2 > own[1] && a.target !== to) return; const slide = Math.max(2.6, 2 / Math.max(.3, a.v * .16));
    const A = this.ahead(a.edge, a.dir, to, a.s - a.len, a, a.path, p, 60 + a.len); if (A && (bad ? !!A.o && A.gap - a.len < a.len / 2 + 1 : A.gap - a.len < a.len / 2 + 1.5 + Math.max(0, a.v - A.v) * slide * .6 + a.v * .35)) return;
    const B = this.behind(a.edge, a.dir, to, a.s, a, p, 70); if (B && (!bad || B.o) && B.gap < a.len / 2 + 1.5 + Math.max(0, B.v - a.v) * slide + B.v * (B.o ? .4 : .7)) return;
    if (a.v < .5 && a.wait > .5 && !round && !(A === null || A.gap - a.len > 7)) return; if (bad) this.events.push({ kind: left < 120 ? 'late_exit' : 'cut_in', agent: a, t: this.t });
    a.ind = bad || a.sloppy ? 0 : to > a.lane ? 1 : -1; a.lane = to; a.changing = 1; a.cut = this.t; a.cool = bad ? 20 : 4 + this.rnd() * 6; this.route(a, true); if (a.target !== a.lane) a.cool = 1.5;
  }

  private emergency(p: PlayerState) { const u = this.rnd(), kind: Kind = u < .7 ? 'ambulance' : u < .85 ? 'police' : 'fire'; for (let i = 0; i < 30; i++) { const q = p.pos; if (!q || q.edge.cls > 4) return; const a = this.spawn(p, false, kind); if (!a) continue; const back = (a.x - p.x) * Math.cos(p.h) + (a.y - p.y) * Math.sin(p.h); if (back > -40 || Math.abs(angle(a.h - p.h)) > 1) { this.agents.splice(this.agents.indexOf(a), 1); continue; } a.siren = true; a.colour = 0xffffff; a.am = 2.6; this.events.push({ kind: 'emergency', agent: a, t: this.t }); return; } }

  /** May this person step onto the crossing? Cars must have red or room to stop calmly, nobody turns into the road, no car stands on the stripes. */
  private crossable(q: Ped, p: PlayerState): boolean {
    const e = q.e, need = (Math.abs(q.to - q.lat) + 1) / q.v; for (const d of [1, -1] as Dir[]) { const l = this.lightFor(e, d); if (l && (l.state !== 'red' || l.left < need)) return false; }
    const close = (at: number, v: number, len: number) => at > -len / 2 - 1 && (v < .8 ? at < len / 2 + 1 : at < v * 1.6 + v * v / 5 + 5);
    for (const a of this.agents) { if (Math.abs(a.x - q.x) + Math.abs(a.y - q.y) > 130) continue; let at = -a.s, f = a.edge, d = a.dir; for (let i = -1; i < 4; i++) { if (i >= 0) { const n = a.path[i]; if (!n) break; at += f.len; f = n.edge; d = n.dir; } if (f !== e) continue; if (a.v < .8 && i >= 0 && !a.claims.some(c => c.go && c.start < a.odo)) break; if (close(at + (d === 1 ? q.s : e.len - q.s), a.v, a.len)) return false; break; } }
    if (p.pos?.edge === e) return Math.abs(p.pos.lat) > e.hw + 2 || !close((p.pos.dir === 1 ? q.s : e.len - q.s) - p.pos.s, p.v, p.len); return !(p.v > .8 && hyp(q.x - p.x, q.y - p.y) < p.v * 1.6 + p.v * p.v / 5 + 5);
  }
}
/** Answers that one step of one car needs, used again for every car. */
const CO: Corner = { out: .5, into: .5, lat: .5 }, AX: Pose = { x: .5, y: .5, h: .5 }, AT = { x: .5, y: .5, z: .5, h: .5, o: .5 }, WAS = [.5, .5, .5, .5, .5], NOBODY: Ped[] = [], BACK = [.4, 1], MERGE: [acc: number, stop: number] = [.5, .5], SWEPT: [number, number] = [.5, .5], MINE: Pose[] = [], YOURS: Pose[] = [];
/** It is in a junction that it entered from this road. */ function swings(o: Agent, e: Edge, d: Dir) { for (const c of o.claims) if (c.go && c.e === e && c.d === d && c.start < o.odo) return true; return false; }
const gk = (x: number, y: number) => Math.floor(x / 30) * 100003 + Math.floor(y / 30);
function put<T>(m: Map<number, T[]>, k: number, v: T): T[] { let l = m.get(k); if (l) l.push(v); else m.set(k, l = [v]); return l; }
function pick<T>(m: [T, number][], u: number): T { let s = 0; for (const x of m) s += x[1]; u *= s; for (const x of m) if ((u -= x[1]) < 0) return x[0]; return m[0][0]; }
const PAINTS = [0xf4f4f2, 0xf4f4f2, 0xf4f4f2, 0xd9dadb, 0xb9bcc0, 0x8b8f94, 0x2a2c2f, 0x17181a, 0x6e1a1c, 0x1d3553, 0x8c7a5f, 0x3e4a3f]; const paint = (u: number) => PAINTS[Math.floor(u * PAINTS.length)];
