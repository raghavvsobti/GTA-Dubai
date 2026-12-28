import { expect, test } from 'vitest';
import { NONE, shoalAt, shoalOf } from '../src/core/shoal';

const slope = [0, 0, 2, 30, 0, 2, 30, 40, -2, 0, 0, 2, 30, 40, -2, 0, 40, -2];
test('the sand of a model goes on under the water', () => {
  const s = shoalOf('b', slope, null, -3, 3)!; expect(shoalAt(s, 15, 10)).toBeCloseTo(1, 1); expect(shoalAt(s, 15, 20)).toBeCloseTo(0, 1); expect(shoalAt(s, 15, 30)).toBeCloseTo(-1, 1); expect(shoalAt(s, 60, 10)).toBe(NONE);
});
test('a wall and a roof are no ground', () => {
  expect(shoalOf('w', [0, 0, 0, 10, 0, 0, 10, .1, 2.4, 0, 0, 0, 10, .1, 2.4, 0, .1, 2.4], null, -3, 3)).toBeNull(); expect(shoalOf('r', [0, 0, 6, 30, 0, 6, 30, 30, 6], null, -3, 3)).toBeNull();
});
