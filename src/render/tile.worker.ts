import { clearRoads, decodeTile, gunzip } from '../core/tile';
import { taperTile, type Tapers } from '../core/tapers';
import { buildTile, paintSplat, type Geo } from './mesh';
import { layoutStreet } from './streetLayout';

/** Satellite picture of the tile, 128 by 256: surface colour above, greenery below. Null when the browser has no canvas in workers or the file cannot be read. */
async function city(url: string): Promise<{ roofs: Uint8ClampedArray; green: Uint8Array } | null> {
  try {
    if (typeof OffscreenCanvas === 'undefined') return null; const r = await fetch(url); if (!r.ok) return null; const b = await createImageBitmap(await r.blob()), g = new OffscreenCanvas(128, 256).getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); b.close();
    const d = g.getImageData(0, 128, 128, 128).data, green = new Uint8Array(128 * 128); for (let i = 0; i < green.length; i++) green[i] = d[i * 4 + 1]; return { roofs: g.getImageData(0, 0, 128, 128).data, green };
  } catch { return null; }
}

/** Places where the lane count of a motorway changes, for all tiles. */ let joints: Tapers | null = null;
self.onmessage = async (ev: MessageEvent<{ id: number; url: string; city: string; detail: number; splat: number; tapers?: Tapers }>) => {
  if (ev.data.tapers) { joints = ev.data.tapers; return; } const { id, url, city: cityUrl, detail, splat } = ev.data;
  try {
    const seen = city(cityUrl), r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`);
    const zip = await r.arrayBuffer(); (self as any).postMessage({ id, fetched: true });
    const raw = await gunzip(zip), tile = clearRoads(taperTile(decodeTile(JSON.parse(new TextDecoder().decode(raw))), joints));
    const sat = await seen, t0 = performance.now(), mesh = buildTile(tile, detail, sat?.roofs ?? null); tile.street = layoutStreet(tile, sat?.green ?? null); mesh.splat = paintSplat(tile, splat, sat?.green ?? null);
    const tr: Transferable[] = []; const add = (g: Geo | null) => { if (!g) return; tr.push(g.pos.buffer as ArrayBuffer, g.idx.buffer as ArrayBuffer); if (g.nor) tr.push(g.nor.buffer as ArrayBuffer); for (const k in g.attrs) tr.push(g.attrs[k].data.buffer as ArrayBuffer); };
    [mesh.ground, mesh.water, mesh.road, mesh.walk, mesh.wall, mesh.decal, ...mesh.buildings].forEach(add); if (mesh.splat) tr.push(mesh.splat); for (const c of mesh.balconies) tr.push(c.m.buffer as ArrayBuffer, c.c.buffer as ArrayBuffer, c.t.buffer as ArrayBuffer);
    for (const q of [tile.street.cars, tile.street.bays, tile.street.items]) tr.push(q.d.buffer as ArrayBuffer, q.at.buffer as ArrayBuffer, q.off.buffer as ArrayBuffer); tr.push(tile.street.lawn.buffer as ArrayBuffer); if (tile.street.plots) tr.push(tile.street.plots.fence.buffer as ArrayBuffer, tile.street.plots.tracks.buffer as ArrayBuffer);
    // Polygons are already meshed. Send only what the simulation reads.
    const lean = { ...tile, fillets: [], sidewalks: [], medians: [], ground: [], patch: [], parts: [] };
    (self as any).postMessage({ id, tile: lean, mesh, ms: performance.now() - t0 }, tr);
  } catch (e) { (self as any).postMessage({ id, error: String(e) }); }
};
