import { beforeAll, describe, expect, test } from 'vitest';
import { decodeTile, gunzip } from '../src/core/tile';
import type { Tile } from '../src/core/types';
import { NARROW, slivers } from '../src/render/slivers';
import { bin } from './util';

/** The thin strips of ground between two arms of one street, first seen in 10b Street in Al Karama. */
describe('strips between two arms of a street', () => {
  let t: Tile; beforeAll(async () => { t = decodeTile(JSON.parse(new TextDecoder().decode(await gunzip(await bin('t/0_0.json.gz'))))); });
  test('the split of 10b Street is paved', () => { const l = slivers(t).filter(q => Math.hypot(q.e.x[0] - 495, q.e.y[0] - 393) < 45); expect(l.length).toBeGreaterThan(0); expect(Math.max(...l.map(q => q.rows.length))).toBeGreaterThan(8); });
  test('where the arms lie over each other the strip covers the inner edge of both', () => { const { e, rows } = slivers(t).filter(q => Math.hypot(q.e.x[0] - 495, q.e.y[0] - 393) < 45).sort((a, b) => b.rows.length - a.rows.length)[0], near = rows.filter(r => Math.hypot(r.x0 - 497, r.y0 - 398) < 6); expect(near.length).toBeGreaterThan(1); for (const r of near) expect(Math.hypot(r.x1 - r.x0, r.y1 - r.y0)).toBeGreaterThan(e.hw - 1.2); });
  test('only narrow strips, and all faces look up', () => {
    const all = slivers(t); expect(all.length).toBeGreaterThan(0);
    for (const { e, rows } of all) for (let i = 0; i < rows.length; i++) { const a = rows[i], w = Math.hypot(a.x1 - a.x0, a.y1 - a.y0); expect(w).toBeLessThan(Math.max(NARROW, 2 * e.hw) + 3.5); if (!i) continue; const p = rows[i - 1], fx = (a.x0 + a.x1 - p.x0 - p.x1) / 2, fy = (a.y0 + a.y1 - p.y0 - p.y1) / 2; if (Math.hypot(fx, fy) > .7) expect((a.x1 - a.x0) * fy - (a.y1 - a.y0) * fx).toBeGreaterThan(0); }
  });
});
