import { DOOR, SHOP } from '../core/fronts';
import type { Tile } from '../core/types';
import { look, shopUnits, wallsOf, type Wall } from './grammar';
import { cover, M, Mask } from './streetLayout';

/** Paving in front of shops where the map has none: a strip of 2 to 3.4 m with a kerb, as most rows of shops in Dubai have it. It ends before a lane, water or another house and joins a pavement that is near.
 *  The strips become sidewalks of the tile, so they are drawn, stood on and walked on like the ones of the map. A guess, not surveyed. No road is added. */
const /** before a real shop, and before one with a made up sign: the cars of the old streets keep their place */ REAL = 3.4, OTHER = 2, /** a pavement as near as this is joined, so that no ditch stays between the two */ JOIN = 6.9, STEP = 1.5, /** metres that stay free of cars before a door: 1.5, and a little for cars that stand askew */ DOOR_ROOM = 1.75, BARE = new Set([5, 8, 9, 10, 11]);
const area = (r: ArrayLike<number>) => { let a = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) a += r[k] * r[i + 1] - r[i] * r[k + 1]; return a; };

/** Metres of paving to lay at a point of a wall, 0 where there is enough or no room. */
function room(m: Mask, x: number, y: number, nx: number, ny: number, deep: number): number {
  for (let d = .5; d <= JOIN; d += .5) {
    const q = m.get(x + nx * d, y + ny * d); if (q & M.WALK) return d < 1.3 ? 0 : d <= (deep === REAL ? JOIN : 5) ? d + .1 : deep; if (q & M.ROAD) return Math.min(deep, d - 2.5 >= 1.2 ? d - 2.5 : deep === REAL ? d - .35 : 0); if (q & (M.WATER | M.MEDIAN)) return Math.min(deep, d - .35); if (q & M.HOUSE && d > .9) return Math.min(deep, d - .6); if (q & M.PARK && d > 2.2) return 2.2;
  }
  return deep;
}
/** Adds the strips to the sidewalks of the tile. Returns what covers the ground, for layoutStreet(). */
export function forecourts(t: Tile): Mask {
  const m = cover(t), shut = new Mask(), add: Float32Array[] = [], P = (w: Wall, u: number, v: number) => [w.x0 + w.dx * u + w.dy * v, w.y0 + w.dy * u - w.dx * v];
  const inTile = (x: number, y: number) => x > .5 && y > .5 && x < 999.5 && y < 999.5;
  for (const b of t.buildings) {
    if (b.mh > 1 || b.flags & 4 || b.h < 3.2) continue; const r = b.rings[0], known = !!t.fronts?.list.length, own = !BARE.has(b.kind) && look(b.kind, b.seed / 65536, b.h).shops; if (!own && !known) continue;
    const walls = wallsOf(r, area(r) > 0), ends: [number, number][] = walls.map(() => [0, 0]);
    walls.forEach((w, wi) => {
      if (w.L < 2.5) return; const real: [number, number][] = known ? t.fronts!.on(w.x0, w.y0, w.x0 + w.dx * w.L, w.y0 + w.dy * w.L, shopUnits(w.L).n).filter(s => s.f.type === SHOP).map(s => [Math.max(0, s.a - .8), Math.min(w.L, s.b + .8)]) : [], parts: [number, number][] = own && w.L > 7 ? [[0, w.L]] : real, deep = real.length ? REAL : OTHER;
      const before = (a: number, e: number) => shut.or([[...P(w, a, 0), ...P(w, e, 0), ...P(w, e, DOOR_ROOM), ...P(w, a, DOOR_ROOM)]], 2); for (const [a, e] of parts) before(a, e);
      const l: [number, number][] = []; for (const [a, e] of parts) { const q = l[l.length - 1]; if (q && a - q[1] < 6) q[1] = Math.max(q[1], e); else l.push([a, e]); }
      for (const [a, e] of l) {
        const n = Math.max(2, Math.ceil((e - a) / STEP)), at = (i: number) => a + (e - a) * i / n, d = Array.from({ length: n + 1 }, (_, i) => { const u = Math.max(.3, Math.min(w.L - .3, at(i))), [x, y] = P(w, u, 0); return inTile(x, y) ? room(m, x, y, w.dy, -w.dx, deep) : 0; });
        const f = d.map((v, i) => Math.min(v, Math.max(d[Math.max(0, i - 1)], .01) + .5, Math.max(d[Math.min(n, i + 1)], .01) + .5));
        for (let i = 0; i <= n;) {
          if (f[i] < 1) { i++; continue; } let k = i; while (k < n && f[k + 1] >= 1) k++;
          if (at(k) - at(i) >= 2) {
            const outer: number[] = [], inner: number[] = []; let last = i; for (let j = i; j <= k; j++) { if (j > i && j < k && Math.abs(f[j] - f[last]) < .06 && Math.abs(f[j + 1] - f[j]) < .06 && at(j) - at(last) < 8) continue; last = j; outer.push(...P(w, at(j), f[j])); inner.unshift(...P(w, at(j), -.1)); }
            add.push(Float32Array.from([...outer, ...inner])); if (at(i) < .1) ends[wi][0] = f[i]; if (at(k) > w.L - .1) ends[wi][1] = f[k];
          }
          i = k + 1;
        }
      }
    });
    // The corner between two strips.
    walls.forEach((w, i) => { const j = (i + 1) % walls.length, v = walls[j], a = ends[i][1], c = ends[j][0]; if (a < 1 || c < 1 || w.dx * v.dy - w.dy * v.dx < .3) return; const o = P(w, w.L, 0), p = P(w, w.L, a), q = P(v, 0, c), z = [p[0] + q[0] - o[0], p[1] + q[1] - o[1]]; if (!inTile(z[0], z[1]) || m.get(z[0], z[1]) & (M.ROAD | M.HOUSE | M.WATER) || m.get((o[0] + z[0]) / 2, (o[1] + z[1]) / 2) & (M.ROAD | M.HOUSE | M.WATER)) return; add.push(Float32Array.from([...o, ...p, ...z, ...q])); });
  }
  for (const f of t.fronts?.list ?? []) if (f.type === DOOR) { const q = (u: number, v: number) => [f.x + f.dx * u + f.dy * v, f.y + f.dy * u - f.dx * v]; shut.or([[...q(-1.6, 0), ...q(1.6, 0), ...q(1.6, DOOR_ROOM), ...q(-1.6, DOOR_ROOM)]], 2); }
  for (const r of add) { t.sidewalks.push([r]); m.or([r], M.WALK); shut.or([r], 1); } m.shut = shut;
  // An edge in the wall or against other paving needs no kerb.
  t.strips = new Map(); for (const r of add) { const s = area(r) > 0 ? 1 : -1, n = r.length, k = new Uint8Array(n / 2); for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, dx = r[j] - r[i], dy = r[j + 1] - r[i + 1], l = Math.hypot(dx, dy) || 1; k[i / 2] = +[.15, .5, .85].some(u => !(m.get(r[i] + dx * u + dy / l * .4 * s, r[i + 1] + dy * u - dx / l * .4 * s) & (M.WALK | M.HOUSE))); } t.strips.set(r, k); } return m;
}
