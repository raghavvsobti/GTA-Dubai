import { withRows } from './rows';
import { besideKeys, clearRoads, decodeTile, gunzip, reaching } from '../core/tile';
import { openHouses } from '../core/passages';
import type { Edge, Tile } from '../core/types';
import { packShops, decodeFronts, Fronts } from '../core/fronts';
import { boardBuffers } from './boardPlan';
import { taperTile, type Tapers } from '../core/tapers';
import { packPavement } from '../core/pavement';
import { buildTile, kerbTop, paintSplat, type Geo } from './mesh';
import { forecourts } from './forecourt';
import { layoutStreet } from './streetLayout';
import { chop } from './chop';
import { ahead } from './tilePieces';
import { gather } from '../core/gather';
import { look, shared } from '../core/packs';
import { bePatient } from '../core/patient';

bePatient();

/** Where the small files of a tile lie: folder of the map, name of the tile, and whether it has real shop names. */ interface Looks { base: string; key: string; shops: boolean }
/** Satellite picture of the tile, 128 by 256: surface colour above, greenery below. Null when the browser has no canvas in workers or the file cannot be read. */
async function city(at: Looks, signal?: AbortSignal): Promise<{ roofs: Uint8ClampedArray; green: Uint8Array } | null> {
  try {
    if (typeof OffscreenCanvas === 'undefined') return null; const f = await look(at.base, 'city', at.key, signal); if (!f) return null; const b = await createImageBitmap(new Blob([f], { type: 'image/webp' })), g = new OffscreenCanvas(128, 256).getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); b.close();
    const d = g.getImageData(0, 128, 128, 128).data, green = new Uint8Array(128 * 128); for (let i = 0; i < green.length; i++) green[i] = d[i * 4 + 1]; return { roofs: g.getImageData(0, 0, 128, 128).data, green };
  } catch { return null; }
}

/** Places where the lane count of a motorway changes, for all tiles. */ let joints: Tapers | null = null;
/** Roads of the tiles read last for a neighbour, so that a row of tiles reads each file once. */ const lately = new Map<string, Edge[]>();
/** Roads of the tiles beside this one, for walls at the border. A tile that cannot be read is left out. */
async function around(t: Tile, urls: Record<string, string>, signal?: AbortSignal): Promise<Edge[]> {
  const out: Edge[] = [];
  for (const k of besideKeys(t)) { if (!urls[k]) continue; try {
    let q = lately.get(k); if (!q) { const r = await shared(urls[k], { signal }); if (!r.ok) continue; q = taperTile(decodeTile(JSON.parse(new TextDecoder().decode(await gunzip(await r.arrayBuffer())))), joints).edges; lately.set(k, q); if (lately.size > 8) lately.delete(lately.keys().next().value!); }
    out.push(...reaching(t, { edges: q } as Tile));
  } catch { /* the walls at this border stay as the tile alone gives them */ } }
  return out;
}
/** The real shops of the tile. Without them the street keeps its made up signs. */
async function shopsOf(at?: Looks, signal?: AbortSignal) { if (!at?.shops) return undefined; try { const f = await look(at.base, 'shops', at.key, signal); return f ? new Fronts(decodeFronts(JSON.parse(new TextDecoder().decode(await gunzip(f))))) : undefined; } catch { return undefined; } }
/** The numbers of all shapes, so they are handed over and not copied. */
function shapes(mesh: ReturnType<typeof buildTile>): Transferable[] {
  const tr: Transferable[] = mesh.boards ? boardBuffers(mesh.boards) : []; if (mesh.walk) { const q = mesh.cuts = chop(mesh.walk); tr.push(q.from.buffer as ArrayBuffer, q.box.buffer as ArrayBuffer); } const add = (g: Geo | null) => { if (!g) return; tr.push(g.pos.buffer as ArrayBuffer, g.idx.buffer as ArrayBuffer); if (g.nor) tr.push(g.nor.buffer as ArrayBuffer); for (const k in g.attrs) tr.push(g.attrs[k].data.buffer as ArrayBuffer); };
  [mesh.ground, mesh.water, mesh.road, mesh.walk, mesh.wall, mesh.decal, ...mesh.buildings].forEach(add); if (mesh.splat) tr.push(mesh.splat); for (const c of mesh.balconies) tr.push(c.m.buffer as ArrayBuffer, c.c.buffer as ArrayBuffer, c.t.buffer as ArrayBuffer); for (const c of mesh.parts) tr.push(c.pos.buffer as ArrayBuffer, c.size.buffer as ArrayBuffer, c.tone.buffer as ArrayBuffer);
  return tr;
}
/** Roads and ground of a plain piece. The page has the piece itself already. */
function plain(tile: Tile, rev: number, detail: number, splat: number) {
  try { const mesh = buildTile(tile, detail); mesh.splat = paintSplat(tile, splat); (self as any).postMessage({ plain: tile.key, rev, mesh }, shapes(mesh)); } catch (e) { console.warn('plain piece', tile.key, e); (self as any).postMessage({ plain: tile.key }); }
}
/** Requests on their way. A line that has died must not hold a worker: after 40 s the request ends and the page asks again. */ const open = new Map<number, AbortController>(), LONGEST = 40000;
self.onmessage = async (ev: MessageEvent<{ id: number; url: string; looks?: Looks; detail: number; splat: number; beside?: Record<string, string>; tapers?: Tapers; /** the way ahead */ first?: boolean; /** take this request back */ stop?: number; /** a piece without a file, see core/plain */ plain?: Tile; /** number of the order for it */ rev?: number }>) => {
  if (ev.data.tapers) { joints = ev.data.tapers; return; } if (ev.data.stop) { open.get(ev.data.stop)?.abort(); return; } if (ev.data.plain) { plain(ev.data.plain, ev.data.rev ?? 0, ev.data.detail, ev.data.splat); return; } const { id, url, looks, detail, splat } = ev.data;
  const off = new AbortController(), late = setTimeout(() => off.abort(), LONGEST), signal = off.signal; open.set(id, off);
  try {
    const seen = looks ? city(looks, signal) : null, known = shopsOf(looks, signal), r = await shared(url, { signal, priority: ev.data.first ? 'high' : 'auto' }); if (!r.ok) throw new Error(`${r.status} ${url}`);
    const zip = await r.arrayBuffer(); (self as any).postMessage({ id, fetched: true });
    const raw = await gunzip(zip), tile = clearRoads(taperTile(decodeTile(JSON.parse(new TextDecoder().decode(raw))), joints));
    const near = await around(tile, ev.data.beside ?? {}, signal), sat = await seen; openHouses(tile, near.length ? [...tile.edges, ...near] : tile.edges); const t0 = performance.now(); tile.fronts = await known; const ground = forecourts(tile), seenAs = withRows(tile), mesh = buildTile(seenAs, detail, sat?.roofs ?? null, near); tile.fences = seenAs.fences = mesh.fences; tile.street = layoutStreet(seenAs, sat?.green ?? null, 1, ground); mesh.splat = paintSplat(tile, splat, sat?.green ?? null);
    const tr = shapes(mesh);
    for (const q of [tile.street.cars, tile.street.bays, tile.street.items]) tr.push(q.d.buffer as ArrayBuffer, q.at.buffer as ArrayBuffer, q.off.buffer as ArrayBuffer); tr.push(tile.street.lawn.buffer as ArrayBuffer); tr.push(mesh.fences.buffer as ArrayBuffer); if (tile.street.land) tr.push(tile.street.land.d.buffer as ArrayBuffer); if (tile.street.rail) tr.push(tile.street.rail.buffer as ArrayBuffer); if (tile.street.plots) tr.push(tile.street.plots.fence.buffer as ArrayBuffer, tile.street.plots.tracks.buffer as ArrayBuffer);
    // Polygons are already meshed. Send only what the simulation reads.
    const pave = packPavement(tile.sidewalks, tile.fillets, kerbTop(tile), tile.medians), lean = { ...tile, fillets: [], sidewalks: [], medians: [], ground: [], patch: [], parts: [], fronts: undefined, doors: packShops(tile), strips: undefined, pave }; tr.push(pave.d.buffer as ArrayBuffer, pave.z.buffer as ArrayBuffer, pave.ring.buffer as ArrayBuffer, pave.shape.buffer as ArrayBuffer);
    ahead(id, lean, (p, l) => (self as any).postMessage(p, l)); tr.push(gather(lean, tr)); (self as any).postMessage({ id, tile: lean, mesh, ms: performance.now() - t0 }, tr);
  } catch (e) { (self as any).postMessage({ id, error: String(e) }); } finally { clearTimeout(late); open.delete(id); }
};
