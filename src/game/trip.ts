import type { RoadGraph } from '../core/graph';
import type { Maneuver, Navigator } from '../core/guidance';
import type { PlacePoint } from './api';

/** One decision that is still ahead. dist and time count from the car. */
export interface TripStep { m: Maneuver; dist: number; time: number; x: number; y: number }
/** The running trip as the map shows it: what is driven, what is left, every turn, the toll gates and when you arrive. */
export interface Trip {
  to: PlacePoint | null; via: PlacePoint[]; /** x, y pairs behind the car and in front of it */ done: number[]; left: number[];
  steps: TripStep[]; gates: { name: string; x: number; y: number; dist: number }[]; /** metres and seconds to the goal */ remaining: number; eta: number;
  /** hour of the game clock at the goal, null while the clock stands still */ at: number | null; /** another goal or another way is allowed */ free: boolean; offRoute: boolean;
}

/** Cuts the drawn line at the car. The line is a little shorter than the road, so the cut is the nearest point of the line around the place where the car should be. */
export function cutLine(line: ArrayLike<number>, share: number, x: number, y: number, room = 400): { done: number[]; left: number[] } {
  let all = 0; const at = [0]; for (let i = 2; i < line.length; i += 2) at.push(all += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]));
  const want = all * Math.min(1, Math.max(0, share)); let best = Infinity, k = 0, bx = line[0], by = line[1];
  for (let i = 0; i < at.length - 1; i++) {
    if (at[i + 1] < want - room || at[i] > want + room) continue;
    const ax = line[i * 2], ay = line[i * 2 + 1], dx = line[i * 2 + 2] - ax, dy = line[i * 2 + 3] - ay, u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), px = ax + dx * u, py = ay + dy * u, d = Math.hypot(px - x, py - y);
    if (d < best) { best = d; k = i; bx = px; by = py; }
  }
  return { done: [...Array.from(line).slice(0, k * 2 + 2), bx, by], left: [bx, by, ...Array.from(line).slice(k * 2 + 2)] };
}

/** What is left of the trip, from the navigator of the drive. */
export function tripOf(g: RoadGraph, nav: Navigator, car: { x: number; y: number }, o: { to: PlacePoint | null; via: PlacePoint[]; free: boolean; hour: (seconds: number) => number | null }): Trip {
  const { route, now } = nav, p = now.progress, { done, left } = cutLine(route.line, p / Math.max(1, route.length), car.x, car.y), here = nav.secondsAt(p);
  const steps = nav.maneuvers.filter(m => m.at > p + .5 && m.kind !== 'depart').map((m): TripStep => {
    const last = m.kind === 'arrive', n = g.arcEnd(route.arcs[m.arc]), l = route.line, q = last ? [l[l.length - 2], l[l.length - 1]] : cutLine(l, m.at / Math.max(1, route.length), g.nx[n] / 10, g.ny[n] / 10).left; return { m, dist: m.at - p, time: nav.secondsAt(m.at) - here, x: q[0], y: q[1] };
  });
  const gates: Trip['gates'] = []; let at = -route.startS; route.arcs.forEach((arc, i) => {
    const s = g.gantryAt.get(arc), name = g.tolls.get(arc >> 1), d = s === undefined ? 0 : at + s - p, q = s === undefined ? undefined : g.gantries.find(v => v.edges.some(e => e[0] === arc >> 1 && e[1] === (arc & 1 ? -1 : 1)));
    if (q && name && d > 0 && (i < route.arcs.length - 1 || s! <= route.endS)) gates.push({ name, x: q.x, y: q.y, dist: d }); at += g.arcLen(arc);
  });
  return { to: o.to, via: o.via, done, left, steps, gates, remaining: now.remaining, eta: now.eta, at: o.hour(now.eta), free: o.free, offRoute: now.offRoute };
}
