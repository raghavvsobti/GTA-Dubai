import type { Gate } from '../src/core/salik';
import { layoutPortal, placeNotice } from '../src/core/salik';
import { planGuides, thin } from '../src/core/guideSigns';
import { layoutLimits } from '../src/core/limitSigns';
import type { RoadGraph } from '../src/core/graph';
import { Rail } from '../src/core/rail';
import { tapers } from '../src/core/tapers';
import type { World } from '../src/core/world';
import { follow, type Seen, type Way } from '../tools/boardRules';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dress } from './dressed';
import { loadGraph, loadWorld, square } from './util';

/** A part of the city with everything that a billboard must respect: landmarks, metro, signs, toll gates. */
export type Sign = Seen & { way(): Way[] };
export interface City { w: World; g: RoadGraph; rail: Rail; signs: Sign[] }
const pub = new URL('../public/world/', import.meta.url), man = JSON.parse(readFileSync(new URL('manifest.json', pub), 'utf8')) as { salik: Gate[]; tiles: string[] }, have = new Set(man.tiles); let G: RoadGraph | null = null, J: ReturnType<typeof tapers> | null = null, R: Rail | null = null;
export async function cityAt(x: number, y: number, r: number): Promise<City> {
  if (!G) { G = await loadGraph(); G.setSalik(man.salik); J = tapers(G); R = new Rail(JSON.parse(gunzipSync(readFileSync(new URL('rail.json.gz', pub))).toString())); }
  const w = await loadWorld(square(Math.floor((x - r) / 1000), Math.floor((y - r) / 1000), Math.floor((x + r) / 1000), Math.floor((y + r) / 1000)).filter(k => have.has(k)), J); dress(w, G); const signs: Sign[] = [], back = (e: number, dir: 1 | -1, s: number) => { let l: Way[] | null = null; return () => l ??= follow(w, w.edges.get(e)!, dir, s, 200, true); };
  for (const q of thin(planGuides(w, G.names))) if (w.edges.has(q.edge)) for (const p of q.panels) signs.push({ x: q.x + Math.sin(q.h) * p.lat, y: q.y - Math.cos(q.h) * p.lat, z: q.z + (q.under + q.top) / 2, h: q.h, name: `board ${q.key}`, way: back(q.edge, q.dir, q.s) });
  for (const t of w.tiles.values()) for (const b of layoutLimits(w, t)) { let e0 = null, d0 = 14; for (const e of w.edgesNear(b.x, b.y)) { const p = w.project(e, b.x, b.y); if (p.d < d0 && p.over < 1 && Math.abs(Math.cos(p.h - b.heading)) > .9) { d0 = p.d; e0 = { e, s: p.s, dir: (Math.cos(p.h - b.heading) > 0 ? 1 : -1) as 1 | -1 }; } } if (e0) signs.push({ x: b.x, y: b.y, z: b.z + b.up, h: b.heading, name: 'limit', way: back(e0.e.id, e0.dir, e0.dir === 1 ? e0.s : e0.e.len - e0.s) }); }
  for (const g of man.salik) { for (const q of g.gantries) { const p = layoutPortal(w, q), e = q.edges[0]; if (p) for (const l of p.lanes) signs.push({ x: q.x + Math.sin(q.h) * l.lat, y: q.y - Math.cos(q.h) * l.lat, z: p.hi + 7, h: q.h, name: `gate ${g.name}`, way: back(e[0], e[1], e[2]) }); } for (const n of g.boards) if (w.edges.has(n.edge)) { const p = placeNotice(w, n, 1.8); if (p) signs.push({ x: p.x, y: p.y, z: p.z + 3.75, h: p.h, name: `notice ${g.name}`, way: back(n.edge, n.dir, n.s) }); } }
  for (const t of w.tiles.values()) for (const c of t.signals) for (const a of c.ap) { const e = w.edges.get(a.edge); if (e) { const p = w.at(e, a.dir, a.s, 0); signs.push({ x: p.x, y: p.y, z: p.z + 5.5, h: p.h, name: 'signal', way: back(a.edge, a.dir, a.s) }); } }
  return { w, g: G, rail: R!, signs };
}
export const signsNear = (c: City, x: number, y: number, r: number) => c.signs.filter(s => Math.hypot(s.x - x, s.y - y) < r);
