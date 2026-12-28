import { expect, test } from 'vitest';
import { SLICE, some, whole } from '../src/core/graph';
import { P } from '../src/game/content';
import { loadGraph } from './util';

test('a route search in slices finds the same way as in one go, also when another search runs in between', async () => {
  const g = await loadGraph(), s = g.snap(P.karama.x, P.karama.y)!, far = g.snap(P.hatta.x, P.hatta.y)!, near = g.snap(P.burj.x, P.burj.y)!, a = g.route(s, far)!, b = g.route(s, near)!;
  // The work of one slice is a number of roads, so a long piece cannot come back unseen. No clock here.
  const it = g.search(s, far); let n = 0, r = it.next(); while (!r.done) { n++; if (n % 7 === 0) expect(g.route(s, near)!.arcs).toEqual(b.arcs); r = it.next(); } expect(r.value!.arcs).toEqual(a.arcs); expect(r.value!.time).toBe(a.time);
  expect(SLICE).toBeLessThanOrEqual(256); expect(n, 'the way to Hatta is cut into many slices').toBeGreaterThan(100);
  // One picture of it: no more than its slices, and none after its time, whatever the clock of this machine does.
  let t = 0, c = 0; const slow = { next: () => { c++; t += 3; return { done: false } as const; } } as never; expect(some(slow, () => {}, 16, 4, () => t)).toBe(true); expect(c).toBe(2); c = 0; expect(some(slow, () => {}, 5, Infinity, () => t)).toBe(true); expect(c).toBe(5);
  // Given up half way: the next search is not disturbed.
  const lost = g.search(s, far); for (let i = 0; i < 9; i++) lost.next(); lost.return(null); expect(g.route(s, near)!.arcs).toEqual(b.arcs);
  expect(whole(g.searchVia([s, near, far]))!.length).toBeGreaterThan(a.length); expect(whole(g.choices(s, near))[0].arcs).toEqual(b.arcs);
}, 120000);
