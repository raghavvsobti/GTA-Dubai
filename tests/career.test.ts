import { describe, expect, test } from 'vitest';
import type { Profile } from '../src/game/api';
import { lived, newLife, month, payMonth, RAISED, wageOf, WAGE } from '../src/game/life';
import { newProfile } from '../src/game/save';
import { CAREER, careerPay } from '../src/game/story/career';
import { newStory } from '../src/game/story/engine';
import { SCRIPT } from '../src/game/story/script';
import { LOOK } from '../src/game/story/types';

function player(job: string): Profile {
  return { ...newProfile('A'), cars: [], money: 20000, life: newLife(0),
    story: { ...newStory(SCRIPT, LOOK), beat: '', done: { raise: 'x', [CAREER.id]: 'x' },
      choices: { [CAREER.id]: job } } };
}

describe('second year', () => {
  test('the offer follows the family photo and every option names its income', () => {
    const i = SCRIPT.beats.findIndex(b => b.id === CAREER.id);
    expect(SCRIPT.beats[i - 1].id).toBe('thirteen');
    expect(SCRIPT.beats[i + 1].id).toBe('your-dubai');
    for (const option of CAREER.options) {
      const ledger: Record<string, number> = {};
      for (let n = 1; n <= 3; n++) {
        const value = careerPay(option.id, ledger, RAISED).toLocaleString('en-US');
        for (const lang of ['en', 'hi', 'ar'] as const) expect(option.note[lang]).toContain(value);
        ledger['m' + n] = 0;
      }
    }
  });

  for (const [job, amounts] of [
    ['dispatch', [12000, 10000, 10000]],
    ['mentor', [10500, 10500, 10500]],
    ['delivery', [8000, 10000, 12000]],
  ] as const) test(job + ' previews the next payslip and credits each month once', () => {
    let p = player(job);
    for (const [i, wage] of amounts.entries()) {
      const before = p.money;
      for (let j = 0; j < 29; j++) p = lived(p);
      expect(p.money).toBe(before);
      const preview = month(p);
      expect(preview.wage).toBe(wage);
      p = lived(JSON.parse(JSON.stringify(p)));
      expect(p.life!.note!.wage).toBe(wage);
      expect(p.money).toBe(before + preview.rest);
      expect(payMonth(p, 'm' + (i + 1), i + 1)).toBe(p);
    }
  });

  test('past saves and in-progress story payments retain their wage', () => {
    const p = player('delivery');
    expect(wageOf({ ...p, story: { ...p.story!, beat: 'your-dubai' } })).toBe(RAISED);
    expect(wageOf({ ...p, story: { ...p.story!, done: { raise: 'x' }, choices: {} } })).toBe(RAISED);
    expect(wageOf(player('unknown'))).toBe(RAISED);
    expect(wageOf({ ...p, story: { ...p.story!, done: {} } })).toBe(WAGE);
  });
});
