import type { Building, Edge, Tile } from '../core/types';
import { gather } from '../core/gather';

/** Roads and houses of one message. To read 700 roads in one go holds the page for up to 7 ms, a message like this takes about one. */
export const ROADS = 100, HOUSES = 250;
/** A part of a tile that comes before the rest of it, in order. */
export interface Piece { id: number; roads?: Edge[]; houses?: Building[] }

/** In the worker: sends the roads and houses of a tile ahead and takes them out of it. */
export function ahead(id: number, t: Tile, post: (p: Piece, tr: Transferable[]) => void) {
  /* a copy, because two houses or roads can share an outline, and what has been sent is gone here */ const go = (q: Piece) => { const p = structuredClone(q); post(p, [gather(p)]); };
  for (let i = 0; i < t.edges.length; i += ROADS) go({ id, roads: t.edges.slice(i, i + ROADS) });
  for (let i = 0; i < t.buildings.length; i += HOUSES) go({ id, houses: t.buildings.slice(i, i + HOUSES) });
  t.edges = []; t.buildings = [];
}
/** On the page: keeps the pieces until the tile is here. */
export class Pieces {
  private at = new Map<number, Piece>();
  add(p: Piece) { const h = this.at.get(p.id); if (!h) this.at.set(p.id, p); else { if (p.roads) h.roads = h.roads ? h.roads.concat(p.roads) : p.roads; if (p.houses) h.houses = h.houses ? h.houses.concat(p.houses) : p.houses; } }
  /** Puts them into their tile. */
  into(id: number, t: Tile): Tile { const h = this.at.get(id); this.at.delete(id); t.edges = h?.roads ?? []; t.buildings = h?.houses ?? []; return t; }
  drop(id: number) { this.at.delete(id); }
}
