import { expect, test } from 'vitest';
import { LENS, LIMITS, LookAround, LOW } from '../src/core/lookAround';

const run = (l: LookAround, s: number, v = 0) => { for (let i = 0; i < s * 60; i++) l.step(1 / 60, v); };
test('a finger that moves up shows the top of a tower, from behind the car and from the seat', () => {
  for (const view of ['behind', 'seat'] as const) { const l = new LookAround(); l.front(view); for (let i = 0; i < 20; i++) l.drag(0, -15); run(l, 1); expect(l.head).toBeGreaterThan(1); if (view === 'behind') { expect(l.dip).toBeCloseTo(LOW, 2); expect(l.rise).toBeCloseTo(0, 2); } }
});
test('standing still the view stays, on the move it comes back to the road and takes the short way', () => {
  const l = new LookAround(); for (let i = 0; i < 40; i++) l.drag(25, -8); run(l, 30); expect(Math.abs(l.side)).toBeGreaterThan(6); expect(l.head).toBeGreaterThan(.5);
  l.step(1 / 60, 10); expect(Math.abs(l.side)).toBeLessThan(Math.PI + .1); run(l, 4, 10); expect(l.side).toBeCloseTo(0, 1); expect(l.up).toBeCloseTo(0, 1);
});
test('while the finger moves the view, the car on the move does not take it away', () => { const l = new LookAround(); l.drag(-200, 0); run(l, 2, 20); expect(l.side).toBeGreaterThan(1.1); });
test('zoom goes from a lens on a far tower to the whole district, and stays there on the move', () => {
  const l = new LookAround(); for (let i = 0; i < 60; i++) l.drag(0, 0, -1); run(l, 2, 20); expect(l.far).toBeCloseTo(LIMITS.behind.far, 0); expect(l.lens).toBe(1); expect(l.rise).toBeGreaterThan(.9);
  for (let i = 0; i < 80; i++) l.drag(0, 0, 1); run(l, 2); expect(l.far).toBe(LENS); expect(l.lens).toBeLessThan(.2); run(l, 8, 20); expect(l.lens).toBeGreaterThan(.98);
});
test('no angle leaves its limits, whatever the hand does', () => {
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647 - .5; const l = new LookAround(); for (const view of ['behind', 'seat', 'top'] as const) { l.front(view); for (let i = 0; i < 3000; i++) { l.drag(r() * 900, r() * 900, r() * 9); l.step(1 / 60, 0); const m = LIMITS[view]; expect(l.up).toBeLessThanOrEqual(m.up + 1e-6); expect(l.up).toBeGreaterThanOrEqual(-m.down - 1e-6); expect(l.zoom).toBeGreaterThanOrEqual(m.near * .99); expect(l.zoom).toBeLessThanOrEqual(m.far * 1.01); expect(Math.abs(l.rise)).toBeLessThanOrEqual(1.45); if (view !== 'behind') expect(Math.abs(l.side)).toBeLessThanOrEqual(m.side + 1e-6); } }
});
