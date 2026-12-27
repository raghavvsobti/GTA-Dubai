import { describe, expect, it } from 'vitest';
import { DEAD, OFFSET, roll, shape, steering, Tilt, type SteerWish, pressOf } from '../src/core/tilt';

const D = 180 / Math.PI;
/** The two sensor angles for a phone held in front of the driver: leaned back by lean, turned like a wheel by turn, screen at angle. */
function sensor(turn: number, lean: number, angle: number): [number, number] {
  const t = turn / D, l = lean / D, a = angle / D, r = -Math.sin(t) * Math.cos(l), u = Math.cos(t) * Math.cos(l), z = Math.sin(l);
  const x = r * Math.cos(a) + u * Math.sin(a), y = -r * Math.sin(a) + u * Math.cos(a);
  return [Math.asin(y) * D, Math.atan2(-x, z) * D];
}
const run = (t: Tilt, turn: number, lean: number, angle: number, from: number, ms: number, range = 30) => { let v = 0; for (let at = from; at <= from + ms; at += 16) v = t.step(...sensor(turn, lean, angle), angle, at, range); return v; };

describe('the turn of the phone', () => {
  for (const angle of [0, 90, 180, 270]) it(`is right at ${angle} degrees of the screen, at any lean`, () => {
    for (const lean of [10, 30, 45, 60, 80]) for (const turn of [-40, -20, -5, 0, 5, 20, 40]) expect(roll(...sensor(turn, lean, angle), angle)).toBeCloseTo(turn, 6);
  });
  it('matches what a browser reports', () => {
    // Upright in portrait, right side down: gamma grows. In landscape with the top to the left, beta grows when the right side goes down.
    expect(roll(60, 0, 0)).toBeCloseTo(0, 6); expect(roll(45, 20, 0)).toBeGreaterThan(10);
    expect(roll(0, -90, 90)).toBeCloseTo(0, 6); expect(roll(20, -70, 90)).toBeGreaterThan(10); expect(roll(-20, 70, 270)).toBeGreaterThan(10);
  });
  it('is the same for the two ways to write one hold', () => { expect(roll(20, -40, 90)).toBeCloseTo(roll(160, 140, 90), 6); });
  it('stays finite with the phone flat', () => { expect(Number.isFinite(roll(0, 0, 90))).toBe(true); expect(Math.abs(roll(.5, .5, 90))).toBeLessThan(10); });
});

describe('from degrees to the wheel', () => {
  it('has a dead zone, a soft middle and full lock at the range', () => {
    expect(shape(DEAD, 30)).toBe(0); expect(shape(-1, 30)).toBe(0); expect(shape(30, 30)).toBe(1); expect(shape(-50, 30)).toBe(-1);
    expect(shape(8, 30)).toBeLessThan((8 - DEAD) / (30 - DEAD)); expect(shape(15, 30)).toBeCloseTo(-shape(-15, 30), 9);
    let was = 0; for (let d = 2; d <= 30; d++) { expect(shape(d, 30)).toBeGreaterThan(was); was = shape(d, 30); }
  });
});

describe('the neutral', () => {
  it('is the hold at the start, and the wheel is measured from it', () => {
    const t = new Tilt(); expect(run(t, 8, 30, 90, 0, 600)).toBe(0); expect(t.neutral).toBeCloseTo(8, 6);
    expect(run(t, 38, 30, 90, 616, 600)).toBeCloseTo(1, 2); expect(run(t, -22, 30, 90, 1232, 600)).toBeCloseTo(-1, 2);
  });
  it('is never more than the limit from level', () => { const t = new Tilt(); run(t, 40, 30, 90, 0, 600); expect(t.neutral).toBe(OFFSET); });
  it('is taken again on request', () => { const t = new Tilt(); run(t, 0, 30, 90, 0, 600); t.recentre(); expect(run(t, 10, 30, 90, 616, 600)).toBe(0); expect(t.neutral).toBeCloseTo(10, 6); });
  it('keeps the wheel still when the hand trembles', () => {
    const t = new Tilt(); run(t, 0, 45, 90, 0, 600); let top = 0;
    for (let i = 0; i < 300; i++) { const n = Math.sin(i * 12.9898) * 43758.5453, jit = (n - Math.floor(n)) * 4 - 2; top = Math.max(top, Math.abs(t.step(...sensor(jit, 45, 90), 90, 616 + i * 16, 30))); }
    expect(top).toBeLessThan(.02);
  });
  it('follows a turn without a long delay', () => { const t = new Tilt(); run(t, 0, 30, 90, 0, 600); expect(run(t, 30, 30, 90, 616, 100)).toBeGreaterThan(.75); });
});

describe('what steers', () => {
  const w: SteerWish = { layout: 'wheel', auto: true, forced: false, motion: true, ask: false, coarse: true, dead: false };
  it('is tilt on an Android phone, and the wheel where it cannot work', () => {
    expect(steering(w)).toBe('tilt'); expect(steering({ ...w, dead: true })).toBe('wheel'); expect(steering({ ...w, motion: false })).toBe('wheel'); expect(steering({ ...w, coarse: false })).toBe('wheel');
  });
  it('waits for a yes on an iPhone', () => { expect(steering({ ...w, ask: true })).toBe('wheel'); expect(steering({ ...w, ask: true, auto: false, layout: 'tilt' })).toBe('tilt'); });
  it('keeps a choice made by hand', () => { expect(steering({ ...w, auto: false })).toBe('wheel'); expect(steering({ ...w, auto: false, layout: 'buttons' })).toBe('buttons'); });
});

describe('a thumb on the clean screen', () => {
  it('drives well from the middle of the drawn pedal, which stands 12 to 84 px over the edge', () => {
    expect(pressOf(48, 150)).toBeGreaterThan(.5); expect(pressOf(48, 150)).toBeLessThan(.7); expect(pressOf(84, 150)).toBe(1); expect(pressOf(14, 150)).toBe(.25); expect(pressOf(42, 150)).toBeGreaterThan(.4);
  });
});
