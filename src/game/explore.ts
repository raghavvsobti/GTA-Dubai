import type { Mode, Profile, Weather } from './api';
import type { DriveEvent } from './drive';

/**
 * Explore mode: Dubai without rules. Any place, any car, any hour. Open from the first start, without a licence and without the story.
 * Nothing is counted and nothing is won: no coach, no score, no fines, no black points, no XP, no money, no achievements, no result.
 * What stays is the city: places seen, districts and roads on the map. The world stays solid, a crash is a crash.
 * The look ahead that opens the story uses the same rules.
 */
export const EXPLORE = { /** dusk */ hour: 18.1, weather: 'clear' as Weather };

/** The look ahead starts rolling: the car is on its way on Sheikh Zayed Road, under the limit, in a gear that fits. A pedal is needed to keep the speed, so the first seconds have a use for it. */
export const ROLL = 24;
export function roll(car: { vx: number; gear: number; spec: { gears: number[]; ev?: boolean } }, v = ROLL) { car.vx = v; car.gear = car.spec.ev ? 1 : Math.max(1, car.spec.gears.length - 1); }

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
