/** Cars and things after a hit: they are rigid bodies (bodies.ts) until they lie still. A car of the traffic then waits with hazard lights and goes back into its lane, or stays aside. A parked car and a knocked thing stay where they are. At most MAX move at once. */
import { contactPoint, impulse, inertia, last, resting, stepCar, stepThing, thingResting, walls, type Box, type Mover, type Thing } from './bodies';
import { Item } from './parked';
import { MODELS } from './models';
import { Burn, MEDIUM } from './burn';
import { Solid, SOLID_N } from './solids';
import type { Agent, Traffic, Kind } from './traffic';
import type { Edge } from './types';
import { boxHit, type Vehicle } from './vehicle';
import { angle, laneCentre, type World } from './world';

export const MAX = 24;
/** kilograms by kind of vehicle. Motorbikes and bicycles slide and turn upright: nobody is thrown off. */
export const MASS: Partial<Record<Kind, number>> = { sedan: 1500, suv: 2200, hatch: 1200, pickup: 2200, van: 2600, taxi: 1600, police: 2000, ambulance: 3500, service: 5000, truck: 9000, bus: 12000, fire: 14000, motorcycle: 260, delivery: 260, cyclist: 100 };
/** What gives way: kilograms, half length, half width, height. Trunks, lamp posts, signals, columns and houses are not here and stop the car. */
export const PROPS: Partial<Record<number, readonly [m: number, hl: number, hw: number, tall: number]>> = {
  [Item.BIN]: [25, .28, .28, 1.1], [Item.BENCH]: [60, .8, .3, .8], [Item.BOLLARD]: [8, .1, .1, .9], [Item.METER]: [40, .16, .16, 1.5], [Item.CONE]: [4, .2, .2, .7], [Item.BARRIER]: [45, .6, .25, .8], [Item.PLANTER]: [220, .5, .5, .7], [Item.NAME_SIGN]: [25, .08, .08, 2.4], [Item.SHOP_BOARD]: [12, .25, .2, .9], [Item.POTS]: [30, .25, .25, .6] };

export interface Car { a: Agent; b: Box; z: number; /** kind of the life it had: it can drive back */ driver: boolean; t: number; calm: number; back: boolean; /** damage 0 to 1 */ hurt: number; burn: Burn; /** metres above the road and speed up, nose up or down: only after a blast */ up?: number; vz?: number; tip?: number; tipW?: number }
export interface Tip { t: Thing; d: Float32Array; o: number; type: number; seed: number; scale: number; ground: number; calm: number; /** instance in the drawing, -1 none */ slot: number; leaf?: number; board?: number }

const P = { x: 0, y: 0 }, me: Mover = { x: 0, y: 0, vx: 0, vy: 0, w: 0, m: 1, I: 1 }, mine: Box = { ...me, h: 0, hl: 0, hw: 0 };

export class Wrecks {
  cars: Car[] = []; private seq = -1; /** share of the weight that pulls them down */ pull = 1;
  constructor(private w: World, private traffic: Traffic) { w.parked.unknock(); w.standing.stand(); }
  get tips(): Tip[] { return this.w.parked.tipped as Tip[]; }
  private of(a: Agent) { return this.cars.find(q => q.a === a); }

  /** A vehicle of the traffic becomes a body. null: it is one of those that do not move. */
  loose(a: Agent): Car | null {
    const was = this.of(a); if (was) { was.calm = 0; was.back = false; return was; }
    const m = MASS[a.kind]; if (!m || a.model === -1 /* the player on foot and the police are no cars of the road */ || a.rear || a.tow || this.cars.length + this.tips.length >= MAX) return null;
    const c = Math.cos(a.h), s = Math.sin(a.h), q: Car = { a, b: { x: a.x, y: a.y, h: a.h, vx: c * a.v, vy: s * a.v, w: 0, m, I: inertia(m, a.len, a.wid), hl: a.len / 2, hw: a.wid / 2 }, z: a.z, driver: a.id > 0, t: 0, calm: 0, back: false, hurt: 0, burn: new Burn() };
    a.loose = true; a.v = 0; a.a = 0; a.crashed = 99; a.claims.length = 0; this.cars.push(q); return q;
  }
  /** The parked car that stands at (x, y) leaves its place in the list and becomes a body. */
  parked(x: number, y: number): Car | null {
    let found: { d: Float32Array; off: Uint8Array; i: number; o: number; x: number; y: number } | null = null, best = .6 * .6;
    const W = this.w; for (const t of W.tiles.values()) { const q = t.street?.cars; if (!q || x < t.ox - 3 || y < t.oy - 3 || x > t.ox + 1003 || y > t.oy + 1003) continue; for (let i = 0; i < q.n; i++) { if (q.off[i]) continue; const o = i * 7, X = t.ox + q.d[o], Y = t.oy + q.d[o + 1], r = (X - x) ** 2 + (Y - y) ** 2; if (r < best) { best = r; found = { d: q.d, off: q.off, i, o, x: X, y: Y }; } } }
    if (!found || this.cars.length + this.tips.length >= MAX) return null; const { d, off, i, o } = found, model = d[o + 5], h = d[o + 3];
    let edge: Edge | null = null, s = 0, lat = 0, near = 30; for (const e of W.edgesNear(found.x, found.y)) { const p = W.project(e, found.x, found.y), far = Math.abs(p.lat) + p.over; if (far < near) { near = far; edge = e; s = p.s; lat = p.lat; } }
    if (!edge) return null; off[i] |= 4; W.parked.knocked(found.x, found.y);
    const a = this.still(model, found.x, found.y, d[o + 2], h, d[o + 4], edge, s, lat); a.tint = d[o + 6]; a.u = ((d[o] * 7.13 + d[o + 1] * 3.7) % 1 + 1) % 1;
    this.traffic.agents.push(a); return this.loose(a);
  }
  /** A vehicle without a driver, as the drawing and the traffic see it. */
  private still(model: number, x: number, y: number, z: number, h: number, pitch: number, edge: Edge, s: number, lat: number): Agent { const M = MODELS[model]; return { id: this.seq--, kind: M.kind, model, rear: null, tow: null, trail: [], colour: 0xffffff, edge, dir: 1, s, lane: -9, lat, v: 0, a: 0, len: M.len, wid: M.wid, path: [], claims: [], odo: 0, tail: { e: edge, d: 1, l: 0, at: 0 }, ok: null, fixed: null, target: 0, changing: 0, wait: 0, cool: 9, f: 1, T: 1, am: 1, sloppy: false, x, y, z, h, pitch, rx: x, ry: y, braking: false, ind: 0, siren: false, hold: 0, crashed: 0, stay: 0, rest: 0, give: 0, gave: 0, honked: false, held: -9, mon: null, on: null, pass: 0, run: null, due: false, sees: null, slip: 0, squeeze: 0, back: 0, by: null, free: 0, cut: -9, warned: false } as unknown as Agent; }
  /** A car is left standing here, with nobody in it. null: no road near by. */
  leave(model: number, x: number, y: number, z: number, h: number, hurt: number, fire = -1, /** m to the nearest road */ reach = 60): Agent | null {
    let edge: Edge | null = null, s = 0, lat = 0, near = reach; const look = (X: number, Y: number) => { for (const e of this.w.edgesNear(X, Y)) { const p = this.w.project(e, x, y), far = Math.abs(p.lat) + p.over; if (far < near) { near = far; edge = e; s = p.s; lat = p.lat; } } }; look(x, y); if (!edge && reach > 60) for (let i = 0; i < 8; i++) look(x + Math.cos(i * .785) * 55, y + Math.sin(i * .785) * 55); if (!edge) return null;
    if (this.cars.length + this.tips.length >= MAX) { let i = -1, far = 0; this.cars.forEach((q, k) => { const d = (q.b.x - x) ** 2 + (q.b.y - y) ** 2; if (d > far) { far = d; i = k; } }); if (i >= 0) { const [q] = this.cars.splice(i, 1), k = this.traffic.agents.indexOf(q.a); if (k >= 0) this.traffic.agents.splice(k, 1); } }
    const a = this.still(model, x, y, z, h, 0, edge, s, lat); this.traffic.agents.push(a); const q = this.loose(a); if (q) { q.hurt = hurt; q.burn.t = fire; } return a;
  }
  /** Somebody gets in: the vehicle is no body of the traffic any more. Returns the body it had, with its damage. */
  take(a: Agent): Car | null { const i = this.cars.findIndex(q => q.a === a), was = i >= 0 ? this.cars[i] : null; if (i >= 0) this.cars.splice(i, 1); const L = this.traffic.agents; for (const o of [a, a.rear, a.tow]) { const k = o ? L.indexOf(o) : -1; if (k >= 0) L.splice(k, 1); } return was; }
  /** A thing of the street (a row of items) is knocked off its place. */
  thing(x: number, y: number): Tip | null {
    if (this.cars.length + this.tips.length >= MAX) { const i = this.tips.findIndex(q => q.calm > 5); if (i < 0) return null; this.tips.splice(i, 1); }
    let found: { d: Float32Array; off: Uint8Array; i: number; o: number; x: number; y: number } | null = null, best = .3 * .3;
    for (const t of this.w.tiles.values()) { const q = t.street?.items; if (!q || x < t.ox - 300 || y < t.oy - 300 || x > t.ox + 1300 || y > t.oy + 1300) continue; this.w.parked.each('items', x, y, 1, (u, d, o) => { if (u !== t || !PROPS[d[o + 5]]) return; const X = u.ox + d[o], Y = u.oy + d[o + 1], r = (X - x) ** 2 + (Y - y) ** 2; if (r < best) { best = r; found = { d: q.d, off: q.off, i: o / 7, o, x: X, y: Y }; } }); }
    if (!found) return null; const { d, off, i, o, x: X, y: Y } = found as { d: Float32Array; off: Uint8Array; i: number; o: number; x: number; y: number }, type = d[o + 5], [m, hl, hw, tall] = PROPS[type]!, z = d[o + 2];
    off[i] |= 4; this.w.parked.knocked(X, Y); const tip: Tip = { t: { x: X, y: Y, h: d[o + 3], vx: 0, vy: 0, w: 0, m, I: inertia(m, hl * 2, hw * 2), hl, hw, z, vz: 0, tall, tilt: 0, tiltW: 0, fall: 0 }, d, o, type, seed: d[o + 6], scale: d[o + 4], ground: z, calm: 0, slot: -1 }; this.tips.push(tip); return tip;
  }
  /** The thing that was just knocked takes off the way it was pushed. */
  private throw_(q: Tip) { const t = q.t, v = Math.hypot(t.vx, t.vy); t.fall = Math.atan2(t.vy, t.vx); t.vz = Math.min(3.5, v * .2 * Math.min(1, 40 / t.m)); t.tiltW = Math.min(7, v / t.tall * 1.4 * Math.min(1, 90 / t.m)); q.calm = 0; }

  /** A hit between the car of the player and a body: both get the impulse. Returns the closing speed. */
  meet(c: Vehicle, b: Box, nx: number, ny: number, depth: number, kind: 'vehicle' | 'object'): number {
    const C = Math.cos(c.heading), S = Math.sin(c.heading), s = c.spec; me.x = c.x; me.y = c.y; me.vx = C * c.vx - S * c.vy; me.vy = S * c.vx + C * c.vy; me.w = c.yaw; me.m = s.mass * s.strength; me.I = s.mass * 1.9;
    mine.x = c.x; mine.y = c.y; mine.h = c.heading; mine.hl = s.length / 2; mine.hw = s.width / 2; contactPoint(mine, b, nx, ny, P);
    // Apart first, the lighter one further.
    const share = b.m / (s.mass + b.m); c.x += nx * depth * share; c.y += ny * depth * share; b.x -= nx * depth * (1 - share); b.y -= ny * depth * (1 - share);
    const v = impulse(me, b, nx, ny, P.x, P.y); if (v > 0) c.pushed(me.vx, me.vy, me.w, v, P.x, P.y, kind); return v;
  }
  /** A hit: the damage it adds, and which side was hit and how deep, for the drawing: whole number = eighth of the circle from the nose towards the right, fraction = depth. */
  private dent(q: Car, x: number, y: number, v: number) {
    if (v < 1.5) return; q.hurt = Math.min(1, q.hurt + (v - 1.5) ** 1.5 / 160 * Math.min(1, 2200 / q.b.m)); q.burn.hit(q.hurt, v); if (q.hurt >= MEDIUM) q.driver = false; // a wreck stays where it is
    const c = Math.cos(q.b.h), s = Math.sin(q.b.h), dx = x - q.b.x, dy = y - q.b.y, f = dx * c + dy * s, r = dx * s - dy * c, at = (Math.round(Math.atan2(r / q.b.hw, f / q.b.hl) / (Math.PI / 4)) + 8) % 8, deep = Math.min(.9, v * .07);
    if (deep > (q.a.dent ?? 0) % 1) q.a.dent = at + deep;
  }

  /** Every step of the physics: the player against the bodies, then the bodies move. */
  step(c: Vehicle, dt: number) {
    const s = c.spec, hl = s.length / 2, hw = s.width / 2;
    for (const q of this.cars) { const b = q.b; if (Math.abs(b.x - c.x) > 16 || Math.abs(b.y - c.y) > 16 || Math.abs(q.z - c.z) > 2.2) continue; const k = boxHit(c.x, c.y, c.heading, s.length, s.width, b.x, b.y, b.h, b.hl * 2, b.hw * 2); if (!k) continue; const v = this.meet(c, b, k.nx, k.ny, k.d + .003, 'vehicle'); c.touch = 1; c.rub = { x: P.x, y: P.y, nx: k.nx, ny: k.ny, kind: Solid.CAR }; if (v > .5) { q.calm = 0; q.back = false; this.dent(q, P.x, P.y, v); } }
    for (const q of this.tips) { const t = q.t; if (Math.abs(t.x - c.x) > 8 || Math.abs(t.y - c.y) > 8 || t.tilt > 1.2 || t.z > c.z + 1.4) continue; const k = boxHit(c.x, c.y, c.heading, s.length, s.width, t.x, t.y, t.h, t.hl * 2, t.hw * 2); if (!k) continue; const v = this.meet(c, t, k.nx, k.ny, k.d + .003, 'object'); if (v > .5) this.throw_(q); }
    for (const q of this.cars) { q.burn.step(dt, q.hurt); q.a.stage = q.burn.stage(q.hurt); this.drive(q, dt, c, hl, hw); }
    for (let i = this.tips.length - 1; i >= 0; i--) {
      const q = this.tips[i], t = q.t; if (q.calm > 0) { q.calm += dt; if (q.calm > 60 && Math.hypot(t.x - c.x, t.y - c.y) > 90) { this.back(q); this.tips.splice(i, 1); } continue; }
      stepThing(t, dt, q.ground); if (t.vx || t.vy) walls(t, this.w.solids.near(t.x, t.y), t.z + .1, t.z + .5); if (thingResting(t, q.ground)) q.calm = dt;
    }
    for (let i = this.cars.length - 1; i >= 0; i--) if (!this.cars[i].a.loose || !this.traffic.agents.includes(this.cars[i].a)) this.cars.splice(i, 1);
  }
  private back(q: Tip) { for (const t of this.w.tiles.values()) { const r = t.street?.items; if (r && r.d === q.d) { r.off[q.o / 7] &= ~4; this.w.parked.knocked(t.ox + r.d[q.o], t.oy + r.d[q.o + 1]); } } }

  private drive(q: Car, dt: number, c: Vehicle, hl: number, hw: number) {
    const b = q.b, a = q.a; q.t += dt;
    if (q.back) return this.home(q, dt, c, hl, hw);
    if (q.vz || q.up) this.leap(q, dt); if (!resting(b)) {
      q.calm = 0; stepCar(b, dt);
      const list = this.w.solids.near(b.x, b.y); this.domino(q, list); walls(b, this.w.solids.near(b.x, b.y), q.z + .25, q.z + 1.3); this.place(q);
    } else { b.vx = b.vy = b.w = 0; q.calm += dt; a.crashed = 99; if (q.driver && q.calm > 5 + (a.id % 5)) q.back = !!this.way(q); }
  }
  /** In the air after a blast: up, a slow turn, and down again with one small jump. */
  private leap(q: Car, dt: number) {
    q.vz = (q.vz ?? 0) - 9.81 * this.pull * dt; q.up = (q.up ?? 0) + q.vz * dt; q.tip = (q.tip ?? 0) + (q.tipW ?? 0) * dt; q.calm = 0;
    if (q.up <= 0) { q.up = 0; q.vz = q.vz < -2.5 ? -q.vz * .22 : 0; q.tipW = -(q.tip ?? 0) * 6; if (!q.vz) { q.tip = 0; q.tipW = 0; } } this.place(q); q.a.pitch = q.tip;
  }
  /** A thing is thrown away from a place. */
  fling(q: Tip, x: number, y: number, v: number) { const t = q.t, a = Math.atan2(t.y - y, t.x - x), k = v * Math.min(1, Math.sqrt(30 / t.m)); t.vx += Math.cos(a) * k; t.vy += Math.sin(a) * k; t.w += k * .4; this.throw_(q); t.vz = Math.min(6, k * .6); }
  /** A sliding car meets another parked car or one of the traffic: that one moves too. */
  private domino(q: Car, list: { n: number; d: Float64Array }) {
    const b = q.b; for (let i = 0, o = 0; i < list.n; i++, o += SOLID_N) { const d = list.d; if (d[o + 8] !== Solid.CAR || Math.abs(d[o] - b.x) > 6 || Math.abs(d[o + 1] - b.y) > 6 || d[o + 6] > q.z + 1.3 || d[o + 7] < q.z + .25) continue; if (boxHit(b.x, b.y, b.h, b.hl * 2, b.hw * 2, d[o], d[o + 1], Math.atan2(d[o + 3], d[o + 2]), d[o + 4] * 2, d[o + 5] * 2)) this.parked(d[o], d[o + 1]); }
    for (const x of this.traffic.near(b.x, b.y)) if (x !== q.a && !x.loose && Math.abs(x.x - b.x) < 9 && Math.abs(x.y - b.y) < 9 && Math.abs(x.z - q.z) < 2.2 && boxHit(b.x, b.y, b.h, b.hl * 2, b.hw * 2, x.x, x.y, x.h, x.len, x.wid)) this.loose(x);
    for (const o of this.cars) { if (o === q) continue; const p = o.b; if (Math.abs(p.x - b.x) > 14 || Math.abs(p.y - b.y) > 14 || Math.abs(o.z - q.z) > 2.2) continue; const k = boxHit(b.x, b.y, b.h, b.hl * 2, b.hw * 2, p.x, p.y, p.h, p.hl * 2, p.hw * 2); if (!k) continue; contactPoint(b, p, k.nx, k.ny, P); const share = p.m / (b.m + p.m), depth = k.d + .003; b.x += k.nx * depth * share; b.y += k.ny * depth * share; p.x -= k.nx * depth * (1 - share); p.y -= k.ny * depth * (1 - share); const v = impulse(b, p, k.nx, k.ny, P.x, P.y); if (v > .5) { o.calm = 0; o.back = false; this.dent(o, P.x, P.y, v); this.dent(q, P.x, P.y, v); } this.place(o); }
  }
  /** The drawing, the lights and the other drivers read the agent. */
  private place(q: Car) {
    const b = q.b, a = q.a, w = this.w; a.x = b.x; a.y = b.y; a.h = b.h; a.rx = b.x - Math.cos(b.h) * a.len * .3; a.ry = b.y - Math.sin(b.h) * a.len * .3;
    { const g = w.surface(b.x, b.y, q.z).z; /* into the water it falls, and there it sinks slowly */ if (g < q.z - .5 && w.bed) { q.z = Math.max(g, q.z - (q.z > g + 2.6 ? .045 : .008)); if (q.z < g + 2.6) { const k = .985; b.vx *= k; b.vy *= k; } } else q.z = g; } a.z = q.z + (q.up ?? 0); const p = w.project(a.edge, b.x, b.y); a.s = a.dir === 1 ? p.s : a.edge.len - p.s; a.lat = a.dir === 1 ? p.lat : -p.lat;
    a.lane = -9; const n = a.dir === 1 ? a.edge.lf : a.edge.lb; if (p.over < 2) for (let l = 0; l < n; l++) if (Math.abs(a.lat - laneCentre(a.edge, a.dir, l)) < 2.2) { a.lane = l; break; }
  }
  /** The place in a lane it can drive back to from where it lies, or null: then it stays aside. */
  private way(q: Car): { l: number; lat: number } | null {
    const a = q.a, e = a.edge, n = a.dir === 1 ? e.lf : e.lb; let l = -1, far = 4.5; for (let i = 0; i < n; i++) { const d = Math.abs(a.lat - laneCentre(e, a.dir, i)); if (d < far) { far = d; l = i; } }
    if (l < 0 || Math.abs(angle(this.w.at(e, a.dir, a.s, a.lat).h - q.b.h)) > 1.9) return null; return { l, lat: laneCentre(e, a.dir, l) };
  }
  /** At walking pace back into the lane, then the driver goes on. */
  private home(q: Car, dt: number, c: Vehicle, hl: number, hw: number) {
    const a = q.a, b = q.b, to = this.way(q); if (!to) { q.back = false; q.driver = false; return; }
    const off = to.lat - a.lat, t = this.w.at(a.edge, a.dir, Math.min(a.edge.len, a.s + 4), to.lat), want = Math.atan2(t.y - b.y, t.x - b.x), turn = angle(want - b.h), v = 1.4;
    if (Math.abs(off) < .25 && Math.abs(angle(this.w.at(a.edge, a.dir, a.s, to.lat).h - b.h)) < .15) { a.loose = false; a.crashed = 0; a.lane = to.l; a.target = to.l; a.lat = to.lat; a.wait = 0; return; }
    const h = b.h + Math.max(-1.2 * dt, Math.min(1.2 * dt, turn)), x = b.x + Math.cos(h) * v * dt, y = b.y + Math.sin(h) * v * dt;
    // It waits while the player or another car is in the way.
    if (boxHit(x + Math.cos(h) * 1.2, y + Math.sin(h) * 1.2, h, b.hl * 2, b.hw * 2 + .3, c.x, c.y, c.heading, hl * 2, hw * 2) || this.traffic.near(x, y).some(o => o !== a && Math.abs(o.z - q.z) < 2 && boxHit(x + Math.cos(h) * 1.5, y + Math.sin(h) * 1.5, h, b.hl * 2, b.hw * 2, o.x, o.y, o.h, o.len, o.wid))) return;
    b.h = h; b.x = x; b.y = y; this.place(q);
    if (a.s > a.edge.len - .5) { q.back = false; q.driver = false; }
  }

  /** The car of the player is about to meet something solid that can give way. True: it is a body now. */
  knock(x: number, y: number, kind: number, speed: number, dir = 0): boolean {
    if (speed < .8) return false; if (kind === Solid.CAR) return !!this.parked(x, y); if (kind === Solid.POST) return speed > 4 && this.w.standing.fell(x, y, dir); return kind === Solid.THING && !!this.thing(x, y);
  }
  /** Things that are not solid, the cones: the car knocks them over by driving through. */
  cones(c: Vehicle) {
    if (Math.abs(c.vx) < .5) return; this.w.parked.each('items', c.x, c.y, 3.5, (t, d, o) => { if (d[o + 5] !== Item.CONE) return; const x = t.ox + d[o], y = t.oy + d[o + 1]; if (Math.abs(d[o + 2] - c.z) < 1.5 && boxHit(c.x, c.y, c.heading, c.spec.length, c.spec.width, x, y, 0, .4, .4)) this.thing(x, y); });
  }
}
