/** People a car has hit: they fall, lie, sit up holding an arm, and get up again. After a hit at the speed that ends the player as well (core/struck.ts) they stay down. No blood. At most four at once. */
import { HEAD, HIP_L, HIP_R, Ragdoll, SIT, STAND, START, type Box, type Ground } from './ragdoll';
import { struck } from './struck';
import type { Ped } from './walkers';

/** Below this a car stops softly before people, m/s (8 km/h). */ export const SOFT = 8 / 3.6;
/** From this speed the person stays seated, m/s. */ export const HARD = 11;
/** Weight of a person, kg. */ export const BODY_KG = 75;
export const MAX_FALLS = 4;
/** Room between a car and somebody who lies or sits beside it, m. */ export const CLEAR = .4;
export type Stage = 'none' | 'fall' | 'sit' | 'up' | 'start';
export interface Fall { q: Ped; doll: Ragdoll; stage: Stage; t: number; hard: boolean; /** does not get up again */ out: boolean; h: number; /** ground under the person */ z: number }
/** What the car was when it hit. */
export interface Hitter { x: number; y: number; heading: number; vx: number; /** kg, without it a usual car */ kg?: number }

export class Falls {
  readonly list: Fall[] = Array.from({ length: MAX_FALLS }, () => ({ q: null as never as Ped, doll: new Ragdoll(), stage: 'none' as Stage, t: 0, hard: false, out: false, h: 0, z: 0 }));
  /** Who stays down leaves only when the place is needed, the one who lies longest first. They wait here until the street has let them go. */ readonly gone: Ped[] = [];
  private free() { return this.list.find(f => f.stage === 'none') ?? this.list.find(f => f.stage === 'start') ?? this.clean(); }
  private clean() { const l = this.list.filter(f => f.out && f.stage === 'sit').sort((a, b) => b.t - a.t)[0]; if (l) { this.gone.push(l.q); this.end(l); } return l; }
  private take(f: Fall, q: Ped, stage: Stage) { if (f.stage !== 'none' && f.q !== q) this.end(f); f.q = q; f.stage = stage; f.t = 0; f.z = q.z; q.down = true; q.row = this.list.indexOf(f); q.doll = f.doll.p; q.base = f.z; }
  private end(f: Fall) { f.stage = 'none'; f.out = false; f.q.down = false; f.q.row = undefined; f.q.doll = undefined; f.q.warn = 0; }
  get busy() { return this.list.some(f => f.stage !== 'none'); }
  /** Jumps with the arms up, only when there is room among the four. */
  startle(q: Ped, towards: number) { if (q.kin) return; const f = this.list.find(f => f.stage === 'none'); if (!f || q.down || q.seat) return; this.take(f, q, 'start'); f.h = towards; f.doll.stand(q.x, q.y, q.z, towards); }
  /** A car has reached somebody. False: no room, the car has to stop. */
  hit(q: Ped, c: Hitter): boolean {
    /* a child, or a parent with one: the car stops */ if (q.kin) return false; let f = this.list.find(f => f.stage !== 'none' && f.q === q); if (f && f.stage !== 'start') return false; f ??= this.free(); if (!f) return false;
    this.take(f, q, 'fall'); q.seat = undefined; f.h = q.h; f.hard = Math.abs(c.vx) >= HARD; f.out = struck(c.vx, c.kg ?? 1500).blow === 'end'; f.doll.stand(q.x, q.y, q.z, q.h);
    const ch = Math.cos(c.heading), sh = Math.sin(c.heading), v = c.vx, side = (q.y - c.y) * ch - (q.x - c.x) * sh >= 0 ? 1 : -1, out = Math.min(3, Math.abs(v) * .25) * side, up = Math.min(2.5, Math.abs(v) * .16);
    // The bumper takes the legs first, so the body turns over towards the car and is carried or thrown.
    f.doll.push([v * ch * 1.05 - sh * out, v * sh * 1.05 + ch * out, up], [v * ch * .45 - sh * out, v * sh * .45 + ch * out, up * .6]);
    return true;
  }
  /** `scold` is called when somebody stands again. */
  step(dt: number, g: Ground, boxes: readonly Box[], scold: (q: Ped) => void) {
    for (const f of this.list) {
      if (f.stage === 'none') continue; const d = f.doll, q = f.q; f.t += dt;
      if (f.stage === 'start') { d.towards(q.x, q.y, q.z, f.h, f.t < .6 ? START : STAND, Math.min(1, dt * 12)); if (f.t > .9) this.end(f); continue; }
      if (f.stage === 'fall') { d.step(dt, g, boxes); if (f.t > 5 || f.t > 1.6 && d.speed() < .35) { f.stage = 'sit'; f.t = 0; const dx = d.p[HEAD * 3] - d.x, dy = d.p[HEAD * 3 + 1] - d.y; /* sits up with the feet where they lie */ f.h = Math.hypot(dx, dy) > .2 ? Math.atan2(-dy, -dx) : f.h; } }
      else {
        const x = (d.p[HIP_L * 3] + d.p[HIP_R * 3]) / 2, y = (d.p[HIP_L * 3 + 1] + d.p[HIP_R * 3 + 1]) / 2, z = g.floor(x, y);
        // Lies still for a moment, then sits up.
        if (f.stage === 'sit' && f.out) { /* lies where the fall ended */ }
        else if (f.stage === 'sit') { if (f.t > 1.6) d.towards(x, y, z, f.h, SIT, Math.min(1, dt * 2.6)); if (!f.hard && f.t > 5.5) { f.stage = 'up'; f.t = 0; } }
        else { d.towards(x, y, z, f.h, STAND, Math.min(1, dt * 3.5)); if (f.t > 1.3) { q.x = x; q.y = y; q.z = z; q.h = f.h; this.end(f); scold(q); continue; } }
        d.step(dt, g, boxes);
      }
      if (f.stage !== 'fall' || f.t > .6) this.clear(f, dt, g, boxes);
      q.x = d.x; q.y = d.y; q.base = f.z = g.floor(q.x, q.y);
    }
  }
  /** Beside a car that stands, not half in it: the whole body slides out until there are 40 cm between them. */
  private clear(f: Fall, dt: number, g: Ground, boxes: readonly Box[]) {
    const d = f.doll, p = d.p;
    for (const b of boxes) {
      if (Math.hypot(b.vx, b.vy) > 1 || Math.abs(b.z - f.z) > 1.5) continue;
      const c = Math.cos(b.h), s = Math.sin(b.h), hl = b.len / 2 + CLEAR, hw = b.wid / 2 + CLEAR, mu = (d.x - b.x) * c + (d.y - b.y) * s, mv = (d.y - b.y) * c - (d.x - b.x) * s, su = mu >= 0 ? 1 : -1, sv = mv >= 0 ? 1 : -1;
      let side = 0, end = 0; for (let i = 0; i < p.length; i += 3) { const u = (p[i] - b.x) * c + (p[i + 1] - b.y) * s, v = (p[i + 1] - b.y) * c - (p[i] - b.x) * s; if (Math.abs(u) >= hl || Math.abs(v) >= hw) continue; side = Math.max(side, hw - v * sv); end = Math.max(end, hl - u * su); }
      if (side <= 0) continue;
      const k = Math.min(1.5 * dt, Math.min(side, end));
      // By the shorter way, and by the other one where a wall stands.
      for (const along of side <= end ? [false, true] : [true, false]) { const x = along ? c * su * k : -s * sv * k, y = along ? s * su * k : c * sv * k; let free = true; for (let i = 0; i < p.length && free; i += 3) free = !g.solid(p[i] + x, p[i + 1] + y, p[i + 2]); if (free) { d.shift(x, y); break; } }
    }
  }
  /** People who are gone from the street make room. */
  drop(there: (q: Ped) => boolean) { for (const f of this.list) if (f.stage !== 'none' && !there(f.q)) this.end(f); }
}
/** In the story, school, tests and missions a hit person ends the drive as failed. In Explore it does not. */
export const endsDrive = (mode: string, inStory: boolean, mission: boolean) => inStory || mission || mode !== 'free' && mode !== 'explore';
