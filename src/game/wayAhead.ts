import type { Dir, Edge } from '../core/types';
import type { Step, Ways } from '../core/ways';
import { angle, laneCentre, type World } from '../core/world';

/** Points of the way ahead in world metres. s = metres from the start of the route, so a point keeps its place while the car moves. */
export interface WayAhead { x: number[]; y: number[]; z: number[]; s: number[] }
export interface WayFrom { edge: Edge; dir: Dir; s: number; lane: number; z: number }
const lanes = (e: Edge, d: Dir) => Math.max(1, d === 1 ? e.lf : e.lb), soft = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
/** Metres between two points, start in front of the car, length of a lane change. */
const STEP = 3, FIRST = 5; export const CHANGE = 42;

/** The lanes the route takes from here: along your lane, over to the lane the next turn needs, round the corner as cars drive it.
 *  arcs = arcs of the route, k = the one you are on, progress = metres driven of the route, good = lanes of this road that lead on, null = all. */
export function wayAhead(w: World, ways: Ways, arcs: ArrayLike<number>, k: number, from: WayFrom, progress: number, good: readonly boolean[] | null, reach: number): WayAhead {
  const out: WayAhead = { x: [], y: [], z: [], s: [] }, at = (a: number | undefined) => { const e = a === undefined ? undefined : w.edges.get(a >> 1); return e ? { e, d: (a! & 1 ? -1 : 1) as Dir } : null; };
  let { edge: e, dir: d } = from, lane = Math.min(lanes(e, d) - 1, Math.max(0, from.lane)), goal = lane;
  if (good && good[lane] === false) { let b = Infinity; good.forEach((ok, i) => { if (ok && i < lanes(e, d) && Math.abs(i - lane) < Math.abs(b - lane)) b = i; }); if (b !== Infinity) goal = b; }
  let lat = laneCentre(e, d, lane), s = from.s, i = k, turn0 = from.s + 10, z = from.z, run = Math.ceil((progress + FIRST) / STEP) * STEP - progress; const end = reach, room = CHANGE * Math.max(1, Math.abs(goal - lane));
  s += run;
  for (; run <= end; run += STEP, s += STEP) {
    let n = at(arcs[i + 1]);
    for (; n;) {
      const step: Step = { edge: n.e, dir: n.d, turn: angle(w.at(n.e, n.d, 0, 0).h - w.at(e, d, e.len, 0).h) }, l = goal, own = laneCentre(e, d, l), nl = ways.hop(e, d, l, step), c = ways.corner(e, d, own, step, nl); if (s < e.len + c.out) break;
      s += c.into - e.len - c.out; e = n.e; d = n.d; lane = goal = nl; lat = c.lat; i++; turn0 = -1e9; n = at(arcs[i + 1]);
    }
    if (!n && s > e.len) break;
    const to = laneCentre(e, d, goal), l = goal !== lane ? lat + (to - lat) * soft((s - turn0) / room) : lat + (to - lat) * soft(s / 30), p = ways.pose(e, d, s, l); z = w.surface(p.x, p.y, z, e).z;
    out.x.push(p.x); out.y.push(p.y); out.z.push(z); out.s.push(progress + run);
  }
  // Corners of the map become curves: each point moves towards the middle of its neighbours, the ends stay.
  for (let r = 0; r < 6; r++) for (const v of [out.x, out.y, out.z]) for (let j = 1, was = v[0]; j < v.length - 1; j++) { const q = v[j]; v[j] = (was + 2 * q + v[j + 1]) / 4; was = q; }
  return out;
}
