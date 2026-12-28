/** All capers, in the order of the shelf. */
import { CAKE } from './cake';
import { FALCON } from './falcon';
import { STUNT } from './stunt';
import type { Def } from './types';
import { VALET } from './valet';

export const CAPERS: readonly Def[] = [CAKE, VALET, STUNT, FALCON];
export const caper = (id: string) => CAPERS.find(d => d.id === id);
/** Who rings when a caper wants you, by caper. */
export const CALLER: Record<string, string> = { cake: 'baker', valet: 'boss', stunt: 'film', falcon: 'hamad' };
