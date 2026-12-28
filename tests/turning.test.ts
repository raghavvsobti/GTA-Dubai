import { expect, test } from 'vitest';
import { MOST, turn } from '../src/game/turning';

test('a new tier waits behind the last picture until its programs are there', () => {
  const own = { own: true, end: MOST }, chosen = { own: false, end: MOST };
  for (const t of [own, chosen]) { expect(turn(t, 40, 100, false)).toBe('wait'); expect(turn(t, 0, 100, false)).toBe('go'); expect(turn(t, 0, 100, true)).toBe('go'); }
  // Somebody drives on early: the step of the governor is taken back, the choice of the player stays and the car stands.
  expect(turn(own, 40, 100, true)).toBe('undo'); expect(turn(chosen, 40, 100, true)).toBe('wait');
  // A program that never comes does not hold the game for ever.
  for (const t of [own, chosen]) for (const d of [true, false]) expect(turn(t, 1, MOST + 1, d)).toBe('go');
});
