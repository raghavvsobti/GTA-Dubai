import { describe, expect, it } from 'vitest';
import { Buzz, buckles, readPhoneWish } from '../src/game/phone';
import type { DriveEvent } from '../src/game/drive';

describe('a phone does it by itself', () => {
  it('fastens the belt on the clean screen, but not where the belt is a task', () => {
    const s = { touchScreen: 'clean' as const }; expect(buckles('free', false, s, true)).toBe(true); expect(buckles('mission', false, s, true)).toBe(true);
    for (const [mode, yard] of [['school', false], ['assessment', false], ['parking', true]] as const) expect(buckles(mode, yard, s, true)).toBe(false);
    expect(buckles('free', false, { touchScreen: 'all' }, true)).toBe(false); expect(buckles('free', false, s, false)).toBe(false);
  });
  it('keeps a layout chosen by hand, and lets a standard wheel become tilt', () => {
    expect(readPhoneWish({ touchLayout: 'buttons' }).touchAuto).toBe(false); expect(readPhoneWish({ touchLayout: 'tilt' }).touchAuto).toBe(false);
    expect(readPhoneWish({ touchLayout: 'wheel' }).touchAuto).toBe(true); expect(readPhoneWish({ touchLayout: 'wheel', touchAuto: false }).touchAuto).toBe(false); expect(readPhoneWish({}).touchAuto).toBe(true);
  });
  it('shakes for a contact, a kerb and a wrong lane', () => {
    const felt: unknown[] = [], b = new Buzz(p => felt.push(p)), lane = { t: 'finding', f: { det: 'wrong_way' } } as unknown as DriveEvent;
    b.step([], 0, 10, true, 0); expect(felt).toHaveLength(0); b.step([], 2, 10, true, 100); expect(felt).toEqual([30]); b.step([], 2, 10, true, 900); expect(felt).toHaveLength(1);
    b.step([lane], 2, 10, true, 1000); expect(felt).toHaveLength(2); b.step([{ t: 'impact', speed: 4, kind: 'vehicle' }], 2, 4, true, 1010); expect(felt[2]).toBe(118);
    b.step([], 0, 10, false, 3000); b.step([], 4, 10, false, 4000); expect(felt).toHaveLength(3);
  });
});
