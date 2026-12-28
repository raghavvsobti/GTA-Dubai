/** The body of a police car: grip that ends, weight, real collisions with cars, walls and you. The driver (driver.ts) only turns the wheel and uses the pedals. */
import { contactPoint, impulse, inertia, walls, type Box } from '../../core/bodies';
import type { Agent } from '../../core/traffic';
import type { World } from '../../core/world';
import type { Wrecks } from '../../core/wrecks';
import { Ground, Way } from './roads';
import type { PoliceUnit, UnitKind } from './types';

export interface Spec { len: number; wid: number; m: number; /** m/s */ top: number; /** m/s² */ acc: number; brake: number; grip: number }
export const SPEC: Record<'saloon' | 'suv' | 'fast', Spec> = {
  saloon: { len: 4.92, wid: 1.84, m: 1700, top: 52, acc: 3.7, brake: 8, grip: 7.8 },
  suv: { len: 4.98, wid: 1.98, m: 2500, top: 54, acc: 3.9, brake: 7.6, grip: 7.4 },
  fast: { len: 4.8, wid: 1.92, m: 1700, top: 66, acc: 5.4, brake: 9, grip: 9 },
};
/** road: over the roads. trail: along the way you took. near: free beside you. search: looks around. halt: the officers are out. block: stands across the road. post: parked, no heat. wreck, leave: out of the chase. */
export type Mode = 'road' | 'trail' | 'near' | 'search' | 'halt' | 'block' | 'post' | 'wreck' | 'leave';
export type Role = 'tail' | 'beside' | 'cut' | 'other';
const WB = 2.85;

export class Unit implements PoliceUnit, Box {
  x = .5; y = .5; z = .5; h = .5; v = .5; steer = .5; sees = false; siren = true; damage = .5;
  vx = .5; vy = .5; /** up and down with the road */ vz = .5; w = .5; m = .5; I = .5; hl = .5; hw = .5; readonly spec: Spec;
  mode: Mode = 'road'; role: Role = 'tail'; readonly way = new Way(); readonly g = new Ground();
  /** what the driver wants: wheel in rad, m/s² */ aim = .5; gas = .5; /** seconds in which it slides after a hit */ knock = .5; /** seconds in reverse */ back = .5; /** stood still although it wanted to go */ stuck = .5; /** backs off to give you room */ ease = false; /** stands and gets no closer, seconds; below 0: tries the roads */ bored = 0; fails = 0; /** lane it drives in, see Way.at */ lane = .5; /** allowed speed after the last look */ top = .5;
  /** judges a corner wrong by this, new after a while */ err = 1.01; errT = .5; /** side it likes, 1 is right */ side = 1; /** point of your trail */ crumb = -1; /** place it looks at in a search */ lx = .5; ly = .5; lookT = .5; last = -1; /** age, seconds since anybody was near */ t = .5; far = .5; /** you could see it */ shown = false; officers = 0; think = 0; push = .5; /** turned aside from the straight way to you, rad */ bias = .5;
  /** how the traffic knows it: other drivers stop for it */ readonly body: Agent;
  constructor(readonly id: number, readonly kind: UnitKind, x: number, y: number, z: number, h: number, v: number) {
    const s = this.spec = SPEC[kind === 'suv' || kind === 'fast' ? kind : 'saloon']; this.x = x; this.y = y; this.z = z; this.h = h; this.v = v; this.vx = Math.cos(h) * v; this.vy = Math.sin(h) * v; this.vz = this.w = this.steer = this.damage = this.aim = this.gas = this.knock = this.back = this.stuck = this.lane = this.errT = this.lx = this.ly = this.lookT = this.t = this.far = this.push = this.bias = 0; this.top = 99; this.m = s.m; this.I = inertia(s.m, s.len, s.wid); this.hl = s.len / 2; this.hw = s.wid / 2;
    this.body = { id: -100 - id, kind: 'police', model: -1, rear: null, tow: null, trail: [], loose: true, edge: null, dir: 1, s: 0, lane: -1, lat: 0, v, a: 0, len: s.len, wid: s.wid, path: [], claims: [], odo: 0, target: 0, changing: 0, wait: 0, x, y, z, h, back: 0, rest: 0, by: null, on: null, free: 0, stay: 0, siren: false, crashed: 0, cut: -99 } as unknown as Agent;
  }
  get chases() { return this.mode === 'road' || this.mode === 'trail' || this.mode === 'near' || this.mode === 'search' || this.mode === 'halt'; }
  /** One step of the body, 120 a second. */
  move(dt: number) {
    if (this.mode === 'post' || !this.vx && !this.vy && !this.w && this.gas <= 0 && this.knock <= 0 && this.back <= 0) { this.v = 0; return; }
    const s = this.spec, c = Math.cos(this.h), q = Math.sin(this.h); let f = this.vx * c + this.vy * q, l = this.vy * c - this.vx * q, grip = this.g.out > .4 ? s.grip * .75 : s.grip;
    if (this.knock > 0) { this.knock -= dt; grip = 5.5; f -= Math.sign(f) * Math.min(Math.abs(f), 2.5 * dt); this.w -= Math.sign(this.w) * Math.min(Math.abs(this.w), 3.5 * dt); }
    else if (this.mode === 'wreck' || this.mode === 'block' || this.mode === 'halt' && this.gas <= 0 && Math.abs(f) < .5) { f -= Math.sign(f) * Math.min(Math.abs(f), 6 * dt); this.w -= Math.sign(this.w) * Math.min(Math.abs(this.w), 5 * dt); }
    else {
      this.steer += Math.max(-2.2 * dt, Math.min(2.2 * dt, this.aim - this.steer)); const g = Math.max(-s.brake, Math.min(s.acc * Math.max(0, 1 - (f / s.top) ** 2), this.gas)), was = f; f += g * dt; if (g < 0 && was >= 0 && f < 0 && this.back <= 0) f = 0;
      const m = grip / Math.max(Math.abs(f), 1), y = Math.max(-m, Math.min(m, f * Math.tan(this.steer) / WB)); this.w += (y - this.w) * Math.min(1, dt * 9);
    }
    l -= Math.sign(l) * Math.min(Math.abs(l), grip * 1.15 * dt); this.vx = f * c - l * q; this.vy = f * q + l * c; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; this.h += this.w * dt; if (this.h > Math.PI) this.h -= 2 * Math.PI; else if (this.h < -Math.PI) this.h += 2 * Math.PI; this.v = f;
    if (Math.abs(f) < .04 && Math.abs(l) < .04 && this.gas <= 0 && this.back <= 0) { this.vx = this.vy = 0; if (Math.abs(this.w) < .04) this.w = 0; }
  }
  /** Height and road under it, and the copy for the traffic. 30 a second. */
  /** the last place on land */ private dryX = NaN; private dryY = 0;
  settle(w: World, dt: number) { /* the police stays on the shore */ if (w.bed && this.g.look(w, this.x, this.y, this.z, this.h).out > .3 && w.bed(this.x, this.y) !== null) { if (this.dryX === this.dryX) { this.x = this.dryX; this.y = this.dryY; } this.vx = this.vy = this.v = 0; } else { this.dryX = this.x; this.dryY = this.y; } const g = this.g.look(w, this.x, this.y, this.z, this.h, this.way.n ? this.way.e[0] : this.g.edge), d = g.z - this.z; if (Math.abs(d) > 3 || Math.abs(this.v) < .5 || !dt) { this.z += Math.abs(d) > 3 ? d : d * Math.min(1, dt * 14); this.vz = 0; } else this.vz = d * 14; const b = this.body; b.x = this.x; b.y = this.y; b.z = this.z; b.h = this.h; b.v = Math.abs(this.v); }
  /** A hit that it takes. */
  hurt(v: number, k = 1) { if (v > .8) this.knock = Math.max(this.knock, Math.min(1.1, .15 + v * .07)); if (v > 1.5) this.damage = Math.min(1, this.damage + (v - 1.5) ** 1.5 / 130 * k * 1700 / this.m); if (this.damage >= 1 && this.mode !== 'wreck') { this.mode = 'wreck'; this.siren = false; } }
}

/** Two boxes that overlap: way out for a and how far. Nothing is created. */
export const HIT = { nx: .5, ny: .5, d: .5 }; const P = { x: .5, y: .5 };
export function overlap(ax: number, ay: number, ah: number, al: number, aw: number, bx: number, by: number, bh: number, bl: number, bw: number): boolean {
  const dx = ax - bx, dy = ay - by, R = al + aw + bl + bw; if (dx > R || dx < -R || dy > R || dy < -R) return false; const ca = Math.cos(ah), sa = Math.sin(ah), cb = Math.cos(bh), sb = Math.sin(bh), C = Math.abs(ca * cb + sa * sb), S = Math.abs(sa * cb - ca * sb); let best = Infinity;
  for (let k = 0; k < 4; k++) { const ux = k === 0 ? ca : k === 1 ? -sa : k === 2 ? cb : -sb, uy = k === 0 ? sa : k === 1 ? ca : k === 2 ? sb : cb, r = k === 0 ? al + bl * C + bw * S : k === 1 ? aw + bl * S + bw * C : k === 2 ? bl + al * C + aw * S : bw + al * S + aw * C, p = dx * ux + dy * uy, o = r - Math.abs(p); if (o <= 0) return false; if (o < best) { best = o; const g = p < 0 ? -1 : 1; HIT.nx = ux * g; HIT.ny = uy * g; } }
  HIT.d = best; return true;
}
/** Two loose bodies: apart, then the push. Returns how fast they met. */
export function bump(a: Box, b: Box): number {
  if (!overlap(a.x, a.y, a.h, a.hl, a.hw, b.x, b.y, b.h, b.hl, b.hw)) return -1; const { nx, ny } = HIT, d = HIT.d + .003, k = b.m / (a.m + b.m); contactPoint(a, b, nx, ny, P); a.x += nx * d * k; a.y += ny * d * k; b.x -= nx * d * (1 - k); b.y -= ny * d * (1 - k); return impulse(a, b, nx, ny, P.x, P.y);
}
const SOON = 1.2;
/** The unit against cars of the traffic: a real crash makes them loose bodies, a touch only stops the unit. */
export function traffic(u: Unit, near: readonly Agent[], wrecks: Wrecks) {
  for (let i = 0; i < near.length; i++) {
    const a = near[i]; if (a === u.body || a.id < -99 || Math.abs(a.z - u.z) > 2.2 || (a.x - u.x) ** 2 + (a.y - u.y) ** 2 > (a.len / 2 + u.hl + 1) ** 2) continue;
    if (!a.loose) { if (!overlap(u.x, u.y, u.h, u.hl, u.hw, a.x, a.y, a.h, a.len / 2, a.wid / 2)) continue; const { nx, ny, d } = HIT, met = -((u.vx - Math.cos(a.h) * a.v) * nx + (u.vy - Math.sin(a.h) * a.v) * ny); if (met < SOON * 1.6 || !wrecks.loose(a)) { u.x += nx * d; u.y += ny * d; const vn = u.vx * nx + u.vy * ny - (Math.cos(a.h) * nx + Math.sin(a.h) * ny) * a.v; if (vn < 0) { u.vx -= nx * vn; u.vy -= ny * vn; } continue; } }
    for (let k = 0; k < wrecks.cars.length; k++) { const q = wrecks.cars[k]; if (q.a !== a) continue; const v = bump(u, q.b); if (v > .5) { q.calm = 0; q.back = false; u.hurt(v, .6); } break; }
  }
}
/** Walls, posts and parked cars, only where the list of them is ready: it is made around you. */
export function houses(u: Unit, w: World) { const l = w.solids.ready(u.x, u.y); if (!l) return; const vx = u.vx, vy = u.vy; walls(u, l, u.z + .25, u.z + 1.3); const v = Math.sqrt((u.vx - vx) ** 2 + (u.vy - vy) ** 2); if (v > .8) u.hurt(v, .8); }
