/** One person on foot, steered by the player: walks, runs and turns softly, steps over kerbs, slides along walls. No renderer, no clock, no chance: the same steps give the same way. */
import { type Footing, footingOf, footing, type Foot } from './footing';
import { Leap, overWhat } from './jump';
import { garageCeiling } from './garage';
import { SOLID_N } from './solids';
import { SWIM } from './swim';
import type { World } from './world';

export const FOOT = {
  /** half the width of the shoulders */ body: .28, tall: 1.8, /** a kerb or a step, up and down */ step: .32, walk: 1.5, /** who walks on and on goes a little faster */ brisk: 2, jog: 3.5, run: 6, /** seconds until the fast walk and until the run */ warm: 4, up: .9, /** m/s², starting and stopping. A stop from a run is harder. */ start: 4.2, stop: 6,
  /** radians a second on the spot, at a walk and at a run */ spin: 5, bend: 3.8, lean: 2.6, /** things lower than this are stepped over */ low: .2,
} as const;
/** x, y = where to, in the axes of the map; the length is how far the stick is pushed, 0 to 1. */
export interface Wish { x: number; y: number; run: boolean }
/** A car or another box that may move. v along its heading. */
export interface Body { x: number; y: number; z: number; h: number; len: number; wid: number; v: number; /** weight in kg and what it is, for cars of the street */ kg?: number; kind?: string; /** the car of the street itself */ of?: { v: number; crashed: number; braking: boolean } }
export interface Round { x: number; y: number; z: number }
const PIECE = .07, angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), LOOK = .34;

/** How far ahead of a car nobody may step in: the way it still rolls when the driver brakes at once. */
export const danger = (v: number) => Math.abs(v) < .8 ? 0 : 1 + Math.abs(v) * .5 + v * v / 13;

export class Person {
  x = 0; y = 0; z = 0; h = 0; /** m/s, as the feet go */ v = 0; /** radians a second */ turn = 0; /** metres walked since the start */ way = 0; foot: Foot = footing();
  /** seconds since the last step back in front of a car */ shy = 99; /** a car that is too near to step in front of it, for the note on the screen */ held = 0; /** seconds at a walk and at a run */ private long = 0; private fast = 0;
  private f = footing(); private along: number | null = null; private p = { x: 0, y: 0 };
  readonly ground: Footing; /** a jump or a climb */ readonly leap = new Leap(); /** metres between the feet and the ground */ get lift() { return this.leap.lift; }
  constructor(readonly w: World) { this.ground = footingOf(w); }

  /** how much faster than a real person the feet go */ quick = 1;
  /** radians from the body to where he wants to go: head and shoulders turn there first */ toward = 0; /** back again out of a run: 1 = the foot stops the body, 2 = he turns on it and pushes off, 0 = no such turn */ pivot: 0 | 1 | 2 = 0;
  /** aiming: the way the body looks, null = where it goes; and the way of the feet beside it */ face: number | null = null; private sway = 0;
  /** may go into the water and swim there */ swims = false; /** metres of water over the ground here, 0 = dry */ deep = 0; /** height of the water */ level = 0;
  /** no ground under the feet */ get swimming() { return this.deep > SWIM.feet && !this.leap.air; }
  /** Where the feet are in this place: on the ground, or hanging in the water. */
  private stand(f: Foot): number { if (!f.water || !this.swims) return f.z; const t = this.w.tiles.get(`${Math.floor(this.x / 1000)}_${Math.floor(this.y / 1000)}`); this.level = t?.water?.[0]?.z ?? this.level; return Math.max(f.z, this.level - SWIM.feet); }
  /** Depth of now, after a step. */
  private wade() { const f = this.foot; this.deep = f.water && this.swims ? Math.max(0, this.level - this.ground.at(this.x, this.y, this.z, this.f).z) : 0; }
  place(x: number, y: number, z: number, h: number) { this.x = x; this.y = y; this.h = h; this.v = this.turn = this.toward = this.pivot = 0; this.ground.at(x, y, z, this.foot); this.z = this.foot.z = this.stand(this.foot); this.along = null; this.leap.stop(); this.wade(); }
  /** May a person stand here? z = height of the feet. */
  free(x: number, y: number, z: number, bodies: readonly Body[] = [], room = 0): boolean {
    const f = this.ground.at(x, y, z, this.f); if (f.water || Math.abs(f.z - z) > .6) return false; return !this.solid(x, y, f.z, FOOT.body + room) && !bodies.some(b => this.touch(b, x, y, f.z, FOOT.body + room));
  }
  private touch(b: Body, x: number, y: number, z: number, r: number): boolean { if (b.z > z + 2 || b.z < z - 2.5) return false; const dx = x - b.x, dy = y - b.y, c = Math.cos(b.h), s = Math.sin(b.h), u = Math.max(0, Math.abs(dx * c + dy * s) - b.len / 2), v = Math.max(0, Math.abs(dy * c - dx * s) - b.wid / 2); return u * u + v * v < r * r; }
  /** Is the body of a person inside something that stands here? */
  solid(x: number, y: number, z: number, r = FOOT.body as number): boolean {
    const { n, d } = this.w.solids.near(x, y); for (let i = 0, q = 0; i < n; i++, q += SOLID_N) { if (d[q + 7] < z + FOOT.low || d[q + 6] > z + FOOT.tall) continue; const dx = x - d[q], dy = y - d[q + 1], c = d[q + 2], s = d[q + 3]; if (!c && !s) { const R = d[q + 4] + r; if (dx * dx + dy * dy < R * R) return true; continue; } const u = Math.max(0, Math.abs(dx * c + dy * s) - d[q + 4]), v = Math.max(0, Math.abs(dy * c - dx * s) - d[q + 5]); if (u * u + v * v < r * r) return true; }
    return this.w.solids.inside(x, y, z + .5);
  }
  /** Moves p out of walls, posts and cars. */
  private out(p: { x: number; y: number }, z: number, bodies: readonly Body[]) {
    const { n, d } = this.w.solids.near(p.x, p.y), r = FOOT.body + .004; for (let k = 0; k < 4; k++) { let any = false;
      const box = (x: number, y: number, c: number, s: number, hl: number, hw: number) => {
        const dx = p.x - x, dy = p.y - y, a = dx * c + dy * s, b = dy * c - dx * s, A = Math.max(-hl, Math.min(hl, a)), B = Math.max(-hw, Math.min(hw, b)); let u = a - A, v = b - B; const l = Math.hypot(u, v); if (l >= r) return;
        if (l > 1e-6) { const m = (r - l) / l; u *= m; v *= m; } else if (hw - Math.abs(b) < hl - Math.abs(a)) { u = 0; v = (b < 0 ? -1 : 1) * (hw - Math.abs(b) + r); } else { v = 0; u = (a < 0 ? -1 : 1) * (hl - Math.abs(a) + r); }
        p.x += u * c - v * s; p.y += u * s + v * c; any = true;
      };
      for (let i = 0, q = 0; i < n; i++, q += SOLID_N) { if (d[q + 7] < z + FOOT.low || d[q + 6] > z + FOOT.tall) continue; const c = d[q + 2], s = d[q + 3]; if (c || s) { box(d[q], d[q + 1], c, s, d[q + 4], d[q + 5]); continue; } const dx = p.x - d[q], dy = p.y - d[q + 1], R = d[q + 4] + r, l = Math.hypot(dx, dy); if (l >= R) continue; const m = l > 1e-6 ? (R - l) / l : 0; p.x += l > 1e-6 ? dx * m : R; p.y += dy * m; any = true; }
      for (const b of bodies) if (b.z < z + 2 && b.z > z - 2.5) box(b.x, b.y, Math.cos(b.h), Math.sin(b.h), b.len / 2, b.wid / 2);
      if (!any) return; }
  }
  /** One short piece of the way. False when there is no room: nothing has changed then. */
  private go(dx: number, dy: number, bodies: readonly Body[], strict: boolean): boolean {
    const p = this.p; p.x = this.x + dx; p.y = this.y + dy; this.out(p, this.z, bodies); if (!this.w.tiles.has(`${Math.floor(p.x / 1000)}_${Math.floor(p.y / 1000)}`)) return false; /* the map ends here */ const f = this.ground.at(p.x, p.y, this.z, this.f, FOOT.step); const air = this.leap.air, wet = f.water && this.swims, sea = wet || this.foot.water && this.swims; if (wet) f.z = this.stand(f); if (f.water && !this.foot.water && !wet || f.z - this.z > FOOT.step || this.z - f.z > (air ? wet ? 9 : .9 : FOOT.step)) return false; if (air && !wet && this.z - f.z > FOOT.step && !this.free(p.x, p.y, f.z)) return false;
    // A bank that is too steep looks like many small steps: the ground a little further on counts too.
    const l = Math.hypot(p.x - this.x, p.y - this.y); if (l > 1e-5) { const g = this.w.terrain(p.x + (p.x - this.x) / l * LOOK, p.y + (p.y - this.y) / l * LOOK), g0 = this.w.terrain(p.x, p.y); if (!sea && this.foot.on === 'ground' && f.on === 'ground' && Math.abs(g - g0) > LOOK) return false; }
    if (this.solid(p.x, p.y, f.z)) return false; if (strict) for (const b of bodies) if (this.touch(b, p.x, p.y, f.z, FOOT.body - .02)) return false;
    this.x = p.x; this.y = p.y; this.z = f.z; const o = this.foot; this.foot = this.f; this.f = o; return true;
  }
  /** Moves by a vector, along what is in the way. Returns the metres that were possible. */
  private move(dx: number, dy: number, bodies: readonly Body[]): number {
    const L = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(L / PIECE)), x0 = this.x, y0 = this.y; let l = 0; if (L < 1e-6) return 0;
    for (let i = 0; i < n; i++) { const a = dx / n, b = dy / n, X = this.x, Y = this.y; if (!this.go(a, b, bodies, true)) for (const t of [.5, -.5, 1.05, -1.05, 1.45, -1.45]) { const c = Math.cos(t), s = Math.sin(t); if (this.go((a * c - b * s) * c, (a * s + b * c) * c, bodies, true)) break; } l += Math.hypot(this.x - X, this.y - Y); }
    const X = this.x - x0, Y = this.y - y0; this.along = l > L * .15 && Math.abs(angle(Math.atan2(Y, X) - Math.atan2(dy, dx))) > .12 ? Math.atan2(Y, X) : null; return Math.min(l, L);
  }
  /** Is this place in front of a car that cannot stop any more? Which side is out of its way: +1 its left, -1 its right, 0 no danger. */
  static risk(b: Body, x: number, y: number, z: number, more = 0): number {
    const l = danger(b.v); if (!l || Math.abs(b.z - z) > 2.5) return 0; const g = Math.sign(b.v), c = Math.cos(b.h), s = Math.sin(b.h), dx = x - b.x, dy = y - b.y, f = (dx * c + dy * s) * g - b.len / 2, side = dy * c - dx * s; return f > -b.len - .3 && f < l && Math.abs(side) < b.wid / 2 + FOOT.body + .15 + more ? side < 0 ? -1 : 1 : 0;
  }
  /** The world has changed under or around the feet: streets that came later, a car that was put here. Back to the nearest free place. */
  settle(bodies: readonly Body[] = []) {
    const f = this.ground.at(this.x, this.y, this.z, this.f), g = this.stand(f); if (Math.abs(g - this.z) > .001) { this.z = g; this.foot.z = g; } if (!this.solid(this.x, this.y, this.z)) return;
    for (let r = .3; r < 14; r += r < 2 ? .25 : .6) for (let k = 0, n = Math.ceil(r * 8); k < n; k++) { const a = k / n * Math.PI * 2, x = this.x + Math.cos(a) * r, y = this.y + Math.sin(a) * r; if (this.free(x, y, this.z, bodies)) { this.place(x, y, this.z, this.h); return; } }
  }
  /** Walk, fast walk, jog, run: a light push of the stick is slower, and a run begins as a jog. */
  private pace(dt: number, go: boolean, run: boolean, push: number): number {
    const F = FOOT; this.long = go && !run && push > .9 ? this.long + dt : 0; this.fast = go && run ? this.fast + dt : 0; if (!go) return 0;
    if (run) return push < .75 || this.fast < F.up ? F.brisk + (F.jog - F.brisk) * Math.max(.4, Math.min(1, push / .75)) : F.run * this.quick; return this.long > F.warm ? F.brisk : F.walk * Math.max(.45, Math.min(1, push / .9));
  }
  /** Off the ground, or over a low thing that is in the way. The speed stays. False = not now. */
  jump(bodies: readonly Body[] = []): boolean {
    if (this.leap.on || this.shy < .4) return false; const o = overWhat(this.w, this.ground, this.x, this.y, this.z, this.h, FOOT.body, (x, y, z) => { const f = this.ground.at(x, y, z, this.f); return !f.water && Math.abs(f.z - z) < .05 && this.w.tiles.has(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`) && !this.solid(x, y, f.z); });
    /* nobody comes down in front of a car */ const clear = !o || !bodies.some(b => { const go = b.v * o.time, q = { ...b, x: b.x + Math.cos(b.h) * go, y: b.y + Math.sin(b.h) * go }; return [b, q].some(c => Person.risk(c, o.x1, o.y1, o.z1, .4) || this.touch(c, o.x1, o.y1, o.z1, FOOT.body + .05) || this.touch(c, (o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, o.z0, FOOT.body)); }); return this.leap.start(clear ? o : null, this.v < 1.2 ? .1 : undefined);
  }
  /** One step of time. bodies = cars near by, people = the ones on the pavement, who are pushed softly. */
  step(dt: number, wish: Wish, bodies: readonly Body[] = [], people: readonly Round[] = []) {
    dt = Math.min(dt, .1); if (this.leap.over) { const x = this.x, y = this.y, q = this.leap.way(dt)!; this.x = q.x; this.y = q.y; this.z = q.z; this.way += Math.hypot(q.x - x, q.y - y); this.turn = 0; this.along = null; this.shy += dt; this.v = Math.max(1.2, this.v - 5 * dt); if (!this.leap.over) { this.ground.at(q.x, q.y, q.z, this.foot); this.z = this.foot.z; } this.leap.fly(dt, 0); return; }
    const z = this.z; this.walk(dt, wish, bodies, people); if (this.swims) this.wade(); const L = this.leap, top = L.on ? garageCeiling(this.w, this.x, this.y, this.z) : null; L.fly(dt, this.z - z, top === null ? Infinity : top - this.z - 1.9);
  }
  private walk(dt: number, wish: Wish, bodies: readonly Body[], people: readonly Round[]) {
    const F = FOOT, air = this.leap.air, push = Math.min(1, Math.hypot(wish.x, wish.y)), go = push > .06; this.shy += dt; this.held = Math.max(0, this.held - dt);
    this.settle(bodies); let want = go ? Math.atan2(wish.y, wish.x) : this.h, top = this.pace(dt, go, wish.run, push); if (this.deep > .15) top = this.swimming ? Math.min(top, go ? wish.run ? SWIM.fast : SWIM.slow : 0) : top * Math.max(.35, 1 - this.deep * .6);
    // Along a wall the body looks where it goes.
    if (go && this.along !== null && Math.abs(angle(this.along - want)) < 1.35) want = this.along;
    // A car that cannot stop any more: out of its way first, at a run.
    let flee = 0, fx = 0, fy = 0; for (const b of bodies) { const k = Person.risk(b, this.x, this.y, this.z); if (!k) continue; const side = (this.y - b.y) * Math.cos(b.h) - (this.x - b.x) * Math.sin(b.h), d = b.wid / 2 + F.body + .4 - Math.abs(side); if (d > flee) { flee = d; fx = -Math.sin(b.h) * k; fy = Math.cos(b.h) * k; } }
    if (flee > 0) { this.shy = 0; this.held = 1.2; const l = Math.min(flee, 3.4 * dt), x = this.x, y = this.y; this.move(fx * l, fy * l, bodies); if (Math.hypot(this.x - x, this.y - y) < l * .3) this.move(-fx * l, -fy * l, bodies); this.v = Math.max(0, this.v - 12 * dt); this.way += l; this.along = null; return; }
    const d = angle(want - this.h), rate = this.v < .4 ? F.spin : this.v < 2 ? F.bend : F.bend + (F.lean - F.bend) * Math.min(1, (this.v - 2) / 2), eyes = this.face !== null; this.toward = go && !eyes ? d : 0;
    // Back again out of a run: he does not run round in a bow. He brakes on one foot, turns on it and pushes off.
    if (!go || air || eyes || this.swimming) this.pivot = 0; else if (!this.pivot && this.v > 2.6 && Math.abs(d) > 2.1) this.pivot = 1; else if (this.pivot === 1 && (this.v < 1.3 || Math.abs(d) < 1)) this.pivot = 2; else if (this.pivot === 2 && Math.abs(d) < .3) this.pivot = 0;
    const pv = this.pivot, spin = pv === 1 ? 1.4 : pv === 2 ? 9 : rate, t = go && !air && !eyes ? Math.max(-spin, Math.min(spin, d * 9)) : 0; this.turn += (t - this.turn) * Math.min(1, dt * 14); let da = this.turn * dt; if (go && Math.abs(da) > Math.abs(d) && da * d > 0) da = d; this.h = angle(this.h + da);
    // Aiming: the body looks where the eye looks, the feet go where they are sent.
    const eye = air ? null : this.face; if (eye !== null) { const e = angle(eye - this.h); this.turn = Math.max(-11, Math.min(11, e * 14)); this.h = angle(this.h + (Math.abs(this.turn * dt) > Math.abs(e) ? e : this.turn * dt)); this.sway += ((go ? angle(Math.atan2(wish.y, wish.x) - this.h) : this.sway) - this.sway) * (this.v < .1 ? 1 : Math.min(1, dt * 12)); }
    // Who faces the other way turns first and then goes.
    const face = Math.max(0, Math.cos(d)); top *= eye !== null ? 1 : Math.abs(d) > 1.9 && this.v < 1 ? 0 : pv === 1 ? 0 : pv === 2 ? face > .1 ? 1 : 0 : .25 + .75 * face; /* in the air nothing speeds up or brakes */ const dv = air ? 0 : top - this.v; this.v += Math.max(-(F.stop + this.v * (pv === 1 ? 3 : 1.15)) * dt, Math.min(F.start * (pv ? 1.6 : 1) * this.quick * dt, dv)); if (this.v < .02 && !top && !air) this.v = 0;
    const to = this.h + (eye !== null ? this.sway : 0); let l = this.v * dt, dx = Math.cos(to) * l, dy = Math.sin(to) * l;
    // Nobody steps in front of a car that is too near.
    if (l > 0) for (const b of bodies) if (Person.risk(b, this.x + dx + Math.cos(this.h) * .25, this.y + dy + Math.sin(this.h) * .25, this.z, .25)) { this.held = 1.2; this.v = Math.max(0, this.v - 14 * dt); l = 0; break; }
    for (const q of people) { const a = this.x - q.x, b = this.y - q.y, k = Math.hypot(a, b); if (k > .56 || k < 1e-4 || Math.abs(q.z - this.z) > 1.5) continue; const m = Math.min(.56 - k, 1.6 * dt) / k; dx += a * m; dy += b * m; l = Math.max(l, 1e-4); }
    if (l > 0) { const got = this.move(dx, dy, bodies), v = got / dt; this.way += got; if (v < this.v * .97) this.v += (v - this.v) * Math.min(1, dt * 14); } else { this.along = null; this.go(0, 0, bodies, false); }
  }
}
