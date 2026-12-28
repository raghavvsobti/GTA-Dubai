/** All capers, in the order of the shelf. */
import { CAKE } from './cake';
import { CAMEL } from './camel';
import { DUCK } from './duck';
import { FALCON } from './falcon';
import { KEY } from './key';
import { METRO } from './metro';
import { NIGHT } from './night';
import { PARTY } from './party';
import { RACE } from './race';
import { RESCUE } from './rescue';
import { STUNT } from './stunt';
import { TAIL } from './tail';
import { TREASURE } from './treasure';
import type { Def } from './types';
import { VALET } from './valet';

export const CAPERS: readonly Def[] = [CAKE, VALET, STUNT, FALCON, TAIL, RESCUE, NIGHT, KEY, RACE, CAMEL, TREASURE, METRO, PARTY, DUCK];
export const caper = (id: string) => CAPERS.find(d => d.id === id);
/** Who rings when a caper wants you, by caper. */
export const CALLER: Record<string, string> = { cake: 'baker', valet: 'boss', stunt: 'film', falcon: 'hamad', tail: 'karak', rescue: 'camp', night: 'bibi', key: 'shop', race: 'grin', camel: 'tv', treasure: 'granny', metro: 'omar', party: 'party', duck: 'duck' };
