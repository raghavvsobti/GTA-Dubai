import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, expect, test } from 'vitest';
import { World } from '../../src/core/world';
import { buildManeuvers } from '../../src/core/guidance';
import { Autopilot } from '../../src/game/autopilot';
import { JOURNEYS } from '../../src/game/content';
import { Drive } from '../../src/game/drive';
import { loadGraph, loadTile } from '../util';

/** Every mission once, and the first demonstration with eight more traffic patterns. */
const RUNS = [...JOURNEYS.map(m => ({ m, seed: 7, id: m.id })), ...[1, 2, 3, 4, 5, 6, 8, 9].map(seed => ({ m: JOURNEYS.find(m => m.id === 'karama-burj')!, seed, id: `karama-burj traffic ${seed}` }))];
const rows = new Map<string, string>(); afterAll(() => { mkdirSync('test-results', { recursive: true }); writeFileSync('test-results/missions.txt', RUNS.map(q => rows.get(q.id) ?? `${q.id}: did not finish`).join('\n') + '\n'); });

/** Slow: drives every journey mission from start to finish with live traffic. Run with `npm run test:missions`. The results go to test-results/missions.txt. */
for (const { m, seed, id } of RUNS) test.concurrent(`${id} can be driven to the end`, async () => {
  const g = await loadGraph(), man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')), have = new Set<string>(man.tiles), w = new World(); for (const q of man.salik) for (const e of q.edges) g.tolls.set(e, q.name);
  const s = [m.from, ...(m.via ?? []), m.to].map(p => g.snap(p.x, p.y)!); s[0] = g.leaving(s[0], s[1]); const r = s.length > 2 ? g.routeVia(s)! : g.route(s[0], s[1])!, b = s.at(-1)!;
  const near = async (x: number, y: number) => {
    for (let i = Math.floor((x - 700) / 1000); i <= Math.floor((x + 700) / 1000); i++) for (let j = Math.floor((y - 700) / 1000); j <= Math.floor((y + 700) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !w.tiles.has(k)) w.add(await loadTile(k)); }
    for (const k of [...w.tiles.keys()]) { const [i, j] = k.split('_').map(Number); if (Math.hypot(i * 1000 + 500 - x, j * 1000 + 500 - y) > 2600) w.remove(k); }
  };
  await near(s[0].x, s[0].y); const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'navigate', mission: null, route: r, dest: { x: b.x, y: b.y }, via: m.via, density: m.density ?? 'normal', maxTraffic: seed === 7 ? 48 : 70, seed }); expect(d.placeAt(s[0])).toBe(true); d.fill();
  const ap = new Autopilot(d), log: string[] = []; let still = 0;
  for (let n = 1; !d.arrived && d.t < 9000 && still < 200; n++) { d.step(1 / 30, ap.controls(1 / 30), { wet: 0, night: false }); still = d.car.vx < .3 ? still + 1 / 30 : 0; if (n % 30 === 0) await near(d.car.x, d.car.y); for (const e of d.events) if (e.t === 'finding' && e.f.severity !== 'minor') log.push(`${d.t.toFixed(0)} s ${e.f.det}: ${e.f.detail}`); d.events.length = 0; }
  const o = d.monitor.overall(); rows.set(id, `${id}: route ${(r.length / 1000).toFixed(1)} km, ${Math.round(r.time / 60)} min, ${buildManeuvers(g, r).filter(q => q.kind !== 'arrive').length} decisions, gates ${r.tolls.join(' + ') || 'none'}; drove ${(d.monitor.dist / 1000).toFixed(1)} km, ${(d.t / 60).toFixed(0)} min, score ${o.score} ${o.grade}, reroutes ${d.reroutes}${log.length ? '\n   ' + log.join('\n   ') : ''}`);
  expect(d.arrived).toBe(true); expect(d.reroutes).toBeLessThanOrEqual(3); expect(d.monitor.dist).toBeLessThan(r.length * 1.25);
}, 600000);
