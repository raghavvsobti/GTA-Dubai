import { clearRoads, decodeTile, gunzip } from '../core/tile';
import { buildTile, paintSplat, type Geo } from './mesh';

self.onmessage = async (ev: MessageEvent<{ id: number; url: string; detail: number; splat: number }>) => {
  const { id, url, detail, splat } = ev.data;
  try {
    const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`);
    const raw = await gunzip(await r.arrayBuffer()), tile = clearRoads(decodeTile(JSON.parse(new TextDecoder().decode(raw))));
    const t0 = performance.now(), mesh = buildTile(tile, detail); mesh.splat = paintSplat(tile, splat);
    const tr: Transferable[] = []; const add = (g: Geo | null) => { if (!g) return; tr.push(g.pos.buffer as ArrayBuffer, g.idx.buffer as ArrayBuffer); if (g.nor) tr.push(g.nor.buffer as ArrayBuffer); for (const k in g.attrs) tr.push(g.attrs[k].data.buffer as ArrayBuffer); };
    [mesh.ground, mesh.water, mesh.road, mesh.walk, mesh.wall, mesh.decal, ...mesh.buildings].forEach(add); if (mesh.splat) tr.push(mesh.splat);
    // Polygons are already meshed. Send only what the simulation reads.
    const lean = { ...tile, fillets: [], sidewalks: [], medians: [], ground: [], patch: [], parts: [] };
    (self as any).postMessage({ id, tile: lean, mesh, ms: performance.now() - t0 }, tr);
  } catch (e) { (self as any).postMessage({ id, error: String(e) }); }
};
