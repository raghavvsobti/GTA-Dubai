/** Every vehicle model of the game with its true size. Private cars come from data/vehicles.json, the rest from data/vehicles_heavy.json. */
import type { Kind } from './traffic';
import cars from '../../data/vehicles.json';
import heavy from '../../data/vehicles_heavy.json';
import police from '../../data/vehicles_police.json';

export interface Model { id: string; kind: Kind; /** metres, without mirrors */ len: number; wid: number; h: number; /** weight inside its kind */ share: number; /** road classes it uses, 0 motorway .. 7 */ roads?: [min: number, max: number]; /** metres from the front bumper to the hinge of a vehicle that bends */ hinge?: number; ban?: string; make: string; model: string; neutral: string }
export const MODELS = [...cars.models, ...heavy.models, ...police.models] as unknown as Model[];
/** One switch: false shows invented names everywhere, for the day the game gets sold. */
export const REAL_NAMES: boolean = cars.realNames;
export const nameOf = (m: { make: string; model: string; neutral: string }) => REAL_NAMES ? `${m.make} ${m.model}` : m.neutral;

export { carId } from './carIds';

const byKind = new Map<Kind, number[]>(); MODELS.forEach((m, i) => { const l = byKind.get(m.kind); if (l) l.push(i); else byKind.set(m.kind, [i]); });
/** Index into MODELS, weighted by share, always the same for one seed. -1 when a kind has no model. */
export function pickModel(kind: Kind, seed: number, cls?: number): number {
  let l = byKind.get(kind); if (!l) return -1; if (cls !== undefined) { const f = l.filter(i => { const r = MODELS[i].roads; return !r || cls >= r[0] && cls <= r[1]; }); if (f.length) l = f; }
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); let u = ((h ^ h >>> 16) >>> 0) / 4294967296 * l.reduce((s, i) => s + MODELS[i].share, 0); for (const i of l) if ((u -= MODELS[i].share) < 0) return i; return l[l.length - 1];
}
