import { expect, test } from 'vitest';
import { EF, type Edge, type Tile } from '../src/core/types';
import { areaOf, fewer, land, outlines, straighten, type Soil } from '../src/render/turf';
import { loadTile } from './util';

const cells = (rows: string[]) => (i: number, j: number) => rows[j]?.[i] === '#';

test('the outline of cells has the area of the cells, holes run the other way', () => {
  const rows = ['####', '#..#', '####'], r = outlines(cells(rows), 4); expect(r.length).toBe(2);
  expect(r.map(areaOf).sort((a, b) => a - b)).toEqual([-2, 12]);
});

test('cells that touch at a corner keep two outlines', () => { const r = outlines(cells(['#.', '.#']), 2); expect(r.length).toBe(2); for (const o of r) expect(areaOf(o)).toBe(1); });

test('a staircase becomes a few straight lines close to it', () => {
  const r = outlines((i, j) => j <= i, 20), f = fewer(r[0], 1.5); expect(r[0].length / 2).toBeGreaterThan(30); expect(f.length / 2).toBeLessThan(7); expect(Math.abs(areaOf(f) - areaOf(r[0]))).toBeLessThan(25);
});

test('sides turn to the road when they nearly run with it', () => {
  const o = straighten([0, 0, 40, 4, 38, 30, -2, 27], () => 0); for (let i = 0; i < o.length; i += 2) { const j = (i + 2) % o.length, dx = Math.abs(o[j] - o[i]), dy = Math.abs(o[j + 1] - o[i + 1]); expect(Math.min(dx, dy)).toBeLessThan(.01); }
});

test('a lawn reaches the kerb and never the road', async () => {
  const t = await loadTile('-3_-5'), N = 1000, lawn = new Uint8Array(N * N), q: Soil = { lush: () => 1, kind: () => 1, need: () => .3, hard: () => false, busy: () => false, sure: [] }, l = land(t as Tile, lawn, q); expect(l.d.length).toBe(N * N * 2); let on = 0, bad = 0;
  for (const v of lawn) if (v === 1) on++; expect(on).toBeGreaterThan(N * N * .3);
  for (const e of t.edges as Edge[]) { if (e.flags & (EF.TUNNEL | EF.COVERED) || e.o.some(v => v > 1)) continue; for (let i = 0; i < e.x.length; i++) { const x = Math.floor(e.x[i] - t.ox), y = Math.floor(e.y[i] - t.oy); if (x < 0 || y < 0 || x >= N || y >= N) continue; if (lawn[y * N + x] || l.d[(y * N + x) * 2] > 128) bad++; } }
  expect(bad).toBe(0);
});

test('bare soil is marked for weeds and stones only where the land use says so', async () => {
  const t = await loadTile('-3_-5'), q = (kind: number): Soil => ({ lush: () => 0, kind: () => kind, need: () => .3, hard: () => false, busy: () => false, sure: [] }), n = (k: number) => { const l = new Uint8Array(1e6); land(t as Tile, l, q(k)); return l.reduce((a, v) => a + +(v === 3), 0); };
  expect(n(2)).toBeGreaterThan(50000); expect(n(8)).toBe(0);
});
