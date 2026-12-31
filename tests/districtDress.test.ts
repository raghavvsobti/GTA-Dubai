import { expect, it } from 'vitest';
import { toLocal } from '../src/core/geo';
import { bloomsAt, clothIndex, districtAt, dress, type District } from '../src/render/districtDress';

it('assigns distinct street sets at route stops, in absolute map coordinates', () => {
  expect(districtAt(...toLocal(55.3000, 25.2450))).toBe('karama');
  expect(districtAt(...toLocal(55.2818, 25.2193))).toBe('museum');
  expect(districtAt(...toLocal(55.2744, 25.1972))).toBe('downtown');
  expect(districtAt(...toLocal(55.1390, 25.0800))).toBe('city');
  expect(districtAt(-2000.1, -3000)).toBe(districtAt(-1999.9, -3000));
});

it('keeps colour slots valid for rounded seeds and preserves the original city palette', () => {
  for (const d of Object.keys(dress) as District[]) {
    for (const seed of [0, .125, .75, .9999999, 1]) {
      expect(dress[d].cloth[clothIndex(d, seed)]).toBeDefined();
    }
  }
  expect(clothIndex('city', .5)).toBe(4);
  expect(dress.city.cloth[4]).toBe(0x9a5a33);
});

it('uses clipped shrubs at the Museum, flowers Downtown and mixed planting elsewhere', () => {
  expect(bloomsAt(-1800, -3000, .5)).toBe(false);
  expect(bloomsAt(-2300, -5500, .5)).toBe(true);
  expect(bloomsAt(9000, 9000, .499)).toBe(false);
  expect(bloomsAt(9000, 9000, .5)).toBe(true);
});
