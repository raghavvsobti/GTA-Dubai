import type { Mode, Profile, Weather } from './api';
import type { DriveEvent } from './drive';

/**
 * Explore mode: Dubai without rules. Any place, any car, any hour. Open from the first start, without a licence and without the story.
 * Nothing is counted and nothing is won: no coach, no score, no fines, no black points, no XP, no money, no achievements, no result.
 * What stays is the city: places seen, districts and roads on the map. The world stays solid, a crash is a crash.
 * The look ahead that opens the story uses the same rules.
 */
export const EXPLORE = { /** dusk */ hour: 18.1, weather: 'clear' as Weather };

/**
 * The dunes near Al Lahbab. A road runs along the south side of the field here, 250 m from the first high crest. The car that suits the sand has four driven wheels. Every car may go, see SAND in src/core/ground.ts.
 * start: where the car stands, on the flat sand beside the road, and the way it looks: north west, against the wind and beside the setting sun, so it sees the steep side of a high dune in shade. note: what the player reads when the place is chosen.
 * The dune shapes are estimated, see src/core/dunes.ts.
 */
export const DESERT = {
  name: 'Lahbab desert', ar: 'صحراء لهباب', hi: 'लहबाब रेगिस्तान', x: 32738, y: -23998, kind: 'nature', district: 'Lahbab', car: 'patrol', start: { x: 32725, y: -23974, h: 2.48 },
  note: ['The dunes lie straight ahead. Dune shapes are estimated.', 'الكثبان أمامك مباشرة. أشكال الكثبان تقديرية.', 'टीले ठीक सामने हैं। टीलों के आकार अनुमानित हैं।'],
};

/** The map ends: true when the point `ahead` metres in front of the moving car lies in a piece of the map that does not exist. There the game has no ground, the car is turned back before it. */
export function leavesMap(has: (key: string) => boolean, x: number, y: number, heading: number, v: number, ahead = 150): boolean {
  const s = v < 0 ? -1 : 1, px = x + Math.cos(heading) * ahead * s, py = y + Math.sin(heading) * ahead * s; return !has(`${Math.floor(px / 1000)}_${Math.floor(py / 1000)}`);
}

/** The look ahead starts rolling: the car is on its way on Sheikh Zayed Road, under the limit, in a gear that fits. A pedal is needed to keep the speed, so the first seconds have a use for it. */
export const ROLL = 24;
/** It rolls in the middle of the road, not in the lane that leaves at the next exit. */
/** On a road of 80 km/h and more the outer lane often leaves or ends at a barrier: a drive that has no route starts in the middle. */
export const fastRoad = (w: { edges: { get(id: number): { speed: number; lf: number; lb: number } | undefined } }, s: { edge: number; dir: number }) => { const e = w.edges.get(s.edge); return !!e && e.speed >= 80 && (s.dir === 1 ? e.lf : e.lb) >= 3; };
export const midLane = (w: { edges: { get(id: number): { lf: number; lb: number } | undefined } }, s: { edge: number; dir: number }) => { const e = w.edges.get(s.edge); return e ? (s.dir === 1 ? e.lf : e.lb) >> 1 : 99; };
export function roll(car: { vx: number; gear: number; spec: { gears: number[]; ev?: boolean } }, v = ROLL) { car.vx = v; car.gear = car.spec.ev ? 1 : Math.max(1, car.spec.gears.length - 1); }

/** Where a drive to a goal begins: where the player is, or else the first known place that lies far enough away for a drive. */
export function startFor<T extends { x: number; y: number }>(to: { x: number; y: number }, here: T, others: readonly T[], least = 900): T {
  const far = (p: T) => Math.hypot(p.x - to.x, p.y - to.y) >= least; return far(here) ? here : others.find(far) ?? here;
}

/** May a drive start? Explore mode and the story open without a licence. Every other mode needs the full licence. */
export const mayStart = (o: { mode: Mode; story?: boolean }, licensed: boolean) => licensed || !!o.story || o.mode === 'explore';

/** What the coach, the examiner and the toll gate say. None of it reaches the player in a drive where nothing counts. */
const SILENT: DriveEvent['t'][] = ['finding', 'tip', 'hazard', 'toll'];
/** Does this event of the drive reach the player? A crash still does: sound, shake and damage. */
export const heard = (e: DriveEvent, loose: boolean) => !loose || !SILENT.includes(e.t);

/** What such a drive leaves in the profile: the map and nothing else. */
export type Seen = Pick<Profile, 'districts' | 'roads' | 'discovered'>;
/** path = x, y pairs of the drive, roads = metres by road name index, seen = places passed. */
export function mapOnly(p: Seen, d: { path: ArrayLike<number>; roads: Iterable<[number, number]> }, district: (x: number, y: number) => string | null | undefined, road: (n: number) => string | undefined, seen: Iterable<string>): Seen {
  const districts = { ...p.districts }, roads = { ...p.roads };
  for (let i = 0; i + 1 < d.path.length; i += 2) { const n = district(d.path[i], d.path[i + 1]); if (n) districts[n] = Math.round((districts[n] ?? 0) + 12); }
  for (const [n, l] of d.roads) if (n >= 0) { const k = road(n); if (k) roads[k] = Math.round((roads[k] ?? 0) + l); }
  return { districts, roads, discovered: [...new Set([...p.discovered, ...seen])] };
}
