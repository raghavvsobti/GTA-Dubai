import type { Mission } from '../api';
import type { OutingId } from '../life';
import type { Beat } from './types';

/** Evenings out that the player repeats. They play beside the story, src/game/life.ts holds price and rules. */
export const OUTING_BEATS: Partial<Record<OutingId, Beat[]>> = {};
export const OUTING_MISSIONS: Mission[] = [];
export const OUTING_WORDS: { ar: Record<string, string>; hi: Record<string, string> } = { ar: {}, hi: {} };
