/** The player on foot and a car: at walking speed you stumble, faster you are thrown over, lie for a moment and get up beside the road, and from a speed on you do not get up here. See core/struck.ts. */
import { struck, weigh, type Struck } from '../../core/struck';
import type { Body, Person } from '../../core/person';

/** What has hit you. */
export interface Hit extends Struck { kmh: number; kind: string; of?: Body['of']; /** the way from you to the car */ from?: number }
export class Down {
  /** seconds since the knock, -1 = on the feet */ t = -1; private h = 0; /** seconds left of a stumble */ trip = 0; /** seconds in which nothing hits you: just arrived, or just hit */ safe = 0; /** you do not get up */ out = false;
  readonly last: Hit = { blow: 'none', hurt: 0, kmh: 0, kind: '' };
  /** m/s of the push */ private force = 3;
  /** Thrown over by a blast, away = the way it pushes. */ throw(p: Person, away: number) { if (this.t >= 0) return; this.t = 0; this.h = away; this.force = 3; this.trip = 0; p.v = 0; p.leap.stop(); }
  clear() { this.t = -1; this.trip = 0; this.out = false; this.safe = 1.5; }
  /** Looks for a car that reaches the person and moves the fall on. True while the person has no control. held = somebody or something keeps the player still, so nothing may hit. */
  step(p: Person, dt: number, bodies: readonly Body[], held = false): boolean {
    this.safe -= dt;
    if (this.t < 0) {
      if (!held && this.safe <= 0) for (const b of bodies) {
        if (b.v === 0 || Math.abs(b.z - p.z) > 2) continue; const dx = p.x - b.x, dy = p.y - b.y, c = Math.cos(b.h), s = Math.sin(b.h);
        if (Math.abs(dx * c + dy * s) < b.len / 2 + .4 && Math.abs(dy * c - dx * s) < b.wid / 2 + .3) { const k = struck(b.v, b.kg ?? weigh(b.len, b.wid)); if (k.blow === 'none') continue; Object.assign(this.last, k, { kmh: Math.abs(b.v) * 3.6, kind: b.kind ?? '', of: b.of, from: Math.atan2(-dy, -dx) }); const side = dy * c - dx * s >= 0 ? 1 : -1, back = b.v < 0 ? Math.PI : 0; this.h = b.h + side * .5 + back; p.v = 0; if (k.blow === 'stumble') { this.trip = .7; this.safe = 1.6; } else { /* thrown ahead of the car, and the driver stands on the brake */ this.t = 0; this.h = b.h + side * .22 + back; this.force = Math.max(3, Math.min(10, Math.abs(b.v) * .75)); } if (b.of) { b.of.v *= .4; b.of.crashed = Math.max(b.of.crashed, k.blow === 'stumble' ? 1.5 : 7); b.of.braking = true; } return true; }
      }
      if (this.trip > 0) { this.trip -= dt; this.push(p, 1.7 * dt, bodies); return true; } return false;
    }
    this.t += dt; if (this.t < .6) this.push(p, this.force * (1 - this.t) * dt, bodies); if (this.out) return true;
    if (this.t > 4) { this.t = -1; this.safe = .8; this.aside(p, bodies); return false; }
    return true;
  }
  private push(p: Person, k: number, bodies: readonly Body[]) { if (p.free(p.x + Math.cos(this.h) * k, p.y + Math.sin(this.h) * k, p.z, bodies)) { p.x += Math.cos(this.h) * k; p.y += Math.sin(this.h) * k; } }
  /** 0 = stands, 1 = lies. */
  get lies() { const t = this.t; return t < 0 ? this.trip > 0 ? .16 * Math.sin((.7 - this.trip) / .7 * Math.PI) : 0 : t < .35 ? t / .35 : t < 3 || this.out ? 1 : Math.max(0, 4 - t); }
  private aside(p: Person, bodies: readonly Body[]) {
    for (let r = 1.5; r <= 9; r += 1.5) for (const side of [1, -1]) { const x = p.x - Math.sin(this.h) * r * side, y = p.y + Math.cos(this.h) * r * side; if (p.free(x, y, p.z, bodies) && p.ground.at(x, y, p.z).on === 'pave') { p.place(x, y, p.z, p.h); return; } }
  }
}
