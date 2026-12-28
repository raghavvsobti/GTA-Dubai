import type { RoadGraph } from './graph';
import { EF, type Edge, type Tile } from './types';

/** Lane counts change at a node of the map. Without help the lines and the edge of the road jump there by half a lane.
 *  A road that gains or loses a lane keeps its left edge line. The wider piece moves sideways near the joint until its lanes meet those of the narrower one,
 *  and the narrower one opens on the right over the same distance. Where a ramp joins or leaves on that side, the ramp is the extra lane and nothing opens. More than two lanes at once are only believed next to a ramp.
 *  The map does not say which lane comes or goes, so this rule is an estimate. */
export interface Taper { /** metres to the right at the a end and at the b end */ sa: number; sb: number; /** extra paving on the right at both ends */ wa: number; wb: number }
export type Tapers = Map<number, Taper>;
/** Metres from the joint over which both change. Short pieces use what they have. */
export const TAPER = 90;
/** Lanes of motorways and trunk roads in the tiles. */
const LANE = 3.65;

const smooth = (u: number) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
const reach = (len: number, other: boolean) => Math.min(TAPER, other ? Math.max(len / 2, Math.min(len, TAPER * .7)) : len);

/** One pass over the whole graph. */
export function tapers(g: RoadGraph): Tapers {
  const out: Tapers = new Map(), into = new Map<number, number[]>(), from = new Map<number, number[]>(), put = (m: Map<number, number[]>, k: number, e: number) => { const l = m.get(k); if (l) l.push(e); else m.set(k, [e]); };
  for (let e = 0; e < g.m; e++) if (g.cls[e] < 8 && g.flags[e] & EF.ONEWAY && !(g.flags[e] & EF.CLOSED)) { put(from, g.a[e], e); put(into, g.b[e], e); }
  const main = (e: number) => g.cls[e] < 2 && !(g.flags[e] & (EF.LINK | EF.ROUNDABOUT)), at = (e: number) => out.get(e) ?? out.set(e, { sa: 0, sb: 0, wa: 0, wb: 0 }).get(e)!;
  /** Where a road is `d` metres from one of its ends. */
  const point = (e: number, end: boolean, d: number) => { const p = g.poly(e * 2), n = p.length / 2; for (let i = 1; i < n; i++) { const k = end ? n - i : i - 1, q = end ? k - 1 : k + 1, l = Math.hypot(p[q * 2] - p[k * 2], p[q * 2 + 1] - p[k * 2 + 1]); if (l >= d || i === n - 1) { const u = Math.min(1, d / (l || 1)); return [p[k * 2] + (p[q * 2] - p[k * 2]) * u, p[k * 2 + 1] + (p[q * 2 + 1] - p[k * 2 + 1]) * u]; } d -= l; } return [p[0], p[1]]; };
  for (const [node, ins] of into) {
    const outs = from.get(node) ?? [], a = ins.filter(main), b = outs.filter(main); if (a.length !== 1 || b.length !== 1 || a[0] === b[0]) continue;
    const i = a[0], o = b[0], n = g.lf[i], m = g.lf[o], d = Math.abs(n - m); if (!d || d > 4 || g.lb[i] || g.lb[o]) continue;
    const x = g.nx[node] / 10, y = g.ny[node] / 10, p = point(i, true, 25), q = point(o, false, 25), h = Math.atan2(q[1] - p[1], q[0] - p[0]), turn = Math.atan2(q[1] - y, q[0] - x) - Math.atan2(y - p[1], x - p[0]); if (Math.cos(turn) < .9) continue;
    let left = 0, right = 0; for (const [l, end] of [[ins, true], [outs, false]] as const) for (const e of l) if (!main(e)) { const [u, v] = point(e, end, 50), s = (u - x) * Math.sin(h) - (v - y) * Math.cos(h); if (s > 0) right++; else left++; }
    if (left && right || d > 2 && !left && !right) continue; const wide = n > m ? i : o, thin = n > m ? o : i, s = d * LANE / 2 * (left ? -1 : 1), w = left || right ? 0 : d * LANE;
    if (wide === i) at(i).sb = s; else at(o).sa = s; if (w) { if (thin === i) at(i).wb = w; else at(o).wa = w; }
  }
  return out;
}

/** Moves the line of the road and notes where it opens. Stations along the edge keep their old values, so crossings, stops and routes stay in place. */
export function applyTaper(e: Edge, t: Taper) {
  e.grow = [t.wa, reach(e.len, !!t.wb), t.wb, reach(e.len, !!t.wa)]; if (!t.sa && !t.sb) return;
  const la = Math.min(TAPER, e.len), lb = la, off = (s: number) => t.sa * (1 - smooth(s / la)) + t.sb * (1 - smooth((e.len - s) / lb)), X: number[] = [], Y: number[] = [], O: number[] = [], S: number[] = [], n = e.x.length;
  const dir = (i: number) => { const l = Math.hypot(e.x[i] - e.x[i - 1], e.y[i] - e.y[i - 1]) || 1; return [(e.x[i] - e.x[i - 1]) / l, (e.y[i] - e.y[i - 1]) / l]; };
  const add = (x: number, y: number, o: number, s: number, tx: number, ty: number) => { const d = off(s); X.push(x + ty * d); Y.push(y - tx * d); O.push(o); S.push(s); };
  for (let i = 0; i < n; i++) {
    const p = i ? dir(i) : dir(1), q = i < n - 1 ? dir(i + 1) : p, l = Math.hypot(p[0] + q[0], p[1] + q[1]) || 1; add(e.x[i], e.y[i], e.o[i], e.s[i], (p[0] + q[0]) / l, (p[1] + q[1]) / l); if (i === n - 1) break;
    const d = e.s[i + 1] - e.s[i], k = Math.ceil(d / 9); for (let j = 1; j < k; j++) { const u = j / k, s = e.s[i] + d * u; if (s > la + 9 && s < e.len - lb - 9) continue; add(e.x[i] + (e.x[i + 1] - e.x[i]) * u, e.y[i] + (e.y[i + 1] - e.y[i]) * u, e.o[i] + (e.o[i + 1] - e.o[i]) * u, s, q[0], q[1]); }
  }
  e.x = Float64Array.from(X); e.y = Float64Array.from(Y); e.o = Float32Array.from(O); e.s = Float32Array.from(S);
}
export function taperTile(t: Tile, all: Tapers | null | undefined): Tile { if (all) for (const e of t.edges) { const q = all.get(e.id); if (q) applyTaper(e, q); } return t; }

/** Extra paving on the right at a station. */
export function grown(e: Edge, s: number) { const g = e.grow; return g ? Math.max(g[0] && g[0] * Math.max(0, 1 - s / g[1]), g[2] && g[2] * Math.max(0, 1 - (e.len - s) / g[3])) : 0; }
/** Paved half width on the side of `lat`, which is positive to the right of a to b. */
export const halfAt = (e: Edge, s: number, lat: number) => e.grow && lat > 0 ? e.hw + grown(e, s) : e.hw;

/** The surface of each kind of road is drawn this much over the ground, so that two that cross never flicker, metres. */
export const roadLift = (e: Edge) => .03 - e.cls * .003 - (e.flags & EF.LINK ? .002 : 0);
