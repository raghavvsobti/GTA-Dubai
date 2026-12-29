import type { RoadGraph } from './graph';
import { halfWidth, parseTurn } from './tile';
import { taperTile, type Tapers } from './tapers';
import { forgetSolid } from './solids';
import { forgetSide } from './roadside';
import { whole, type Steps } from './slices';
import type { Edge, Tile } from './types';
import type { World } from './world';

/** Width of a lane by the class of the road, as in the tiles. */
const LANE = [3.65, 3.65, 3.6, 3.5, 3.4, 3.2, 3.2, 3.3, 3, 3];
/** Points of the height grid as in the tiles: per side, and the margin around it. */
const N = 41, M = 8, SIZE = 1000, STEP = SIZE / (N - 1);
/** A road that comes from a bridge or a tunnel of a loaded piece goes back to the ground at this slope. */ const SLOPE = .045;
/** Metres over which the ground of the pieces beside this one runs out into the rough heights. */ const BLEND = 150;

/** Which roads of the graph belong to which piece of the map, for all pieces in one pass. */
const lists = new WeakMap<RoadGraph, Map<string, number[]>>();
function roadsOf(g: RoadGraph, key: string): number[] {
  let m = lists.get(g); if (!m) { m = new Map(); for (let e = 0; e < g.m; e++) { const k = `${g.tx[e]}_${g.ty[e]}`, l = m.get(k); if (l) l.push(e); else m.set(k, [e]); } lists.set(g, m); } return m.get(key) ?? [];
}
/** The one pass, done before anybody drives. */
export const plainReady = (g: RoadGraph) => { roadsOf(g, ''); };

/**
 * A plain piece of the map for the time until its file is here: the real roads with their lanes, turns and speed limits, on rough ground, without houses, signals and trees. It comes from the graph that is in memory from the start, so it needs no network.
 * Its roads have the numbers of the real ones, and lie less than 3 m beside them, half of the points less than 20 cm. far: rough height of the land, where it is known.
 */
export function plainTile(g: RoadGraph, w: World, key: string, joints: Tapers | null = null, far: (x: number, y: number) => number = () => 2): Tile {
  const [tx, ty] = key.split('_').map(Number), ox = tx * SIZE, oy = ty * SIZE, side = N + 2 * M, h = new Float32Array(side * side);
  const beside = ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).filter(([i, j]) => w.tiles.has(`${tx + i}_${ty + j}`));
  for (let r = 0; r < side; r++) for (let c = 0; c < side; c++) {
    const x = ox + (c - M) * STEP, y = oy + (r - M) * STEP; let sum = 0, all = 1 / BLEND; const f = far(x, y);
    for (const [i, j] of beside) { const bx = i ? i < 0 ? ox - .01 : ox + SIZE : Math.max(ox, Math.min(ox + SIZE - .01, x)), by = j ? j < 0 ? oy - .01 : oy + SIZE : Math.max(oy, Math.min(oy + SIZE - .01, y)), d = Math.hypot(x - bx, y - by), k = 1 / Math.max(.01, d); sum += k * (w.terrain(bx, by) - far(bx, by)); all += k; }
    h[r * side + c] = f + sum / all;
  }
  const ids = roadsOf(g, key), up = new Map<number, number>(), at = (n: number) => up.get(n) ?? 0;
  // Heights over the ground at the ends: known where a loaded road ends, then falling along the way.
  for (const e of ids) for (const n of [g.a[e], g.b[e]]) for (const q of w.nodes.get(n) ?? []) if (q.tile !== key && !up.has(n)) { const o = q.a === n ? q.o[0] : q.o[q.o.length - 1]; if (Math.abs(o) > .05) up.set(n, o); }
  if (up.size) for (let k = 0, more = true; more && k < 12; k++) { more = false; for (const e of ids) for (const [n, m] of [[g.a[e], g.b[e]], [g.b[e], g.a[e]]]) { const o = at(n), v = Math.sign(o) * Math.max(0, Math.abs(o) - SLOPE * g.len[e] / 100); if (Math.abs(v) > Math.abs(at(m)) + .01) { up.set(m, v); more = true; } } }
  const wide = new Map<number, [number, number][]>();
  const edges = ids.map((e): Edge => {
    const p = g.poly(e * 2), n = p.length / 2, x = new Float64Array(n), y = new Float64Array(n), s = new Float32Array(n), o = new Float32Array(n); for (let i = 0; i < n; i++) { x[i] = p[i * 2]; y[i] = p[i * 2 + 1]; if (i) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]); }
    const len = s[n - 1], cls = g.cls[e], lw = LANE[cls] ?? 3, hw = halfWidth(cls, g.flags[e], lw, g.lf[e] + g.lb[e]), oa = at(g.a[e]), ob = at(g.b[e]), fall = (v: number, d: number) => Math.sign(v) * Math.max(0, Math.abs(v) - SLOPE * d);
    if (oa || ob) for (let i = 0; i < n; i++) { const a = fall(oa, s[i]), b = fall(ob, len - s[i]); o[i] = Math.abs(a) > Math.abs(b) ? a : b; }
    for (const k of [g.a[e], g.b[e]]) (wide.get(k) ?? wide.set(k, []).get(k)!).push([e, hw]);
    return { id: e, a: g.a[e], b: g.b[e], cls, flags: g.flags[e], lf: g.lf[e], lb: g.lb[e], lw, speed: g.speed[e], name: g.name[e], cf: g.cf[e], lev: 0, x, y, o, s, len, hw, turnF: parseTurn(g.arcTurnLanes(e * 2)), turnB: parseTurn(g.arcTurnLanes(e * 2 + 1)), trimA: 0, trimB: 0, src: '', date: '', tile: key };
  });
  // The paint stops before a crossing.
  for (const e of edges) { const trim = (n: number) => { const l = wide.get(n)!; return l.length < 3 ? 0 : Math.min(e.len / 3, Math.max(...l.filter(q => q[0] !== e.id).map(q => q[1])) + 1); }; e.trimA = trim(e.a); e.trimB = trim(e.b); }
  return taperTile({ key, tx, ty, ox, oy, hn: N, hm: M, h, fine: null, edges, buildings: [], parts: [], fillets: [], sidewalks: [], medians: [], ground: [], water: [], skip: null, patch: [], lamps: [], palms: [], bus: [], signals: [], signs: [], posts: [], stops: [], crossings: [], rails: [], plain: true }, joints);
}

/** A piece beside this plain one has got its real heights: the ground and the bridges of `now`, made for the new neighbour, go into the piece that is there. Its roads stay the same objects. */
export function levelPlain(was: Tile, now: Tile) { was.h.set(now.h); const o = new Map(now.edges.map(e => [e.id, e.o])); for (const e of was.edges) { e.o = o.get(e.id) ?? e.o; forgetSolid(e); forgetSide(e); } }

/** Rough heights of the land from public/world/far.json: a grid of 1 km. */
export interface Rough { x0: number; y0: number; step: number; cols: number; rows: number; z: number[] }
export const roughHeight = (f: Rough) => (x: number, y: number) => { const u = Math.max(0, Math.min(f.cols - 1.001, (x - f.x0) / f.step)), v = Math.max(0, Math.min(f.rows - 1.001, (y - f.y0) / f.step)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * f.cols + i; return (f.z[k] * (1 - a) + f.z[k + 1] * a) * (1 - b) + (f.z[k + f.cols] * (1 - a) + f.z[k + f.cols + 1] * a) * b; };

/** The real piece takes the place of the plain one, in steps as World.adding: after the first one the roads are the real ones. Cars that are on their way hold the roads of the plain piece, so these objects live on with the data of the real ones. */
export function replacePlain(w: World, was: Tile, t: Tile) { whole(replacingPlain(w, was, t)); }
export function* replacingPlain(w: World, was: Tile, t: Tile): Steps {
  const old = new Map(was.edges.map(e => [e.id, e])); w.remove(was.key);
  t.edges = t.edges.map(e => { const o = old.get(e.id); if (!o) return e; delete o.grow; Object.assign(o, e); forgetSolid(o); forgetSide(o); return o; }); yield* w.adding(t, true);
}
