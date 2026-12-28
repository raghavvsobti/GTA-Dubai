/** Flying made easy: a helicopter, or a car that has learned it. Ground, water, houses, posts and bridges stop it. No renderer. */
import { footing, footingOf } from './footing';
import { garageAt, garageCeiling, garageFloor, plane, SLAB } from './garage';
import { wetAt, type Wet } from './water';
import type { World } from './world';
import type { Building } from './types';

export interface FlightShape {
  /** m/s ahead, back, up and down */ top: number; back: number; climb: number; sink: number; /** m/s² ahead */ acc: number; /** radians a second */ turn: number;
  /** points that may touch something, metres ahead and to the left */ feel: readonly (readonly [number, number])[]; /** height of the body over the skids */ high: number; /** seconds until the rotor carries, 0 = at once */ spool: number; /** hangs this far over the ground when it has landed */ hang: number;
}
/** At this speed the city still comes in time, see tests of the browser. */ export const FAST = 50;
export const HELI: FlightShape = { top: FAST, back: 14, climb: 11, sink: 9, acc: 9, turn: 1.15, feel: [[0, 0], [3.4, 0], [-4, 0], [-7.6, 0], [0, 2.4], [0, -2.4]], high: 2.9, spool: 1.5, hang: 0 };
export const CARPET: FlightShape = { top: 44, back: 10, climb: 8, sink: 9, acc: 8, turn: 1.25, feel: [[0, 0], [2.2, 0], [-2.2, 0], [0, .9], [0, -.9]], high: 1.4, spool: 0, hang: .35 };
/** Nobody flies higher, metres. */ export const CEILING = 900;

export interface Floor { z: number; on: 'ground' | 'water' | 'roof' }
export interface Air { floor(x: number, y: number, z: number, out: Floor): Floor; /** something hard at this place, between z0 and z1 */ hits(x: number, y: number, z0: number, z1: number): boolean; /** the roof over a floor at height z, null under the open sky */ lid?(x: number, y: number, z: number): number | null }
const inside = (b: Building, x: number, y: number) => { if (x < b.minx || x > b.maxx || y < b.miny || y > b.maxy) return false; let c = false; for (const r of b.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** The air of a world. */
export function airOf(w: World): Air {
  const F = footingOf(w), foot = footing(), wet: Wet = { level: 0, bed: 0 }, roof = (x: number, y: number, f: (z0: number, z1: number) => void) => {
    /* a car park that is open inside: solid from the last floor up, the rest is its floors and walls */ const q = garageAt(x, y), G = q && w.tiles.has(q.g.tile) ? q.g : null, low = G ? plane(G, q!.u, q!.v) + G.rise * G.floors - SLAB : -Infinity; if (G) f(low, Math.max(low + SLAB, plane(G, q!.u, q!.v) + G.top));
    for (const { t, b } of w.buildingsNear(x, y)) if (inside(b, x - t.ox, y - t.oy)) { const g = w.terrain(t.ox + (b.minx + b.maxx) / 2, t.oy + (b.miny + b.maxy) / 2); f(Math.max(low, g + b.mh), g + b.h); }
    for (const q of w.solids.marksAt(x, y)) if (inside(q.b, x, y)) { const g = q.base ?? w.terrain(q.x, q.y); f(g + q.b.mh, g + q.b.h); } };
  return {
    lid: (x, y, z) => garageCeiling(w, x, y, z),
    floor(x, y, z, out) { out.z = garageFloor(w, x, y, z - .5) ?? F.at(x, y, z, foot, .7).z; out.on = 'ground'; const v = wetAt(w, x, y, wet); if (v && v.level > out.z) { out.z = v.level; out.on = 'water'; } roof(x, y, (_, z1) => { if (z1 <= z + .7 && z1 > out.z) { out.z = z1; out.on = 'roof'; } }); return out; },
    hits(x, y, z0, z1) {
      if (!w.tiles.has(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)) return true; const top = garageCeiling(w, x, y, z0 - 1.05); if (top !== null && z1 > top) return true; let hit = false; roof(x, y, (a, b) => { if (b > z0 && a < z1) hit = true; }); if (hit) return true;
      const S = w.solids.near(x, y), d = S.d; for (let i = 0; i < S.n * 10; i += 10) { if (d[i + 6] > z1 || d[i + 7] < z0) continue; const dx = x - d[i], dy = y - d[i + 1], c = d[i + 2], s = d[i + 3]; if (c === 0 && s === 0) { if (dx * dx + dy * dy < (d[i + 4] + .3) ** 2) return true; } else if (Math.abs(dx * c + dy * s) < d[i + 4] + .3 && Math.abs(dy * c - dx * s) < d[i + 5] + .3) return true; }
      /* a bridge over the head */ const up = F.at(x, y, z1, foot, .1); return up.on === 'road' && up.z > z0 + .6;
    },
  };
}
export interface Stick { /** -1 to 1 each: ahead, to the left, up */ ahead: number; turn: number; up: number }
export class Flight {
  vx = 0; vy = 0; vz = 0; /** speed ahead */ u = 0; /** radians a second */ yaw = 0; /** how it leans, for the picture: nose up, and to the right */ nose = 0; lean = 0; /** the rotor, 0 to 1 */ rev = 0; /** 0 to 1, from .86 on it only sinks */ damage = 0;
  readonly floor: Floor = { z: 0, on: 'ground' }; /** the last knock, m/s, taken by who shows it */ knock = 0; private n = 0; private ok = { x: 0, y: 0, z: 0, h: 0 }; private stuck = 0; private hot = 0; private lid: number | null = null;
  constructor(readonly s: FlightShape, private air: Air, public x: number, public y: number, public z: number, public h: number) { this.ok = { x, y, z, h }; air.floor(x, y, z, this.floor); if (!s.spool) this.rev = 1; }
  get down() { return this.z <= this.floor.z + this.s.hang + .06; } get dead() { return this.damage >= .86; }
  /** Metres over what is below. */ get over() { return Math.max(0, this.z - this.floor.z - this.s.hang); }
  /** Somebody else has moved it. */
  move(x: number, y: number, z: number, h: number) { this.x = x; this.y = y; this.z = z; this.h = h; this.vx = this.vy = this.vz = this.yaw = 0; this.ok = { x, y, z, h }; this.air.floor(x, y, z, this.floor); this.n = 0; }
  private hurt(v: number) { if (v < 3.2 || this.hot > 0) return; this.hot = .4; this.knock = Math.max(this.knock, v); this.damage = Math.min(.95, this.damage + (v - 3) * .019); }
  private free(x: number, y: number, z: number, h: number) { const c = Math.cos(h), s = Math.sin(h), z0 = z + .55, z1 = z + this.s.high; for (const [a, b] of this.s.feel) if (this.air.hits(x + a * c - b * s, y + a * s + b * c, z0, z1)) return false; return true; }
  /** crew: somebody sits in it. */
  step(dt: number, i: Stick, crew = true) {
    const S = this.s; this.hot -= dt; this.rev += Math.max(-dt / 5, Math.min(S.spool ? dt / S.spool : 1, (crew && !this.dead ? 1 : 0) - this.rev)); const live = this.rev > .92 && !this.dead, land = this.down, c = Math.cos(this.h), s = Math.sin(this.h);
    // turning
    const w = land && !(live && i.up > 0) ? 0 : i.turn * S.turn * (1 - .35 * Math.min(1, Math.abs(this.u) / S.top)); this.yaw += (w - this.yaw) * Math.min(1, dt * 4); this.h += this.yaw * dt;
    // ahead and to the side
    let u = this.vx * c + this.vy * s, v = this.vy * c - this.vx * s; const want = !live || land && i.up <= 0 && S.spool ? 0 : i.ahead > 0 ? i.ahead * S.top : i.ahead * S.back, a = Math.max(-S.acc * 1.3, Math.min(S.acc, (want - u) * 1.1)) * (land && S.spool ? 2 : 1); u += a * dt; v -= v * Math.min(1, dt * (land ? 6 : 1.7)); this.u = u; this.vx = u * c - v * s; this.vy = u * s + v * c;
    // up and down: close to the ground it sinks slowly by itself, so everybody lands
    const room = this.z - this.floor.z - S.hang; let up = !live ? land ? 0 : -8 : i.up > 0 ? i.up * S.climb : i.up * S.sink; if (live && up < 0) up = Math.max(up, -(1.1 + Math.max(0, room) * .75)); if (this.z > CEILING - 12 && up > 0) up *= Math.max(0, (CEILING - this.z) / 12); this.vz += Math.max(-16 * dt, Math.min(14 * dt, (up - this.vz) * Math.min(1, dt * 3)));
    this.x += this.vx * dt; this.y += this.vy * dt; this.z = Math.min(CEILING, this.z + this.vz * dt);
    if (this.n++ % 4 === 0) { this.look(); this.lid = this.floor.on === 'ground' ? this.air.lid?.(this.x, this.y, this.floor.z) ?? null : null; }
    if (this.lid !== null && this.z > this.lid - S.high) { this.z = Math.max(this.floor.z + S.hang, this.lid - S.high); if (this.vz > 0) this.vz = 0; }
    if (this.z < this.floor.z + S.hang) { const fast = Math.hypot(this.vx, this.vy); this.hurt(-this.vz * 1.15 + (S.spool ? Math.max(0, fast - 7) * .5 : 0)); this.z = this.floor.z + S.hang; if (this.vz < 0) this.vz = 0; if (S.spool) { const k = Math.max(0, 1 - dt * 5); this.vx *= k; this.vy *= k; } }
    const k = Math.min(1, dt * 2.6), g = land ? 0 : 1; this.nose += (g * (-a / S.acc * .17 - u / S.top * .15) - this.nose) * k; this.lean += (g * Math.max(-.42, Math.min(.42, -this.yaw * u * .022 - this.yaw * .06)) - this.lean) * k;
  }
  private look() {
    this.air.floor(this.x, this.y, this.z, this.floor); const o = this.ok; if (this.free(this.x, this.y, Math.max(this.z, this.floor.z + this.s.hang), this.h)) { this.stuck = 0; o.x = this.x; o.y = this.y; o.z = this.z; o.h = this.h; return; }
    /* it bounces off a little. Who is caught between two things gets out slowly */ const v = Math.hypot(this.vx, this.vy, Math.max(0, this.vz)); if (this.stuck < 8) { this.hurt(v); this.stuck++; const zed = this.z; this.x = o.x; this.y = o.y; this.h = o.h; this.z = this.vz <= 0 ? Math.max(zed, this.floor.z + this.s.hang) : Math.min(o.z, zed); this.vx *= -.35; this.vy *= -.35; if (this.vz > 0) this.vz = 0; this.yaw = 0; this.air.floor(this.x, this.y, this.z, this.floor); /* free again: whoever goes on pushing against a roof stays under it */ if (this.free(this.x, this.y, Math.max(this.z, this.floor.z + this.s.hang), this.h)) this.stuck = 0; }
    else { this.stuck = 20; const k = Math.min(1, 3 / (v || 1)); this.vx *= k; this.vy *= k; o.x = this.x; o.y = this.y; o.z = this.z; o.h = this.h; if (!this.air.hits(this.x, this.y, this.z + .5, this.z + 1)) this.stuck = 7; }
  }
}
