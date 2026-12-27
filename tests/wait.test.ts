import { h } from 'preact';
import { expect, test, vi } from 'vitest';
import { createMock } from '../src/ui/dev/mock';
import { kindAt, Wait } from '../src/ui/Wait';
import { extra, settle, show } from './miniDom';

test('the story comes once, then places and signs take turns', () => {
  expect([0, 1, 2, 3].map(n => kindAt(n, true))).toEqual(['story', 'sign', 'place', 'sign']); expect([0, 1, 2].map(n => kindAt(n, false))).toEqual(['place', 'sign', 'place']);
});
test('a short wait shows no card, a long one changes it every 5 seconds, less motion keeps it', async () => {
  for (const calm of [false, true]) {
    const api = await createMock('en'); extra.api = api; const root = await show(h(Wait, {}), 'en', calm), read = () => root.all(e => e.cls().includes(' wait '))[0]?.text;
    expect(read()).toBeUndefined(); await vi.advanceTimersByTimeAsync(1000); await settle(); const first = read(); expect(first).toBeTruthy(); await vi.advanceTimersByTimeAsync(5200); await settle(); if (calm) expect(read()).toBe(first); else expect(read()).not.toBe(first); expect(read()).toBeTruthy();
  }
});
