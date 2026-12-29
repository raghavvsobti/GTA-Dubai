/** A van with cash on its way through the city. Stop it, whatever the way, and the bundles fall out at its back doors. No three.js. */
import type { Agent } from '../../core/traffic';
import type { Car } from '../../core/wrecks';

/** AED in one van, and in how many bundles */ export const LOAD = 5000, PACKS = 5; export const /** seconds until the first one of a drive, and until the next */ FIRST = 70, NEXT = 300; const LOST = 850, SPAN = 3200;
export interface Roads { /** sends one on its way, null = no room there now */ send(at: { x: number; y: number }, to: { x: number; y: number }): Agent | null; lead(a: Agent, to: { x: number; y: number }): void; /** its body after a crash */ body(a: Agent): Car | null; on(a: Agent): boolean }
export type VanEvent = { t: 'sent'; x: number; y: number } | { t: 'open'; x: number; y: number; z: number; h: number; blown: boolean } | { t: 'gone' };
/** Has it had enough? A driver who gave up, a hard crash or a fire, and it has come to rest. A van that blew up is open at once. */
export function halted(q: Pick<Car, 'driver' | 'hurt'> & { burn: { t: number; blown: number }; b: { vx: number; vy: number } }): boolean { return q.burn.blown >= 0 || (!q.driver || q.hurt >= .25 || q.burn.t >= 0) && Math.hypot(q.b.vx, q.b.vy) < 1.5; }

export class CashVan {
  a: Agent | null = null; readonly events: VanEvent[] = []; private t = FIRST; private to = { x: 0, y: 0 }; private look = 0;
  constructor(private r: Roads, private rnd: () => number = Math.random) {}
  /** quiet = nobody is after you and nothing else runs */
  step(dt: number, me: { x: number; y: number }, quiet: boolean) {
    const a = this.a; if (!a) { this.t -= dt; if (this.t > 0 || !quiet) return; this.t = 4; const h = this.rnd() * 6.283, d = 240 + this.rnd() * 160, at = { x: me.x + Math.cos(h) * d, y: me.y + Math.sin(h) * d }; this.aim(me); this.a = this.r.send(at, this.to); if (this.a) this.events.push({ t: 'sent', x: this.a.x, y: this.a.y }); return; }
    if ((this.look -= dt) > 0) return; this.look = .2; if (!this.r.on(a)) { this.away(); return; } const q = this.r.body(a); if (q) { if (halted(q)) this.open(q.burn.blown >= 0); return; }
    if (Math.hypot(a.x - me.x, a.y - me.y) > LOST) { this.away(); return; } if (Math.hypot(a.x - this.to.x, a.y - this.to.y) < 160) this.aim(me); this.r.lead(a, this.to);
  }
  private aim(me: { x: number; y: number }) { const h = this.rnd() * 6.283; this.to = { x: me.x + Math.cos(h) * SPAN, y: me.y + Math.sin(h) * SPAN }; }
  private open(blown: boolean) { const a = this.a!; this.events.push({ t: 'open', x: a.x, y: a.y, z: a.z, h: a.h, blown }); this.a = null; this.t = NEXT; }
  private away() { this.a = null; this.t = NEXT / 2; this.events.push({ t: 'gone' }); }
  /** You sit in it yourself now. */
  taken(a: Agent) { if (a === this.a) this.open(false); }
  end() { this.a = null; this.t = FIRST; }
}
/** Where the bundles lie: a loose heap behind the doors. */
export const heap = (x: number, y: number, h: number, len: number) => Array.from({ length: PACKS }, (_, i) => { const a = h + Math.PI + (i - (PACKS - 1) / 2) * .32, d = len / 2 + .9 + (i % 2) * .7; return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d }; });
