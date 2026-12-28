/** Stages of the outings in the open world: the desert, the boat, the deck, the beach. The club is a room, src/render/rooms.ts. */
import type { LiveId } from '../../game/story/types';
import { DUNES } from './dunes';
import type { Post } from '../post';
import type { Tier } from '../scene';
import { learn } from './clips';
import type { LiveOptions, LiveStage } from './live';
import type { Desert } from './desert';

export type { LiveStage } from './live';
/** Map place to load before the stage opens. */
export const LIVE_AT: Partial<Record<LiveId, { x: number; y: number }>> = { 'dune-edge': DUNES, 'dune-ride': DUNES, 'dune-crest': DUNES, camp: DUNES, camel: DUNES, dhow: { x: -16655, y: -18965 }, skydeck: { x: -2660, y: -5326 }, beachclub: { x: -10722, y: -10800 } };
/** A deck in front of the living city has a scene of its own. */
export function wire(st: LiveStage, post: Post) { const t = st as Partial<import('./terrace').Terrace>; if (!t.back || !t.room) return; post.scene = t.room.scene; post.back = t.back; post.mood = t.room.info.bloom; }
let desert: Desert | null = null, last: LiveId | '' = '', bin = 0;
export async function openLive(id: LiveId, o: LiveOptions, tier: Tier['name'] = 'high'): Promise<LiveStage> {
  if (id === 'dhow' || id === 'skydeck' || id === 'beachclub') { await learn(o.cast); const { Terrace } = await import('./terrace'); return Terrace.open(id, o, tier); }
  await learn(o.cast); clearTimeout(bin); const { Desert, DesertStage } = await import('./desert'); desert ??= await Desert.open(o.s); const S: LiveStage = id === 'camel' ? await (await import('./camel')).CamelStage.open(desert, o, new URL(`${import.meta.env.BASE_URL}assets/models/outing_camel.glb`, document.baseURI).href) : new DesertStage(id, desert, o, last === 'dune-crest' ? 2 : 1), close = S.close.bind(S); last = id;
  // The desert stays for a moment, so the next part of the trip opens at once.
  S.close = () => { close(); clearTimeout(bin); bin = window.setTimeout(() => { desert?.dispose(); desert = null; }, 8000); }; return S;
}
