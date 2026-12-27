import raw from '../../data/roadside/fuel.json';
import brands from '../../data/roadside/fuel_brands.json';
import { onRoad } from './guideSigns';
import type { World } from './world';

export interface Brand { chain: number; en: string; ar: string }
/**
 * Petrol stations along the main roads. The canopies are mapped, see pipeline/16_fuel.py: place, size and direction.
 * The number of islands, the columns and the sign beside the road are ours. The game hangs
 * the real brand on the canopy where the map knows it (pipeline/17_shops.py). The others carry an invented one.
 */
export interface Station {
  x: number; y: number; z: number; /** direction of the long side */ h: number; long: number; wide: number; /** the name that the map knows, and its row in data/shop_chains.json. The invented one stays away then */ brand: Brand | null;
  /** columns of the canopy, islands with a pump, x, y */ columns: [number, number][]; pumps: [number, number][];
  /** the tall sign: its broad side faces the drivers */ sign: { x: number; y: number; z: number; h: number } | null;
}
export const CANOPIES = raw as [number, number, number, number, number, number, number][];
/** Half length and half width of an island. */
export const ISLAND = [2.6, .62] as const;
const SPACE = 8.6, BRANDS = new Map((brands as unknown as [number, number, number, string, string][]).map(b => [`${b[0]},${b[1]}`, { chain: b[2], en: b[3], ar: b[4] }]));

const inRing = (r: Float32Array, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

/** Is this flat roof the canopy of a station that has its own model? x and y are the middle of the building. */
export const isCanopy = (x: number, y: number) => CANOPIES.some(c => Math.abs(c[0] - x) < 9 && Math.abs(c[1] - y) < 9);

export function station(w: World, c: typeof CANOPIES[number]): Station {
  const [x, y, h, long, wide, rx, ry] = c, z = w.terrain(x, y), co = Math.cos(h), si = Math.sin(h), at = (u: number, v: number): [number, number] => [x + co * u - si * v, y + si * u + co * v], lane = (p: readonly [number, number], pad: number) => onRoad(w, p[0], p[1], z, pad);
  const n = Math.max(1, Math.round((long - 3) / SPACE)), columns: [number, number][] = [], pumps: [number, number][] = [], rows = wide > 15 ? [-wide * .21, wide * .21] : [0];
  for (let i = 0; i < n; i++) {
    const u = ((i + .5) / n - .5) * (long - 2);
    // Mapped service roads run under some canopies. What would stand in one stays away.
    for (const v of rows) if (![-1, 0, 1].some(k => lane(at(u, v + k * ISLAND[0]), ISLAND[1] + .3))) pumps.push(at(u, v));
    for (const s of [-1, 1]) { const v = [.36, .43, .28, .18].map(k => s * wide * k).find(v => !lane(at(u, v), .6) && !pumps.some(p => { const q = at(u, v); return Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.1; })); if (v !== undefined) columns.push(at(u, v)); }
  }
  // The sign stands as near to the main road as it can, clear of every lane.
  const dx = x - rx, dy = y - ry, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l; let sign: Station['sign'] = null;
  for (let d = 8; d < l - wide / 2 && !sign; d += 1) for (const q of [0, 14, -14, 26, -26]) {
    const px = rx + ux * d - uy * q, py = ry + uy * d + ux * q; if (!w.tiles.has(`${Math.floor(px / 1000)}_${Math.floor(py / 1000)}`)) continue; const pz = w.terrain(px, py);
    if ([-2, -1, 0, 1, 2].some(k => onRoad(w, px + ux * k, py + uy * k, pz, 1.6)) || w.buildingsNear(px, py).some(({ t, b }) => inRing(b.rings[0], px - t.ox, py - t.oy)) || [...w.edgesNear(px, py)].some(e => { const p = w.project(e, px, py); return p.over < 1 && p.d < e.hw + 3 && w.centreZ(e, p.i, p.t) - pz > 3; })) continue;
    sign = { x: px, y: py, z: pz, h: Math.atan2(uy, ux) + Math.PI / 2 }; break;
  }
  return { x, y, z, h, long, wide, brand: BRANDS.get(`${x},${y}`) ?? null, columns, pumps, sign };
}

/** The stations of the loaded tiles. */
export class Fuel {
  private known = new Map<number, Station>();
  constructor(private w: World) {}
  /** A tile came or went. */
  touch(ox: number, oy: number) { for (const i of this.known.keys()) { const c = CANOPIES[i]; if (c[0] > ox - 200 && c[0] < ox + 1200 && c[1] > oy - 200 && c[1] < oy + 1200) this.known.delete(i); } }
  near(x: number, y: number, r: number): Station[] {
    const out: Station[] = []; for (let i = 0; i < CANOPIES.length; i++) { const c = CANOPIES[i]; if (Math.abs(c[0] - x) > r || Math.abs(c[1] - y) > r || !this.w.tiles.has(`${Math.floor(c[0] / 1000)}_${Math.floor(c[1] / 1000)}`)) continue; let s = this.known.get(i); if (!s) this.known.set(i, s = station(this.w, c)); out.push(s); }
    return out;
  }
  /** Points that a car can hit: columns, the ends and the middle of the islands, the sign. */
  solid(x: number, y: number, r: number): [number, number, number][] {
    const out: [number, number, number][] = []; for (const s of this.near(x, y, 90)) {
      const add = (p: readonly [number, number]) => { if (Math.abs(p[0] - x) < r && Math.abs(p[1] - y) < r) out.push([p[0], p[1], s.z]); }, sx = -Math.sin(s.h), sy = Math.cos(s.h);
      s.columns.forEach(add); for (const p of s.pumps) for (const k of [-2.2, -.7, .7, 2.2]) add([p[0] + sx * k, p[1] + sy * k]); if (s.sign) for (const k of [-1, 0, 1]) add([s.sign.x - Math.sin(s.sign.h) * k, s.sign.y + Math.cos(s.sign.h) * k]);
    }
    return out;
  }
}
