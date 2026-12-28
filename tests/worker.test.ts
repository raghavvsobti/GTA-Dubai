import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { World } from '../src/core/world';
import { Walkers } from '../src/core/walkers';
import type { Tile } from '../src/core/types';
import { Pieces, type Piece } from '../src/render/tilePieces';

/** The worker file itself runs here, and the tiles go through the same kind of copy as in a browser. Other tests decode tiles on their own and do not see what the worker leaves out. */
type Out = { id: number; tile?: Tile; error?: string; fetched?: true };
/** Roads and houses come ahead in pieces, the page puts them back into the tile, as scene.ts does. */ const pieces = new Pieces();
const got: Out[] = [], self = { postMessage: (m: Out | Piece, tr: Transferable[] = []) => { const q = structuredClone(m, { transfer: tr }); if ('roads' in q || 'houses' in q) pieces.add(q as Piece); else got.push(q as Out); }, onmessage: null as null | ((e: { data: unknown }) => Promise<void>) };
beforeAll(async () => { vi.stubGlobal('self', self); vi.stubGlobal('fetch', async (u: string) => { const b = readFileSync('public/world/t/' + u); return new Response(new Uint8Array(b)); }); await import('../src/render/tile.worker'); });
afterAll(() => { vi.unstubAllGlobals(); });

describe('tiles as the game gets them from the worker', () => {
  it('carry the pavements, so that people walk in Karama', async () => {
    const w = new World(); let id = 0; for (const k of ['0_0', '-1_0', '0_-1', '-1_-1']) { await self.onmessage!({ data: { id: id++, url: k + '.json.gz', city: '', detail: 0, splat: 64 } }); const m = got.at(-1)!; expect(m.error).toBeUndefined(); expect(m.tile!.sidewalks).toEqual([]); expect(m.tile!.pave!.shape.length, k).toBeGreaterThan(100); const t = pieces.into(m.id, m.tile!); expect(t.edges.length, k).toBeGreaterThan(100); w.add(t); }
    let seed = 5; const k = new Walkers(w, () => (seed = (seed * 16807) % 2147483647) / 2147483647); let least = 99; for (let i = 0; i < 200; i++) { k.step(.1, { x: 471, y: 333, h: 0 }, 40, !i, { clear: () => true }); if (i > 20) least = Math.min(least, k.peds.length); }
    expect(least).toBeGreaterThan(25); expect(k.peds.filter(p => Math.hypot(p.x - 471, p.y - 333) < 120).length).toBeGreaterThan(8);
  });
});
