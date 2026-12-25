import { expect, test } from 'vitest';
import { Traffic } from '../src/core/traffic';
import { World } from '../src/core/world';
import { loadTile } from './util';

/** People use pavements and crossings. A pavement of one road may lie on the next road, at junctions and beside motorways. */
test.each([['Sheikh Zayed Road', -1650, -2950], ['Al Karama', 460, 330], ['Dubai Marina', -15600, -17300]] as const)('nobody walks on a carriageway: %s', async (_, x, y) => {
  const w = new World(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) await loadTile(`${Math.floor(x / 1000) + i}_${Math.floor(y / 1000) + j}`).then(t => w.add(t)).catch(() => {});
  const tr = new Traffic(w, 5); tr.density = 'normal'; tr.max = 5; let n = 0, on = 0;
  for (let s = 0; s < 800; s++) {
    tr.step(1 / 10, { x, y, z: w.terrain(x, y), h: 0, v: 0, pos: null, len: 4.8, wid: 1.9 } as never); if (s % 40) continue;
    for (const q of tr.peds) { n++; if (!q.cross && w.edgesNear(q.x, q.y).some(e => { if (e.cls > 7) return false; const p = w.project(e, q.x, q.y); return Math.abs(p.lat) < e.hw - .3 && p.s > .5 && p.s < e.len - .5 && Math.abs(w.at(e, 1, p.s, p.lat).z - q.z) < 2; })) on++; }
  }
  expect(n).toBeGreaterThan(300); expect(on).toBe(0);
});
