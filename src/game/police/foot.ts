/** What is not a car: the officers who get out and run after you, and the helicopter of level 5. */
import type { World } from '../../core/world';
import { angle } from '../../core/world';
import { clear, covered } from './eyes';
import type { Trail } from './driver';
import { STEP } from './driver';
import { SPOT } from './roads';
import type { PoliceUnit } from './types';
import type { Unit } from './units';

/** m/s: you sprint with 6 */ export const RUN = 5.4; /** metres: the hand on your shoulder */ export const GRAB = 1.1;
const BODY = .3;
export class Officer implements PoliceUnit {
  readonly kind = 'officer' as const; v = 0; steer = 0; sees = false; siren = false; damage = 0; t = 0; /** on the way back to the car */ home = false; shown = true; /** Gangster mode: seconds without strength after a blow, down for good, and how near it comes, m */ dazed = 0; out = false; stop = .6; /** Gangster mode: a place behind the car where it stays and looks at you, null = none */ post: { x: number; y: number } | null = null; /** what it can still take there */ hp?: number; row?: number; doll?: Float32Array; base?: number; private crumb = -1; private held = 0; private turn = 0;
  constructor(readonly id: number, readonly car: Unit, public x: number, public y: number, public z: number, public h: number) {}
  /** true: back in the car. */
  step(w: World, dt: number, x: number, y: number, trail: Trail, straight: boolean): boolean {
    this.t += dt; if (this.out || this.dazed > 0) { this.dazed -= dt; this.v = 0; return false; } let tx = x, ty = y; const c = this.car;
    if (this.home) { tx = c.x - Math.sin(c.h) * (c.hw + .5); ty = c.y + Math.cos(c.h) * (c.hw + .5); if ((tx - this.x) ** 2 + (ty - this.y) ** 2 < 1.2) return true; }
    else if (this.post) { tx = this.post.x; ty = this.post.y; if ((tx - this.x) ** 2 + (ty - this.y) ** 2 < .3) { this.v = 0; const a = angle(Math.atan2(y - this.y, x - this.x) - this.h); this.h = angle(this.h + Math.max(-6 * dt, Math.min(6 * dt, a))); return false; } }
    else if (!straight) { // through the lanes, the way you ran
      const k = trail.near(this.x, this.y, 8, 60); if (k > this.crumb || this.crumb >= trail.n) this.crumb = k; if (this.crumb >= 0 && trail.n > 1 && this.crumb < trail.n - 1) { trail.at(this.crumb + 3 / STEP, SPOT); tx = SPOT.x; ty = SPOT.y; } }
    const want = Math.atan2(ty - this.y, tx - this.x), d = Math.sqrt((tx - this.x) ** 2 + (ty - this.y) ** 2), a = angle(want + this.turn - this.h); this.h = angle(this.h + Math.max(-5 * dt, Math.min(5 * dt, a))); /* brakes in time, and takes a step back when too near */ const near = d - (this.post && !this.home ? .1 : this.stop), top = this.home ? RUN * Math.max(.2, Math.cos(a)) : near < 0 ? this.stop > .8 && near < -.2 ? -.9 : 0 : Math.min(RUN * Math.max(.2, Math.cos(a)), .3 + Math.sqrt(13 * near)); this.v += Math.max(-9 * dt, Math.min(4 * dt, top - this.v));
    const X = this.x, Y = this.y; this.x += Math.cos(this.h) * this.v * dt; this.y += Math.sin(this.h) * this.v * dt; this.apart(w); const got = Math.sqrt((this.x - X) ** 2 + (this.y - Y) ** 2) / dt;
    // Held up by a corner: a few steps to the side.
    if (this.v > 2 && got < this.v * .35) { this.held += dt; if (this.held > .25) { this.turn = this.turn > 0 ? -1.2 : 1.2; this.held = -.7; } } else if (this.held < 0) this.held = Math.min(0, this.held + dt); else this.turn = this.held = 0; return false;
  }
  /** Out of walls and cars that stand. */
  private apart(w: World) {
    const l = w.solids.ready(this.x, this.y); if (!l) return; const d = l.d; for (let i = 0, q = 0; i < l.n; i++, q += 10) {
      if (d[q + 7] < this.z + .3 || d[q + 6] > this.z + 1.7) continue; const dx = this.x - d[q], dy = this.y - d[q + 1], c = d[q + 2], s = d[q + 3]; if (!c && !s) { const R = d[q + 4] + BODY, m = Math.sqrt(dx * dx + dy * dy); if (m < R && m > 1e-6) { this.x += dx / m * (R - m); this.y += dy / m * (R - m); } continue; }
      const a = dx * c + dy * s, b = dy * c - dx * s, A = d[q + 4], B = d[q + 5], u = Math.abs(a) - A, v = Math.abs(b) - B; if (u >= BODY || v >= BODY) continue; let pa = 0, pb = 0; if (u > v) pa = (BODY - u) * (a < 0 ? -1 : 1); else pb = (BODY - v) * (b < 0 ? -1 : 1); this.x += pa * c - pb * s; this.y += pa * s + pb * c; }
  }
}

/** seconds that it stays, and that it is away for fuel */ export const STAY = 75, AWAY = 45; const UP = 48, LAMP = 26;
export class Heli implements PoliceUnit {
  readonly kind = 'heli' as const; v = 0; steer = 0; sees = false; siren = true; damage = 0; t = 0; leaves = false; private vx = 0; private vy = 0; /** where its light falls */ lx: number; ly: number; private a = 0;
  constructor(readonly id: number, public x: number, public y: number, public z: number, public h: number) { this.lx = x; this.ly = y; }
  /** gx, gy: the ground it wants to light. */
  step(w: World, dt: number, gx: number, gy: number, searching: boolean, r: number) {
    this.t += dt; if (searching) { this.a += dt * .35; const q = r * (.35 + .3 * Math.sin(this.a * .7)); gx += Math.cos(this.a) * q; gy += Math.sin(this.a) * q; } if (this.leaves) { gx = this.x + Math.cos(this.h) * 400; gy = this.y + Math.sin(this.h) * 400; }
    const dx = gx - this.x, dy = gy - this.y, d = Math.sqrt(dx * dx + dy * dy) || 1, s = Math.min(58, Math.sqrt(2 * 5 * Math.max(0, d - 14))), ax = dx / d * s - this.vx, ay = dy / d * s - this.vy, m = Math.min(1, 9 * dt / (Math.sqrt(ax * ax + ay * ay) || 1)); this.vx += ax * m; this.vy += ay * m; this.x += this.vx * dt; this.y += this.vy * dt; this.v = Math.sqrt(this.vx * this.vx + this.vy * this.vy); if (this.v > 2) this.h = angle(this.h + Math.max(-1.6 * dt, Math.min(1.6 * dt, angle(Math.atan2(this.vy, this.vx) - this.h))));
    this.z += (w.terrain(this.x, this.y) + UP - this.z) * Math.min(1, dt * .8);
    // The light follows late: a quick turn slips out of it.
    const lx = gx - this.lx, ly = gy - this.ly, l = Math.sqrt(lx * lx + ly * ly) || 1, k = Math.min(1, Math.min(l * 1.3, 42) * dt / l); this.lx += lx * k; this.ly += ly * k;
  }
  spots(w: World, x: number, y: number, z: number, hidden: boolean): boolean { const r = hidden ? 9 : LAMP; return !this.leaves && (x - this.lx) ** 2 + (y - this.ly) ** 2 < r * r && (x - this.x) ** 2 + (y - this.y) ** 2 < 170 ** 2 && !covered(w, x, y, z) && clear(w, this.x, this.y, this.z, x, y, z + 1); }
}
