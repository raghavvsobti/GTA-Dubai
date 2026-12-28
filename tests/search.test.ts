import { expect, test } from 'vitest';
import { loadGraph } from './util';

/** A route over the city is searched in small pieces while the car drives. It has to be the same route, also when another search runs in between. */
test('a search in pieces finds the same way', async () => {
  const g = await loadGraph(), at = (x: number, y: number) => g.snap(x, y)!, K = at(460, 330), B = at(-2650, -5300), M = at(-19000, -18000);
  for (const [pts, opt] of [[[K, M], {}], [[K, B, M], {}], [[M, K], { avoidTolls: true }], [[B, K], { avoidHighways: true }]] as const) {
    const via = pts.length > 2, want = via ? g.routeVia([...pts], opt)! : g.route(pts[0], pts[1], opt)!, q = via ? g.searchVia([...pts], opt) : g.search(pts[0], pts[1], opt); let steps = 0, r = q.next();
    while (!r.done) { if (++steps === 2) expect(g.route(B, K)).not.toBeNull(); /* the traffic asks for a way too */ expect(steps).toBeLessThan(20000); r = q.next(); }
    expect(steps).toBeGreaterThan(2); expect(r.value!.arcs).toEqual(want.arcs); expect(r.value!.time).toBe(want.time);
  }
});
