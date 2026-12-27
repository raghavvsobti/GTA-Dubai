import { EF, type Edge, type Tile } from '../core/types';

/** Bare plots between the houses, as the city has them: fences round mapped building sites, cars and tyre tracks on open sand, dry shrubs.
 *  The outline of a building site comes from the map. Everything else is an estimate from the look of real plots: plausible for the place, not surveyed. */
export interface Plots { /** x, y, z, heading, colour * 3 + place in the print per panel; x and y from the tile corner */ fence: Float32Array; /** x, y, z, heading, pitch, strength per piece */ tracks: Float32Array; /** cells of 4 m that the ground picture paints as sand, from the south west */ sand?: Uint8Array }
declare module '../core/parked' { interface Street { plots?: Plots } }
export const FENCE = 5, TRACK = 6, /** metres */ PANEL = 4.8, /** metres */ PIECE = 5;
const MAX_FENCE = 900, MAX_TRACK = 1100, MAX_LOT = 640;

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
    /* the mask knows a wall to half a metre, so a piece this close to one is left out. The rest of the plot stays as it is. */ if (i > 1) for (let k = 0; k < l.length; k += TRACK) if (![[.5, .5], [.5, -.5], [-.5, .5], [-.5, -.5]].some(o => y.house(l[k] + o[0], l[k + 1] + o[1]))) tracks.push(...l.slice(k, k + TRACK)); return i;
  };
  /** First bare point beside a road, behind the kerb and the pavement. */
  const edge = (e: Edge, side: Side, s: number) => { for (let d = .8; d < 9; d += .6) { const p = y.by(e, side, s, e.hw + d); if (Math.abs(p.o) > .3) return null; if (bare(p.x, p.y)) return { ...p, d }; } return null; };
  const quiet = (e: Edge) => !(e.flags & (EF.TUNNEL | EF.BRIDGE | EF.COVERED | EF.LINK | EF.ROUNDABOUT));

  /* Open sand between the houses on a grid of 4 m, in pieces that hang together. A strip under 12 m wide joins nothing. */
  const N = 250, S = 4, free = new Uint8Array(N * N), piece = new Int32Array(N * N), size: number[] = [0], sand = new Uint8Array(N * N); let painted = false; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (y.kind(i * S + 2, j * S + 2) !== SITE && bare(i * S + 2, j * S + 2)) free[j * N + i] = 1;
  const core = (k: number) => { const i = k % N, j = (k - i) / N; if (i < 1 || j < 1 || i > N - 2 || j > N - 2) return false; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!free[k + b * N + a]) return false; return true; };
  for (let k = 0; k < N * N; k++) if (!piece[k] && free[k] && core(k)) { const id = size.length, l = [k]; piece[k] = id; for (let n = 0; n < l.length; n++) for (const d of [1, -1, N, -N]) { const q = l[n] + d; if (!piece[q] && free[q] && core(q)) { piece[q] = id; l.push(q); } } size.push(l.length * S * S); for (const q of l) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!piece[q + b * N + a]) piece[q + b * N + a] = id; }
  const cell = (px: number, py: number) => px < 0 || py < 0 || px >= 1000 || py >= 1000 ? 0 : Math.floor(py / S) * N + Math.floor(px / S), dust = (px: number, py: number) => { const k = cell(px, py); if (free[k]) { sand[k] = 1; painted = true; } };
  /** A road lies behind the car, straight and with no house between. */
  const served = (px: number, py: number, c: number, q: number, far: number) => { for (let d = 3; d < far; d += 1.5) { const a = px - c * d, b = py - q * d; if (y.house(a, b)) return false; if (y.road(a, b)) return true; } return false; };
  const near = (px: number, py: number, h: number) => { for (let i = 0; i < 8; i++) if (served(px, py, Math.cos(h + i * Math.PI / 4), Math.sin(h + i * Math.PI / 4), 25)) return true; return false; };
  const used = new Set<number>();

  // Cars on the sand. A plot between the houses fills row by row, two rows to an aisle, fuller near the entrance; on wide open land two rows face one aisle at the road. Only near houses, where people look for a place.
  for (const e of t.edges) if (e.cls >= 5 && e.cls <= 8 && e.len > 40 && quiet(e) && !(e.flags & EF.PRIVATE)) for (const side of [1, -1] as const) for (let s = 14 + rnd() * 20; s < e.len - 14; s += 34 + rnd() * 20) {
    const u = rnd(); if (lots >= MAX_LOT) continue; const p = edge(e, side, s); if (!p) continue; const h = p.h - Math.PI / 2, c = Math.cos(h), q = Math.sin(h), id = piece[cell(p.x + c * 9, p.y + q * 9)], plot = id > 0 && size[id] < 16000; if (plot ? used.has(id) : u > .5) continue; const w = y.place(p.x, p.y), /* between houses people walk: cars stay within 24 m of the kerb */ dense = w === 'blocks' || w === 'old'; if (w === 'open' || w === 'villas' && u > .1) continue;
    if (plot && size[id] > 500) {
      used.add(id); const full = u > .85 ? .25 : .62 + rnd() * .33, cross = 13 + rnd() * 5; let got = 0; for (let k = 0; k < N * N; k++) if (piece[k] === id) { sand[k] = 1; painted = true; }
      for (let k = 0; k < 13; k++) { const lane = (k + 1 >> 1) * (k & 1 ? 1 : -1) * 16.4; let n = 0; for (const r of [1, -1]) for (let i = 0; i < 15 && lots < MAX_LOT && got < 150; i++) {
        const v = 2.3 + i * 2.65 + (rnd() - .5) * .25, a = lane + r * (5.6 + (rnd() - .5) * .6); if (Math.abs(v - cross) < 3.4 || rnd() > full * (1.1 - Math.hypot(v, a) * .006)) continue; const x = p.x + c * v - q * a, z = p.y + q * v + c * a; if (piece[cell(x, z)] !== id || !near(x, z, h) && (size[id] < 2500 || dense || !served(x, z, c, q, 43))) continue;
        if (y.park(x, z, h + (rnd() < .75 ? r : -r) * Math.PI / 2 + (rnd() - .5) * .12)) { lots++; got++; n++; } }
        if (n > 1) for (const o of [-1, .8]) for (const v of [.3, cross + 1]) run(p.x + c * v - q * (lane + o), p.y + q * v + c * (lane + o), h + (rnd() - .5) * .04, v < 1 ? 3 : 6, 0, .95, .03); }
      if (got) for (const r of [1, -1]) for (const o of [0, 1.6]) run(p.x + c * (cross + o - .8), p.y + q * (cross + o - .8), h + r * Math.PI / 2, 12, 0, .8, .03); continue;
    }
    const deep = dense ? Math.floor((24.4 - p.d) / 2.7) : 12; let n = 0; for (; n < deep; n++) { const v = 1 + n * 2.7; let ok = true; for (let a = -9; a <= 9 && ok; a += 2.25) ok = bare(p.x + c * (v + 1.3) - q * a, p.y + q * (v + 1.3) + c * a); if (!ok) break; } if (n < 4) continue;
    const fill = .45 + rnd() * .4; let got = 0; for (const r of [1, -1]) for (let i = 0; i < n && lots < MAX_LOT; i++) { if (rnd() > fill) continue; const v = 2.3 + i * 2.7 + (rnd() - .5) * .2, a = r * (6.2 + (rnd() - .5) * .7), x = p.x + c * v - q * a, z = p.y + q * v + c * a; if (y.park(x, z, h + r * Math.PI / 2 + (rnd() - .5) * .14)) { lots++; got++; if (rnd() < .5) run(p.x + c * v - q * r * .6, p.y + q * v + c * r * .6, h + r * 1.2, 1, r * .25, .6); } }
    if (got) { for (let v = 0; v < n * 2.7 + 4; v += 2) for (let a = -11; a <= 11; a += 2) dust(p.x + c * v - q * a, p.y + q * v + c * a); for (const o of [-1.1, .9]) run(p.x + c * .3 - q * o, p.y + q * .3 + c * o, h + (rnd() - .5) * .04, Math.ceil(n * 2.7 / PIECE), 0, .9, .03); }
  }
  // Short cuts across the plot.
  for (const e of t.edges) if (e.cls >= 4 && e.len > 30 && quiet(e)) for (const side of [1, -1] as const) for (let s = 8 + rnd() * 50; s < e.len - 8; s += 50 + rnd() * 60) { if (rnd() > .55) continue; const p = edge(e, side, s); if (!p) continue; const turn = (rnd() - .5) * 1.5, h = p.h - Math.PI / 2 + turn; run(p.x, p.y, h, 6 + Math.floor(rnd() * 20), -turn * .05, .55 + rnd() * .4); }

  // Mapped building sites: a closed fence along the outline with one gate at the road. A site full of finished houses gets none.
  for (const g of t.ground) if (g.k === SITE) {
    const r = g.rings[0]; let area = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { area += r[k] * r[i + 1] - r[i] * r[k + 1]; x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); } if (Math.abs(area) < 1600) continue;
    let all = 0, built = 0; for (let a = x0 + 3; a < x1; a += 8) for (let b = y0 + 3; b < y1; b += 8) if (y.kind(a, b) === SITE) { all++; if (y.house(a, b)) built++; } if (!all || built / all > .12) continue;
    const out = area > 0 ? 1 : -1, tint = Math.floor(rnd() * 4) * 3; let gate = 0; for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length, dx = r[j] - r[i], dy = r[j + 1] - r[i + 1], l = Math.hypot(dx, dy); if (l < 3 || (r[i] < .5 && r[j] < .5) || (r[i] > 999.5 && r[j] > 999.5) || (r[i + 1] < .5 && r[j + 1] < .5) || (r[i + 1] > 999.5 && r[j + 1] > 999.5)) continue;
      const ux = dx / l, uy = dy / l, nx = -uy * out, ny = ux * out, h = Math.atan2(uy, ux), n = Math.max(1, Math.round((l - 1.5) / PANEL));
      for (let k = 0; k < n && fence.length < MAX_FENCE * FENCE; k++) {
        const s = n === 1 ? l / 2 : .75 + (k + .5) * (l - 1.5) / n, x = r[i] + ux * s + nx * 1.4, z = r[i + 1] + uy * s + ny * 1.4; if ([-2.4, -1.2, 0, 1.2, 2.4].some(q => { const a = x + ux * q, b = z + uy * q; return a < 0 || b < 0 || a > 1000 || b > 1000 || y.bits(a, b) !== 0; })) continue;
        if (gate < 2 && [5, 9, 13].some(q => y.road(x - nx * q, z - ny * q))) { if (gate++ === 0) for (const o of [-1, 1.4]) run(x + ux * o, z + uy * o, Math.atan2(ny, nx), 14, (rnd() - .5) * .05, 1); continue; }
        fence.push(x, z, y.low(x, z), h + (out > 0 ? Math.PI : 0), tint + (out > 0 ? k : 2 * n - k) % 3); // the posts stand inside
      }
    }
  }
  return {
    /** After the trees, so that a shrub takes no room from them. A dry shrub stands where the satellite sees a trace of green. */
    shrubs() { for (let j = 0; j < 111; j++) for (let i = 0; i < 111; i++) { const x = (i + rnd()) * 9, z = (j + rnd()) * 9, u = rnd(), v = rnd(); if (u > .3) continue; const g = y.lush(x, z); if (g < .004 || g > .08 || !bare(x, z)) continue; y.shrub(x, z, v * 6.28, .3 + v * .45); } },
    /** Where the satellite sees green grows grass, no tyre leaves a mark there. */
    done: (): Plots => ({ fence: Float32Array.from(fence), tracks: Float32Array.from(tracks.filter((_, i) => { const o = i - i % TRACK; return y.lush(tracks[o], tracks[o + 1]) < .3; })), sand: painted ? sand : undefined }),
  };
}
