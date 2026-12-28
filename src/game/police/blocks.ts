/** Road blocks from level 4: police cars across the road and one gap that is as wide as a lane. */
import { EF, type Dir, type Edge } from '../../core/types';
import type { Agent } from '../../core/traffic';
import type { Spot, World } from '../../core/world';
import { laneCentre } from '../../core/world';
import { clear } from './eyes';
import { Ground, spot, Way } from './roads';
import { GAP_W, type RoadBlock } from './types';

export interface Block extends RoadBlock { e: Edge; dir: Dir; s: number; z: number; /** you are past it */ passed: boolean; broken: boolean; t: number; /** ids of its cars */ cars: number[]; /** where you were along the road */ was: number }
const Q = spot(), WAY = new Way(), LONG = 4.95, NEAR: Agent[] = [];
export interface CarAt { x: number; y: number; z: number; h: number }

/** A place for a block on the road ahead of you: out of sight, on a road that is wide enough for a gap. null: not here. */
export function plan(w: World, g: Ground, x: number, y: number, z: number, h: number, v: number, near: (x: number, y: number, o: Agent[]) => Agent[], rnd: number): Block | null {
  if (!g.edge || g.out > 0 || Math.cos(g.h - h) < .5) return null; WAY.set(g.edge, g.dir, g.s); while (WAY.left < 420 && WAY.straight(w)); const end = WAY.left - 6;
  for (let d = Math.max(130, v * 5); d < Math.min(400, end); d += 14) {
    WAY.mid(w, d, Q); const e = WAY.e[WAY.i]!, dir = WAY.d[WAY.i]; if (e.cls > 7 || e.flags & (EF.TUNNEL | EF.COVERED | EF.ROUNDABOUT | EF.UNPAVED | EF.PRIVATE | EF.LINK) || e.len < 24) continue; const W = (e.lf + e.lb) * e.lw; if (W < 6.8 || W > 19) continue;
    let s = WAY.s + d; for (let i = 0; i < WAY.i; i++) s -= WAY.e[i]!.len; if (s < 9 || s > e.len - 9) continue; const D = Math.hypot(Q.x - x, Q.y - y); if (D < 120 || D < 250 && clear(w, x, y, z + 1.2, Q.x, Q.y, Q.z + 1.2)) continue;
    const l = near(Q.x, Q.y, NEAR); let free = true; for (const a of l) if (Math.hypot(a.x - Q.x, a.y - Q.y) < 13) free = false; if (!free) continue; const n = dir === 1 ? e.lf : e.lb; if (!n) continue;
    // The gap lies in one of your lanes, at a side of the block, so one or two cars close the rest.
    const k = rnd < .5 ? 0 : n - 1, lat = laneCentre(e, dir, k); return { x: Q.x, y: Q.y, z: Q.z, h: Q.h, w: W, gap: -lat, e, dir, s, passed: false, broken: false, t: 0, cars: [], was: -1 };
  }
  return null;
}
/** Where the cars of a block stand. The rest of the width is closed by cones and barriers, which the picture adds. */
export function carsOf(b: Block, w: World, most = 2): CarAt[] {
  const out: CarAt[] = [], l0 = -b.w / 2, l1 = b.w / 2, a = -b.gap - GAP_W / 2, c = -b.gap + GAP_W / 2, sides: [number, number][] = [[l0, a], [c, l1]]; sides.sort((p, q) => q[1] - q[0] - (p[1] - p[0]));
  for (const [p, q] of sides) { const room = q - p; if (room < 1.6) continue; let n = Math.max(1, Math.round(room / (LONG + 1))); for (let i = 0; i < n && out.length < most; i++) { /* a short side: the car stands a little beyond the edge of the road, never in the gap */ const len = Math.max(LONG, room / n), m = q === l1 ? p + LONG / 2 + .15 + i * len : q - LONG / 2 - .15 - i * len, o = w.at(b.e, b.dir, b.s + (i % 2 ? 1.2 : 0), m); out.push({ x: o.x, y: o.y, z: o.z, h: o.h + Math.PI / 2 + (i % 2 ? .12 : -.1) }); } }
  return out;
}
/** Has the car passed the line, and where? 'gap', 'broken' or null. */
export function passes(b: Block, x: number, y: number): 'gap' | 'broken' | null {
  const c = Math.cos(b.h), s = Math.sin(b.h), dx = x - b.x, dy = y - b.y, f = dx * c + dy * s, l = dy * c - dx * s, was = b.was; b.was = f; if (b.passed || was > 0 || was === -1 && f > 0 || f <= 0 || Math.abs(l) > b.w / 2 + 6) return null; b.passed = true; return Math.abs(l - b.gap) < GAP_W / 2 - .3 || Math.abs(l) > b.w / 2 ? 'gap' : 'broken';
}
