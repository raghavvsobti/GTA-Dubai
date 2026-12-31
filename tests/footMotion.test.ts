import { describe, expect, it } from 'vitest';
import { footLens, Shoulder, UpperBody } from '../src/render/foot/motion';

describe('on-foot movement', () => {
  it('keeps breathing and camera response in phase across frame rates', () => {
    function run(hz: number) {
      const body = new UpperBody();
      let breath = 0, lens = 52;
      for (let i = 0; i < 2 * hz; i++) {
        const v = i < hz ? 6 : 0;
        breath = body.step(1 / hz, v, v ? 1 : 0, 0);
        lens = footLens(lens, false, v, 0, false, false, 1 / hz);
      }
      return { breath, lens, effort: body.exertion };
    }
    const slow = run(24), fast = run(120);
    expect(slow.breath).toBeCloseTo(fast.breath, 9);
    expect(slow.lens).toBeCloseTo(fast.lens, 9);
    expect(slow.effort).toBeCloseTo(fast.effort, 9);
    expect(slow.effort).toBeGreaterThan(.3);
  });

  it('fades an interrupted glance and clears the pose on a teleport', () => {
    const body = new UpperBody();
    body.step(1, 0, 0, 1);
    body.step(1 / 60, 0, 0, 0);
    expect(body.idleWeight).toBeGreaterThan(.6);
    expect(body.idleWeight).toBeLessThan(.9);
    body.step(.3, 6, 1, 0);
    expect(body.idleWeight).toBeLessThan(.01);
    body.reset();
    expect(body.exertion).toBe(0);
    expect(body.idleWeight).toBe(0);
  });

  it('does not alternate shoulders around posts but escapes a blocked view', () => {
    const side = new Shoulder();
    expect(side.choose(.55, 1, .016)).toBe(1);
    expect(side.hand).toBe(-1);
    expect(side.choose(.6, .9, .05)).toBe(.6);
    expect(side.hand).toBe(-1);
    expect(side.choose(.1, .85, .05)).toBe(.85);
    expect(side.hand).toBe(1);
    expect(side.choose(.6, .9, .33)).toBe(.9);
    side.reset();
    expect(side.hand).toBe(1);
  });

  it('honours portrait, aim, reduced motion and pauses in the lens', () => {
    expect(footLens(52, false, 6, 0, true, false, .1)).toBe(52);
    expect(footLens(52, false, 6, 0, false, false, 0)).toBe(52);
    expect(footLens(52, true, 6, 1, false, true, .1)).toBe(53);
    expect(footLens(52, false, 100, 0, false, true, .1)).toBe(59);
    const fov = footLens(52, false, 6, 0, false, false, 1 / 30);
    expect(fov).toBeGreaterThan(52);
    expect(fov).toBeLessThan(54);
  });
});
