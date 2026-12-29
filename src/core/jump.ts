/** A jump on foot: up and down again in just over half a second, or a climb over something low. No renderer, no clock, no chance. */
import type { Footing, Foot } from './footing';
import { SOLID_N, Solid } from './solids';
import type { World } from './world';

/** Metres and seconds. up and time belong to the flight, get ready comes before it. */
export const JUMP = { up: .45, time: .55, ready: .06, /** seconds on the ground before the next one */ rest: .12, /** what a person climbs over, and how deep it may be */ climb: .9, deep: 1.7, /** lower than this is jumped or stepped over */ low: .34, /** how far ahead of the feet the thing may stand */ reach: .75 } as const;
const G = 8 * JUMP.up / JUMP.time ** 2, V0 = G * JUMP.time / 2, soft = (u: number) => u * u * (3 - 2 * u);
/** A way over something: from, to, and its top. */
export interface Over { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; top: number; time: number }

export class Leap {
  /** the feet are this much over the ground, m */ lift = 0; private vz = 0; private wait = -1; private rest = 0; private bend: number = JUMP.ready; /** a climb, and the seconds of it */ over: Over | null = null; t = 0; /** seconds since the feet came down, and how hard */ down = 9; hard = 0;
  /** gets ready, flies or climbs */ get on() { return this.wait >= 0 || this.over !== null || this.lift > 0 || this.vz > 0; }
  /** the feet have left the ground */ get air() { return this.over !== null || this.lift > 0 || this.vz > 0; }
  /** 0 to 1 in the moment before the feet leave the ground */ get ready() { return this.wait < 0 ? 0 : 1 - this.wait / this.bend; }
  /** up or down, m/s */ get speed() { return this.vz; }
  /** how hard the legs push and how hard the ground pulls, 1 = a real person */ spring = 1; pull = 1;
  stop() { this.lift = this.vz = this.t = 0; this.wait = -1; this.over = null; }
  /** false = the last one is not over */
  start(over: Over | null = null, /** seconds the knees take */ ready: number = JUMP.ready): boolean { if (this.on || this.rest > 0) return false; this.t = 0; if (over) this.over = over; else this.wait = this.bend = ready; return true; }
  /** One step of time. dz = how much the ground under the feet came up since the last one: the height in the air does not follow it. */
  fly(dt: number, dz: number, /** room over the head */ room = Infinity) {
    this.down += dt; this.rest = Math.max(0, this.rest - dt); if (this.over) return; if (this.wait >= 0) { this.wait -= dt; if (this.wait > 0) return; dt = -this.wait; this.wait = -1; this.vz = V0 * this.spring; dz = 0; }
    if (!this.lift && !this.vz) return; this.t += dt; const g = G * this.pull; this.lift += this.vz * dt - g * dt * dt / 2 - dz; this.vz -= g * dt; if (this.lift > room) { this.lift = Math.max(.01, room); this.vz = Math.min(0, this.vz); } if (this.lift <= 0) this.land(-this.vz);
  }
  /** Moves on in a climb. Returns the place of the feet, null when it is over. */
  way(dt: number): { x: number; y: number; z: number } | null {
    const o = this.over; if (!o) return null; this.t += dt; const u = Math.min(1, this.t / o.time), z = o.z0 + (o.z1 - o.z0) * soft(Math.max(0, Math.min(1, (u - .3) / .5))), k = soft(Math.max(0, (u - .16) / .84)) * .5 + Math.max(0, (u - .16) / .84) * .5;
    /* First up, then across: at both edges of the thing the feet are over it. */ const h = u < .42 ? o.z0 + (o.top - o.z0) * soft(u / .42) : u < .66 ? o.top : o.top + (o.z1 - o.top) * ((u - .66) / .34) ** 2; this.lift = Math.max(0, h - z); if (u >= 1) { this.over = null; this.vz = 0; this.land(1.6); return { x: o.x1, y: o.y1, z: o.z1 }; } return { x: o.x0 + (o.x1 - o.x0) * k, y: o.y0 + (o.y1 - o.y0) * k, z };
  }
  private land(v: number) { this.lift = this.vz = 0; this.down = 0; this.hard = v; this.rest = JUMP.rest; }
}

/** What a person who jumps at (x, y, z) in direction h climbs over: a barrier, a bench, a bed of flowers, a step. null = nothing that low is in the way, or there is no free ground behind it. Walls, fences, cars and water stop a climb.
 * free = may somebody stand there, body = half the shoulders. */
export function overWhat(w: World, ground: Footing, x: number, y: number, z: number, h: number, body: number, free: (x: number, y: number, z: number) => boolean): Over | null {
  const c = Math.cos(h), s = Math.sin(h), J = JUMP; let from = -1, top = z, kerb = false; const f: Foot = ground.at(x, y, z), on = f.on, probe = { ...f };
  for (let l = .06; l < J.reach + J.deep; l += .06) {
    const X = x + c * l, Y = y + s * l, t = topAt(w, X, Y, z, body); if (t === null) return null; const g = ground.at(X, Y, z, probe, J.climb), up = g.z - z; if (up > J.climb || up < -J.climb) return null;
    const step = up > J.low && !(g.on === 'ground' && on === 'ground'); if (t > 0 || step) { if (from < 0) { if (l > J.reach) return null; from = l; } top = Math.max(top, z + t, g.z); kerb ||= step; if (t > 0) continue; }
    if (from < 0) continue; if (l - from > J.deep) return null; if (g.water || Math.abs(up) > J.climb || !free(X, Y, g.z)) continue;
    if (top - z < J.low) return null; return { x0: x, y0: y, z0: z, x1: X + c * .05, y1: Y + s * .05, z1: g.z, top: top + .04, time: .62 + (top - z) * .35 + l * .08 };
  } return null;
}
/** Height over z of what stands here, 0 = nothing. null = too high, a car, or a house. */
function topAt(w: World, x: number, y: number, z: number, r: number): number | null {
  if (w.solids.inside(x, y, z + .5) || w.solids.inside(x, y, z + 1.2)) return null; const { n, d } = w.solids.near(x, y); let top = 0;
  for (let i = 0, q = 0; i < n; i++, q += SOLID_N) {
    if (d[q + 7] < z + .2 || d[q + 6] > z + 2.6) continue; const dx = x - d[q], dy = y - d[q + 1], c = d[q + 2], s = d[q + 3]; if (!c && !s) { if (Math.hypot(dx, dy) >= d[q + 4] + r) continue; } else { const u = Math.max(0, Math.abs(dx * c + dy * s) - d[q + 4]), v = Math.max(0, Math.abs(dy * c - dx * s) - d[q + 5]); if (u * u + v * v >= r * r) continue; }
    const k = d[q + 8], t = d[q + 7] - z; if (t > JUMP.climb || k === Solid.CAR || k === Solid.HOUSE || k === Solid.TREE) return null; top = Math.max(top, t);
  } return top;
}
