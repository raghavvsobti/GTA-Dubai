/** The player on foot is knocked down by a car, lies for a moment and gets up beside the road. Nobody is hurt. */
import { SOFT } from '../../core/knock';
import type { Body, Person } from '../../core/person';

export class Down {
  /** seconds since the knock, -1 = on the feet */ t = -1; private h = 0;
  /** Thrown over by a blast, away = the way it pushes. */ throw(p: Person, away: number) { if (this.t >= 0) return; this.t = 0; this.h = away; p.v = 0; p.leap.stop(); }
  /** Looks for a car that reaches the person and moves the fall on. True while the person has no control. */
  step(p: Person, dt: number, bodies: readonly Body[]): boolean {
    if (this.t < 0) {
      for (const b of bodies) {
        if (Math.abs(b.v) < SOFT || Math.abs(b.z - p.z) > 2) continue; const dx = p.x - b.x, dy = p.y - b.y, c = Math.cos(b.h), s = Math.sin(b.h);
        if (Math.abs(dx * c + dy * s) < b.len / 2 + .4 && Math.abs(dy * c - dx * s) < b.wid / 2 + .3) { this.t = 0; this.h = b.h + (dy * c - dx * s >= 0 ? .5 : -.5); p.v = 0; return true; }
      }
      return false;
    }
    this.t += dt; if (this.t < .5) { const k = 3 * dt; if (p.free(p.x + Math.cos(this.h) * k, p.y + Math.sin(this.h) * k, p.z, bodies)) { p.x += Math.cos(this.h) * k; p.y += Math.sin(this.h) * k; } }
    if (this.t > 4) { this.t = -1; this.aside(p, bodies); return false; }
    return true;
  }
  /** 0 = stands, 1 = lies. */
  get lies() { const t = this.t; return t < 0 ? 0 : t < .35 ? t / .35 : t < 3 ? 1 : Math.max(0, 4 - t); }
  private aside(p: Person, bodies: readonly Body[]) {
    for (let r = 1.5; r <= 9; r += 1.5) for (const side of [1, -1]) { const x = p.x - Math.sin(this.h) * r * side, y = p.y + Math.cos(this.h) * r * side; if (p.free(x, y, p.z, bodies) && p.ground.at(x, y, p.z).on === 'pave') { p.place(x, y, p.z, p.h); return; } }
  }
}
