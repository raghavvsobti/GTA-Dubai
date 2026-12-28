/** What kind of place a pavement is in, for the clothes of the people there and for families. A design choice by centre and radius, not data about real people. */
import { toLocal } from './geo';

export type Area = 'smart' | 'old' | 'works' | '';
const AT = ([[55.276, 25.195, 1300, 'smart'], [55.28, 25.212, 800, 'smart'], [55.262, 25.207, 500, 'smart'], [55.14, 25.08, 1500, 'smart'], [55.133, 25.077, 1100, 'smart'], [55.3035, 25.2455, 1100, 'old'], [55.2965, 25.258, 1000, 'old'], [55.309, 25.271, 1400, 'old'], [55.3205, 25.259, 1100, 'old'], [55.275, 25.232, 900, 'old']] as const).map(([a, b, r, k]) => [...toLocal(a, b), r, k] as const);
/** Downtown, DIFC, City Walk and the Marina, or Karama, Bur Dubai, Deira and Satwa. */
export function areaOf(x: number, y: number): Area { for (const [a, b, r, k] of AT) if ((x - a) ** 2 + (y - b) ** 2 < r * r) return k; return ''; }

/** Sorts of clothes: suits and costumes, kanduras and abayas, long shirts of South Asia, shirt and trousers, light clothes, helmets and vests. */
export type Sort = 'suit' | 'gown' | 'long' | 'shirt' | 'light' | 'work';
const SHARE: Record<Area, Record<Sort, number>> = {
  smart: { suit: 1, gown: 1, long: .12, shirt: .55, light: .2, work: 0 }, old: { suit: .2, gown: .6, long: 1, shirt: 1, light: .8, work: .3 },
  works: { suit: .05, gown: .1, long: .3, shirt: .3, light: .15, work: 1 }, '': { suit: .6, gown: .8, long: .8, shirt: 1, light: .8, work: .3 },
};
/** Whether these clothes suit the place. u = 0 to 1, by chance. */
export const suits = (a: Area, s: Sort, u: number) => u < SHARE[a][s];
