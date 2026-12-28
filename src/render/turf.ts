import { LAWN } from '../core/parked';
import { scan } from '../core/scan';
import { EF, type Tile } from '../core/types';

/**
 * Edges of the ground as distances. The satellite sees grass in squares of 10 m and the mask of the street layout in cells of 4 m, so a lawn drawn from them has steps and blobs.
 * Here the outline of every lawn becomes straight lines that run with the nearest road, as gardeners lay them, and ends at the kerb. The shader and the blades of grass read the same distances.
 */
export interface Land { /** two bytes per metre, row 0 at the south edge: distance to the edge of a lawn (inside above 128), and distance to the nearest paving or wall (outside above 128), both 32 steps a metre */ d: Uint8Array; n: number }
declare module '../core/parked' { interface Street { land?: Land } }
const N = LAWN, STEP = 32, BAND = 4;
type Ring = number[];

/** Outlines of the cells with a value, counter clockwise, holes clockwise. Corners only. */
export function outlines(on: (i: number, j: number) => boolean, n: number): Ring[] {
  const next = new Map<number, number[]>(), W = n + 1, put = (a: number, b: number) => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (on(i, j)) { const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W; if (j === 0 || !on(i, j - 1)) put(a, b); if (i === n - 1 || !on(i + 1, j)) put(b, c); if (j === n - 1 || !on(i, j + 1)) put(c, d); if (i === 0 || !on(i - 1, j)) put(d, a); }
  const out: Ring[] = []; for (const [from, l] of next) while (l.length) {
    const r: Ring = []; let at = from, dir = 0; do { const q = next.get(at)!; let k = 0; if (q.length > 1) { /* two cells touch at a corner: turn left, so each keeps its own ring */ const left = dir === 1 ? W : dir === W ? -1 : dir === -1 ? -W : 1; k = Math.max(0, q.findIndex(v => v - at === left)); } const to = q.splice(k, 1)[0]; if (to - at !== dir) r.push(at % W, Math.floor(at / W)); dir = to - at; at = to; } while (at !== from); if (r.length >= 8) out.push(r);
  }
  return out;
}
export const areaOf = (r: ArrayLike<number>) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a / 2; };

/** Fewer corners: every corner that was left out lies within tol of the new line. */
export function fewer(r: Ring, tol: number): Ring {
  const n = r.length / 2; if (n < 5) return r; let a = 0, b = 0, far = -1; for (let i = 1; i < n; i++) { const d = (r[i * 2] - r[0]) ** 2 + (r[i * 2 + 1] - r[1]) ** 2; if (d > far) { far = d; b = i; } } far = -1; for (let i = 0; i < n; i++) { const d = (r[i * 2] - r[b * 2]) ** 2 + (r[i * 2 + 1] - r[b * 2 + 1]) ** 2; if (d > far) { far = d; a = i; } }
  const keep = new Uint8Array(n); keep[a] = keep[b] = 1; const work: [number, number][] = [[a, b], [b, a]];
  while (work.length) { const [p, q] = work.pop()!, m = (q - p + n) % n; if (m < 2) continue; const x = r[p * 2], y = r[p * 2 + 1], dx = r[q * 2] - x, dy = r[q * 2 + 1] - y, l = Math.hypot(dx, dy) || 1; let w = -1, k = 0; for (let s = 1; s < m; s++) { const i = (p + s) % n, d = Math.abs((r[i * 2] - x) * dy - (r[i * 2 + 1] - y) * dx) / l; if (d > w) { w = d; k = i; } } if (w > tol) { keep[k] = 1; work.push([p, k], [k, q]); } }
  const o: Ring = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(r[i * 2], r[i * 2 + 1]); return o;
}
/** Turns every side to the direction of the road beside it, or square to it, when it is nearly so already. Corners are where the turned sides meet. */
export function straighten(r: Ring, along: (x: number, y: number) => number | null, most = .42): Ring {
  const n = r.length / 2, L: number[][] = []; if (n < 3) return r;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, x0 = r[i * 2], y0 = r[i * 2 + 1], x1 = r[j * 2], y1 = r[j * 2 + 1], mx = (x0 + x1) / 2, my = (y0 + y1) / 2; let h = Math.atan2(y1 - y0, x1 - x0); const w = along(mx, my); if (w !== null) { const q = Math.PI / 2, k = w + Math.round((h - w) / q) * q; if (Math.abs(k - h) < most) h = k; } L.push([mx, my, Math.cos(h), Math.sin(h), Math.hypot(x1 - x0, y1 - y0)]); }
  // Neighbours that run the same way now are one side: the longer one keeps its place.
  const S: number[][] = []; for (const s of L) { const p = S[S.length - 1]; if (p && Math.abs(p[2] * s[3] - p[3] * s[2]) < .12 && p[2] * s[2] + p[3] * s[3] > 0) { const w = s[4] / (p[4] + s[4]), nx = -p[3], ny = p[2], d = ((s[0] - p[0]) * nx + (s[1] - p[1]) * ny) * w; p[0] += nx * d; p[1] += ny * d; p[4] += s[4]; } else S.push([...s]); }
  if (S.length < 3) return r; const o: Ring = [];
  for (let i = 0; i < S.length; i++) { const a = S[(i + S.length - 1) % S.length], b = S[i], c = a[2] * b[3] - a[3] * b[2]; if (Math.abs(c) < .2) { const mx = (a[0] + a[2] * a[4] / 2 + b[0] - b[2] * b[4] / 2) / 2, my = (a[1] + a[3] * a[4] / 2 + b[1] - b[3] * b[4] / 2) / 2; o.push(mx, my); continue; } const u = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / c; let x = a[0] + a[2] * u, y = a[1] + a[3] * u; const ex = a[0] + a[2] * a[4] / 2, ey = a[1] + a[3] * a[4] / 2, d = Math.hypot(x - ex, y - ey); if (d > 7) { x = ex + (x - ex) * 7 / d; y = ey + (y - ey) * 7 / d; } o.push(x, y); }
  return areaOf(o) * areaOf(r) > 0 && Math.abs(areaOf(o)) > .5 * Math.abs(areaOf(r)) && Math.abs(areaOf(o)) < 1.8 * Math.abs(areaOf(r)) ? o : r;
}

/** Distances to lines, kept within BAND metres. */
class Field {
  /** The distances as squares, which saves a root per cell. For lines without a width. */ constructor(squares = false) { this.d = new Float32Array(N * N).fill(squares ? BAND * BAND : BAND); }
  d: Float32Array;
  line(ax: number, ay: number, bx: number, by: number, w = 0) {
    const R = BAND + w, x0 = Math.max(0, Math.floor(Math.min(ax, bx) - R)), x1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx) + R)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - R)), y1 = Math.min(N - 1, Math.ceil(Math.max(ay, by) + R)); if (x0 > x1 || y0 > y1) return;
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1e-9, long = Math.sqrt(l), d = this.d;
    for (let j = y0; j <= y1; j++) { const py = j + .5 - ay; let a = x0, b = x1; if (long > R && Math.abs(dy) > long * .1) { /* only the cells near this line in the row */ const c = ax - .5 + dx * py / dy, s = R * long / Math.abs(dy) + 1; a = Math.max(a, Math.floor(c - s)); b = Math.min(b, Math.ceil(c + s)); }
      /* and within reach of its ends */ const out = Math.max(0, dy < 0 ? dy - py : -py, dy < 0 ? py : py - dy); if (out > R + .01) continue; const h = Math.sqrt(Math.max(0, R * R - out * out)) + 1; a = Math.max(a, Math.floor(Math.min(ax, bx) - h)); b = Math.min(b, Math.ceil(Math.max(ax, bx) + h));
      const pd = py * dy; if (w) for (let i = a, k = j * N + a; i <= b; i++, k++) { const px = i + .5 - ax; let u = (px * dx + pd) / l; u = u < 0 ? 0 : u > 1 ? 1 : u; const ex = px - dx * u, ey = py - dy * u, q = ex * ex + ey * ey, r = d[k] + w; if (r > 0 && q < r * r) d[k] = Math.sqrt(q) - w; }
      else for (let i = a, k = j * N + a; i <= b; i++, k++) { const px = i + .5 - ax; let u = (px * dx + pd) / l; u = u < 0 ? 0 : u > 1 ? 1 : u; const ex = px - dx * u, ey = py - dy * u, q = ex * ex + ey * ey; if (q < d[k]) d[k] = q; } }
  }
  ring(r: ArrayLike<number>) { for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) this.line(r[j], r[j + 1], r[i], r[i + 1]); }
}
/** Marks the cells whose middle lies inside of the rings. */
function fill(d: Uint8Array, rings: ArrayLike<number>[], v: number) {
  scan(rings, 1, false, 0, N - 1, (j, xs, n) => { for (let q = 0; q + 1 < n; q += 2) for (let i = Math.max(0, Math.ceil(xs[q] - .5)), e = Math.min(N - 1, Math.floor(xs[q + 1] - .5)); i <= e; i++) d[j * N + i] = v; });
}

/** Direction of the nearest road within 60 m, from a grid of 20 m. */
function roads(t: Tile) {
  const G = 50, S = N / G, best = new Float32Array(G * G).fill(60), h = new Float32Array(G * G).fill(NaN);
  for (const e of t.edges) if (e.cls < 10 && !(e.flags & EF.ROUNDABOUT)) for (let i = 1; i < e.x.length; i++) { const ax = e.x[i - 1] - t.ox, ay = e.y[i - 1] - t.oy, dx = e.x[i] - t.ox - ax, dy = e.y[i] - t.oy - ay, l = dx * dx + dy * dy; if (l < 9) continue; const r = 60;
    for (let b = Math.max(0, Math.floor((Math.min(ay, ay + dy) - r) / S)); b <= Math.min(G - 1, Math.floor((Math.max(ay, ay + dy) + r) / S)); b++) for (let a = Math.max(0, Math.floor((Math.min(ax, ax + dx) - r) / S)); a <= Math.min(G - 1, Math.floor((Math.max(ax, ax + dx) + r) / S)); a++) { const x = (a + .5) * S, y = (b + .5) * S, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)), ex = ax + dx * u - x, ey = ay + dy * u - y, k = b * G + a; if (ex * ex + ey * ey > best[k] * best[k] * 1.0001) continue; const d = Math.hypot(ex, ey); if (d < best[k]) { best[k] = d; h[k] = Math.atan2(dy, dx); } } }
  return (x: number, y: number) => { const v = h[Math.max(0, Math.min(G - 1, Math.floor(y / S))) * G + Math.max(0, Math.min(G - 1, Math.floor(x / S)))]; return Number.isNaN(v) ? null : v; };
}

/** What the street layout knows about the ground. x and y in metres of the tile, cells of a metre. */
export interface Soil { /** share of green the satellite measured, 0 to 1 */ lush(x: number, y: number): number; kind(x: number, y: number): number; /** share above which open ground of that kind is a lawn */ need(kind: number): number; /** paving, roads, houses, water: the lawn ends there */ hard(i: number, j: number): boolean; /** something stands here, so no blades */ busy(i: number, j: number): boolean; /** outlines that are lawn whatever was measured */ sure: number[][] }
/** Land use where the ground is bare: unknown, sand, homes, works, building site, scrub. Between houses that stand close it is bare only some way off from walls and kerbs, as the shader paints it. */ const SOIL = new Set([0, 2, 4, 5, 9, 12]);
const PARK = new Set([1, 13]), PITCH = 7, CAR_PARK = 11, C = 4, K = N / C;

/** Writes the rows of `lawn` from the new outlines, so the blades end where the colour ends. Raised medians (2) stay as they are. 3 marks bare soil, where weeds and stones may lie. */
export function land(t: Tile, lawn: Uint8Array, q: Soil): Land {
  const along = roads(t), inside = new Uint8Array(N * N), lines: Ring[] = [], wish = new Uint8Array(K * K), bald = new Uint8Array(K * K), of = new Int16Array(K * K).fill(-1);
  const parks = t.ground.filter(g => PARK.has(g.k)), cells = (g: { rings: Float32Array[] }, f: (k: number, x: number, y: number) => void) => { const r = g.rings[0]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); } for (let j = Math.max(0, Math.floor(y0 / C)); j <= Math.min(K - 1, y1 / C); j++) for (let i = Math.max(0, Math.floor(x0 / C)); i <= Math.min(K - 1, x1 / C); i++) { const x = (i + .5) * C, y = (j + .5) * C; if (within(g.rings, x, y)) f(j * K + i, x, y); } };
  // A mapped park that is green for the most part keeps the outline of the map. Only its large bare places are taken out.
  const whole = parks.filter((g, n) => { let all = 0, on = 0; cells(g, (k, x, y) => { if (q.hard(Math.floor(x), Math.floor(y))) return; all++; if (q.lush(x, y) > .3) on++; }); if (!all || on < all * .55) return false; cells(g, (k, x, y) => { of[k] = n; if (q.lush(x, y) < .16) bald[k] = 1; }); return true; });
  for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const k = j * K + i; if (of[k] >= 0) continue; const x = (i + .5) * C, y = (j + .5) * C; if (q.lush(x, y) > q.need(q.kind(x, y))) wish[k] = 1; }
  const trace = (m: Uint8Array, v: number, least: number) => { const l = outlines((i, j) => m[j * K + i] === 1, K).map(r => ({ r: r.map(u => u * C), a: areaOf(r) * C * C })).filter(o => o.a > least || o.a < -90).sort((a, b) => Math.sign(b.a) - Math.sign(a.a)); for (const { r, a } of l) { const s = snap(straighten(fewer(r, 3.6), along, .6)); lines.push(s); fill(inside, [s], a > 0 ? v : 1 - v); } };
  /** The side of a lawn on the border of the tile is no edge: it goes on in the next one. */ const snap = (r: ArrayLike<number>): Ring => Array.from(r, v => v < 2.6 ? v - 9 : v > N - 2.6 ? v + 9 : v);
  trace(wish, 1, 30); for (const g of whole) { const l = g.rings.map(snap); lines.push(...l); fill(inside, l, 1); } trace(bald, 0, 150); for (const r of q.sure) { lines.push(r); fill(inside, [r], 1); } for (const g of t.ground) if (g.k === PITCH) { const l = g.rings.map(snap); lines.push(...l); fill(inside, l, 1); }
  // Only the parts of a line with lawn on one side are an edge.
  const green = new Field(true), on = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y); return i >= 0 && j >= 0 && i < N && j < N && inside[j * N + i] === 1; };
  for (const r of lines) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const x = r[j], y = r[j + 1], dx = r[i] - x, dy = r[i + 1] - y, l = Math.hypot(dx, dy); if (l < .01) continue; const n = Math.max(1, Math.round(l / 2)), nx = -dy / l * .8, ny = dx / l * .8; let from = -1; for (let k = 0; k <= n; k++) { const u = (k + .5) / n, X = x + dx * u, Y = y + dy * u, e = k < n && X > -2 && Y > -2 && X < N + 2 && Y < N + 2 && on(X + nx, Y + ny) !== on(X - nx, Y - ny); if (e && from < 0) from = k; if (!e && from >= 0) { green.line(x + dx * from / n, y + dy * from / n, x + dx * k / n, y + dy * k / n); from = -1; } } }
  const solid = new Field(true); for (const s of [...t.sidewalks, ...t.medians, ...t.fillets]) for (const r of s) solid.ring(r); for (const b of t.buildings) solid.ring(b.rings[0]); for (const p of t.parts) solid.ring(p.rings[0]); for (const g of t.ground) if (g.k === CAR_PARK) for (const r of g.rings) solid.ring(r); for (const w of t.water) for (const r of w.rings) solid.ring(r);
  const road = new Field(); for (const e of t.edges) { if (e.flags & (EF.TUNNEL | EF.COVERED)) continue; for (let i = 1; i < e.x.length; i++) if (Math.max(e.o[i], e.o[i - 1]) < 2) road.line(e.x[i - 1] - t.ox, e.y[i - 1] - t.oy, e.x[i] - t.ox, e.y[i] - t.oy, e.hw); }
  const dense = t.buildings.length > 120, d = new Uint8Array(N * N * 2), byte = (v: number) => Math.max(0, Math.min(255, Math.round(128 + v * STEP)));
  let kind = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i; if (!(i & 3)) kind = q.kind(i + .5, j + .5); // land use comes in cells of 4 m
    const sq = solid.d[k], gq = green.d[k]; if (sq === BAND * BAND && gq === BAND * BAND && !inside[k] && Math.abs(road.d[k]) === BAND) { /* far from every edge */ const no = road.d[k] < 0 || q.hard(i, j); d[k * 2 + 1] = no ? 0 : 255; if (lawn[k] !== 2) lawn[k] = !no && SOIL.has(kind) && !q.busy(i, j) ? 3 : 0; continue; }
    const s = Math.min(Math.fround(Math.sqrt(sq)), Math.abs(road.d[k])) * (road.d[k] < 0 || q.hard(i, j) ? -1 : 1); let g = Math.fround(Math.sqrt(gq)) * (inside[k] ? 1 : -1); if (g > -GAP && s > 0) g = Math.max(g, GAP - s + Math.min(g, 0)); /* a lawn that ends just before a kerb goes on to the kerb */ g = Math.min(g, s - .02);
    d[k * 2] = byte(g); d[k * 2 + 1] = byte(s); if (lawn[k] !== 2) lawn[k] = s < .02 || s < .12 && g < .1 ? 0 : g > .1 ? q.busy(i, j) ? 0 : 1 : g < -.35 && SOIL.has(kind) && (kind || !dense || s > 3.3) && !q.busy(i, j) ? 3 : 0;
  }
  return { d, n: N };
}
/** Metres of bare ground between a lawn and a kerb that are too few to be meant. */ const GAP = 3;
const within = (rings: ArrayLike<number>[], x: number, y: number) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
