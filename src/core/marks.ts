import { whole, type Steps } from './slices';
import type { Building, Tile } from './types';

/** public/world/marks.json.gz of tools/solidModels.mjs: outlines of the landmark models in two layers, for cars and for the camera. */
export interface MarkFile { /** metres above the ground of the model */ layers: [number, number][]; /** per model, or per landmark where roads are cut out of it (src/core/cuts.ts), layer and ring: corners in 5 cm, x forward and z right, each as the way from the one before */ models: Record<string, number[][][]> }
export interface MarkRow { id: string; x: number; y: number; /** degrees */ rot: number; model?: string; base?: number }
/** One layer of a landmark in the shape of a house. */
export interface Mark { t: Tile; b: Building; /** a place on its ground */ x: number; y: number; /** height of the ground where the model has its own */ base?: number; /** thin things: x, y, radius */ posts: number[]; /** for cars, not only for the camera */ low: boolean }

const C = 50, NIL = { ox: 0, oy: 0, key: '' } as unknown as Tile, NONE: readonly Mark[] = [];
/** Finds the landmarks at a place. Their walls go into the list of solids. */
export class Marks {
  private grid = new Map<string, Mark[]>();
  constructor(rows: readonly MarkRow[], f: MarkFile) { whole(this.fill(rows, f)); }
  /** The same in small steps. */ static *build(rows: readonly MarkRow[], f: MarkFile): Steps<Marks> { const m = new Marks([], f); yield* m.fill(rows, f); return m; }
  private *fill(rows: readonly MarkRow[], f: MarkFile): Steps {
    let n = 0; for (const r of rows) { if (++n % 8 === 0) yield; const m = f.models[r.id] ?? f.models[r.model ?? r.id]; if (!m) continue; /* degrees, as src/render/sights.ts turns the model */ const a = r.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      m.forEach((rings, k) => {
        const b = { rings: [] as Float32Array[], minx: 1e9, miny: 1e9, maxx: -1e9, maxy: -1e9, mh: k ? f.layers[k][0] : 0, h: f.layers[k][1], kind: 0 }, posts: number[] = []; for (const q of rings) {
          const l = new Float32Array(q.length); let u = 0, v = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < q.length; i += 2) { u += q[i] / 20; v += q[i + 1] / 20; const x = l[i] = r.x + u * c + v * s, y = l[i + 1] = r.y + u * s - v * c; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
          b.minx = Math.min(b.minx, x0); b.maxx = Math.max(b.maxx, x1); b.miny = Math.min(b.miny, y0); b.maxy = Math.max(b.maxy, y1); if (Math.max(x1 - x0, y1 - y0) < .9) posts.push((x0 + x1) / 2, (y0 + y1) / 2, Math.max(.08, (x1 - x0 + y1 - y0) / 4 - .06)); else b.rings.push(l);
        } if (b.maxx < b.minx) return; const o: Mark = { t: NIL, b: b as unknown as Building, x: r.x, y: r.y, base: r.base, posts, low: !k }; for (let i = Math.floor((b.minx - 1) / C); i <= Math.floor((b.maxx + 1) / C); i++) for (let j = Math.floor((b.miny - 1) / C); j <= Math.floor((b.maxy + 1) / C); j++) { const n = `${i}_${j}`, a = this.grid.get(n); if (a) a.push(o); else this.grid.set(n, [o]); }
      }); }
  }
  at(x: number, y: number): readonly Mark[] { return this.grid.get(`${Math.floor(x / C)}_${Math.floor(y / C)}`) ?? NONE; }
}
