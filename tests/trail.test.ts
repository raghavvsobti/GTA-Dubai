import { describe, expect, test } from 'vitest';
import type { Screen } from '../src/game/api';
import { step } from '../src/ui/trail';

const walk = (...s: Screen[]) => { const t: Screen[] = []; for (const q of s) step(t, q); return t; }, back = (t: Screen[]) => t[t.length - 2] ?? 'menu';
describe('back', () => {
  test('a finished Gangster round leads home, not into the pause of a round that is gone', () => { expect(back(walk('menu', 'gang', 'loading', 'driving', 'paused', 'gang'))).not.toMatch(/paused|driving|gang/); });
  test('the same for a race', () => { expect(back(walk('menu', 'race', 'driving', 'paused', 'race'))).toBe('menu'); });
  test('settings out of the pause go back to the pause', () => { expect(back(walk('menu', 'explore' as Screen, 'driving', 'paused', 'settings'))).toBe('paused'); });
  test('a page and back again leaves no loop', () => { expect(walk('menu', 'gang', 'settings', 'gang')).toEqual(['menu', 'gang']); });
});
