import type { RoadGraph } from './graph';
import { Cls, EF, type Dir } from './types';

/** What to call the road under the car. `road` is the piece itself, the others describe a road the map has no name for by the named roads it leads to. */
export interface RoadLabel { kind: 'road' | 'ramp' | 'roundabout' | 'service' | 'street' | 'track'; /** edges whose names fill the text, best first */ by: number[] }

const REACH = 4000, STEPS = 400;
const cache = new WeakMap<RoadGraph, Map<number, RoadLabel>>();

/** Every road gets a label. The map names 38 % of the network by length, nearly all big roads. A ramp, a roundabout or a back street often has no name in reality either. */
export function roadLabel(g: RoadGraph, e: number, dir: Dir = 1): RoadLabel {
  if (g.roadName(e)) return { kind: 'road', by: [e] };
  let m = cache.get(g); if (!m) cache.set(g, m = new Map()); const key = e * 2 + (dir === 1 ? 0 : 1), old = m.get(key); if (old) return old;
  const f = g.flags[e], c = g.cls[e], kind = f & EF.ROUNDABOUT ? 'roundabout' : f & EF.LINK ? 'ramp' : c === Cls.SERVICE ? 'service' : c === Cls.TRACK ? 'track' : 'street';
  let by = kind === 'ramp' ? leads(g, e, dir, true) : []; if (!by.length) by = leads(g, e, dir, false);
  // Cut-off streets and desert tracks: the nearest named road as the crow flies.
  if (!by.length) { const n = g.a[e], q = g.snap(g.nx[n] / 10, g.ny[n] / 10, { named: true, radius: 6000 }); if (q) by = [q.edge]; }
  // A roundabout is known by its biggest road. A ramp that splits shows both ends. Everything else belongs to the nearest road.
  const r: RoadLabel = { kind, by: kind === 'roundabout' ? by.sort((a, b) => g.cls[a] - g.cls[b]).slice(0, 1) : by.slice(0, kind === 'ramp' ? 2 : 1) };
  if (m.size > 4000) m.clear(); m.set(key, r); return r;
}

/** Named roads ahead, nearest first, one piece per name. `links` keeps the search on ramps. */
function leads(g: RoadGraph, e: number, dir: Dir, links: boolean): number[] {
  const out: number[] = [], names = new Set<string>(), seen = new Set<number>([e]), heap: [number, number][] = [[0, dir === 1 ? g.b[e] : g.a[e]]]; if (!links && !(g.flags[e] & EF.ONEWAY)) heap.push([0, dir === 1 ? g.a[e] : g.b[e]]);
  for (let n = 0; heap.length && n < STEPS && out.length < 6; n++) {
    let k = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[k][0]) k = i; const [d, node] = heap.splice(k, 1)[0]; if (d > REACH) break;
    for (const a of g.outArcs(node)) { const q = a >> 1; if (seen.has(q)) continue; seen.add(q); const name = g.roadName(q); if (name && !(g.flags[q] & EF.LINK)) { if (!names.has(name)) { names.add(name); out.push(q); } continue; } if (links && !(g.flags[q] & EF.LINK)) continue; heap.push([d + g.len[q] / 100, a & 1 ? g.a[q] : g.b[q]]); }
  }
  return out;
}
