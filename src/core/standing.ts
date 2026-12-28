import type { Guide } from './guideSigns';
import { Mount, type LimitSign } from './limitSigns';
import type { Rail } from './rail';
import { Solid, type Put, type Solids } from './solids';

/** x, y, radius, from, to, kind. */
export type Post = readonly [x: number, y: number, r: number, z0: number, z1: number, kind: Solid, /** a square instead: its direction */ h?: number];
const C = 50, key = (i: number, j: number) => i * 100003 + j;
/** Posts and columns that are laid out somewhere else: metro, speed limit signs, direction boards. Give a group again to replace it. */
export class Standing {
  private groups = new Map<string, Map<number, Post[]>>(); /** thin sign posts a car has knocked over: not solid any more, and drawn lying */ down: { x: number; y: number; dir: number; at: number }[] = [];
  constructor(private s: Solids) { s.add((x0, y0, x1, y1, put) => this.near(x0, y0, x1, y1, put)); }
  set(name: string, posts: Iterable<Post>) {
    const m = new Map<number, Post[]>(); for (const p of posts) { const k = key(Math.floor(p[0] / C), Math.floor(p[1] / C)), l = m.get(k); if (l) l.push(p); else m.set(k, [p]); } const old = this.groups.get(name); if (!m.size && !old?.size) return; this.groups.set(name, m);
    /* only where a post is new or gone */ const at: number[] = [], same = (a: Post, b: Post | undefined) => !!b && a.length === b.length && a.every((v, i) => v === b[i]), diff = (a: Map<number, Post[]> | undefined, b: Map<number, Post[]> | undefined) => { if (a) for (const [k, l] of a) { const o = b?.get(k); l.forEach((p, i) => { if (!same(p, o?.[i]) && !o?.some(q => same(p, q))) at.push(p[0], p[1]); }); } }; diff(m, old); diff(old, m); this.s.renew(at);
  }
  /** A car has hit the post at (x, y): if it is a thin one of a speed sign, it goes over towards dir. */
  fell(x: number, y: number, dir: number): boolean {
    const p = this.groups.get('limits')?.get(key(Math.floor(x / C), Math.floor(y / C)))?.find(p => p[2] <= .06 && Math.hypot(p[0] - x, p[1] - y) < .1); if (!p) return false;
    this.down.push({ x: p[0], y: p[1], dir, at: performance.now() }); if (this.down.length > 4) { const q = this.down.shift()!; this.s.renew([q.x, q.y]); } this.s.renew([p[0], p[1]]); return true;
  }
  /** A new drive: they stand again. */
  stand() { if (this.down.length) { const at = this.down.flatMap(q => [q.x, q.y]); this.down.length = 0; this.s.renew(at); } }
  private near(x0: number, y0: number, x1: number, y1: number, put: Put) {
    for (let i = Math.floor((x0 - 2) / C); i <= Math.floor((x1 + 2) / C); i++) for (let j = Math.floor((y0 - 2) / C); j <= Math.floor((y1 + 2) / C); j++) for (const m of this.groups.values()) { const l = m.get(key(i, j)); if (l) for (const p of l) if (!this.down.some(d => d.x === p[0] && d.y === p[1])) put(p[0], p[1], p[6] ?? NaN, p[2] * 2, p[2] * 2, p[3], p[4], p[5]); }
  }
}
/** Columns of the viaducts, legs and towers of the footbridges, with the sizes of src/render/transit.ts. */
export function* railPosts(r: Rail): Generator<Post> {
  for (const [x, y, z, h, k, a, b, g] of r.piers) {
    const X = -Math.sin(h), Y = Math.cos(h), shaft = (o: number, rad: number, low: number): Post => [x + X * o, y + Y * o, rad, g - 1, z - low, Solid.PIER]; if (k === 1) yield shaft(b, .98, 2.3); else if (k === 4) yield shaft(b, 1.15, 5); else if (k === 2) yield shaft(b, .8, 1.5); else { yield shaft(a, .95, 2.4); yield shaft(-b, .95, 2.4); }
  }
  for (const f of r.foot) { for (const [x, y, g] of f.legs) yield [x, y, .42, g - 1, f.z - .5, Solid.PIER]; for (const i of [0, 1]) if (f.ends[i]) { const n = f.c.length, [x, y] = f.c[i ? n - 1 : 0], [u, v] = f.c[i ? n - 2 : 1]; yield [x, y, 2.2, f.g[i] - 1, f.z + 3.3, Solid.PIER, Math.atan2(v - y, u - x)]; } }
}
/** The posts of speed limit signs. Signs under a tunnel ceiling have none, signs on a parapet are behind it. */
export function* limitPosts(l: Iterable<LimitSign>): Generator<Post> { for (const b of l) if (b.mount === Mount.GROUND) yield [b.x, b.y, .05, b.z - .5, b.z + b.up, Solid.POST]; }
/** The columns of direction boards. */
export function* guidePosts(l: Iterable<Guide>): Generator<Post> { for (const g of l) for (const p of g.posts) yield [g.x + Math.sin(g.h) * p.lat, g.y - Math.cos(g.h) * p.lat, g.kind === 'post' ? .07 : .2, p.z - .3, g.z + g.under, Solid.POST]; }
