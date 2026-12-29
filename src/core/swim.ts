/** The strength of a swimmer, and the way out of the water over a quay. No renderer, no clock, no chance. */
import type { Over } from './jump';
import type { Person } from './person';

export const SWIM = { /** m/s */ slow: .95, fast: 1.7, /** the feet of a swimmer are this far under the level */ feet: 1.35, /** seconds of strength: calm, fast */ calm: 105, sprint: 34, /** seconds to get it back where you can stand */ rest: 14, /** this far from the shore it costs twice as much, m */ far: 90, /** below this you are tired */ tired: .32, /** seconds without strength before it is over */ last: 7, /** highest wall you can climb out over, from the level, m */ wall: 2.2 } as const;
export type SwimNews = 'in' | 'tired' | 'far' | 'last' | 'gone';
export class Swim {
  /** 1 = fresh, 0 = nothing left */ power = 1; /** seconds with nothing left */ out = 0; /** seconds in the water */ t = 0; news: SwimNews[] = []; private said = 0; private far = false; private was = false;
  clear() { this.power = 1; this.out = this.t = this.said = 0; this.far = this.was = false; this.news.length = 0; }
  /** Is the bar worth looking at? */ get shows() { return this.was || this.power < .98; }
  /** swims = no ground under the feet, off = metres to the shore */
  step(dt: number, swims: boolean, fast: boolean, off: number) {
    if (!swims) { this.was = false; this.t = this.out = 0; this.power = Math.min(1, this.power + dt / SWIM.rest); if (this.power > .6) { this.said = 0; this.far = false; } return; }
    if (!this.was) { this.was = true; this.news.push('in'); } this.t += dt; this.power = Math.max(0, this.power - dt / (fast ? SWIM.sprint : SWIM.calm) * (1 + Math.min(2, off / SWIM.far)));
    if (off > 55 && !this.far) { this.far = true; this.news.push('far'); } if (this.power < SWIM.tired && this.said < 1) { this.said = 1; this.news.push('tired'); }
    if (this.power > 0) { this.out = 0; return; } if (this.said < 2) { this.said = 2; this.news.push('last'); } const was = this.out; this.out += dt; if (was < SWIM.last && this.out >= SWIM.last) this.news.push('gone');
  }
}
/** From the water over the edge in front of a swimmer: a quay, a step, a low rail. null = nothing to climb, or it is too high. */
export function outOver(p: Person, h: number, level: number): Over | null {
  for (const turn of [0, .5, -.5, 1, -1]) { const c = Math.cos(h + turn), s = Math.sin(h + turn); let edge = -1; for (let l = .2; l < 3.6; l += .2) {
    const x = p.x + c * l, y = p.y + s * l, z = p.w.terrain(x, y), f = p.ground.at(x, y, z, undefined, .6); if (f.water) { if (l > 1.6) break; continue; } if (edge < 0) edge = l; if (f.z - level > SWIM.wall) break; if (l < edge + .35 || !p.free(x, y, f.z)) continue;
    return { x0: p.x, y0: p.y, z0: p.z, x1: x, y1: y, z1: f.z, top: f.z + .06, time: 1.5 + (l - edge) * .25 }; } } return null;
}
