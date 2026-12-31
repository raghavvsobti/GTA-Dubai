import { expect, test } from 'vitest';
import { RaceSectors } from '../src/game/race/sectors';
import { JOURNEYS, P } from '../src/game/content';

test('first crossings are interpolated, reversing cannot replace a split', () => {
  const s = new RaceSectors(300);
  s.step(99, 101, 10.1, .2);
  s.step(101, 95, 11, .9);
  s.step(95, 105, 12, 1);
  s.step(199, 201, 25.1, .2);
  expect(s.finish(40.05)).toEqual([10, 15, 15.1]);
});

test('missing gates show no fabricated times, large steps count both gates', () => {
  const s = new RaceSectors(600);
  expect(s.finish(90)).toEqual([]);
  s.step(0, 600, 90, 90);
  expect(s.finish(90)).toEqual([30, 30, 30]);
  expect(s.finish(59)).toEqual([]);
});

test('the landmark mission includes the museum and the pickup uses peak rain', () => {
  expect(JOURNEYS.find(m => m.id === 'museum-sunset')).toMatchObject({ from: P.karama, via: [P.museum], to: P.burj });
  expect(JOURNEYS.find(m => m.id === 'dxb-rain')).toMatchObject({ from: P.dxb1, to: P.mankhool, weather: 'rain', density: 'peak' });
});
