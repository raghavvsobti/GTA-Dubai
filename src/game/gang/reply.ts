/** Officers who shoot back: from level 3, and only while there was a shot or a blast a moment ago or something that fires is in your hand. They stand behind their car, raise the arm and wait a moment before the first shot. Hands empty for a while: they come and catch you instead. No three.js. */
import type { World } from '../../core/world';
import type { Officer } from '../police/foot';
import type { Target, GunEvent } from './guns';
import { trace, wide, type V3 } from './shots';

/** the level, and seconds after your last shot */ export const FROM = 3, HOT = 14; /** what one takes off you, and off your car */ export const BITE = 5, SCRATCH = .012;
const /** m */ REACH = 42, /** seconds: the arm up before the first one, between two, and between two rows */ READY = 1.3, GAP = .38, REST = 1.7, ROW = 3;
/** Share of the shots that find you: less far away, much less while you run or drive. */
export const chance = (d: number, v: number, level: number) => Math.max(0, .42 * (1 - d / 48)) * (v > 9 ? .3 : v > 3 ? .45 : 1) * (1 + (level - FROM) * .15);
export interface Who { x: number; y: number; z: number; v: number; foot: boolean }
/** The place at a car, seen from somebody: on the far side of it, or at the rear door when it points at you or away. There you can see half of him, so it is a fair fight. */
export function cover(c: { x: number; y: number; h: number; hw: number; hl: number }, x: number, y: number, out = { x: 0, y: 0 }) { const C = Math.cos(c.h), S = Math.sin(c.h), f = (x - c.x) * C + (y - c.y) * S, l = (y - c.y) * C - (x - c.x) * S; if (Math.abs(l) > Math.abs(f) * .45) { const b = -Math.sign(l || 1) * (c.hw + .6); out.x = c.x + C * c.hl * .45 - S * b; out.y = c.y + S * c.hl * .45 + C * b; } else { const a = -Math.sign(f || 1) * c.hl * .3, b = (l < 0 ? -1 : 1) * (c.hw + .35); out.x = c.x + C * a - S * b; out.y = c.y + S * a + C * b; } return out; }

export class Reply {
  /** seconds in which they still count you as somebody who shoots */ hot = 0; /** those who aim now */ readonly up: Officer[] = []; private s = new WeakMap<Officer, { t: number; n: number; w: number }>();
  constructor(private w: Pick<World, 'surface' | 'solids'>, private cars: (o: V3, r: number) => Target[], private peace: (x: number, y: number) => boolean, private rnd: () => number = Math.random) {}
  /** One step, 30 a second. armed = something that fires is in the hand. Returns how many shots found you. */
  step(dt: number, level: number, chase: boolean, armed: boolean, me: Who, l: readonly Officer[], events: GunEvent[]): number {
    this.up.length = 0; this.hot = armed && level >= FROM ? Math.max(this.hot, 4) : Math.max(0, this.hot - dt); const on = level >= FROM && chase && this.hot > 0 && !this.peace(me.x, me.y); let hits = 0;
    for (const o of l) {
      const dx = me.x - o.x, dy = me.y - o.y, d = Math.hypot(dx, dy); if (!on || o.out || o.home || d > REACH || d < 2.2 || Math.abs(me.z - o.z) > 8) { o.post = null; continue; } o.post = cover(o.car, me.x, me.y, o.post ?? undefined);
      let q = this.s.get(o); if (!q) this.s.set(o, q = { t: READY + this.rnd() * .6, n: ROW, w: 0 }); if (o.dazed > 0) { q.t = Math.max(q.t, .8); q.w = 0; continue; } /* on the way to the car, but not for ever */ if (Math.hypot(o.post.x - o.x, o.post.y - o.y) > .7 && (q.w += dt) < 4) continue; if (q.w >= 4) { o.post.x = o.x; o.post.y = o.y; }
      if (!o.shown && !o.sees) { q.t = Math.max(q.t, .5); continue; } this.up.push(o); if ((q.t -= dt) > 0) continue; q.t = --q.n > 0 ? GAP : REST + this.rnd() * 1.2; if (q.n <= 0) q.n = ROW; if (this.shoot(o, me, d, level, events)) hits++;
    }
    return hits;
  }
  private shoot(o: Officer, me: Who, d: number, level: number, events: GunEvent[]): boolean { return shotAt(this.w, this.cars, this.rnd, o, me, d, this.rnd() < chance(d, me.v, level), o.car, events); }
}
/** One shot of somebody at you, d metres away. good = it is aimed well; it still may meet a wall or a car. own = the car he stands behind. */
export function shotAt(w: Pick<World, 'surface' | 'solids'>, cars: (o: V3, r: number) => Target[], rnd: () => number, o: { x: number; y: number; z: number }, me: Who, d: number, good: boolean, own: unknown, events: GunEvent[]): boolean {
  const from = { x: o.x + (me.x - o.x) / d * .55, y: o.y + (me.y - o.y) / d * .55, z: o.z + 1.42 }, X = me.x - from.x, Y = me.y - from.y, Z = me.z + (me.foot ? 1.15 : .8) - from.z, L = Math.hypot(X, Y, Z) || 1, v0 = { x: X / L, y: Y / L, z: Z / L }, v = good ? v0 : wide(v0, .07, rnd);
  if (!good && Math.hypot(v.x - v0.x, v.y - v0.y, v.z - v0.z) * L < .6) { /* a miss goes past, not through */ const s = rnd() < .5 ? -1 : 1, k = .8 / L; v.x -= v0.y * k * s; v.y += v0.x * k * s; }
  const h = trace(from, v, 60, w, [], cars(from, 60).filter(q => (!own || q.u !== own) && (me.foot || !q.own))); const hit = good && h.d > L - .6; events.push({ t: 'shot', arm: 'karak', ...from, to: [hit ? { x: me.x, y: me.y, z: from.z + Z } : { x: h.x, y: h.y, z: h.z }], mine: false }); if (hit) { if (!me.foot) events.push({ t: 'spark', what: 'metal', x: me.x - v0.x * 1.2, y: me.y - v0.y * 1.2, z: me.z + .8, n: 5 }); return true; }
  if (h.on === 'wall' || h.on === 'ground' || h.on === 'car') events.push({ t: 'spark', what: h.on === 'car' ? 'metal' : 'stone', x: h.x, y: h.y, z: h.z, n: 4 }); return false;
}
