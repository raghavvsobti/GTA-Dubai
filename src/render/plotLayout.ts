import { EF, type Edge, type Tile } from '../core/types';

/** Bare plots between the houses, as the city has them: fences round mapped building sites, cars and tyre tracks on open sand, dry shrubs.
 *  The outline of a building site comes from the map. Everything else is an estimate from the look of real plots: plausible for the place, not surveyed. */
export interface Plots { /** x, y, z, heading, colour per panel; x and y from the tile corner */ fence: Float32Array; /** x, y, z, heading, pitch, strength per piece */ tracks: Float32Array }
declare module '../core/parked' { interface Street { plots?: Plots } }
export const FENCE = 5, TRACK = 6, /** metres */ PANEL = 4.8, /** metres */ PIECE = 5;
const MAX_FENCE = 900, MAX_TRACK = 1100, MAX_LOT = 520;

type Side = 1 | -1; interface At { x: number; y: number; h: number; o: number }
/** What the street layout lends: it knows which ground is taken. */
export interface Yard {
  t: Tile; rnd: () => number; /** 0 when nothing covers the ground */ bits(x: number, y: number): number; /** a house stands here */ house(x: number, y: number): boolean; road(x: number, y: number): boolean; kind(x: number, y: number): number; lush(x: number, y: number): number; /** height of the bare ground */ low(x: number, y: number): number;
  place(x: number, y: number): string; by(e: Edge, side: Side, s: number, lat: number): At; /** parks a car when a whole one fits */ park(x: number, y: number, h: number): boolean; shrub(x: number, y: number, h: number, scale: number): boolean;
}
/** Land use without a surface of its own: unknown, sand, homes, industry, building site, scrub. */ const BARE = new Set([0, 2, 4, 5, 9, 12]), SITE = 9;


export function plots(y: Yard) {
  const { t, rnd } = y, fence: number[] = [], tracks: number[] = []; let lots = 0;
  const bare = (px: number, py: number) => px > 2 && py > 2 && px < 998 && py < 998 && !y.bits(px, py) && BARE.has(y.kind(px, py));
  const wide = (px: number, py: number, h: number, r: number) => { const c = Math.cos(h) * r, s = Math.sin(h) * r; return bare(px, py) && bare(px - s, py + c) && bare(px + s, py - c); };
  /** Two ruts in the sand, one piece after the other. Returns the length in pieces. */
  const run = (px: number, py: number, h: number, n: number, bend: number, force: number, sway = .05): number => {
    const l: number[] = []; let i = 0; for (; i < n && tracks.length + l.length < MAX_TRACK * TRACK; i++) {
      const qx = px + Math.cos(h) * PIECE, qy = py + Math.sin(h) * PIECE; if (!wide((px + qx) / 2, (py + qy) / 2, h, 1.5) || !wide(qx, qy, h, 1.5)) break;
      const a = y.low(px, py), b = y.low(qx, qy); l.push((px + qx) / 2, (py + qy) / 2, (a + b) / 2 + .03, h, Math.atan2(b - a, PIECE), force * (.75 + rnd() * .25)); px = qx; py = qy; h += bend + (rnd() - .5) * sway; bend *= .97;
    }
    if (i > 1) tracks.push(...l); return i;
  };
  /** First bare point beside a road, behind the kerb and the pavement. */
  const edge = (e: Edge, side: Side, s: number) => { for (let d = .8; d < 9; d += .6) { const p = y.by(e, side, s, e.hw + d); if (Math.abs(p.o) > .3) return null; if (bare(p.x, p.y)) return { ...p, d }; } return null; };
  const quiet = (e: Edge) => !(e.flags & (EF.TUNNEL | EF.BRIDGE | EF.COVERED | EF.LINK | EF.ROUNDABOUT));

  // Cars on the sand: two rows face an aisle that leaves the road at a right angle. Only near houses, where people look for a place.
  for (const e of t.edges) if (e.cls >= 5 && e.cls <= 8 && e.len > 40 && quiet(e) && !(e.flags & EF.PRIVATE)) for (const side of [1, -1] as const) for (let s = 14 + rnd() * 20; s < e.len - 14; s += 34 + rnd() * 20) {
    const u = rnd(); if (lots >= MAX_LOT || u > .5) continue; const p = edge(e, side, s); if (!p) continue; const w = y.place(p.x, p.y); if (w === 'open' || w === 'villas' && u > .1) continue;
    const h = p.h - Math.PI / 2, c = Math.cos(h), q = Math.sin(h); let n = 0; for (; n < 12; n++) { const v = 1 + n * 2.7; let ok = true; for (let a = -9; a <= 9 && ok; a += 2.25) ok = bare(p.x + c * (v + 1.3) - q * a, p.y + q * (v + 1.3) + c * a); if (!ok) break; } if (n < 4) continue;
    const fill = .45 + rnd() * .4; let got = 0; for (const r of [1, -1]) for (let i = 0; i < n && lots < MAX_LOT; i++) { if (rnd() > fill) continue; const v = 2.3 + i * 2.7 + (rnd() - .5) * .2, a = r * (6.2 + (rnd() - .5) * .7), x = p.x + c * v - q * a, z = p.y + q * v + c * a; if (y.park(x, z, h + r * Math.PI / 2 + (rnd() - .5) * .14)) { lots++; got++; if (rnd() < .5) run(p.x + c * v - q * r * .6, p.y + q * v + c * r * .6, h + r * 1.2, 1, r * .25, .6); } }
    if (got) for (const o of [-1.1, .9]) run(p.x + c * .3 - q * o, p.y + q * .3 + c * o, h + (rnd() - .5) * .04, Math.ceil(n * 2.7 / PIECE), 0, .9, .03);
  }
  // Short cuts across the plot.
  for (const e of t.edges) if (e.cls >= 4 && e.len > 30 && quiet(e)) for (const side of [1, -1] as const) for (let s = 8 + rnd() * 50; s < e.len - 8; s += 50 + rnd() * 60) { if (rnd() > .55) continue; const p = edge(e, side, s); if (!p) continue; const turn = (rnd() - .5) * 1.5, h = p.h - Math.PI / 2 + turn; run(p.x, p.y, h, 6 + Math.floor(rnd() * 20), -turn * .05, .55 + rnd() * .4); }

  // Mapped building sites: a closed fence along the outline with one gate at the road. A site full of finished houses gets none.
  for (const g of t.ground) if (g.k === SITE) {
    const r = g.rings[0]; let area = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { area += r[k] * r[i + 1] - r[i] * r[k + 1]; x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); } if (Math.abs(area) < 1600) continue;
    let all = 0, built = 0; for (let a = x0 + 3; a < x1; a += 8) for (let b = y0 + 3; b < y1; b += 8) if (y.kind(a, b) === SITE) { all++; if (y.house(a, b)) built++; } if (!all || built / all > .12) continue;
    const out = area > 0 ? 1 : -1, tint = rnd(); let gate = 0; for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length, dx = r[j] - r[i], dy = r[j + 1] - r[i + 1], l = Math.hypot(dx, dy); if (l < 3 || (r[i] < .5 && r[j] < .5) || (r[i] > 999.5 && r[j] > 999.5) || (r[i + 1] < .5 && r[j + 1] < .5) || (r[i + 1] > 999.5 && r[j + 1] > 999.5)) continue;
      const ux = dx / l, uy = dy / l, nx = -uy * out, ny = ux * out, h = Math.atan2(uy, ux), n = Math.max(1, Math.round((l - 1.5) / PANEL));
      for (let k = 0; k < n && fence.length < MAX_FENCE * FENCE; k++) {
        const s = n === 1 ? l / 2 : .75 + (k + .5) * (l - 1.5) / n, x = r[i] + ux * s + nx * 1.4, z = r[i + 1] + uy * s + ny * 1.4; if ([-2.4, -1.2, 0, 1.2, 2.4].some(q => { const a = x + ux * q, b = z + uy * q; return a < 0 || b < 0 || a > 1000 || b > 1000 || y.bits(a, b) !== 0; })) continue;
        if (gate < 2 && [5, 9, 13].some(q => y.road(x - nx * q, z - ny * q))) { if (gate++ === 0) for (const o of [-1, 1.4]) run(x + ux * o, z + uy * o, Math.atan2(ny, nx), 14, (rnd() - .5) * .05, 1); continue; }
        fence.push(x, z, y.low(x, z), h, tint);
      }
    }
  }
  return {
    /** After the trees, so that a shrub takes no room from them. A dry shrub stands where the satellite sees a trace of green. */
    shrubs() { for (let j = 0; j < 111; j++) for (let i = 0; i < 111; i++) { const x = (i + rnd()) * 9, z = (j + rnd()) * 9, u = rnd(), v = rnd(); if (u > .3) continue; const g = y.lush(x, z); if (g < .004 || g > .08 || !bare(x, z)) continue; y.shrub(x, z, v * 6.28, .3 + v * .45); } },
    done: (): Plots => ({ fence: Float32Array.from(fence), tracks: Float32Array.from(tracks) }),
  };
}
