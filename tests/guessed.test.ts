import { describe, expect, test } from 'vitest';
import { HIGH, lowGuess } from '../src/core/guessed';
import { skylineRows } from '../src/core/towers';
import { loadTile } from './util';

describe('heights that the map does not know', () => {
  const b = (h: number, flags = 1, kind = 0, seed = 7) => ({ h, flags, kind, seed, mh: 0 });
  test('a guess taken from the towers beside it becomes a low house, a measured height stays', () => {
    for (let s = 0; s < 40; s++) { expect(lowGuess(b(111, 1, 8, s), 1400)).toBeLessThan(27); expect(lowGuess(b(111, 1, 0, s), 1400)).toBeLessThan(28); expect(lowGuess(b(111, 1, 0, s), 1400)).toBeGreaterThan(14); expect(lowGuess(b(111, 1, 0, s), 6000)).toBeLessThan(21); }
    expect(lowGuess(b(111, 0), 1400)).toBe(111); expect(lowGuess(b(HIGH), 1400)).toBe(HIGH); expect(lowGuess(b(300, 5), 1400)).toBe(300);
  });
  test('no garage behind the towers of Sheikh Zayed Road is as high as a tower, the towers keep their height', async () => {
    let low = 0, high = 0; for (const k of ['-2_-3', '-3_-3', '-3_-4', '-5_-6']) for (const q of (await loadTile(k)).buildings) { if (q.flags & 1 && q.kind !== 9 && !(q.flags & 4)) { expect(q.h, `${k} ${q.minx} ${q.miny}`).toBeLessThanOrEqual(HIGH); low++; } else if (q.h > 80) high++; }
    expect(low).toBeGreaterThan(200); expect(high).toBeGreaterThan(35);
  }, 60000);
  test('nor does it stand in the far skyline', () => { const all = [[-2309, -3726, 40, 35, 0, 111, 5], [-2013, -3128, 28, 29, 58, 242, 5]]; expect(skylineRows(all, { add: [], drop: [[-2309, -3726]] }).some(r => r[5] === 111)).toBe(false); });
});
