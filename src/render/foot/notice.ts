/** What somebody on foot looks at without a word: a car that is loud or near, a person who comes close. He looks for a second or two, then goes on with his own things. */
export interface Thing { x: number; y: number; z: number; v: number; /** something that makes noise */ car: boolean }
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** How much a thing asks to be looked at, from 0. h = the way the body looks. Behind the back only what is loud counts. */
export function draw(t: Thing, x: number, y: number, h: number): number {
  const dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy); if (d < .7) return 0; const side = Math.abs(angle(Math.atan2(dy, dx) - h)); if (side > 2.1) return 0; const front = side < 1.2 ? 1 : .6;
  return t.car ? d > 28 ? 0 : front * Math.min(1.6, t.v / 14) * Math.min(1, 9 / d) : d > 5 ? 0 : front * .75 * (1 - d / 6.5);
}
export class Notice {
  /** the thing he looks at now */ at: Thing | null = null; private t = 0; private wait = 1.5; private seen: Thing | null = null; private n = 0;
  /** still = he only stands. Things are the same objects from one picture to the next or new ones at the same place. */
  step(dt: number, x: number, y: number, h: number, v: number, things: readonly Thing[]): Thing | null {
    if (this.at) { const o = this.at, q = things.reduce<Thing | null>((b, t) => t.car === o.car && Math.hypot(t.x - o.x, t.y - o.y) < 1.5 + t.v * .2 && (!b || Math.hypot(t.x - o.x, t.y - o.y) < Math.hypot(b.x - o.x, b.y - o.y)) ? t : b, null); this.at = q; if (!q || (this.t -= dt) < 0 || Math.abs(angle(Math.atan2(q.y - y, q.x - x) - h)) > 1.9) { this.seen = q; this.at = null; this.wait = (v < .3 ? 2.2 : 4.5) + (this.n * 1.7) % 3; } return this.at; }
    if ((this.wait -= dt) > 0 || v > 2.6) return null; this.wait = .25; let best: Thing | null = null, most = .38; for (const t of things) { const k = draw(t, x, y, h) * (this.seen && Math.hypot(t.x - this.seen.x, t.y - this.seen.y) < 2 ? .5 : 1); if (k > most) { most = k; best = t; } } if (best) { this.at = best; this.n++; this.t = 1.1 + (this.n * .7) % 1.3; } return best;
  }
}
