// The same real tiles, the same flat PBR look and the same moving boxes for both engines.
import { clearRoads, decodeTile, gunzip } from '../../src/core/tile';
import { buildTile, type Geo } from '../../src/render/mesh';
export const KEYS = ['-3_-6', '-2_-6', '-3_-5', '-2_-5'], BOXES = 500;
export async function geos() {
  const out: { pos: Float32Array; nor: Float32Array | undefined; idx: Uint32Array; c: number }[] = [];
  for (const k of KEYS) { const r = await fetch(`/world/t/${k}.json.gz`), t = clearRoads(decodeTile(JSON.parse(new TextDecoder().decode(await gunzip(await r.arrayBuffer()))))), m = buildTile(t, 1), [ti, tj] = k.split('_').map(Number), add = (g: Geo | null, c: number) => { if (!g) return; const pos = g.pos.slice(); for (let i = 0; i < pos.length; i += 3) { pos[i] += ti * 1000; pos[i + 2] -= tj * 1000; } out.push({ pos, nor: g.nor?.slice(), idx: g.idx.slice(), c }); }; add(m.ground, 0xc9b28a); add(m.road, 0x33363a); add(m.walk, 0x9a958c); add(m.wall, 0xb8b0a2); m.buildings.forEach(b => add(b, 0xd8cdb8)); }
  return out;
}
/** Time spent in JavaScript per frame. The GPU cost here is software rendering, so it says nothing about a real device. */
export async function measure(name: string, t0: number, frame: (i: number) => void, info: () => object) {
  frame(0); const first = performance.now() - t0, a: number[] = []; for (let i = 1; i <= 90; i++) { await new Promise(r => requestAnimationFrame(r)); const s = performance.now(); frame(i); a.push(performance.now() - s); } a.sort((x, y) => x - y);
  (window as any).result = { name, firstFrameMs: Math.round(first), cpuMedianMs: +a[45].toFixed(2), cpuP95Ms: +a[85].toFixed(2), ...info() };
}
