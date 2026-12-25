import { writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { P } from '../src/game/content';
import { buildTile } from '../src/render/mesh';
import { loadGraph, loadTile, loadWorld, square } from './util';

/** Wide budgets that catch a tenfold slowdown, not noise. PERF=file writes the numbers. */
test('tiles mesh within budget and leave nothing behind', async () => {
  const keys = square(-4, -7, 1, 1), ms: number[] = [], tri: number[] = []; for (const k of keys) { const t = await loadTile(k), a = performance.now(), m = buildTile(t, 1); ms.push(performance.now() - a); tri.push([m.ground, m.road, m.walk, m.wall, m.decal, ...m.buildings].reduce((n, g) => n + (g ? g.idx.length / 3 : 0), 0)); }
  ms.sort((a, b) => a - b); tri.sort((a, b) => a - b); const w = await loadWorld(square(-4, -7, -1, -4)), t0 = performance.now(); let hits = 0; for (let i = 0; i < 20000; i++) if (w.locate(-3900 + (i * 37) % 3800, -6900 + (i * 91) % 3800, 2, 0)) hits++; const loc = (performance.now() - t0) / 20000 * 1000;
  for (const k of [...w.tiles.keys()]) w.remove(k); expect(w.tiles.size).toBe(0); expect(w.edges.size).toBe(0); expect(w.nodes.size).toBe(0); expect(w.edgesNear(-2000, -5000).length + w.buildingsNear(-2000, -5000).length).toBe(0);
  const g0 = performance.now(), g = await loadGraph(), g1 = performance.now(), S = (p: { x: number; y: number }) => g.snap(p.x, p.y)!, r0 = performance.now(); expect(g.route(S(P.karama), S(P.burj))).toBeTruthy(); const r1 = performance.now(); expect(g.route(S(P.festival), S(P.hatta))).toBeTruthy(); const r2 = performance.now();
  const o = { tiles: ms.length, meshMedianMs: ms[ms.length >> 1], meshMaxMs: ms.at(-1), trisMedian: tri[tri.length >> 1], trisMax: tri.at(-1), locateUs: loc, onRoad: hits / 20000, graphLoadMs: g1 - g0, routeCityMs: r1 - r0, routeHattaMs: r2 - r1 }; if (process.env.PERF) writeFileSync(process.env.PERF, JSON.stringify(o, null, 1));
  expect(o.meshMedianMs).toBeLessThan(400); expect(loc).toBeLessThan(200); expect(o.routeHattaMs).toBeLessThan(2500);
}, 60000);
