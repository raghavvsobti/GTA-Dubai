import type { Building } from './types';

/** Houses without a height in the map got the one that is common around them (pipeline/05_build_tiles.py). Beside a row of towers that made garages, annexes and shops of 60 to 115 m.
 *  The map knows the height of nearly every tower, so an unknown house there is a low one, as the photos of Sheikh Zayed Road show: garages of six to eight decks, the others three to seven storeys. */
export const HIGH = 45;
export function lowGuess(b: Pick<Building, 'h' | 'mh' | 'flags' | 'kind' | 'seed'>, area: number): number {
  if (!(b.flags & 1) || b.h <= HIGH || b.mh > 1.5 || b.kind === 9 || b.flags & 4) return b.h; const n = b.seed % 1000;
  return b.kind === 8 ? 3.3 * (6 + n % 3) : 1.4 + 3.6 * (area > 2500 ? 3 + n % 3 : 4 + n % 4);
}
const area = (r: ArrayLike<number>) => { let a = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) a += r[k] * r[i + 1] - r[i] * r[k + 1]; return Math.abs(a) / 2; };
export function lowGuesses<T extends { buildings: Building[] }>(t: T): T { for (const b of t.buildings) if (b.flags & 1 && b.h > HIGH) b.h = lowGuess(b, area(b.rings[0])); return t; }
