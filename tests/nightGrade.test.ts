import { expect, test } from 'vitest';
import { graded, moodOf } from '../src/render/grade';

test('dry night keeps shadow detail and distinguishes warm lamps', () => {
  expect(moodOf(-15, 1, 0, 0)).toEqual([0, 0, 0, 1, 0]);
  const shade = graded('night', [.12, .12, .12]);
  expect(shade[1]).toBeGreaterThan(.14);
  expect(shade[2]).toBeGreaterThan(shade[0]);
  const lamp = graded('night', [.95, .55, .18]);
  expect(lamp[0]).toBeGreaterThan(lamp[1]);
  expect(lamp[1]).toBeGreaterThan(lamp[2]);
  for (let i = 1; i <= 100; i++) {
    const x = i / 100, y = (i - 1) / 100;
    const prev = graded('night', [y, y, y]);
    graded('night', [x, x, x]).forEach((v, j) => {
      expect(v).toBeGreaterThanOrEqual(prev[j]);
      expect(v).toBeLessThanOrEqual(1);
    });
  }
});
