/** Stages of the outings in the open world: the desert, the boat, the deck, the beach. The club is a room, src/render/rooms.ts. */
import type { LiveId } from '../../game/story/types';
import { DUNES } from './dunes';
import { learn } from './clips';
import type { LiveOptions, LiveStage } from './live';
import type { Desert } from './desert';

export type { LiveStage } from './live';
/** Map place to load before the stage opens. */
export const LIVE_AT: Partial<Record<LiveId, { x: number; y: number }>> = { 'dune-edge': DUNES, 'dune-ride': DUNES, 'dune-crest': DUNES, camp: DUNES, camel: DUNES };
let desert: Desert | null = null, last: LiveId | '' = '', bin = 0;
export async function openLive(id: LiveId, o: LiveOptions): Promise<LiveStage> {
  await learn(o.cast); clearTimeout(bin); const { Desert, DesertStage } = await import('./desert'); desert ??= await Desert.open(o.s); const S = new DesertStage(id, desert, o, last === 'dune-crest' ? 2 : 1), close = S.close.bind(S); last = id;
  // The desert stays for a moment, so the next part of the trip opens at once.
  S.close = () => { close(); clearTimeout(bin); bin = window.setTimeout(() => { desert?.dispose(); desert = null; }, 8000); }; return S;
}
