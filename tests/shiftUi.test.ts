import { h } from 'preact';
import { describe, expect, test } from 'vitest';
import type { JourneyResult } from '../src/game/api';
import { createMock } from '../src/ui/dev/mock';
import { Results } from '../src/ui/screens/Results';
import { btn, extra, settle, show } from './miniDom';

const SHIFT = { delivered: 3, of: 3, late: 0, smooth: 3, base: 135, bonus: 45, pay: 180 };
const card = async (shift: NonNullable<JourneyResult['shift']>, more: Partial<JourneyResult> = {}) => {
  const api = await createMock('en'), r = api.result.value!; api.result.set({ ...r, id: 'shift-' + JSON.stringify(shift).length + Object.keys(more).length, grade: 'A', completed: true, story: undefined, track: undefined, daily: undefined, criticalFail: null, mission: null, mode: 'mission', reward: shift.pay, shift, ...more }); extra.api = api; return show(h(Results, {}));
};

describe('the result of a parcel shift', () => {
  test('the first card says the pay and what is still missing for the next home', async () => {
    const root = await card({ ...SHIFT, goal: { name: 'the studio', left: 1420 } }), head = root.all(e => e.cls().includes(' win-text '))[0]; expect(head.text).toContain('AED 180. 1,420 to the studio.'); expect(root.text).not.toContain('undefined');
  });
  test('enough money, or no home above: the line says so', async () => {
    expect((await card({ ...SHIFT, goal: { name: 'the studio', left: 0 } })).text).toContain('AED 180. You have enough for the studio.'); expect((await card({ ...SHIFT, goal: null })).text).toContain('AED 180 for this shift.');
  });
  test('the details count the parcels and the legs without a mistake', async () => {
    const root = await card({ ...SHIFT, delivered: 3, late: 1, smooth: 2, pay: 120, goal: { name: 'the studio', left: 1480 } }); expect(root.text).toContain('AED 120. 1,480 to the studio.'); btn(root, 'Details').click(); await settle(); expect(root.text).toContain('AED 120. 1,480 to the studio. 2 of 3 parcels in time, 2 legs without a mistake.');
  });
  test('a shift that ended with a critical mistake names the mistake, not a pay', async () => {
    const root = await card({ ...SHIFT, pay: 0, goal: { name: 'the studio', left: 1600 } }, { grade: 'Fail', criticalFail: 'Ran a red light', reward: 0 }), head = root.all(e => e.cls().includes(' win-text '))[0]; expect(head.text).toContain('Ran a red light'); expect(head.text).not.toContain('AED 0');
  });
});

test('a new level names the drives it opens, not the one that has ended', async () => {
  const api = await createMock('en'), [own, other] = api.missions; own.level = other.level = api.profile.value.level; api.result.set({ ...api.result.value!, id: 'level', grade: 'A', completed: true, story: undefined, track: undefined, mission: own, levelUp: true }); extra.api = api;
  const news = (await show(h(Results, {}))).all(e => e.cls().includes(' win-new '))[0].text; expect(news).toContain(other.title); expect(news).not.toContain(own.title);
});
