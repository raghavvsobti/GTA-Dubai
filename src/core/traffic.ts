import { EF, type Dir, type Edge, type LanePos, type SignalController, type Crossing } from './types';
import { angle, laneCentre, type World } from './world';
import { light } from './signals';
import { boxHit } from './vehicle';

export type Kind = 'sedan' | 'suv' | 'hatch' | 'pickup' | 'van' | 'taxi' | 'bus' | 'truck' | 'motorcycle' | 'delivery' | 'police' | 'ambulance' | 'cyclist';
export const DIMS: Record<Kind, [len: number, wid: number]> = { sedan: [4.8, 1.84], suv: [4.95, 1.98], hatch: [4.0, 1.74], pickup: [5.35, 1.95], van: [5.2, 1.95], taxi: [4.85, 1.84], bus: [12, 2.55], truck: [8.6, 2.5], motorcycle: [2.1, .8], delivery: [2.1, .85], police: [4.95, 1.98], ambulance: [6, 2.1], cyclist: [1.8, .6] };
const MIX: [Kind, number][] = [['sedan', 36], ['suv', 25], ['taxi', 9], ['pickup', 7], ['van', 6], ['hatch', 7], ['delivery', 4], ['bus', 2], ['truck', 2.5], ['motorcycle', 1], ['cyclist', .4], ['police', .4]];

export interface Agent {
  id: number; kind: Kind; colour: number; edge: Edge; dir: Dir; s: number; lane: number; lat: number; v: number; a: number; len: number; wid: number;
  next: { edge: Edge; dir: Dir; turn: number } | null; target: number; changing: number; wait: number; cool: number;
  /** driver: speed factor, headway s, max accel, politeness */ f: number; T: number; am: number; sloppy: boolean;
  x: number; y: number; z: number; h: number; pitch: number; rx: number; ry: number; braking: boolean; ind: -1 | 0 | 1; siren: boolean; hold: number; crashed: number; /** when it last moved across other lanes */ cut: number; /** seconds left of pulling right to pass a stopped oncoming car */ /** seconds left of passing a stopped car, and how tight */ slip: number; tight: number; squeeze: number;
  /** Seconds left of leaving a stand-off, see `drive`. */ free: number; /** seconds left of backing up for a player who stands in the way */ back: number;
}
export interface Ped { x: number; y: number; z: number; h: number; variant: number; v: number; phase: number; cross: Crossing | null; e: Edge; lat: number; to: number; s: number; dir: 1 | -1; waitT: number }
export interface PlayerState { pos: LanePos | null; x: number; y: number; z: number; v: number; h: number; len: number; wid: number; ind: -1 | 0 | 1 }
export interface HazardEvent { kind: 'cut_in' | 'hard_brake' | 'late_exit' | 'emergency'; agent: Agent; t: number }

const RATE = { empty: 0, light: .3, normal: .62, peak: 1, jam: 1.5 } as const;
const key = (e: Edge, d: Dir) => e.id * 2 + (d === 1 ? 0 : 1);

/** Local microsimulation: IDM following, gap-checked lane changes, signals, priority and pedestrians. Everything here is simulated, never live data. */
export class Traffic {
  agents: Agent[] = []; peds: Ped[] = []; events: HazardEvent[] = []; density: keyof typeof RATE = 'normal'; /** cars at the busiest hour, see RATE */ max = 80; /** people on foot near you */ people = 60; radius = 360; mistakes = .4;
  private lanes = new Map<number, Agent[]>(); private grid = new Map<number, Agent[]>(); private seq = 0; private t = 0; private sig = new Map<number, { c: SignalController; phase: number; s: number }>(); private sigTiles = ''; private emergencyT = 70; private inbound = new Map<number, { e: Edge; d: Dir }[]>();
  private rnd: () => number;
  constructor(private w: World, seed = 7) { let a = seed; this.rnd = () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  signalFor(e: Edge, d: Dir) { return this.sig.get(key(e, d)); }
  lightFor(e: Edge, d: Dir) { const s = this.sig.get(key(e, d)); return s ? { ...light(s.c, s.phase, this.t), s: s.s, id: s.c.id } : null; }
  get time() { return this.t; }
  reset() { this.agents = []; this.peds = []; this.events = []; }

  private index(p: PlayerState) {
    const tk = [...this.w.tiles.keys()].join(); if (tk !== this.sigTiles) { this.sigTiles = tk; this.sig.clear(); this.inbound.clear(); this.merges.clear(); for (const t of this.w.tiles.values()) for (const c of t.signals) for (const a of c.ap) { const e = this.w.edges.get(a.edge); if (e) this.sig.set(a.edge * 2 + (a.dir === 1 ? 0 : 1), { c, phase: a.phase, s: a.s }); } }
    this.lanes.clear(); this.grid.clear();
    this.agents = this.agents.filter(a => this.w.edges.get(a.edge.id) === a.edge && Math.hypot(a.x - p.x, a.y - p.y) < this.radius * 1.08);
    for (const a of this.agents) { const k = key(a.edge, a.dir); (this.lanes.get(k) ?? this.lanes.set(k, []).get(k)!).push(a); const g = gk(a.x, a.y); (this.grid.get(g) ?? this.grid.set(g, []).get(g)!).push(a); }
    for (const l of this.lanes.values()) l.sort((a, b) => a.s - b.s);
  }
  near(x: number, y: number): Agent[] { const o: Agent[] = [], i = Math.floor(x / 30), j = Math.floor(y / 30); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const l = this.grid.get(a * 100003 + b); if (l) o.push(...l); } return o; }

  step(dt: number, p: PlayerState, fill = false) {
    this.t += dt; this.index(p); const want = Math.round(this.max * RATE[this.density]);
    for (let i = 0; i < (fill ? want * 5 : 2) && this.agents.length < want; i++) this.spawn(p, fill ? 22 : 170);
    if (fill) this.index(p); else if (this.agents.length > want + 6) this.agents.splice(this.agents.findIndex(a => Math.hypot(a.x - p.x, a.y - p.y) > 200), 1);
    this.emergencyT -= dt; if (this.emergencyT < 0 && this.density !== 'empty') { this.emergencyT = 150 + this.rnd() * 160; this.emergency(p); }
    for (const a of this.agents) this.drive(a, dt, p);
    this.walk(dt, p);
    while (this.events.length && this.t - this.events[0].t > 12) this.events.shift();
  }

  private spawn(p: PlayerState, min: number, forced?: Kind): Agent | null {
    // Half of the new cars start on the road ahead, out of clear sight, so the road you look at is as full as the one behind you.
    const front = this.rnd() < .5, ang = front ? p.h + (this.rnd() - .5) * 1.3 : this.rnd() * 6.283, m = front && min > 100 ? 230 : min, r = m + this.rnd() * (this.radius - m), c = this.w.edgesNear(p.x + Math.cos(ang) * r, p.y + Math.sin(ang) * r).filter(e => e.cls <= 7 && !(e.flags & (EF.PRIVATE | EF.UNPAVED)) && e.len > 14);
    if (!c.length) return null; let sum = 0; const mine = p.pos ? p.pos.edge.name : -1, wt = c.map(e => { const q = [9, 8, 7, 5, 3.2, .7, .4, .7][e.cls] * (e.lf + e.lb) * Math.min(e.len, 120) * (mine >= 0 && e.name === mine ? 5 : 1); sum += q; return q; }); let u = this.rnd() * sum, k = 0; while ((u -= wt[k]) > 0 && k < c.length - 1) k++;
    const e = c[k], dir: Dir = e.flags & EF.ONEWAY || this.rnd() < .5 ? 1 : -1, n = dir === 1 ? e.lf : e.lb; if (!n) return null;
    let kind: Kind = forced ?? pick(MIX, this.rnd()); if (e.cls > 4 && (kind === 'bus' || kind === 'truck')) kind = 'van'; if (e.cls < 3 && kind === 'cyclist') kind = 'sedan';
    const [len, wid] = DIMS[kind], heavy = kind === 'truck' || kind === 'bus', slowKind = heavy || kind === 'cyclist' || kind === 'delivery'; const lane = slowKind ? n - 1 : Math.floor(this.rnd() * n), s = 5 + this.rnd() * (e.len - 10), pose = this.w.at(e, dir, s, laneCentre(e, dir, lane)), d = Math.hypot(pose.x - p.x, pose.y - p.y); if (d < min * .8 || d > this.radius) return null;
    for (const o of this.lanes.get(key(e, dir)) ?? []) if (o.lane === lane && Math.abs(o.s - s) < len / 2 + o.len / 2 + 9) return null; for (const o of this.near(pose.x, pose.y)) if (Math.hypot(o.x - pose.x, o.y - pose.y) < 8) return null;
    const f = heavy ? .78 : kind === 'cyclist' ? .3 : kind === 'delivery' ? .85 : .88 + this.rnd() * .2; const v = Math.min(this.limit(e) * f, kind === 'cyclist' ? 5 : 99) * (this.density === 'jam' ? .3 : this.density === 'peak' ? .6 : .85);
    const a: Agent = { id: ++this.seq, kind, colour: paint(this.rnd()), edge: e, dir, s, lane, lat: laneCentre(e, dir, lane), v, a: 0, len, wid, next: null, target: lane, changing: 0, wait: 0, cool: 2 + this.rnd() * 5, f, T: .95 + this.rnd() * .7, am: heavy ? .9 : kind === 'cyclist' ? .6 : 1.6 + this.rnd() * .9, sloppy: this.rnd() < .12, x: pose.x, y: pose.y, z: pose.z, h: pose.h, pitch: 0, rx: pose.x - Math.cos(pose.h) * len * .6, ry: pose.y - Math.sin(pose.h) * len * .6, braking: false, ind: 0, siren: false, hold: 0, crashed: 0, cut: -99, slip: 0, tight: 0, squeeze: 0, free: 0, back: 0 };
    this.plan(a); this.agents.push(a); const lk = key(e, dir), l = this.lanes.get(lk) ?? this.lanes.set(lk, []).get(lk)!; l.push(a); l.sort((q, w) => q.s - w.s); const g = gk(a.x, a.y); (this.grid.get(g) ?? this.grid.set(g, []).get(g)!).push(a); return a;
  }
  private limit(e: Edge) { return Math.max(e.speed, 20) / 3.6 * (e.flags & EF.ROUNDABOUT ? .6 : e.cls >= 5 ? .8 : 1); }

  /** Choose where to go next and which lane that needs. */
  private plan(a: Agent) {
    const o = this.w.next(a.edge, a.dir).filter(q => !(q.edge.flags & EF.PRIVATE) && q.edge.cls <= 8 && Math.abs(q.turn) < 2.7); const n = lanesOf(a.edge, a.dir);
    if (!o.length) { a.next = this.w.next(a.edge, a.dir)[0] ?? null; a.target = a.lane; return; }
    let sum = 0; const wt = o.map(q => { let k = [10, 9, 8, 6, 4, 1.2, .5, 1, .12][q.edge.cls] * Math.exp(-Math.abs(q.turn) * .9); if (q.edge.name >= 0 && q.edge.name === a.edge.name) k *= 3; if (q.edge.flags & EF.LINK && !(a.edge.flags & EF.LINK)) k *= a.lane >= n - 1 ? .9 : .12; if (o.length > 1 && n > 1 && a.edge.len - a.s < 60 && (q.turn < -.5 && a.lane < n - 1 || q.turn > .5 && a.lane > 0)) k *= .01; sum += k; return k; }); let u = this.rnd() * sum, k = 0; while ((u -= wt[k]) > 0 && k < o.length - 1) k++;
    a.next = o[k]; const t = a.next.turn, others = o.length > 1; a.target = a.lane;
    const ln = a.dir === 1 ? a.edge.turnF : a.edge.turnB, side = t < -.35 ? 'right' : t > .35 ? 'left' : 'through';
    if (ln && others) { const ok = ln.map((l, i) => l.some(m => m.includes(side)) ? i : -1).filter(i => i >= 0); if (ok.length && !ok.includes(a.lane)) a.target = ok.reduce((p, q) => Math.abs(q - a.lane) < Math.abs(p - a.lane) ? q : p); }
    else if (others) { if (side === 'right' || (a.next.edge.flags & EF.LINK && t < 0 && !(a.edge.flags & EF.LINK))) a.target = n - 1; else if (side === 'left') a.target = 0; }
  }

  /** Gap to whatever is ahead in a lane, walking into the next edges. */
  private ahead(e: Edge, d: Dir, lane: number, s: number, self: Agent | null, next: Agent['next'], p: PlayerState, reach: number): { gap: number; v: number } | null {
    let off = -s, ce = e, cd = d, cl = lane, from = s;
    for (let hop = 0; hop < 4; hop++) {
      let best: { gap: number; v: number } | null = null; const L = this.lanes.get(key(ce, cd));
      if (L) for (const o of L) if (o !== self && o.s > from && (o.lane === cl || (o.changing && Math.abs(o.lat - laneCentre(ce, cd, cl)) < (o.wid + 1.9) / 2))) { best = { gap: off + o.s - o.len / 2, v: o.v }; break; }
      const q = p.pos; if (q && q.edge === ce && q.dir === cd && q.s > from && Math.abs(q.lat - laneCentre(ce, cd, cl)) < (p.wid + 1.9) / 2) { const g = off + q.s - p.len / 2; if (!best || g < best.gap) best = { gap: g, v: p.v }; }
      if (best) return best; off += ce.len; if (off > reach) return null;
      const nx: Agent['next'] = hop === 0 && next ? next : this.w.next(ce, cd).sort((m, n) => Math.abs(m.turn) - Math.abs(n.turn))[0] ?? null; if (!nx) return null;
      cl = mapLane(cl, lanesOf(ce, cd), lanesOf(nx.edge, nx.dir), nx.turn); ce = nx.edge; cd = nx.dir; from = -1;
    }
    return null;
  }

  private drive(a: Agent, dt: number, p: PlayerState) {
    const e = a.edge, L = e.len, w = this.w; let v0 = this.limit(e) * a.f; if (a.kind === 'cyclist') v0 = Math.min(v0, 5.2); if (a.siren) v0 *= 1.25;
    // Slow for bends and turns ahead.
    const left = L - a.s; if (a.next) { const t = Math.abs(a.next.turn); if (t > .3) { const vt = t > 1 ? 5.2 : 11 - 6 * t; v0 = Math.min(v0, Math.sqrt(vt * vt + 2 * 1.7 * Math.max(0, left - 2))); } const nl = this.limit(a.next.edge) * a.f; if (nl < v0) v0 = Math.min(v0, Math.sqrt(nl * nl + 2 * 1.4 * Math.max(0, left))); }
    const c0 = w.at(e, a.dir, a.s, a.lat), c1 = w.at(e, a.dir, Math.min(L, a.s + 12), a.lat), bend = Math.abs(angle(c1.h - c0.h)); if (bend > .12) v0 = Math.min(v0, Math.sqrt(2.6 * 12 / bend));
    const idm = (gap: number, vl: number) => { const s0 = 2.2 + a.len * .02, dv = a.v - vl, st = s0 + Math.max(0, a.v * a.T + a.v * dv / (2 * Math.sqrt(a.am * 2.2))); return -a.am * (st / Math.max(gap, .4)) ** 2; };
    let acc = a.am * (1 - (a.v / Math.max(v0, .5)) ** 4), half = a.len / 2; const reach = 25 + a.v * 4.5;
    const lead = this.ahead(e, a.dir, a.lane, a.s, a, a.next, p, reach); if (lead) acc = Math.min(acc, a.am + idm(lead.gap - half, lead.v));
    let stop = Infinity; const sg = this.sig.get(key(e, a.dir));
    if (sg && a.s < sg.s + 1 && !a.siren) { const l = light(sg.c, sg.phase, this.t), d = sg.s - a.s - half - 1; if (l.state === 'red' || (l.state === 'amber' && d > a.v * a.v / 5)) stop = d; else if (l.state === 'green' && d < 10 && this.boxFull(a)) stop = d; }
    else if (a.next && left < Math.max(18, a.v * 3) + 60) {
      // A slip road touches the lane beside it long before the two lines meet. The place to give way is before that point. Past it, the car goes on.
      const m = this.merge(a), far = left - m.len; if (m.len ? far > half - 1 && far < Math.max(18, a.v * 3) && this.mustYield(a, p, far, m) : left < Math.max(18, a.v * 3) && this.mustYield(a, p, left, m)) stop = Math.max(.2, m.len ? far - half - .5 : left - half - junctionPad(e, a.next.edge));
    }
    // Pedestrians on a crossing
    for (const q of this.peds) if (q.cross && q.e === e && q.waitT < 0) { const cs = a.dir === 1 ? q.cross.s : L - q.cross.s, d = cs - a.s - half - 3; if (d > -1 && d < 40 && d > a.v * a.v / 9) stop = Math.min(stop, d); }
    if (stop < Infinity) acc = Math.min(acc, a.am + idm(Math.max(stop + 1.6, .3), 0));
    // Anything physically in front, whatever lane it belongs to. Two cars that face or cross each other and have both stood for 40 s would stand
    // forever. Then the older one drives on at walking pace, past or through the other. Cars in a queue point the same way and never do this.
    if (a.free > 0) { a.free -= dt; v0 = Math.min(v0, 1.6); acc = Math.min(acc, a.am * (1 - (a.v / v0) ** 4)); }
    const ch = Math.cos(a.h), sh = Math.sin(a.h); const block = (x: number, y: number, z: number, v: number, h: number, l: number, wd: number, me: boolean, o?: Agent) => { const dx = x - a.x, dy = y - a.y, f = dx * ch + dy * sh, s = -dx * sh + dy * ch; if (f < half || f > 9 + a.v * .9 || Math.abs(z - a.z) > 3) return; if (o && v < .4 && Math.cos(h - a.h) < .3) { if (a.wait > 40 && o.wait > 40 && o.free <= 0 && a.id < o.id) a.free = 9; if (a.free > 0) return; } const cr = Math.abs(Math.sin(h - a.h)); if (me && v < .5 && a.wait > 8 && cr > .7 && f < half + 6 && a.back <= 0) a.back = 9; if (me && v < .5 && a.wait > 3 && f < half + 8 && Math.cos(h - a.h) < -.7) { a.squeeze = 6; if (Math.abs(s) > (a.wid + wd) / 2 - .15) return; } if (v < .4 && (a.wait > (me ? 4 : 12) || a.slip > 0) && this.fits(a, x, y, h, l, wd, me)) { if (a.slip <= 0) { a.slip = 5; a.tight = me || a.wait <= 25 ? 0 : a.wait > 40 ? .7 : .35; } return; } if (Math.abs(s) < (a.wid + wd) / 2 + .15 + cr * l * .35) { if (!me && cr > .5 && a.wait > 5 && v < .4) return; acc = Math.min(acc, a.am + idm(f - half - (l / 2 * (1 - cr) + wd / 2 * cr), Math.max(0, v * Math.cos(h - a.h)))); } };
    for (const o of this.near(a.x, a.y)) if (o !== a) block(o.x, o.y, o.z, o.v, o.h, o.len, o.wid, false, o); block(p.x, p.y, p.z, p.v, p.h, p.len, p.wid, true);
    const near = this.conflict(a, p, half); if (near < Infinity) { acc = Math.min(acc, -a.v * a.v / (2 * Math.max(.4, a.v * near - 1.2)) - .5); }
    if (a.hold > 0) { a.hold -= dt; acc = Math.min(acc, -5.5); } if (a.crashed > 0) { a.crashed -= dt; acc = -6; }
    acc = Math.max(-8, Math.min(a.am, acc)); a.a += (acc - a.a) * Math.min(1, dt * 6); a.v = Math.max(0, a.v + a.a * dt); if (a.v < .05 && acc < 0) a.v = 0; a.braking = a.a < -.6 || a.v < .1; a.wait = a.v < .4 ? a.wait + dt : 0;
    this.changeLane(a, dt, p, lead, v0);
    // Nose to side with a player who stands still: the driver backs up to give room, then waits for the player to go.
    if (a.back > 0) { a.back -= dt; if (a.back > 5 && a.s > half + .5 && !(this.lanes.get(key(e, a.dir)) ?? []).some(o => o !== a && o.s < a.s && a.s - o.s < half + o.len / 2 + 1.2)) { a.v = 0; a.s -= 1.3 * dt; } else if (a.back > 0 && Math.hypot(a.x - p.x, a.y - p.y) < 14) a.v = 0; }
    a.s += a.v * dt;
    if (a.s >= L) {
      if (!a.next) { a.crashed = 0; a.x = 1e9; return; }
      const nx = a.next, x = a.x + 0, pl = mapLane(a.lane, lanesOf(e, a.dir), lanesOf(nx.edge, nx.dir), nx.turn), prev = w.at(e, a.dir, L, a.lat); a.edge = nx.edge; a.dir = nx.dir; a.s -= L; void x; a.lane = pl; const pr = w.project(nx.edge, prev.x, prev.y), lt = nx.dir === 1 ? pr.lat : -pr.lat; a.lat = Math.abs(lt) < nx.edge.hw + 4 && Math.abs(nx.turn) < .6 ? lt : laneCentre(nx.edge, nx.dir, pl); a.changing = 0; a.ind = 0; if (Math.abs(nx.turn) > .4) a.cut = this.t; this.plan(a);
    }
    if (a.squeeze > 0) a.squeeze -= dt; if (a.slip > 0) a.slip -= dt; const goal = laneCentre(a.edge, a.dir, a.lane) + (a.squeeze > 0 ? 1.3 : 0) + (a.changing ? 0 : this.joinShift(a)), g = goal - a.lat, mv = Math.max(.25, Math.min(1.5, a.v * .16)) * dt; a.lat += Math.abs(g) < mv ? g : Math.sign(g) * mv; if (Math.abs(goal - a.lat) < .1) a.changing = 0;
    if (!a.changing) a.ind = a.next && a.edge.len - a.s < 55 && (Math.abs(a.next.turn) > .5 || (a.next.edge.flags & EF.LINK && !(a.edge.flags & EF.LINK))) && !a.sloppy ? (a.next.turn < 0 ? 1 : -1) : 0;
    // The rear axle trails the front point, which gives smooth headings through corners.
    const q = w.at(a.edge, a.dir, a.s, a.lat), wb = a.len * .6, fx = q.x + Math.cos(q.h) * wb * .5, fy = q.y + Math.sin(q.h) * wb * .5; let dx = fx - a.rx, dy = fy - a.ry; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; if (l > wb * 2.2) { a.rx = q.x - Math.cos(q.h) * wb * .5; a.ry = q.y - Math.sin(q.h) * wb * .5; a.h = q.h; } else { a.rx = fx - dx * wb; a.ry = fy - dy * wb; a.h = Math.atan2(dy, dx); }
    a.x = (fx + a.rx) / 2; a.y = (fy + a.ry) / 2; const zf = w.at(a.edge, a.dir, a.s + 1.5, a.lat).z, zb = w.at(a.edge, a.dir, a.s - 1.5, a.lat).z; a.z += (q.z - a.z) * Math.min(1, dt * 14); a.pitch += (Math.atan2(zf - zb, 3) - a.pitch) * Math.min(1, dt * 8);
    if (a.wait > 45 && Math.hypot(a.x - p.x, a.y - p.y) > 150) a.x = 1e9;
  }

  /** Room to pass a stopped car along the planned path. After a long stand-off drivers accept a tighter gap. */
  private fits(a: Agent, x: number, y: number, h: number, l: number, wd: number, me: boolean): boolean {
    const tight = me ? 0 : a.wait > 40 || a.slip > 0 && a.tight > .5 ? .7 : a.wait > 25 || a.slip > 0 && a.tight > 0 ? .35 : 0, n = a.next, nl = n ? mapLane(a.lane, lanesOf(a.edge, a.dir), lanesOf(n.edge, n.dir), n.turn) : 0;
    for (let d = .5; d < 9; d += .7) { const u = a.s + d, q = u <= a.edge.len || !n ? this.w.at(a.edge, a.dir, Math.min(u, a.edge.len), a.lat) : this.w.at(n.edge, n.dir, Math.min(u - a.edge.len, n.edge.len), laneCentre(n.edge, n.dir, nl)); if (boxHit(q.x, q.y, q.h, a.len - tight, a.wid + .1 - tight, x, y, h, l - tight, wd + .1 - tight)) return false; } return true;
  }
  /** Seconds until this car would drive into the player's path, looking 1.8 s ahead along both paths, 3 s when both go the same way and the car comes up from behind. A player who follows or leads in the same lane is left to the gap keeping. */
  private conflict(a: Agent, p: PlayerState, half: number): number {
    const dx = p.x - a.x, dy = p.y - a.y; if (a.v < .3 && a.wait < .1 || Math.abs(p.z - a.z) > 3 || dx * dx + dy * dy > 55 * 55 || a.wait > 5 && p.v < .4) return Infinity;
    if (p.v < .4 && a.v < 3 && (a.x - p.x) * Math.cos(p.h) + (a.y - p.y) * Math.sin(p.h) > 2) return Infinity; // it is already ahead of a player who stands still
    const c = Math.cos(a.h), s = Math.sin(a.h), f = dx * c + dy * s, w = Math.abs(-dx * s + dy * c), same = Math.abs(angle(p.h - a.h)) < .5; if (f < -half && w < 1.6 || same && (w < 1.2 || f < -half - 1.5) || f < -half - p.len / 2 && a.v > p.v) return Infinity;
    const shift = a.changing ? 0 : this.joinShift(a); if (Math.abs(shift) > .8) a.cut = this.t; const e = a.edge, nx = a.next, pe = p.pos && p.pos.dir ? p.pos : null, ch = Math.cos(p.h), sh = Math.sin(p.h), nl = nx ? mapLane(a.lane, lanesOf(e, a.dir), lanesOf(nx.edge, nx.dir), nx.turn) : 0, v = Math.max(a.v, 1.5);
    const mine: { x: number; y: number; h: number }[] = [], yours: typeof mine = [];
    const far = same && f > 0 && a.v > p.v ? 10 : 6; for (let t = .3; t < (far > 6 ? 3.8 : 2.6); t += .3) {
      const u = a.s + v * t; mine.push(u <= e.len || !nx ? this.w.at(e, a.dir, Math.min(u, e.len), a.lat + Math.max(-1.5 * t, Math.min(1.5 * t, laneCentre(e, a.dir, a.lane) + shift - a.lat))) : this.w.at(nx.edge, nx.dir, Math.min(u - e.len, nx.edge.len), laneCentre(nx.edge, nx.dir, nl)));
      yours.push(pe && pe.s + p.v * t < pe.edge.len && Math.abs(angle(p.h - this.w.at(pe.edge, pe.dir, pe.s, 0).h)) < .15 ? this.w.at(pe.edge, pe.dir, pe.s + p.v * t, pe.lat) : { x: p.x + ch * p.v * t, y: p.y + sh * p.v * t, h: p.h });
    }
    // The one who reaches the shared space clearly first goes first.
    for (let i = 0; i < far; i++) for (let j = 0; j < yours.length; j++) if (boxHit(mine[i].x, mine[i].y, mine[i].h, a.len, a.wid + .3, yours[j].x, yours[j].y, yours[j].h, p.len + .6, p.wid + .3)) { if (p.v > 1 && j - i >= 4) return Infinity; if (j <= i + 3) return (i + 1) * .3; break; }
    return Infinity;
  }

  /** Metres to the right that line a car up with its lane on the next edge, where a one-way leg joins a two-way street. */
  private joinShift(a: Agent): number {
    const n = a.next; if (!n || a.edge.len - a.s > 16 || Math.abs(n.turn) > .6) return 0; const nl = mapLane(a.lane, lanesOf(a.edge, a.dir), lanesOf(n.edge, n.dir), n.turn), c = laneCentre(a.edge, a.dir, a.lane), q = this.w.at(a.edge, a.dir, a.edge.len, c), t = this.w.at(n.edge, n.dir, .5, laneCentre(n.edge, n.dir, nl)), d = (t.x - q.x) * Math.sin(q.h) - (t.y - q.y) * Math.cos(q.h); return Math.abs(d) < 2.6 ? d : 0;
  }

  private changeLane(a: Agent, dt: number, p: PlayerState, lead: { gap: number; v: number } | null, v0: number) {
    a.cool -= dt; if (a.changing || a.cool > 0) return; const n = lanesOf(a.edge, a.dir), left = a.edge.len - a.s; let to = a.lane;
    if (a.target !== a.lane && a.target < n) to = a.lane + Math.sign(a.target - a.lane); else if (lead && lead.v < v0 * .75 && lead.gap < 45 && left > 90 && n > 1 && a.kind !== 'bus' && a.kind !== 'truck') { const c = [a.lane - 1, a.lane + 1].filter(l => l >= 0 && l < n); let bg = lead.gap + 12; for (const l of c) { const q = this.ahead(a.edge, a.dir, l, a.s, a, null, p, 90), g = q ? q.gap : 90; if (g > bg) { bg = g; to = l; } } }
    // Player proximity can trigger a deliberate mistake, used to train hazard awareness.
    const dp = p.pos && p.pos.edge === a.edge && p.pos.dir === a.dir ? a.s - p.pos.s : 0; let bad = false; if (to === a.lane && this.mistakes > 0 && dp > 9 && dp < 30 && p.v > 9 && dp - a.len > (p.v - a.v) * 2.6 && a.v > 5 && p.pos!.lane >= 0 && Math.abs(p.pos!.lane - a.lane) === 1 && this.rnd() < this.mistakes * dt * .06) { to = p.pos!.lane; bad = true; }
    if (to === a.lane && p.pos?.lane === a.lane && dp > 14 && dp < 40 && a.v > 9 && this.rnd() < this.mistakes * dt * .02) { a.hold = 1.1; this.events.push({ kind: 'hard_brake', agent: a, t: this.t }); a.cool = 25; return; }
    if (to === a.lane) return;
    if (!bad) { const f = this.ahead(a.edge, a.dir, to, a.s - a.len, a, null, p, 60); if (f && f.gap < a.len / 2 + 2 + Math.max(0, a.v - f.v) * 2 + a.v * .5) return; for (const o of this.lanes.get(key(a.edge, a.dir)) ?? []) if (o !== a && o.lane === to && o.s <= a.s && a.s - o.s < (a.len + o.len) / 2 + 3 + Math.max(0, o.v - a.v) * 3 + o.v * .5) return; const q = p.pos; if (q && q.edge === a.edge && q.dir === a.dir && q.lane === to && q.s <= a.s + 2 && a.s - q.s < (a.len + p.len) / 2 + 4 + Math.max(0, p.v - a.v) * 3 + p.v * .7) return; }
    else this.events.push({ kind: left < 120 ? 'late_exit' : 'cut_in', agent: a, t: this.t });
    a.ind = bad || a.sloppy ? 0 : to > a.lane ? 1 : -1; a.lane = to; a.changing = 1; a.cut = this.t; a.cool = bad ? 20 : 4 + this.rnd() * 6;
  }

  private boxFull(a: Agent) { if (!a.next) return false; for (const o of this.lanes.get(key(a.next.edge, a.next.dir)) ?? []) if (o.s < a.len + 6 && o.v < 1) return true; return false; }

  /** How long a slip road runs inside the lane it joins, and which lane of which road this is. Length 0 when the roads meet at an angle. */
  private merges = new Map<number, { len: number; into: number; lane: number }>();
  private merge(a: Agent) {
    const k = key(a.edge, a.dir), was = this.merges.get(k); if (was) return was; const e = a.edge, out = { len: 0, into: -1, lane: -1 }, n = a.dir === 1 ? e.b : e.a; this.merges.set(k, out);
    if (!(e.flags & EF.LINK) || e.flags & EF.ROUNDABOUT || !a.next || Math.abs(a.next.turn) > .5) return out; const h = this.w.at(e, a.dir, e.len, 0).h;
    for (const f of this.w.nodes.get(n) ?? []) { const d: Dir = f.b === n ? 1 : -1; if (f === e || d === -1 && f.flags & EF.ONEWAY || rank(f) >= rank(e) || Math.abs(angle(this.w.at(f, d, f.len, 0).h - h)) > .5) continue;
      const lanes = lanesOf(f, d), mine = lanesOf(e, a.dir); for (let u = 1; u < Math.min(70, e.len); u += 3) { let gap = 99, on = 0; for (let l = 0; l < mine; l++) { const q = this.w.at(e, a.dir, e.len - u, laneCentre(e, a.dir, l)), pr = this.w.project(f, q.x, q.y), lat = d === 1 ? pr.lat : -pr.lat; for (let j = 0; j < lanes; j++) { const g = Math.abs(lat - laneCentre(f, d, j)); if (g < gap) { gap = g; on = j; } } } if (gap > 2.7) break; if (u + 2 > out.len) { out.len = u + 2; out.into = f.id; out.lane = on; } } }
    return out;
  }

  /** Priority at uncontrolled junctions: ring traffic first, then the bigger road. */
  private mustYield(a: Agent, p: PlayerState, left: number, m: { len: number; into: number; lane: number }): boolean {
    const n = a.dir === 1 ? a.edge.b : a.edge.a, l = this.w.nodes.get(n); if (!l || l.length < 3 || !a.next) return false; if (a.edge.flags & EF.ROUNDABOUT) return false;
    let inc = this.inbound.get(n); if (!inc) { inc = []; for (const e of l) { if (e.b === n) inc.push({ e, d: 1 }); if (e.a === n && !(e.flags & EF.ONEWAY)) inc.push({ e, d: -1 }); } this.inbound.set(n, inc); }
    const ring = l.some(e => e.flags & EF.ROUNDABOUT), my = rank(a.edge);
    // Whoever is already in the junction clears it first.
    if (!ring && left > 2.5 && left < 16) { const h = this.w.at(a.edge, a.dir, a.edge.len, 0).h; for (const e of l) for (const d of [1, -1] as Dir[]) if ((d === 1 ? e.a : e.b) === n) for (const o of this.lanes.get(key(e, d)) ?? []) if (o !== a && o.s < 7 && o.v > .5 && Math.abs(Math.sin(o.h - h)) > .4) return true;
      for (const { e, d } of inc) if (e !== a.edge && left - a.len / 2 > 1.5) for (const o of this.lanes.get(key(e, d)) ?? []) if (e.len - o.s - o.len / 2 < 1.5 && o.v > .5 && Math.abs(Math.sin(o.h - h)) > .4) return true; }
    for (const { e, d } of inc) {
      if (e === a.edge) continue; const major = ring ? !!(e.flags & EF.ROUNDABOUT) : rank(e) < my - .4 || (rank(e) <= my && Math.abs(a.next.turn) > .6 && Math.abs(a.next.turn) > 0 && a.next.turn > 0); if (this.sig.has(key(e, d))) continue;
      if (!major) {
        // Two equal roads that cross: the car that gets there first goes first, and of two at the same time the older one.
        if (ring || rank(e) !== my || Math.abs(Math.sin(this.w.at(e, d, e.len, 0).h - this.w.at(a.edge, a.dir, a.edge.len, 0).h)) < .4) continue;
        if (left - a.len / 2 < 1.5) continue; const mine = left / Math.max(a.v, 2); for (const o of this.lanes.get(key(e, d)) ?? []) { const r = e.len - o.s, t = r / Math.max(o.v, 2); if (o.v > .6 && t < 5 && (t < mine - .7 || t < mine + .7 && o.id < a.id)) return true; } continue;
      }
      const need = 3.2, joins = m.into === e.id; const chk = (s: number, v: number, lane: number, me: boolean) => { const r = e.len - s; if (joins && lane >= 0 && lane !== m.lane) return false; return r > -2 && r - m.len < (joins ? Math.max(60, v * 5) : 60) && (v > .6 || me) && Math.max(0, r - m.len) / Math.max(v, 1) < need + left / Math.max(a.v, 3) * .5; };
      for (const o of this.lanes.get(key(e, d)) ?? []) if (chk(o.s, o.v, o.lane, false)) return true; if (p.pos && p.pos.edge === e && p.pos.dir === d && p.v > .6 && chk(p.pos.s, p.v, p.pos.lane, true)) return true;
    }
    return false;
  }

  private emergency(p: PlayerState) { for (let i = 0; i < 30; i++) { const q = p.pos; if (!q || q.edge.cls > 4) return; const a = this.spawn(p, 120, 'ambulance'); if (!a) continue; const back = (a.x - p.x) * Math.cos(p.h) + (a.y - p.y) * Math.sin(p.h); if (back > -40 || Math.abs(angle(a.h - p.h)) > 1) { this.agents.splice(this.agents.indexOf(a), 1); continue; } a.siren = true; a.colour = 0xffffff; a.am = 2.6; this.events.push({ kind: 'emergency', agent: a, t: this.t }); return; } }

  /** Nobody steps out in front of a driver who has no room to stop calmly. A driver with room must give way. */
  private tooClose(q: Ped, p: PlayerState) {
    const near = (e: Edge, d: Dir, s: number, v: number) => { if (e !== q.e || v < .8) return false; const r = (d === 1 ? q.s : e.len - q.s) - s; return r > -3 && r < v * 1.6 + v * v / 5 + 5; };
    return !!p.pos && near(p.pos.edge, p.pos.dir, p.pos.s, p.v) || this.agents.some(a => near(a.edge, a.dir, a.s, a.v)) || !!p.pos && p.pos.edge !== q.e && p.v > .8 && Math.hypot(q.x - p.x, q.y - p.y) < p.v * 1.6 + p.v * p.v / 5 + 5;
  }
  /** A pavement point of one road may lie on another road, at junctions and beside motorways. Nobody walks there. */
  private onRoad(x: number, y: number, z: number) { for (const e of this.w.edgesNear(x, y)) { if (e.cls > 7) continue; const p = this.w.project(e, x, y); if (p && Math.abs(p.lat) < e.hw - .2 && p.s > .2 && p.s < e.len - .2 && Math.abs(this.w.at(e, 1, p.s, p.lat).z - z) < 2.5) return true; } return false; }
  private walk(dt: number, p: PlayerState) {
    const cap = this.density === 'empty' ? 6 : this.people; this.peds = this.peds.filter(q => q.v > 0 && Math.hypot(q.x - p.x, q.y - p.y) < 210 && this.w.edges.get(q.e.id) === q.e);
    for (let n = this.peds.length < cap / 2 ? 4 : 1; n > 0 && this.peds.length < cap; n--) {
      // After the first seconds nobody appears within 95 m in front of you.
      const a = this.rnd() < .5 ? p.h + (this.rnd() - .5) * 1.8 : this.rnd() * 6.283, m = this.t > 2 && Math.cos(a - p.h) > .2 ? 95 : 25, r = m + this.rnd() * (165 - m), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r, es = this.w.edgesNear(x, y).filter(e => e.cls >= 2 && e.cls <= 7 && !e.o.some(v => Math.abs(v) > .4) && !(e.flags & (EF.TUNNEL | EF.LINK)));
      if (es.length) { const e = es[Math.floor(this.rnd() * es.length)]; let c: Crossing | null = null; if (this.rnd() < .45) for (const t of this.w.tiles.values()) { const l = t.key === e.tile ? t.crossings.filter(k => k.edge === e.id) : []; if (l.length) c = l[0]; } const sd = this.rnd() < .5 ? 1 : -1, s = c ? c.s : this.rnd() * e.len; if (Math.abs((c ? 1 : 0) + e.hw) > 0) this.peds.push({ x: 0, y: 0, z: 0, h: 0, variant: Math.floor(this.rnd() * 4), v: 1.1 + this.rnd() * .5, phase: this.rnd() * 6, cross: c, e, lat: sd * (e.hw + 1.4), to: c ? -sd * (e.hw + 1.4) : 0, s, dir: this.rnd() < .5 ? 1 : -1, waitT: c ? 1 + this.rnd() * 6 : -1 }); }
    }
    for (const q of this.peds) {
      if (q.cross) {
        if (q.waitT >= 0) { q.waitT -= dt; if (q.waitT < 0) { let ok = true; for (const d of [1, -1] as Dir[]) { const l = this.lightFor(q.e, d); if (l && l.state !== 'red') ok = false; if (l && l.left < q.e.hw * 2 / q.v) ok = false; } if (ok && this.tooClose(q, p)) ok = false; if (!ok) q.waitT = .6; } }
        else { const dlt = q.to - q.lat; q.lat += Math.sign(dlt) * q.v * dt; q.phase += q.v * dt * 4.4; if (Math.abs(dlt) < .1) { q.cross = null; } }
      } else { q.s += q.dir * q.v * dt; q.phase += q.v * dt * 4.4; if (q.s < 1 || q.s > q.e.len - 1) { q.dir = -q.dir as 1 | -1; q.s = Math.max(1, Math.min(q.e.len - 1, q.s)); } }
      const o = this.w.at(q.e, 1, q.s, q.lat); if (!q.cross && !q.x && this.onRoad(o.x, o.y, o.z)) { q.v = 0; continue; } if (!q.cross && q.x && (this.w.parked.blocked(o.x, o.y) || this.onRoad(o.x, o.y, o.z))) { q.s -= q.dir * q.v * dt * 2; q.dir = -q.dir as 1 | -1; if (this.w.parked.blocked(q.x, q.y, .1) || this.onRoad(q.x, q.y, q.z)) q.v = 0; continue; } q.x = o.x; q.y = o.y; q.z = o.z + (Math.abs(q.lat) > q.e.hw ? .15 : 0); q.h = q.cross ? o.h - Math.sign(q.to - q.lat || 1) * Math.PI / 2 : q.dir === 1 ? o.h : o.h + Math.PI;
    }
  }
}
const lanesOf = (e: Edge, d: Dir) => Math.max(1, d === 1 ? e.lf : e.lb);
const gk = (x: number, y: number) => Math.floor(x / 30) * 100003 + Math.floor(y / 30);
const rank = (e: Edge) => e.cls + (e.flags & EF.LINK ? .5 : 0);
const junctionPad = (e: Edge, n: Edge) => Math.min(9, Math.max(1.5, Math.max(e.hw, n.hw) * .7));
/** Keep the side of the road: right lanes stay right when the lane count changes. */
export function mapLane(l: number, n: number, m: number, turn: number) { if (n === m) return l; if (turn < -.5) return Math.max(0, m - 1 - (n - 1 - l)); if (turn > .5) return Math.min(m - 1, l); return Math.max(0, Math.min(m - 1, m > n ? l + (l >= n / 2 ? m - n : 0) : Math.round(l * (m - 1) / Math.max(1, n - 1)))); }
function pick<T>(m: [T, number][], u: number): T { let s = 0; for (const x of m) s += x[1]; u *= s; for (const x of m) if ((u -= x[1]) < 0) return x[0]; return m[0][0]; }
const PAINTS = [0xf4f4f2, 0xf4f4f2, 0xf4f4f2, 0xd9dadb, 0xb9bcc0, 0x8b8f94, 0x2a2c2f, 0x17181a, 0x6e1a1c, 0x1d3553, 0x8c7a5f, 0x3e4a3f]; const paint = (u: number) => PAINTS[Math.floor(u * PAINTS.length)];
