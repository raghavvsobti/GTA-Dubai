import { test, expect } from 'vitest';
import { savePendingStart, takePendingStart } from '../src/game/glRecovery';

function session() {
  const values = new Map<string, string>();
  return { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); }, removeItem: (k: string) => { values.delete(k); } };
}
test('an interrupted launch retains the chosen mission and car for one restart', () => {
  const s = session(), options = { mode: 'school' as const, mission: 'l-start', car: 'p911' };
  savePendingStart(s, 'player', { ...options, route: { arcs: [1, 3, 5] } as never }, 10000);
  expect(takePendingStart(s, 'player', 12000)).toEqual(options);
  expect(takePendingStart(s, 'player', 12000)).toBeNull();
});
test('pending launches are bound to the current profile and expire', () => {
  const s = session(), options = { mode: 'navigate' as const, mission: 'karama-burj' };
  savePendingStart(s, 'player', options, 10000);
  expect(takePendingStart(s, 'other', 12000)).toBeNull();
  savePendingStart(s, 'player', options, 10000);
  expect(takePendingStart(s, 'player', 190000)).toBeNull();
  savePendingStart(s, 'player', options, 10000);
  savePendingStart(s, 'player', null, 12000);
  expect(takePendingStart(s, 'player', 13000)).toBeNull();
});
