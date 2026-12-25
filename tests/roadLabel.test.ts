import { expect, test } from 'vitest';
import { roadLabel } from '../src/core/roadLabel';
import { EF } from '../src/core/types';
import { loadGraph } from './util';

test('every road in the emirate has a label and a limit', async () => {
  const g = await loadGraph(); let km = 0, known = 0;
  for (let e = 0; e < g.m; e += 7) { const l = roadLabel(g, e, 1), d = g.len[e] / 1e5; km += d; if (l.by.length) known += d; expect(g.speed[e], `limit of ${e}`).toBeGreaterThan(0); for (const q of l.by) expect(g.roadName(q)).not.toBe(''); if (l.kind === 'road') expect(l.by).toEqual([e]); if (g.flags[e] & EF.ROUNDABOUT && !g.roadName(e)) expect(l.kind).toBe('roundabout'); }
  expect(known / km).toBeGreaterThan(.99);
}, 120000);

test('a ramp is known by the road it leads to', async () => {
  const g = await loadGraph(); let seen = 0;
  for (let e = 0; e < g.m && seen < 200; e++) { if (!(g.flags[e] & EF.LINK) || !(g.flags[e] & EF.ONEWAY) || g.roadName(e)) continue; const next = [...g.outArcs(g.b[e])].map(a => a >> 1); if (next.length !== 1 || !g.roadName(next[0]) || g.flags[next[0]] & EF.LINK) continue; seen++; const l = roadLabel(g, e, 1); expect(l.kind).toMatch(/ramp|roundabout/); expect(g.roadName(l.by[0])).toBe(g.roadName(next[0])); }
  expect(seen).toBe(200);
}, 60000);
