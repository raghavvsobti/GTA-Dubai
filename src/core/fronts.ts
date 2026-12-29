import type { Tile } from './types';

/** The real shops of a tile, from public/world/shops (pipeline/17_shops.py): names from Overture places, on the wall next to their point. Boards with the names of houses are in the same list. */
export const SHOP = 0, /** over an entrance */ DOOR = 1, /** letters near the top of a tower */ CROWN = 2, /** on an edge of the canopy of a petrol station */ CANOPY = 3;
export interface Front {
  en: string; ar: string; /** middle of the front on its wall, metres in the tile */ x: number; y: number; /** direction along the wall, to the right for somebody who looks at it */ dx: number; dy: number;
  /** SHOP, DOOR, CROWN or CANOPY */ type: number; /** shop units it fills */ span: number; /** 1 or 2: it shares a unit, left or right half */ half: number; /** metres a name may take, for DOOR and CROWN. CANOPY: metres to the middle of the canopy */ wide: number;
  /** number of the room behind the glass, see ROOMS in src/render/facade.ts */ room: number; /** row of data/shop_chains.json, -1 for none */ chain: number; /** the place on the wall is a guess: the point of the map lies more than 25 m away */ guess: boolean;
}
export type FrontRow = [en: string, ar: string, x: number, y: number, dir: number, span: number, kind: number, room: number, chain: number, guess: number];
export const decodeFronts = (rows: FrontRow[]): Front[] => rows.map(([en, ar, x, y, d, span, k, room, chain, g]) => ({ en, ar, x: x / 10, y: y / 10, dx: Math.cos(d / 1000), dy: Math.sin(d / 1000), type: k > 2 ? k - 2 : SHOP, span: k > 2 ? 1 : span, half: k > 2 ? 0 : k, wide: k > 2 ? span / 10 : 0, room, chain, guess: g > 0 }));

/** A front on a wall: from a to b metres from its start. */
export interface Stretch { f: Front; a: number; b: number }
const CELL = 40;
export class Fronts {
  private grid = new Map<number, Front[]>();
  constructor(readonly list: Front[]) { for (const f of list) if (f.type !== CANOPY) { const k = Math.floor(f.x / CELL) * 1000 + Math.floor(f.y / CELL); (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(f); } }
  /** What hangs on the wall from x0, y0 to x1, y1, in the order along it. n: shop units of the wall, see shopUnits() in src/render/grammar.ts. */
  on(x0: number, y0: number, x1: number, y1: number, n: number): Stretch[] {
    const out: Stretch[] = [], L = Math.hypot(x1 - x0, y1 - y0); if (L < 2.5 || !this.list.length) return out; const dx = (x1 - x0) / L, dy = (y1 - y0) / L, w = L / n;
    for (let i = Math.floor((Math.min(x0, x1) - 1) / CELL); i <= Math.floor((Math.max(x0, x1) + 1) / CELL); i++) for (let j = Math.floor((Math.min(y0, y1) - 1) / CELL); j <= Math.floor((Math.max(y0, y1) + 1) / CELL); j++) for (const f of this.grid.get(i * 1000 + j) ?? []) {
      const u = (f.x - x0) * dx + (f.y - y0) * dy; if (u < 0 || u > L || Math.abs((f.x - x0) * dy - (f.y - y0) * dx) > .5 || f.dx * dx + f.dy * dy < .985) continue;
      if (f.type !== SHOP) { const h = Math.min(f.wide, L - .6) / 2, m = Math.max(h + .3, Math.min(L - h - .3, u)); out.push({ f, a: m - h, b: m + h }); continue; }
      if (f.half) { const a = Math.min(n - 1, Math.floor(u / w)) * w + (f.half - 1) * w / 2; out.push({ f, a, b: a + w / 2 }); continue; }
      const s = Math.min(n, f.span), a = Math.max(0, Math.min(n - s, Math.round(u / w - s / 2))); out.push({ f, a: a * w, b: (a + s) * w });
    }
    return out.sort((p, q) => p.a - q.a);
  }
}
/** Lowest house that holds a shop front with its board, metres. */ export const LOWEST = 4.3;
/** The map did not measure every house. Where the height was a guess and a shop is known, the house is at least as high as its shop. */
export function raise(t: Tile) {
  const F = t.fronts; if (F?.list.length) for (const b of t.buildings) if (b.flags & 1 && b.h < LOWEST + .3 && b.mh < 1) { const r = b.rings[0]; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (F.on(r[j], r[j + 1], r[i], r[i + 1], 1).length || F.on(r[i], r[i + 1], r[j], r[j + 1], 1).length) { b.h = LOWEST + .3; break; } }
}

export interface Shop { x: number; y: number; /** see ROOMS in src/render/facade.ts */ room: number }
/** Three numbers for each shop whose place is known. */
export const packShops = (t: Tile) => Float32Array.from((t.fronts?.list ?? []).filter(f => f.type === SHOP && !f.guess).flatMap(f => [f.x, f.y, f.room]));
const known = new WeakMap<Tile, readonly Shop[]>();
/** The shops of a tile for those who walk there: x and y in the world. */
export function shopsIn(t: Tile): readonly Shop[] { let l = known.get(t); if (!l) { const d = t.doors ?? packShops(t), o: Shop[] = []; for (let i = 0; i < d.length; i += 3) o.push({ x: t.ox + d[i], y: t.oy + d[i + 1], room: d[i + 2] }); known.set(t, l = o); } return l; }
