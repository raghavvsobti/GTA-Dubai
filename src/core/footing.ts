/** The ground for one person on foot: the height of what is drawn, and water. */
import { garageFloor } from './garage';
import { GROUND_DROP } from './ground';
import { packPavement, Slab } from './pavement';
import { halfAt, roadLift } from './tapers';
import { EF, type Edge, type Tile } from './types';
import { inside } from './vehicle';
import type { World } from './world';

export interface Foot { z: number; on: 'pave' | 'road' | 'ground' | 'yard'; /** the road under the feet, and where on it */ edge: Edge | null; s: number; lat: number; /** water that nobody walks into */ water: boolean }
const GRID = 40;
export const footing = (): Foot => ({ z: 0, on: 'ground', edge: null, s: 0, lat: 0, water: false });

const SHARED = new WeakMap<World, Footing>();
/** One set of ground data for the cars and the player's car of a world: it is built once per tile. */
export const footingOf = (w: World): Footing => { let f = SHARED.get(w); if (!f) SHARED.set(w, f = new Footing(w)); return f; };

export class Footing {
  private pave = new Map<Tile, Map<number, Slab[]>>(); private wet = new WeakMap<Tile, Float32Array>();
  constructor(readonly w: World) {}
  private tile(x: number, y: number) { return this.w.tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`); }
  private slabs(t: Tile, X: number, Y: number): Slab[] {
    let g = this.pave.get(t); if (!g) {
      for (const k of this.pave.keys()) if (this.w.tiles.get(k.key) !== k) this.pave.delete(k);
      this.pave.set(t, g = new Map()); const p = t.pave ?? packPavement(t.sidewalks); for (let q = 0; q < p.shape.length - 1; q++) { const r = new Slab(p, q), [a, b, c, d] = r.box; for (let i = Math.floor(a / GRID); i <= Math.floor(c / GRID); i++) for (let j = Math.floor(b / GRID); j <= Math.floor(d / GRID); j++) { const k = i * 1000 + j, l = g.get(k); if (l) l.push(r); else g.set(k, [r]); } }
    } return g.get(Math.floor(X / GRID) * 1000 + Math.floor(Y / GRID)) ?? [];
  }
  /** Is there water of the map here? */
  water(x: number, y: number): boolean {
    const t = this.tile(x, y); if (!t?.water.length) return false; const X = x - t.ox, Y = y - t.oy; let b = this.wet.get(t);
    if (!b) { b = new Float32Array(t.water.length * 4); t.water.forEach((w, i) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const r = w.rings[0] ?? []; for (let k = 0; k < r.length; k += 2) { x0 = Math.min(x0, r[k]); x1 = Math.max(x1, r[k]); y0 = Math.min(y0, r[k + 1]); y1 = Math.max(y1, r[k + 1]); } b!.set([x0, y0, x1, y1], i * 4); }); this.wet.set(t, b); }
    for (let i = 0; i < t.water.length; i++) { if (X < b[i * 4] || Y < b[i * 4 + 1] || X > b[i * 4 + 2] || Y > b[i * 4 + 3]) continue; const r = t.water[i].rings; if (!inside(r[0], X, Y)) continue; let land = false; for (let j = 1; j < r.length && !land; j++) land = inside(r[j], X, Y); if (!land) return true; } return false;
  }
  /** What a person at height z stands on here: the highest of the drawn layers that is no more than a step above the feet. */
  at(x: number, y: number, z: number, out: Foot = footing(), up = .5): Foot {
    out.edge = null; out.water = false; const own = this.w.overlay?.(x, y); if (typeof own === 'number') { out.z = own; out.on = 'yard'; return out; }
    const floor = garageFloor(this.w, x, y, z); /* a car park, every floor of it */ if (floor !== null) { out.z = floor; out.on = 'yard'; return out; }
    const w = this.w, T = w.terrain(x, y), t = this.tile(x, y); let best = -1e9, low = 1e9, lowOn: Foot['on'] = 'ground', open = true; out.on = 'ground';
    for (const e of w.edgesNear(x, y)) {
      const p = w.project(e, x, y); if (p.over > .3 || Math.abs(p.lat) > halfAt(e, p.s, p.lat) + .1) continue; const k = Math.min(1, Math.abs(p.o) / .5), h = (k >= 1 ? w.centreZ(e, p.i, p.t) : k > 0 ? w.centreZ(e, p.i, p.t) * k + (T + p.o) * (1 - k) : T) + roadLift(e);
      // A cutting: there is no ground over it.
      if (p.o < -.3 && !(e.flags & (EF.TUNNEL | EF.COVERED))) open = false;
      if (h < low) { low = h; lowOn = 'road'; } if (h > z + up) continue; if (h > best) { best = h; out.on = 'road'; } if (Math.abs(h - z) < .8 && (!out.edge || e.cls < out.edge.cls)) { out.edge = e; out.s = p.s; out.lat = p.lat; }
    }
    if (t) { const X = x - t.ox, Y = y - t.oy; for (const r of this.slabs(t, X, Y)) { const h = r.height(X, Y); if (h === null) continue; if (h < low) { low = h; lowOn = 'pave'; } if (h <= z + up && h >= best - .025) { best = Math.max(best, h); out.on = 'pave'; } } }
    const deep = w.bed?.(x, y) ?? null, g = deep ?? T - (t?.pave?.z.length ? GROUND_DROP : 0); if (open) { if (g < low) { low = g; lowOn = 'ground'; } if (g <= z + up && g > best) { best = g; out.on = 'ground'; } }
    if (best < -1e8) { best = low < 1e8 ? low : T; out.on = lowOn; } out.z = best; if (out.on !== 'road') out.edge = null; if (out.on === 'ground') out.water = this.water(x, y); return out;
  }
}
