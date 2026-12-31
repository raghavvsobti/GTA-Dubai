import { fenced } from '../core/gardens';
import { EF, type Edge } from '../core/types';
import { inside } from '../core/vehicle';
import type { World } from '../core/world';
import type { BayKind } from './content';
import type { Bay } from './drive';

const SIZE: Record<BayKind, [w: number, l: number, turn: number]> = { straight: [2.8, 5.4, -90], angle: [2.8, 5.4, -50], reverse: [2.7, 5.3, 90], parallel: [2.5, 6.6, 0], tight: [2.45, 5.2, -90], mall: [2.6, 5.2, -90] };
export interface BaySite { bay: Bay; edge: Edge; s: number; neighbours: { x: number; y: number; h: number }[] }

/** Finds room for a practice bay on the right of a quiet real street. Returns null when nothing fits. */
export function findBay(w: World, x: number, y: number, kind: BayKind): BaySite | null {
  const [bw, bl, turn] = SIZE[kind]; let best: BaySite | null = null, bd = Infinity;
  for (const e of w.edges.values()) {
    if (e.cls < 5 || e.cls > 8 || e.flags & (EF.TUNNEL | EF.BRIDGE | EF.ROUNDABOUT | EF.PRIVATE | EF.UNPAVED | EF.COVERED) || e.len < 45 || !e.lf || e.o.some(v => Math.abs(v) > .3)) continue;
    const d0 = Math.hypot(e.x[0] - x, e.y[0] - y); if (d0 > 1200 || d0 > bd + 200) continue;
    for (let s = 28; s < e.len - 12; s += 7) {
      const p = w.at(e, 1, s, 0), d = Math.hypot(p.x - x, p.y - y); if (d >= bd) continue;
      const a = w.at(e, 1, s - 10, 0), b = w.at(e, 1, s + 10, 0); if (Math.abs(Math.sin(a.h - b.h)) > .05 || Math.abs(a.z - b.z) > .5) continue;
      const th = turn * Math.PI / 180, dep = Math.abs(Math.sin(th)) * bl / 2 + Math.abs(Math.cos(th)) * bw / 2, lat = e.hw + dep + .15, mk = (off: number) => { const q = w.at(e, 1, s + off, lat); return { x: q.x, y: q.y, h: q.h + th }; };
      const step = turn === 0 ? bl : bw / Math.max(.6, Math.abs(Math.sin(th))), all = [mk(0), mk(step), mk(-step)];
      if (all.every(q => free(w, q.x, q.y, q.h, bl / 2 + .3, bw / 2 + .1, e))) { bd = d; best = { bay: { ...all[0], w: bw, l: bl }, edge: e, s, neighbours: kind === 'straight' ? [all[1]] : all.slice(1) }; break; }
    }
  }
  return best;
}
function free(w: World, x: number, y: number, h: number, hl: number, hw: number, own: Edge) {
  const c = Math.cos(h), s = Math.sin(h), z = w.terrain(x, y); for (const f of [-1, 0, 1]) for (const g of [-1, 1]) {
    const px = x + c * f * hl - s * g * hw, py = y + s * f * hl + c * g * hw; if (Math.abs(w.terrain(px, py) - z) > .35) return false;
    for (const e of w.edgesNear(px, py)) { if (e === own) continue; const p = w.project(e, px, py); if (Math.abs(p.lat) < e.hw + .3 && p.over < 1) return false; }
    if (fenced(w.tiles, px, py, .3)) return false; for (const { t, b } of w.buildingsNear(px, py)) if (inside(b.rings[0], px - t.ox, py - t.oy)) return false;
    for (const t of w.tiles.values()) for (const l of [t.lamps, t.palms]) for (const q of l) if (Math.abs(q.x + t.ox - px) < 1.2 && Math.abs(q.y + t.oy - py) < 1.2) return false;
  } return true;
}
