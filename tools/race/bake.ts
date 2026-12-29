/** Lays the race courses along the real roads of the map and writes them as one small file.
 *  Every point is on the paving of the tiles as the game loads them: the room to both sides ends where the paving ends or where something solid stands. */
import { layLine, readCourse, steps, turns, wrap, type RaceFile, type RaceRow } from '../../src/core/raceLine';
import { EF, type Edge } from '../../src/core/types';
import { whole, type RoadGraph, type Snap } from '../../src/core/graph';
import type { World } from '../../src/core/world';
import type { CourseDef } from '../../src/game/race/courses';
import { splineOf } from '../../src/game/race/sand';
import { circuitRow } from '../../src/game/play/track';

/** Metres between two points. */
const STEP = { road: 6, loop: 5, track: 5, sand: 5 } as const, /** a car needs so much on each side of the middle at least */ LEAST = 1.35;

/** The arcs of a course: the legal way between its points, on its own roads wherever they go on. */
export function arcsOf(g: RoadGraph, d: CourseDef): number[] {
  const R = d.road!, names = new Set(R.names), other = new Map<number, number>(), own: number[] = []; for (let e = 0; e < g.m; e++) if (!names.has(g.roadName(e))) other.set(e, R.keep ?? 5); else if (!(g.flags[e] & (EF.LINK | EF.CLOSED))) { own.push(e * 2); if (!(g.flags[e] & EF.ONEWAY)) own.push(e * 2 + 1); }
  const loop = d.kind === 'loop', near = (p: [number, number], end: boolean): Snap => { let b = own[0], bd = 1e12; for (const a of own) { const n = end ? g.arcEnd(a) : g.arcStart(a), q = Math.hypot(g.nx[n] / 10 - p[0], g.ny[n] / 10 - p[1]); if (q < bd) { bd = q; b = a; } } if (bd > 60) throw new Error(`${d.id}: no road of its name at ${p}`); const n = end ? g.arcEnd(b) : g.arcStart(b); return { edge: b >> 1, dir: b & 1 ? -1 : 1, s: end ? g.arcLen(b) - .01 : .01, x: g.nx[n] / 10, y: g.ny[n] / 10, d: bd }; };
  const l = R.via.map((p, i) => near(p, loop ? i % 2 === 1 : i === R.via.length - 1)); if (loop) l.push(l[0]); let arcs: number[] = [];
  for (let i = 1; i < l.length; i++) { const r = whole(g.search(l[i - 1], l[i], {}, other)); if (!r) throw new Error(`${d.id}: no way to point ${i}`); arcs.push(...(i > 1 ? r.arcs.slice(1) : r.arcs)); } if (loop) arcs.pop();
  if (R.most) { let m = 0; arcs = arcs.filter(a => { const on = m < R.most!; m += g.arcLen(a); return on; }); } return arcs;
}
export const tilesOf = (pts: ArrayLike<number>, pad = 120) => { const s = new Set<string>(); for (let i = 0; i < pts.length; i += 2) for (const a of [-pad, pad]) for (const b of [-pad, pad]) s.add(`${Math.floor((pts[i] + a) / 1000)}_${Math.floor((pts[i + 1] + b) / 1000)}`); return [...s]; };

interface Raw { x: number; y: number; z: number; hw: number; e: Edge | null; d: 1 | -1 }
/** The middle of the road, one point each step. */
function middle(w: World, arcs: number[], step: number, loop: boolean): Raw[] {
  const l = arcs.map(a => w.edges.get(a >> 1)!); arcs.forEach((a, i) => { if (!l[i]) throw new Error(`no road ${a >> 1} in the tiles`); }); const len = l.reduce((s, e) => s + e.len, 0), n = loop ? Math.round(len / step) : Math.floor(len / step) + 1, real = loop ? len / n : step, out: Raw[] = [];
  let k = 0, base = 0; for (let i = 0; i < n; i++) { const s = i * real; while (k < l.length - 1 && s > base + l[k].len) base += l[k++].len; const d = arcs[k] & 1 ? -1 : 1, p = w.at(l[k], d, s - base, 0); out.push({ x: p.x, y: p.y, z: p.z, hw: l[k].hw, e: l[k], d }); } return out;
}
const soft = (a: number[], loop: boolean, r: number) => a.map((_, i) => { let s = 0, m = 0; for (let k = -r; k <= r; k++) { let j = i + k; if (loop) j = (j + a.length) % a.length; else if (j < 0 || j >= a.length) { j = i - k; if (j < 0 || j >= a.length) continue; } const q = r + 1 - Math.abs(k); s += a[j] * q; m += q; } return s / m; });

export function bakeRoad(g: RoadGraph, w: World, d: CourseDef, arcs: number[]): RaceRow {
  const loop = d.kind !== 'road', step0 = STEP[d.kind], raw = middle(w, arcs, step0, loop), n = raw.length; let x = raw.map(p => p.x), y = raw.map(p => p.y); const len = arcs.reduce((s, a) => s + w.edges.get(a >> 1)!.len, 0), step = loop ? len / n : step0;
  // The drawn middle has corners at junctions and small steps where lanes begin. A car drives a round line.
  const at = (i: number) => loop ? (i + n) % n : Math.max(0, Math.min(n - 1, i)), sx = soft(x, loop, 2), sy = soft(y, loop, 2); x = sx; y = sy;
  const h = x.map((_, i) => Math.atan2(y[at(i + 1)] - y[at(i - 1)], x[at(i + 1)] - x[at(i - 1)])), z: number[] = [], room: [number[], number[]] = [[], []]; let on: Edge | null = null;
  // The place of the middle first: where the paving under it ends, it goes to the nearest paving.
  const free = (X: number, Y: number, Z: number) => { const q = w.surface(X, Y, Z + .4, on); return !!q.edge && Math.abs(q.z - Z) < .9 && !w.solids.hit(X, Y, q.z + .7, .15); };
  for (let i = 0; i < n; i++) {
    const nx = -Math.sin(h[i]), ny = Math.cos(h[i]), Z = raw[i].z; on = raw[i].e; if (!free(x[i], y[i], Z)) for (let o = .4; o < 6; o += .4) { const s = free(x[i] + nx * o, y[i] + ny * o, Z) ? o : free(x[i] - nx * o, y[i] - ny * o, Z) ? -o : 0; if (s) { x[i] += nx * s; y[i] += ny * s; break; } }
    z.push(w.surface(x[i], y[i], Z + .4, on).z);
    [1, -1].forEach((sd, k) => { let o = 0; while (o < raw[i].hw + .2 && free(x[i] + nx * sd * (o + .3), y[i] + ny * sd * (o + .3), Z)) o += .3; room[k].push(o); });
  }
  // Where one side is a wall close by, the middle moves over to the free side.
  for (let i = 0; i < n; i++) for (const [a, b, sd] of [[0, 1, 1], [1, 0, -1]] as const) if (room[a][i] < LEAST + .6 && room[b][i] > LEAST + .6) { const m = Math.min((room[b][i] - room[a][i]) / 2, LEAST + .6 - room[a][i]); x[i] += Math.sin(h[i]) * sd * m; y[i] -= Math.cos(h[i]) * sd * m; room[a][i] += m; room[b][i] -= m; }
  const tight = (a: number[]) => a.map((_, i) => Math.min(a[at(i - 2)], a[at(i - 1)], a[i], a[at(i + 1)], a[at(i + 2)])), l = tight(room[0]), r = tight(room[1]);
  return pack({ step, loop, arcs, x, y, z, l, r }, d, closed(g, w, arcs, x, y, h, room, loop));
}
function pack(o: { step: number; loop: boolean; arcs: number[]; x: number[]; y: number[]; z: number[]; l: number[]; r: number[] }, d: CourseDef, shut: number[]): RaceRow {
  const row: RaceRow = { step: o.step, loop: o.loop, arcs: o.arcs, from: o.loop ? 0 : 66, x: steps(o.x, 100), y: steps(o.y, 100), z: steps(o.z, 100), l: steps(o.l, 10), r: steps(o.r, 10), off: o.x.map(() => 0), shut };
  const c = readCourse(d.id, row, d.kind === 'sand'); layLine(c, d.kind === 'sand' ? 3 : 1.6); turns(c); row.off = steps(c.off, 100); if (o.loop) row.from = grid(c.k, c.n, c.step); return row;
}
/** A loop starts on its longest straight, near its end no, near its beginning: the grid stands on the straight and the first bend is far. */
function grid(k: Float32Array, n: number, step: number) { let best = 0, end = 0, run = 0; for (let i = 0; i < n * 2; i++) { if (Math.abs(k[i % n]) < 1 / 260) { run++; if (run > best && run <= n) { best = run; end = i; } } else run = 0; } return Math.round((((end - best) * step + Math.min(75, best * step * .7)) % (n * step) + n * step) % (n * step)); }

/** Barriers across every road that joins the course, where it has left the paving of the course. */
function closed(g: RoadGraph, w: World, arcs: number[], x: number[], y: number[], h: number[], room: [number[], number[]], loop: boolean): number[] {
  const own = new Set(arcs.map(a => a >> 1)), seen = new Set<number>(), out: number[] = [], n = x.length, cells = new Map<string, number[]>(); for (let i = 0; i < n; i++) { const k = `${Math.floor(x[i] / 40)}_${Math.floor(y[i] / 40)}`; (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); }
  /** Metres from the paving of the course at this height, negative = on it. */
  const away = (X: number, Y: number, Z: number) => { let b = 1e9; const ci = Math.floor(X / 40), cj = Math.floor(Y / 40); for (let a = ci - 1; a <= ci + 1; a++) for (let c = cj - 1; c <= cj + 1; c++) for (const i of cells.get(`${a}_${c}`) ?? []) { const q = Math.hypot(X - x[i], Y - y[i]); if (q > 40) continue; const f = (X - x[i]) * Math.cos(h[i]) + (Y - y[i]) * Math.sin(h[i]), s = -(X - x[i]) * Math.sin(h[i]) + (Y - y[i]) * Math.cos(h[i]); if (Math.abs(f) > 8) { b = Math.min(b, Math.max(Math.abs(f) - 3, Math.abs(s) - Math.max(room[0][i], room[1][i]))); continue; } b = Math.min(b, Math.abs(s) - (s > 0 ? room[0][i] : room[1][i])); } void Z; return b; };
  const nodes = new Set<number>(); arcs.forEach((a, i) => { if (loop || i) nodes.add(g.arcStart(a)); });
  for (const node of nodes) for (const e of w.nodes.get(node) ?? []) {
    if (own.has(e.id) || seen.has(e.id) || e.cls > 8 || e.hw < 1.5) continue; seen.add(e.id); const dir = e.a === node ? 1 : -1; let far = -1; for (let s = 3; s < e.len - 1; s += 2) { const q = w.at(e, dir, s, 0); if (away(q.x, q.y, q.z) > e.hw + 1.2) { far = s; break; } } if (far < 0) continue;
    const q = w.at(e, dir, Math.min(far + 1, e.len - .5), 0); out.push(Math.round(q.x * 10), Math.round(q.y * 10), Math.round(q.z * 10), Math.round(wrap(q.h) * 100), Math.round(e.hw * 20));
  } return out;
}

/** The race track of the map: a closed ring of its own. */
export function trackArcs(g: RoadGraph, rows: unknown): number[] {
  const r = circuitRow(rows); if (!r) throw new Error('no circuit'); return r.edges.map((e, i) => { const n = r.edges[(i + 1) % r.edges.length]; return g.b[e] === g.a[n] || g.b[e] === g.b[n] ? e * 2 : e * 2 + 1; });
}
/** A course on the sand: a round line through its points, on the ground as the game has it. */
export function bakeSand(w: World, d: CourseDef): RaceRow {
  const { x, y, step } = splineOf(d.sand!.via, d.sand!.laps, STEP.sand), z = x.map((X, i) => w.terrain(X, y[i])); return pack({ step, loop: d.sand!.laps, arcs: [], x, y, z, l: x.map(() => 11), r: x.map(() => 11) }, d, []);
}
export type { RaceFile };
