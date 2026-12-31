import { test, expect } from 'vitest';
import { temperament, mealRush } from '../src/core/rhythm';
test('a cautious motorist leaves space while special vehicles retain their tuning', () => {
  const a = {kind:'sedan', f:.9, T:1, am:2.3, sloppy:true};
  const bus = {...a, kind:'bus'};
  temperament(a); temperament(bus);
  expect(a.T).toBe(1.5);
  expect(a.sloppy).toBe(false);
  expect(bus.T).toBe(1);
  expect([11,12,15,20,23].map(mealRush)).toEqual([false,true,false,true,false]);
});
