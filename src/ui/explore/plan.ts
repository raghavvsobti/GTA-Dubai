/** What the player chose last for a drive in Explore Dubai, for this visit and the next, and where a drive that is loading goes. */
import { EXPLORE } from '../../game/explore';
import type { GameApi, PlacePoint, Weather } from '../../game/api';

export interface Plan { at: PlacePoint | null; car: string; hour: number; weather: Weather }
const KEEP = 'dd-explore';
export const last: Plan = { at: null, car: '', hour: EXPLORE.hour, weather: EXPLORE.weather };
let read = false;
/** The plan of the last drive. known: there was one. */
export function lastPlan(): Plan & { known: boolean } { if (!read) { read = true; try { const k = JSON.parse(localStorage.getItem(KEEP) ?? 'null') as Partial<Plan> | null; if (k && !last.car) Object.assign(last, k); } catch { /* no store in this browser */ } } return { ...last, known: !!last.car }; }

/** What the loading screen shows: a place, a race, whatever is on its way. */
export interface Going { title: string; art?: string; line?: string; /** car, hour, weather: short words */ facts?: string[] }
export const going: { now: Going | null } = { now: null };

const store = () => { try { localStorage.setItem(KEEP, JSON.stringify(last)); } catch { /* asked again next time */ } };
/** A car taken in the garage or bought is the one of the next drive as well. */
export function drives(car: string) { if (lastPlan().known) { last.car = car; store(); } }

/** Starts the drive and remembers it. jump: begin at the place. Else the way there is shown. */
export function begin(api: GameApi, p: Plan, jump: boolean, show: Going) {
  read = true; Object.assign(last, p); store();
  going.now = show; void api.explore({ ...(p.at ? jump ? { at: p.at } : { to: p.at } : {}), car: p.car, hour: p.hour, weather: p.weather });
}
