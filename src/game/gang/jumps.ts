/** Stunt jumps: a ramp of sheet metal on a free strip, the flight, and the slow picture while it lasts. No three.js. */
import type { World } from '../../core/world';
import { free, into, out, type Lot } from '../capers/lot';
import { bare, JUMPS, known } from './sites';

/** m: length, width and height of a ramp, and the shortest flight that counts */ export const RAMP = { l: 16, w: 7, h: 2.1 } as const, LEAST = 9; const /** the ramp is there from so far away */ NEAR = 420;
/** What a flight pays: the first one from each ramp well, a second one little. */
export const flightPay = (m: number, first: boolean) => Math.round((first ? 600 : 60) + Math.max(0, m - LEAST) * (first ? 25 : 5));
/** The share of the normal speed of the picture: slow in the air, never for long. t = seconds in the air, as the car feels them. */
export const slow = (t: number) => t <= 0 ? 1 : t < .12 ? 1 - t / .12 * .65 : t < 1.4 ? .35 : Math.min(1, .35 + (t - 1.4) * 1.3);
export const rise = (u: number) => u <= 0 || u > 1 ? 0 : RAMP.h * u * u * (1.6 - .6 * u);
export interface Car { x: number; y: number; z: number; vx: number; airborne: boolean; heading: number }
export interface Flight { id: number; m: number; ok: boolean }

export class Jumps {
  /** the ramp near by, -1 = none, and the height at its foot */ id = -1; z = 0; /** seconds in the air */ air = 0; private armed = 0; private x = 0; private y = 0; private shut = new Set<number>(); private look = 0; private w: World | null = null;
  constructor(private list: readonly Lot[] = JUMPS) {}
  lot(): Lot | null { return this.list[this.id] ?? null; }
  /** Lays the ramp over the ground and takes it away again. Something else may own the ground: then there is none. */
  begin(w: World) { this.end(); if (!w.overlay) { this.w = w; w.overlay = this.over; } }
  end() { if (this.w?.overlay === this.over) this.w.overlay = null; this.w = null; this.id = -1; this.air = this.armed = 0; this.shut.clear(); }
  private over = (x: number, y: number): number | null => { const L = this.list[this.id]; if (!L || Math.abs(x - L.x) > 11 || Math.abs(y - L.y) > 11) return null; const [a, b] = into(L, x, y), u = a / RAMP.l + .5; return u <= 0 || u > 1 || Math.abs(b) > RAMP.w / 2 ? null : Math.max(this.w!.terrain(x, y), this.z + rise(u)); };
  /** Near a strip: is it still free? Then the ramp stands there. */
  private near(x: number, y: number) {
    let best = NEAR, n = -1; for (let i = 0; i < this.list.length; i++) { const d = Math.hypot(this.list[i].x - x, this.list[i].y - y); if (d < best && !this.shut.has(i)) { best = d; n = i; } } if (n === this.id) return; this.id = -1; if (n < 0) return; const w = this.w!, L = this.list[n]; if (!known(w, L)) return; if (!free(w, L, 1.8) || !bare(w, L)) { this.shut.add(n); return; }
    for (let a = -L.l / 2 + 5; a < L.l / 2; a += 9) w.parked.keepClear(...out(L, a, 0), 7); this.z = w.terrain(...out(L, -RAMP.l / 2, 0)) + .02; this.id = n;
  }
  /** One step. c = null while you walk. Returns a flight that has just ended. */
  step(dt: number, at: { x: number; y: number }, c: Car | null): Flight | null {
    if (!this.w) return null; if ((this.look -= dt) <= 0) { this.look = .5; if (!this.air) this.near(at.x, at.y); } if (!c) { this.air = this.armed = 0; return null; }
    const L = this.lot(); if (L && !c.airborne && Math.abs(c.x - L.x) < 12 && Math.abs(c.y - L.y) < 12) { const [a, b] = into(L, c.x, c.y); if (a > 1 && a < RAMP.l / 2 + 4 && Math.abs(b) < RAMP.w / 2 + .5 && c.vx * Math.cos(c.heading - L.h) > 5) { this.armed = .5; this.x = c.x; this.y = c.y; } }
    if (c.airborne && (this.armed > 0 || this.air)) { this.air += dt; return null; } if (this.air) { /* it may touch and leave the ground for a moment */ const m = Math.hypot(c.x - this.x, c.y - this.y), t = this.air; this.air = this.armed = 0; return t > .25 ? { id: this.id, m, ok: m >= LEAST } : null; } this.armed = Math.max(0, this.armed - dt); return null;
  }
}
