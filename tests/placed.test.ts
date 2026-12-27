import { expect, test } from 'vitest';
import { PLACED as GANTRIES, planGuides } from '../src/core/guideSigns';
import { layoutLimits, PLACED as BOARDS } from '../src/core/limitSigns';
import { loadGraph, loadWorld, square } from './util';

test('gantries stand where the photos show them', async () => {
  const { names } = await loadGraph(); for (const [photo, dist, x, y] of GANTRIES) {
    const X = Math.floor(x / 1000), Y = Math.floor(y / 1000), all = planGuides(await loadWorld(square(X - 2, Y - 1, X + 2, Y + 2)), names).filter(g => g.dist === dist && Math.hypot(g.x - x, g.y - y) < 25);
    expect(all, `photo ${photo}`).toHaveLength(1); expect(all[0].kind).not.toBe('post');
  }
});
test('limit boards stand where the photos show them', async () => {
  for (const [photo, x, y, h] of BOARDS) { const X = Math.floor(x / 1000), Y = Math.floor(y / 1000), w = await loadWorld(square(X - 1, Y - 1, X + 1, Y + 1)), near = layoutLimits(w, w.tiles.get(`${X}_${Y}`)!).filter(b => Math.cos(b.heading - (90 - h) * Math.PI / 180) > .9 && Math.hypot(b.x - x, b.y - y) < 20); expect(near.map(b => b.side).sort(), `photo ${photo}`).toEqual([-1, 1]); }
});
