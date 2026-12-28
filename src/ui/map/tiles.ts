import { isFinger } from '../../game/device';
import type { RoadGraph } from '../../core/graph';
import { Cls, EF } from '../../core/types';

/** Camera: centre in world metres, k = CSS pixels per metre, rot = canvas rotation in radians. */
export interface Cam { x: number; y: number; k: number; rot: number }

/** The map is Dubai from the air at night: sodium light on the main roads, the rest fades out. */
export const MAP = { ground: '#1c1e23', casing: '#0d0e11', route: '#ffc629', alt: '#f8f5ed', label: '#f8f5ed', halo: '#1c1e23' };
const STYLE: Record<number, { colour: string; min: number; metres: number; from: number }> = {
  [Cls.MOTORWAY]: { colour: '#f0ece2', min: 1.5, metres: 16, from: 0 }, [Cls.TRUNK]: { colour: '#dedbd2', min: 1.2, metres: 14, from: 0 }, [Cls.PRIMARY]: { colour: '#cbc8c1', min: 1, metres: 12, from: 0 },
  [Cls.SECONDARY]: { colour: '#b9b8b6', min: .9, metres: 10, from: .022 }, [Cls.TERTIARY]: { colour: '#a4a5a9', min: .8, metres: 9, from: .045 },
  [Cls.RESIDENTIAL]: { colour: '#888a91', min: .7, metres: 7, from: .1 }, [Cls.LIVING]: { colour: '#888a91', min: .7, metres: 6, from: .1 }, [Cls.UNCLASSIFIED]: { colour: '#8b8d94', min: .7, metres: 7, from: .08 },
  [Cls.SERVICE]: { colour: '#65676f', min: .6, metres: 4.5, from: .28 }, [Cls.TRACK]: { colour: '#5a554b', min: .5, metres: 4, from: .2 },
};
const ORDER = [Cls.TRACK, Cls.SERVICE, Cls.LIVING, Cls.RESIDENTIAL, Cls.UNCLASSIFIED, Cls.TERTIARY, Cls.SECONDARY, Cls.PRIMARY, Cls.TRUNK, Cls.MOTORWAY];

/** Edges are indexed in three class groups so a view of the whole emirate never touches side streets. */
const GROUPS = [{ max: Cls.PRIMARY, cell: 4096 }, { max: Cls.TERTIARY, cell: 2048 }, { max: Cls.TRACK, cell: 1024 }];
const groupOf = (c: number) => c <= Cls.PRIMARY ? 0 : c <= Cls.TERTIARY ? 1 : 2;
const PX = 512, MIN_Z = -7, MAX_Z = 2;
const key = (i: number, j: number) => (i + 4096) * 8192 + j + 4096;

/** Cached raster tiles of the road graph. Drawing never blocks a frame for longer than its budget. */
export class RoadTiles {
  private static shared = new WeakMap<RoadGraph, RoadTiles>();
  static of(g: RoadGraph) { let t = this.shared.get(g); if (!t) this.shared.set(g, t = new RoadTiles(g)); return t; }

  readonly bounds: { x0: number; y0: number; x1: number; y1: number };
  private grids = GROUPS.map(() => new Map<number, number[]>()); private group = 0; private cursor = 0;
  private cache = new Map<string, HTMLCanvasElement>();
  private limit = isFinger() ? 90 : 180;

  constructor(readonly g: RoadGraph) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < g.n; i++) { const x = g.nx[i], y = g.ny[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    this.bounds = { x0: x0 / 10, y0: y0 / 10, x1: x1 / 10, y1: y1 / 10 };
  }

  /** Builds the index before the first drive, in short slices beside the frames. Without it the small map stays empty for the first seconds. */
  warm() { if (this.warming || this.group >= GROUPS.length) return; this.warming = true; const go = () => { this.index(performance.now() + 8); if (this.group < GROUPS.length) setTimeout(go, 16); }; setTimeout(go, 400); } private warming = false;

  /** Builds the index in slices, main roads first. */
  private index(until: number) {
    const { g } = this;
    while (this.group < GROUPS.length) {
      const { cell } = GROUPS[this.group], grid = this.grids[this.group];
      for (; this.cursor < g.m; this.cursor++) {
        const e = this.cursor;
        if (!(e & 511) && performance.now() > until) return;
        if (groupOf(g.cls[e]) !== this.group) continue;
        let x = g.nx[g.a[e]] / 10, y = g.ny[g.a[e]] / 10, last = -1;
        for (let v = g.go[e]; v < g.go[e + 1]; v++) {
          const px = x, py = y; x += g.gd[v * 2] / 10; y += g.gd[v * 2 + 1] / 10;
          const i1 = Math.floor(Math.max(x, px) / cell), j1 = Math.floor(Math.max(y, py) / cell);
          for (let i = Math.floor(Math.min(x, px) / cell); i <= i1; i++) for (let j = Math.floor(Math.min(y, py) / cell); j <= j1; j++) {
            const c = key(i, j); if (c === last) continue; last = c;
            const list = grid.get(c); if (!list) grid.set(c, [e]); else if (list[list.length - 1] !== e) list.push(e);
          }
        }
      }
      this.group++; this.cursor = 0;
    }
  }

  /** Calls f for each edge near a world rectangle, up to class maxCls. An edge may repeat. */
  query(x0: number, y0: number, x1: number, y1: number, maxCls: number, f: (e: number) => void) {
    for (let n = 0; n <= groupOf(maxCls) && n < this.group; n++) {
      const { cell } = GROUPS[n];
      for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++) for (let j = Math.floor(y0 / cell); j <= Math.floor(y1 / cell); j++)
        for (const e of this.grids[n].get(key(i, j)) ?? []) if (this.g.cls[e] <= maxCls) f(e);
    }
  }

  private render(z: number, i: number, j: number): HTMLCanvasElement {
    const { g } = this, k = 2 ** z, size = PX / k, ox = i * size, oy = (j + 1) * size, c = document.createElement('canvas'); c.width = c.height = PX;
    const ctx = c.getContext('2d')!; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const byClass: number[][] = ORDER.map(() => []), visible = ORDER.filter(cl => k >= STYLE[cl].from), maxCls = Math.max(...visible), pad = 20 + 2 / k;
    this.query(ox - pad, oy - size - pad, ox + size + pad, oy + pad, maxCls, e => { if (k >= STYLE[g.cls[e]].from && !(g.flags[e] & EF.CLOSED)) byClass[ORDER.indexOf(g.cls[e])].push(e); });
    const stroke = (edges: number[], width: number, colour: string) => {
      ctx.beginPath();
      for (const e of edges) {
        let x = g.nx[g.a[e]], y = g.ny[g.a[e]]; ctx.moveTo((x / 10 - ox) * k, (oy - y / 10) * k);
        for (let v = g.go[e]; v < g.go[e + 1]; v++) { x += g.gd[v * 2]; y += g.gd[v * 2 + 1]; ctx.lineTo((x / 10 - ox) * k, (oy - y / 10) * k); }
      }
      ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.stroke();
    };
    ORDER.forEach((cl, n) => {
      if (!byClass[n].length) return; const s = STYLE[cl], w = Math.max(s.min * (k > .06 ? 1.6 : 1), s.metres * k);
      if (cl <= Cls.TERTIARY && w > 2.5) stroke(byClass[n], w + 2.5, MAP.casing);
      stroke(byClass[n], w, s.colour);
    });
    return c;
  }

  private get(z: number, i: number, j: number) {
    const id = `${z}/${i}/${j}`, c = this.cache.get(id); if (c) { this.cache.delete(id); this.cache.set(id, c); } return c;
  }

  /** Draws the view. Returns false while tiles are still missing, so the caller asks for another frame. */
  draw(ctx: CanvasRenderingContext2D, cam: Cam, w: number, h: number, dpr: number, budget = 7): boolean {
    const until = performance.now() + budget;
    this.index(Math.max(until, performance.now() + 8));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = MAP.ground; ctx.fillRect(0, 0, w * dpr, h * dpr);
    const s = cam.k * dpr, z = Math.max(MIN_Z, Math.min(MAX_Z, Math.round(Math.log2(s)))), size = PX / 2 ** z;
    const r = cam.rot ? Math.hypot(w, h) / 2 / cam.k : 0, hw = r || w / 2 / cam.k, hh = r || h / 2 / cam.k;
    const need = groupOf(Math.max(...ORDER.filter(cl => 2 ** z >= STYLE[cl].from))), ready = this.group > need;
    ctx.translate(w * dpr / 2, h * dpr / 2); ctx.rotate(cam.rot); ctx.scale(s, s);
    let complete = ready;
    const b = this.bounds, i0 = Math.floor(Math.max(cam.x - hw, b.x0 - size) / size), i1 = Math.floor(Math.min(cam.x + hw, b.x1) / size), j0 = Math.floor(Math.max(cam.y - hh, b.y0 - size) / size), j1 = Math.floor(Math.min(cam.y + hh, b.y1) / size);
    const missing: [number, number, number][] = [];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const c = this.get(z, i, j); if (c) { this.blit(ctx, c, 0, 0, PX, i * size - cam.x, cam.y - (j + 1) * size, size); continue; }
      missing.push([Math.hypot((i + .5) * size - cam.x, (j + .5) * size - cam.y), i, j]); this.fallback(ctx, cam, z, i, j, size);
    }
    if (ready) for (const [, i, j] of missing.sort((p, q) => p[0] - q[0])) {
      if (performance.now() > until) { complete = false; break; }
      const c = this.render(z, i, j); this.cache.set(`${z}/${i}/${j}`, c); this.blit(ctx, c, 0, 0, PX, i * size - cam.x, cam.y - (j + 1) * size, size);
    }
    while (this.cache.size > this.limit) this.cache.delete(this.cache.keys().next().value!);
    return complete;
  }

  private blit(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, sx: number, sy: number, sw: number, x: number, y: number, size: number) {
    ctx.drawImage(c, sx, sy, sw, sw, x, y, size * 1.0015, size * 1.0015);
  }
  /** Shows a coarser cached tile until the sharp one is ready. */
  private fallback(ctx: CanvasRenderingContext2D, cam: Cam, z: number, i: number, j: number, size: number) {
    for (let d = 1; d <= 5; d++) {
      const f = 2 ** d, pi = Math.floor(i / f), pj = Math.floor(j / f), c = this.get(z - d, pi, pj); if (!c) continue;
      const sw = PX / f; this.blit(ctx, c, (i - pi * f) * sw, PX - (j - pj * f + 1) * sw, sw, i * size - cam.x, cam.y - (j + 1) * size, size); return;
    }
  }
}
