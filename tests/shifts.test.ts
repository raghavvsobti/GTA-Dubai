import { describe, expect, test } from 'vitest';
import type { Profile } from '../src/game/api';
import { newProfile } from '../src/game/save';
import { Shift } from '../src/game/shift';
import { bought, buyUsed, carGoal, JOB, paid, saved, SHORT_RATES, USED, yardPay } from '../src/game/shifts';

const task = (faults: string[] = [], attempts = 1) => ({ faults, attempts }), run = (...t: ReturnType<typeof task>[]) => ({ passed: true, tasks: t });

describe('pay for care', () => {
  test('a yard shift: the full care money without a fault, less with each fault and each extra try, nothing when it is not finished', () => {
    expect(yardPay(JOB, run(task()))).toBe(400); expect(yardPay(JOB, run(task(['signal'])))).toBe(375); expect(yardPay(JOB, run(task(['signal'], 2)))).toBe(350); expect(yardPay(JOB, run(task(['a', 'b', 'c', 'd', 'e'])))).toBe(300); expect(yardPay(JOB, { passed: false, tasks: [] })).toBe(0);
  });
  test('a short shift pays by the legs without a finding, not by time', () => {
    const s = new Shift([{ x: 0, y: 0 }], 600, SHORT_RATES); s.step(3, 0, 0, 0); s.step(3, 0, 0, 0); s.arrive(); expect(s.pay().pay).toBe(400);
    const q = new Shift([{ x: 0, y: 0 }], 600, SHORT_RATES); q.spoil(); q.step(3, 0, 0, 0); q.step(3, 0, 0, 0); q.arrive(); expect(q.pay().pay).toBe(350);
  });
});

describe('a rider is collected or nothing is paid', () => {
  test('passing the pickup says so once, the door waits, and an end without the rider pays nothing', () => {
    const s = new Shift([{ x: 0, y: 0 }], 600, SHORT_RATES); s.step(1, 0, 0, 12); let said = 0; for (const x of [30, 80, 400]) { s.step(1, x, 0, 12); said += +s.missed; }
    expect(said).toBe(1); expect(s.door).toEqual({ x: 0, y: 0 }); s.arrive(); expect(s.pay().pay).toBe(0);
    s.step(1, 0, 0, 0); expect(s.step(2, 0, 0, 0)).toBe(true); s.arrive(); expect(s.pay().pay).toBe(400);
  });
});

describe('the used car', () => {
  const start = (): Profile => ({ ...newProfile('A'), cars: [] });
  test('three to five shifts fill the fund', () => {
    for (const pay of [300, 400]) { let p = start(), n = 0; expect(carGoal(p).shifts).toBeGreaterThanOrEqual(3); while (carGoal(p).left) { p = paid(p, pay); n++; } expect(n, `${pay}`).toBeGreaterThanOrEqual(3); expect(n).toBeLessThanOrEqual(5); }
  });
  test('it is bought once, from the fund and the account, and only with a licence', () => {
    let p = start(); expect(buyUsed(p)).toBeNull(); for (let i = 0; i < 4; i++) p = paid(p, 400); expect(saved(p)).toBe(1600);
    expect(buyUsed({ ...p, story: { licence: 'none' } as never })).toBeNull();
    const q = buyUsed(p)!; expect(q.money).toBe(p.money - USED.down); expect(q.cars.at(-1)!.spec).toBe(USED.spec); expect(bought(q)).toBe(true); expect(saved(q)).toBe(100); expect(buyUsed(q)).toBeNull();
  });
});
