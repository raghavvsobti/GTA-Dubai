import { expect, test } from 'vitest';
import { Ways } from '../src/core/ways';
import { jams } from './jams';
import { loadWorld, square } from './util';

jams(-15600, -17300);

test('a street that ends in a small circle is turned round the circle, not on the spot, and traffic keeps out of it', async () => {
  const w = await loadWorld(square(-17, -19, -15, -17)), W = new Ways(w); W.sync(); const e = w.edges.get(49611)!, [m, ...more] = W.moves(e, 1);
  expect(more).toEqual([]); expect(m.hops.length).toBeGreaterThan(3); expect(m.hops.at(-1)!.dir).toBe(-1); expect(m.hops.at(-1)!.edge).toBe(e); expect(W.blind(e, 1)).toBe(true);
});
