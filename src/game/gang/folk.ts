/** Who somebody is in a fight: only a number decides, never clothes, work, sex or where a person comes from. */
import type { Ped } from '../../core/walkers';
import { part } from './rand';

export type Answer = 'run' | 'yield' | 'fight';
export interface Nature { /** hits until down */ hp: number; answer: Answer; /** AED in the pocket */ cash: number }
/** Hits a person takes. */ export const HP = [3, 6] as const;
/** The rare full pocket: one in this many. */ export const RICH = 60, FAT = 3000;

/** AED 20 to 900, mostly little, in fives. One in sixty has 3,000. */
export const pocket = (seed: number) => part(seed, 3) < 1 / RICH ? FAT : 20 + Math.round(part(seed, 4) ** 1.8 * 880 / 5) * 5;
export const nature = (seed: number, driver = false): Nature => { const u = part(seed, 1); return { hp: HP[0] + Math.floor(part(seed, 2) * (HP[1] - HP[0] + 1)), answer: driver ? u < .72 ? 'run' : 'fight' : u < .56 ? 'run' : u < .8 ? 'yield' : 'fight', cash: pocket(seed) }; };
/** Children and those with them can not be touched and give nothing. */
export const adult = (q: Pick<Ped, 'kid' | 'kin'>) => !q.kid && !q.kin;
