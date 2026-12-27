import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { afterAll, expect, test } from 'vitest';
import { tapers } from '../../src/core/tapers';
import { World } from '../../src/core/world';
import { buildManeuvers } from '../../src/core/guidance';
import { Autopilot } from '../../src/game/autopilot';
import { JOURNEYS } from '../../src/game/content';
import { Drive } from '../../src/game/drive';
import { dress } from '../dressed';
import { loadGraph, loadTile } from '../util';

/** Every mission once, and the first demonstration with eight more traffic patterns. */
const RUNS = [...JOURNEYS.map(m => ({ m, seed: 7, id: m.id })), ...[1, 2, 3, 4, 5, 6, 8, 9].map(seed => ({ m: JOURNEYS.find(m => m.id === 'karama-burj')!, seed, id: `karama-burj traffic ${seed}` }))];
/** What the high quality tier puts on the road, see TIERS in src/render/scene.ts. */
const CARS = 160, PEOPLE = 110, SHARDS = 4;
const file = (i: number) => `test-results/missions.${i}.txt`;

/** Slow: drives every journey mission from start to finish with live traffic. Run with `npm run test:missions`. Four files share the work, one per core. The results go to test-results/missions.txt. */
export function shard(i: number) {
  const mine = RUNS.filter((_, k) => k % SHARDS === i), rows = new Map<string, string>();
  afterAll(() => { mkdirSync('test-results', { recursive: true }); writeFileSync(file(i), mine.map(q => rows.get(q.id) ?? `${q.id}: did not finish`).join('\n') + '\n'); const all = readdirSync('test-results').filter(f => /^missions\.\d\.txt$/.test(f)).sort(); writeFileSync('test-results/missions.txt', all.map(f => readFileSync(`test-results/${f}`, 'utf8')).join('')); });
  for (const { m, seed, id } of mine) test(`${id} can be driven to the end`, async () => {
    const g = await loadGraph(), joints = tapers(g), man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')), have = new Set<string>(man.tiles), w = new World(); for (const q of man.salik) for (const e of q.edges) g.tolls.set(e, q.name);
    const s = [m.from, ...(m.via ?? []), m.to].map(p => g.snap(p.x, p.y)!); s[0] = g.leaving(s[0], s[1]); const r = s.length > 2 ? g.routeVia(s)! : g.route(s[0], s[1])!, b = s.at(-1)!;
    let had = ''; const near = async (x: number, y: number) => {
      for (let i = Math.floor((x - 700) / 1000); i <= Math.floor((x + 700) / 1000); i++) for (let j = Math.floor((y - 700) / 1000); j <= Math.floor((y + 700) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !w.tiles.has(k)) w.add(await loadTile(k, joints)); }
      for (const k of [...w.tiles.keys()]) { const [i, j] = k.split('_').map(Number); if (Math.hypot(i * 1000 + 500 - x, j * 1000 + 500 - y) > 2600) w.remove(k); }
      const now = [...w.tiles.keys()].join(); if (now !== had) { had = now; dress(w, g); }
    };
    await near(s[0].x, s[0].y); const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'navigate', mission: null, route: r, dest: { x: b.x, y: b.y }, via: m.via, density: m.density ?? 'normal', maxTraffic: CARS, seed }); d.traffic.people = PEOPLE; expect(d.placeAt(s[0])).toBe(true); d.fill();
    const ap = new Autopilot(d), log: string[] = [], bad: string[] = []; let still = 0;
    for (let n = 1; !d.arrived && d.t < 9000 && still < 200; n++) { d.step(1 / 30, ap.controls(1 / 30), { wet: 0, night: false }); still = d.car.vx < .3 ? still + 1 / 30 : 0; if (n % 30 === 0) await near(d.car.x, d.car.y); for (const e of d.events) if (e.t === 'finding' && e.f.severity !== 'minor') { const l = `${d.t.toFixed(0)} s ${e.f.det}: ${e.f.detail}`; log.push(l); if (e.f.severity === 'critical' || e.f.det === 'collision') bad.push(l); } d.events.length = 0; }
    const o = d.monitor.overall(); rows.set(id, `${id}: route ${(r.length / 1000).toFixed(1)} km, ${Math.round(r.time / 60)} min, ${buildManeuvers(g, r).filter(q => q.kind !== 'arrive').length} decisions, gates ${r.tolls.join(' + ') || 'none'}; drove ${(d.monitor.dist / 1000).toFixed(1)} km, ${(d.t / 60).toFixed(0)} min, score ${o.score} ${o.grade}, reroutes ${d.reroutes}${log.length ? '\n   ' + log.join('\n   ') : ''}${d.gaveWay.map(q => `\n   a solid gave way on road ${q.edge} at ${q.s.toFixed(0)} m, ${q.x.toFixed(0)}, ${q.y.toFixed(0)}`).join('')}`);
    const c = d.car, q = d.pos, say = `${id} ends at ${c.x.toFixed(0)}, ${c.y.toFixed(0)} (road ${q ? `${q.edge.id}, lane ${q.lane}, ${q.s.toFixed(0)} of ${q.edge.len.toFixed(0)} m` : 'none'}) after ${d.t.toFixed(0)} s and ${(d.monitor.dist / 1000).toFixed(1)} of ${(r.length / 1000).toFixed(1)} km, still for ${still.toFixed(0)} s, ${d.reroutes} reroutes, held up by: ${ap.note || 'nothing'}; in front: ${d.traffic.agents.map(a => ({ a, f: (a.x - c.x) * Math.cos(c.heading) + (a.y - c.y) * Math.sin(c.heading), l: Math.abs((a.y - c.y) * Math.cos(c.heading) - (a.x - c.x) * Math.sin(c.heading)) })).filter(o => o.f > 0 && o.f < 60 && o.l < 6).sort((a, b) => a.f - b.f).slice(0, 8).map(({ a, f }) => { const k = a.claims.find(o => !o.go); return `${a.kind} ${a.id} at ${f.toFixed(0)} m, road ${a.edge.id}, waits ${a.wait.toFixed(0)} s${k ? ` for junction ${k.w.zone.id} (${k.why})` : ''}${a.by ? ` and for ${a.by.id}` : ''}`; }).join('; ') || 'nobody'}`;
    expect(d.arrived, say).toBe(true); expect(d.reroutes, say).toBeLessThanOrEqual(3); expect(d.monitor.dist, say).toBeLessThan(r.length * 1.25); expect(bad).toEqual([]); expect(d.gaveWay).toEqual([]);
  }, 600000);
}
