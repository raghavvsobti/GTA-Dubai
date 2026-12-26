import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import { decodeTile, gunzip } from '../src/core/tile';
import { Traffic, type PlayerState } from '../src/core/traffic';
import { EF } from '../src/core/types';
import type { World } from '../src/core/world';
import { layoutLimits } from '../src/core/limitSigns';
import { bin, loadGraph, loadWorld } from './util';

interface Raceway { osm: number; name: string; pit: boolean; oneway: boolean; width: number; width_estimated: boolean; ring: boolean; length: number; edges: number[] }
const man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')) as { raceways: Raceway[]; tiles: string[] }, all = man.raceways.flatMap(r => r.edges);
let g: RoadGraph, w: World; beforeAll(async () => { g = await loadGraph(); const near = new Set(all.flatMap(e => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => `${g.tx[e] + i}_${g.ty[e] + j}`)))); w = await loadWorld(man.tiles.filter(k => near.has(k))); });

test('the circuit is a closed lap with a pit lane', () => {
  const c = man.raceways.find(r => r.ring)!, L = c.edges.map(e => w.edges.get(e)!); expect(c.name).toBe('Dubai Autodrome'); expect(c.length).toBeGreaterThan(3000); expect(man.raceways.some(r => r.pit)).toBe(true);
  L.forEach((e, i) => { expect(e.b).toBe(L[(i + 1) % L.length].a); expect(e.flags & EF.RACEWAY).toBeTruthy(); expect(e.flags & EF.ONEWAY).toBeTruthy(); });
});
test('no route uses a race track, and nobody is sent to one', () => {
  const race = new Set(all); for (let e = 0; e < g.m; e++) expect(!!(g.flags[e] & EF.RACEWAY)).toBe(race.has(e));
  for (let n = 0; n < g.n; n++) for (const a of g.outArcs(n)) if (race.has(a >> 1)) throw new Error(`node ${n} leads to raceway ${a >> 1}`);
  for (const e of all) { const p = w.at(w.edges.get(e)!, 1, w.edges.get(e)!.len / 2, 0), s = g.snap(p.x, p.y, { radius: 4000 }); expect(s).toBeTruthy(); expect(race.has(s!.edge)).toBe(false); }
});
test('traffic and walkers stay away, and no limit board stands there', () => {
  const race = new Set(all), r = man.raceways.find(q => q.ring)!;
  for (const id of [r.edges[0], r.edges[r.edges.length >> 1]]) { const e = w.edges.get(id)!, q = w.at(e, 1, e.len / 2, 0), p = { x: q.x, y: q.y, z: q.z, h: q.h, v: 0, len: 4.6, wid: 1.9, ind: 0, pos: null } as PlayerState, tr = new Traffic(w, 5); tr.max = 40; tr.people = 20; tr.density = 'normal';
    for (let i = 0; i < 900; i++) { tr.step(1 / 30, p, !i); for (const a of tr.agents) if (race.has(a.edge.id)) throw new Error(`car on raceway ${a.edge.id}`); for (const a of tr.peds) if (race.has(a.e.id)) throw new Error(`walker on raceway ${a.e.id}`); } expect(tr.agents.length).toBeGreaterThan(0); }
  for (const t of w.tiles.values()) for (const b of layoutLimits(w, t)) expect(race.has(b.edge)).toBe(false);
});
describe('tiles', () => {
  test('a tile from before the race tracks reads as it did', async () => {
    const j = JSON.parse(new TextDecoder().decode(await gunzip(await bin(`t/${w.edges.get(all[0])!.tile}.json.gz`)))), now = decodeTile(j), old = decodeTile({ ...j, e: j.e.filter((e: number[]) => !(e[4] & 512)) });
    expect(old.edges.length).toBeGreaterThan(0); expect(now.edges.filter(e => !(e.flags & EF.RACEWAY))).toEqual(old.edges); expect(now.edges.length).toBeGreaterThan(old.edges.length);
  });
});
