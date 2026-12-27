import { describe, expect, it } from 'vitest';
import { tapers } from '../src/core/tapers';
import { audit } from './intact';
import { drawn } from './drawn';
import { landmarkLanes } from './marksLanes';
import { loadGraph, Tiles } from './util';

/** The 30 tiles that had the most faults before December 2026. ROADS=all checks the whole map, that takes about half an hour: npm run test:roads. */
const WORST = '-2_0 -2_-6 -19_-23 12_-9 0_-4 2_4 2_-2 -1_-1 0_-2 -2_-9 -4_-2 4_4 -2_-2 4_2 4_0 -1_-8 1_-20 8_-13 -10_-14 -4_-4 0_3 5_0 -16_-18 -3_-5 -2_1 1_-2 -2_-24 2_2 7_-1 -2_2'.split(' ');
/** Pieces of road whose lane middles lie in the outline of a landmark model. It only goes down. */ const LEFT = 3;
const all = process.env.ROADS === 'all', keys = all ? undefined : WORST;
/** Places that the map data itself gets wrong and that no generator can solve. Each has its reason in docs/ROADS.md. */
const DATA = new Set(['road through a landmark model', 'deck of another road too low above the lane']);
const count = (l: { kind: string; x: number; y: number }[]) => { const c: Record<string, string[]> = {}; for (const h of l) if (!DATA.has(h.kind)) (c[h.kind] ??= []).push(`${h.x.toFixed(0)},${h.y.toFixed(0)}`); return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, `${v.length}: ${v.slice(0, 5).join(' ')}`])); };

describe('nothing stands in a lane', () => {
  it('trees, posts, lamps, rails, barriers, fences, cars, signs and columns', async () => { const { hits, seen } = await audit(keys); expect(Object.values(seen).reduce((a, b) => a + b, 0)).toBeGreaterThan(5e5); expect(count(hits)).toEqual({}); }, 3600000);
  it('landmark models on the whole map: nothing drawn in a lane, no outline where nothing is drawn, nothing left hanging, and no more outlines over a lane than before', async () => { const c = await landmarkLanes(); expect(c.drawn).toEqual([]); expect(c.bare).toEqual([]); expect(c.hanging).toEqual([]); /* 935 before the openings; what is left are outlines of low parts that solids.ts opens for the lane */ expect(c.solid.length).toBeLessThanOrEqual(LEFT); }, 900000);
  it('walls, houses, pavements and kerbs as they are drawn, more than 5 cm inside of a lane', async () => {
    const tiles = new Tiles(tapers(await loadGraph())), hits: ReturnType<typeof drawn> = [], seen: Record<string, number> = {}, list = (keys ?? [...tiles.have]).map(k => k.split('_').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [x, y] of list) { const k = `${x}_${y}`, w = tiles.world([k]); hits.push(...drawn(tiles.get(k), tiles.near(k), w, seen)); }
    expect(seen['wall of a house']).toBeGreaterThan(1e4); expect(count(hits)).toEqual({});
  }, 3600000);
});
