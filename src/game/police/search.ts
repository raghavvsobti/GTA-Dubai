/** Where they look for you: a circle round the last place they saw you, a little ahead the way you went. */
import { cover } from './eyes';
import type { Known } from './driver';
import type { World } from '../../core/world';

export const ZONE = [0, 120, 160, 200, 250, 300] as const;
export class Search {
  readonly zone = { x: 0, y: 0, r: 0 };
  /** A new circle from what they know. */
  set(k: Known, level: number, ahead = true) { const r = ZONE[level] ?? 120, m = ahead ? Math.min(r * .45, Math.abs(k.v) * 2.5) : 0, s = k.v < 0 ? -1 : 1; this.zone.x = k.x + Math.cos(k.h) * m * s; this.zone.y = k.y + Math.sin(k.h) * m * s; this.zone.r = r; }
  inside(x: number, y: number) { const z = this.zone; return (x - z.x) ** 2 + (y - z.y) ** 2 < z.r * z.r; }
}
/** Do you hide? You stand, without lights, between other cars or below a bridge. Looked up when you have stopped, then only when you have moved. */
export class Hiding {
  private still = 0; private x = 1e9; private y = 0; private ok = false; hidden = false;
  step(w: World, dt: number, x: number, y: number, z: number, v: number, lights: boolean) { if (Math.abs(v) > .3 || lights) { this.still = 0; this.hidden = false; return; } if ((this.still += dt) < 1.5) return; if ((x - this.x) ** 2 + (y - this.y) ** 2 > 4) { this.x = x; this.y = y; this.ok = cover(w, x, y, z); } this.hidden = this.ok; }
}
