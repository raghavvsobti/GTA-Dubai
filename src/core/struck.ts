/** What a car does to a person on foot, by speed and weight. One rule for every mode: a slow push, a fall that hurts, or the end. */
export type Blow = 'none' | 'stumble' | 'down' | 'end';
export interface Struck { blow: Blow; /** points of 100 */ hurt: number }
/** km/h: from here it pushes, from here it throws you over, from here it is the end, and the end for a bus or a truck */
export const STRUCK = { push: 5, down: 15, end: 50, heavy: 40, /** from this weight on it is heavy, kg */ mass: 5000 } as const;
/** Weight by size, for cars of the street that carry no number of their own, kg. */
export const weigh = (len: number, wid: number) => len > 9 ? 12000 : len > 6.2 ? 7500 : len < 2.7 ? 260 : Math.round(200 * len * wid - 100);
/** v in m/s. */
export function struck(v: number, kg: number): Struck {
  const k = Math.abs(v) * 3.6, heavy = kg >= STRUCK.mass, top = heavy ? STRUCK.heavy : STRUCK.end; if (k < STRUCK.push) return { blow: 'none', hurt: 0 }; if (k < STRUCK.down) return { blow: 'stumble', hurt: 3 }; if (k >= top) return { blow: 'end', hurt: 999 };
  /* a scooter is lighter than a car, and hurts less */ const u = (k - STRUCK.down) / (top - STRUCK.down); return { blow: 'down', hurt: Math.round((16 + 64 * u) * (kg < 600 ? .7 : 1)) };
}
