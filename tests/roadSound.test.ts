import { expect, test } from 'vitest';
import { passing } from '../src/game/roadSound';
test('passing vehicles pan with the listener and stay quiet across bridges', () => {
  const car = { x: 0, y: -3, z: 0, v: 20 };
  const mix = (angle: number, inside = false) => passing(0,0,0,angle,[car],inside);
  expect(mix(0)[1]).toBeGreaterThan(mix(0)[0]);
  expect(mix(Math.PI)[0]).toBeCloseTo(mix(0)[1]);
  expect(mix(0,true)[1]).toBeLessThan(mix(0)[1]);
  expect(passing(0,0,8,0,[car],false)).toEqual([0,0]);
});
