import SEA from '../../data/sea.json';
import { GROUND, inside } from './ground';
import { halfAt } from './tapers';
import { Cls, EF, type Tile } from './types';
import { terrainAt } from './world';

/** Where water meets land: a built quay, a natural bank without surf, or a beach of the open sea. The value goes into the shore picture of water.ts, so BANK has to lie between the two others. */
export const Shore = { QUAY: 0, BANK: .45, BEACH: 1 } as const;
/** Banks that nobody built, x, y, metres each way: the mud flats of Ras Al Khor, and the fronds of the two palms, whose gardens end in calm sand. */
const NATURAL: readonly [number, number, number, number][] = [[3700, -5700, 1700, 1500], [-16300, -14600, 2600, 2600], [-31400, -26600, 3600, 3600]];
let rows: Uint8Array | null = null; const W = Math.max(...SEA.rows.map(r => r.reduce((a, b) => a + b, 0)));
/** Within 190 m of the open sea, see pipeline/20_sea.mjs. Canals, lakes, the Creek, Dubai Marina and small harbours are not the sea. */
export function openSea(x: number, y: number): boolean {
  if (!rows) { rows = new Uint8Array(W * SEA.rows.length); SEA.rows.forEach((r, j) => { let i = 0; r.forEach((n, k) => { if (k % 2) rows!.fill(1, j * W + i, j * W + i + n); i += n; }); }); }
  const i = Math.floor((x - SEA.x) / SEA.cell), j = Math.floor((SEA.y - y) / SEA.cell); return i >= 0 && i < W && j >= 0 && j < SEA.rows.length && rows[j * W + i] === 1;
}

/** Fills the cells of a tile that lie inside the rings, first row in the north. */
export function inTile(r: Float32Array[], n: number, out: Uint8Array, v = 1) {
  const k = 1000 / n; let lo = 1e9, hi = -1e9; const a = r[0]; for (let i = 1; i < a.length; i += 2) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
  for (let j = Math.max(0, Math.floor((1000 - hi) / k)); j < Math.min(n, Math.ceil((1000 - lo) / k)); j++) { const y = 1000 - (j + .5) * k, X: number[] = []; for (const q of r) for (let i = 0, l = q.length - 2; i < q.length; l = i, i += 2) if (q[i + 1] > y !== q[l + 1] > y) X.push(q[i] + (y - q[i + 1]) / (q[l + 1] - q[i + 1]) * (q[l] - q[i])); X.sort((x, z) => x - z); for (let i = 0; i + 1 < X.length; i += 2) out.fill(v, j * n + Math.max(0, Math.ceil(X[i] / k - .5)), j * n + Math.min(n, Math.ceil(X[i + 1] / k - .5))); }
}
const edge = (a: number, b: number) => a < .2 && b < .2 || a > 999.8 && b > 999.8;
/** Paved, homes, industry, airport, building site, rock, parking: a shore in front of these is built. */
const HARD = new Set<number>([GROUND.paved, GROUND.residential, GROUND.industrial, GROUND.airport, GROUND.construction, GROUND.rock, GROUND.parking]);

/** One piece of shore line in metres of the tile. nx, ny points to the land. */
export interface Line { x0: number; y0: number; x1: number; y1: number; nx: number; ny: number; kind: number; /** water polygon, ring and start of the piece in it */ w: number; r: number; i: number }
export interface Lines { wet: Uint8Array; lines: Line[] }
/** Shore lines of one tile. Lines with water on both sides are seams of the map data. A beach is a shore of the open sea with 320 m of water in front and nothing built behind it: the sand itself is seldom drawn in the map. */
export function shoreLines(t: Pick<Tile, 'ox' | 'oy' | 'water' | 'ground'>, n: number): Lines {
  const wet = new Uint8Array(n * n), hard = new Uint8Array(n * n), lines: Line[] = [], at = (m: Uint8Array, x: number, y: number) => { const i = Math.floor(x * n / 1000), j = Math.floor((1000 - y) * n / 1000); return i < 0 || j < 0 || i >= n || j >= n ? -1 : m[j * n + i]; };
  if (!t.water.length) return { wet, lines }; for (const w of t.water) inTile(w.rings, n, wet); for (const g of t.ground) if (HARD.has(g.k)) inTile(g.rings, n, hard, g.k === GROUND.residential ? 2 : 1); /* the homes of a district are drawn over its beach as well */ for (const g of t.ground) if (g.k === GROUND.sand) inTile(g.rings, n, hard, 0);
  t.water.forEach((w, wi) => w.rings.forEach((r, ri) => { for (let i = 0; i < r.length; i += 2) {
    const c = (i + 2) % r.length, x0 = r[i], y0 = r[i + 1], x1 = r[c], y1 = r[c + 1]; if (edge(x0, x1) || edge(y0, y1)) continue; const l = Math.hypot(x1 - x0, y1 - y0); if (l < .05) continue;
    const ux = (y1 - y0) / l, uy = -(x1 - x0) / l, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, p = at(wet, mx + ux * 3, my + uy * 3), q = at(wet, mx - ux * 3, my - uy * 3); if (p === 1 && q === 1) continue; const k = p === 1 ? -1 : 1, nx = ux * k, ny = uy * k, X = t.ox + mx, Y = t.oy + my;
    const wild = NATURAL.findIndex(b => Math.abs(X - b[0]) < b[2] && Math.abs(Y - b[1]) < b[3]), built = [4, 11, 20].some(e => { const v = at(hard, mx + nx * e, my + ny * e); return v === 1 || v === 2 && wild < 0; }); let kind: number = Shore.QUAY;
    if (!built && wild >= 0) kind = Shore.BANK;
    /* past the border of the tile only the picture of the open sea can tell */ if (!built && openSea(X, Y) && [40, 120, 220, 320].every(e => { const v = at(wet, mx - nx * e, my - ny * e); return v === 1 || v < 0 && openSea(X - nx * e, Y - ny * e); })) kind = Shore.BEACH;
    lines.push({ x0, y0, x1, y1, nx, ny, kind, w: wi, r: ri, i });
  } }));
  return { wet, lines };
}

/** Metres between the posts of the hand rail, and from the edge of the quay to it. */ export const RAIL = 2.4, RAIL_IN = .4;
/** A paved walk along a quay: points x, y in metres of the tile, each with the direction to the land and the width that is free there. */
export interface Walk { p: number[][] }
/** Land behind a quay where nobody walks: industry, airport, farm, building site, rock, golf. */ const NO_WALK = new Set<number>([GROUND.industrial, GROUND.airport, GROUND.farm, GROUND.construction, GROUND.rock, GROUND.golf]);
/** Walks along canals, lakes, the Creek and marinas. The map draws only a few of them, so the width is an estimate: 4.2 m where that is free, less beside a road or a house, none where less than 1.5 m is left. */
export function walks(t: Tile): Walk[] {
  const kept = done.get(t); if (kept) return kept; const out: Walk[] = []; done.set(t, out); if (!t.water.length) return out; const n = 500, { wet, lines } = shoreLines(t, n), kind = new Uint8Array(n * n), cell = (x: number, y: number) => Math.min(n - 1, Math.max(0, Math.floor((1000 - y) / 2))) * n + Math.min(n - 1, Math.max(0, Math.floor(x / 2)));
  for (const g of t.ground) if (NO_WALK.has(g.k)) inTile(g.rings, n, kind);
  const big = t.water.map(w => { let a = 0, rim = false; const r = w.rings[0]; for (let i = 0, l = r.length - 2; i < r.length; l = i, i += 2) { a += r[l] * r[i + 1] - r[i] * r[l + 1]; if (edge(r[i], r[l]) || edge(r[i + 1], r[l + 1])) rim = true; } return rim || Math.abs(a) / 2 > 6000; });
  /* houses and roads by squares of 25 m */ const S = 25, near = new Map<number, { b: Tile['buildings'][number][]; e: [Tile['edges'][number], number][] }>(), put = (x0: number, y0: number, x1: number, y1: number, f: (c: { b: Tile['buildings'][number][]; e: [Tile['edges'][number], number][] }) => void) => { for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) for (let j = Math.floor(y0 / S); j <= Math.floor(y1 / S); j++) { const k = i * 1000 + j; let c = near.get(k); if (!c) near.set(k, c = { b: [], e: [] }); f(c); } };
  for (const b of t.buildings) if (b.mh < 3) put(b.minx - 1, b.miny - 1, b.maxx + 1, b.maxy + 1, c => c.b.push(b));
  for (const e of t.edges) for (let i = 1; i < e.x.length; i++) { if (Math.min(e.o[i], e.o[i - 1]) > 4.5 || Math.max(e.o[i], e.o[i - 1]) < -3) continue; const m = e.hw + 3; put(Math.min(e.x[i], e.x[i - 1]) - t.ox - m, Math.min(e.y[i], e.y[i - 1]) - t.oy - m, Math.max(e.x[i], e.x[i - 1]) - t.ox + m, Math.max(e.y[i], e.y[i - 1]) - t.oy + m, c => c.e.push([e, i])); }
  const free = (x: number, y: number) => { if (x < 0 || y < 0 || x > 1000 || y > 1000 || wet[cell(x, y)] && t.water.some(w => inside(w.rings[0], x, y) && !w.rings.slice(1).some(h => inside(h, x, y)))) return false; const c = near.get(Math.floor(x / S) * 1000 + Math.floor(y / S)); if (!c) return true; if (c.b.some(b => x > b.minx - .3 && x < b.maxx + .3 && y > b.miny - .3 && y < b.maxy + .3 && inside(b.rings[0], x, y) && !b.rings.slice(1).some(h => inside(h, x, y)))) return false;
    return !c.e.some(([e, i]) => { const ax = e.x[i - 1] - t.ox, ay = e.y[i - 1] - t.oy, u = e.x[i] - t.ox - ax, v = e.y[i] - t.oy - ay, l = u * u + v * v || 1, f = Math.max(0, Math.min(1, ((x - ax) * u + (y - ay) * v) / l)); return Math.hypot(ax + u * f - x, ay + v * f - y) < Math.max(e.hw, halfAt(e, (e.s[i - 1] ?? 0) + Math.sqrt(l) * f, 1)) + .45; }); };
  /* chains of pieces that follow each other in one ring */ let run: number[][] = [], last: Line | null = null; const end = () => { if (run.length > 2) out.push({ p: run }); run = []; };
  const chain: Line[] = []; const flush = () => { if (!chain.length) return; const L = chain.map(q => Math.hypot(q.x1 - q.x0, q.y1 - q.y0)), all = L.reduce((a, b) => a + b, 0), m = Math.max(1, Math.round(all / RAIL)), at = (s: number) => { let i = 0; while (i < L.length - 1 && s > L[i]) s -= L[i++]; const q = chain[i], f = Math.min(1, s / L[i]); return { x: q.x0 + (q.x1 - q.x0) * f, y: q.y0 + (q.y1 - q.y0) * f, i }; };
    if (all > 8) for (let k = 0; k <= m; k++) { const c = at(all * k / m), a = at(Math.max(0, all * k / m - 1.6)), b = at(Math.min(all, all * k / m + 1.6)); let nx = chain[a.i].nx + chain[b.i].nx + chain[c.i].nx, ny = chain[a.i].ny + chain[b.i].ny + chain[c.i].ny; const l = Math.hypot(nx, ny); if (l < .5) { end(); continue; } nx /= l; ny /= l;
      let w = 0; for (const o of [.4, 1.5, 2.8, 4.2]) { if (!free(c.x + nx * o, c.y + ny * o)) break; w = o; } const beyond = kind[cell(c.x + nx * 5, c.y + ny * 5)]; if (w < 1.5 || beyond) end(); else run.push([c.x, c.y, nx, ny, w]); } end(); chain.length = 0; };
  for (const q of lines) { const X = t.ox + q.x0, Y = t.oy + q.y0, ok = q.kind === Shore.QUAY && big[q.w] && !openSea(X, Y); if (!ok || last && (last.w !== q.w || last.r !== q.r || last.i + 2 !== q.i)) flush(); if (ok) chain.push(q); last = q; } flush();
  return out;
}
const done = new WeakMap<Tile, Walk[]>();
/** x, y, z, heading and length of each panel of the hand rail, from the corner of the tile. A wide bend of the quay keeps the panels together. */
export function rails(t: Tile): Float32Array {
  const o: number[] = []; for (const { p } of walks(t)) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], x0 = a[0] + a[2] * RAIL_IN, y0 = a[1] + a[3] * RAIL_IN, x1 = b[0] + b[2] * RAIL_IN, y1 = b[1] + b[3] * RAIL_IN, l = Math.hypot(x1 - x0, y1 - y0); if (l > .3) o.push((x0 + x1) / 2, (y0 + y1) / 2, terrainAt(t, (x0 + x1) / 2, (y0 + y1) / 2) - .07, Math.atan2(y1 - y0, x1 - x0), l); }
  return Float32Array.from(o);
}

/** Boxes of the water of a tile and a coarse picture of it, for quick answers. */
const wets = new WeakMap<object, { m: Uint8Array; b: number[][] }>(), C = 50;
/** Is there water of the map at a point? */
export function waterAt(tiles: Map<string, Tile>, x: number, y: number): boolean {
  const t = tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`); if (!t?.water.length) return false; const X = x - t.ox, Y = y - t.oy; let q = wets.get(t.water);
  if (!q) { q = { m: new Uint8Array(C * C), b: [] }; for (const w of t.water) { const r = w.rings[0]; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } q.b.push([a, b, c, d]); inTile(w.rings, C, q.m); for (const h of w.rings) for (let i = 0, l = h.length - 2; i < h.length; l = i, i += 2) { const s = Math.ceil(Math.hypot(h[i] - h[l], h[i + 1] - h[l + 1]) / 9) || 1; for (let k = 0; k <= s; k++) { const u = Math.min(C - 1, Math.max(0, Math.floor((h[l] + (h[i] - h[l]) * k / s) / 20))), v = Math.min(C - 1, Math.max(0, Math.floor((1000 - h[l + 1] - (h[i + 1] - h[l + 1]) * k / s) / 20))); q.m[v * C + u] = 2; } } } wets.set(t.water, q); }
  const c = q.m[Math.min(C - 1, Math.floor((1000 - Y) / 20)) * C + Math.min(C - 1, Math.floor(X / 20))]; if (c < 2) return c === 1;
  return t.water.some((w, i) => { const b = q!.b[i]; return X >= b[0] && Y >= b[1] && X <= b[2] && Y <= b[3] && inside(w.rings[0], X, Y) && !w.rings.slice(1).some(h => inside(h, X, Y)); });
}
/** A lane this close to water, metres from its paved edge, gets a barrier. */ export const WATERSIDE = 6;
export const guarded = (e: { cls: number; flags: number }) => e.cls < Cls.TRACK && !(e.flags & (EF.TUNNEL | EF.COVERED | EF.CLOSED | EF.RACEWAY));
