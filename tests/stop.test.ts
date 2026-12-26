import { describe, expect, test } from 'vitest';
import { GONE, NEAR, SideStop, STILL } from '../src/game/story/stop';

describe('the small stop on the way of a story drive', () => {
  const run = (s: SideStop, from: number, to: number, v: number, dt = .05) => { let hit = 0; for (let x = from; v > 0 ? x <= to : x >= to; x += v * dt) if (s.step(dt, x, 0, v)) hit++; return hit; };
  test('driving past does not count, at any speed', () => { for (const v of [3, 14, 40]) { const s = new SideStop({ x: 0, y: 0 }); expect(run(s, -400, 400, v), `${v} m/s`).toBe(0); expect(s.state, `${v} m/s`).toBe('gone'); } });
  test('the car has to stand there for a moment, and the stop is made once', () => {
    const s = new SideStop({ x: 0, y: 0 }); expect(run(s, -200, -10, 10)).toBe(0); expect(s.state).toBe('open'); let hit = 0, t = 0; while (t < 5) { if (s.step(.05, -10, 0, 0)) hit++; t += .05; }
    expect(hit).toBe(1); expect(s.state).toBe('done'); expect(run(s, -10, 400, 10)).toBe(0); expect(s.state).toBe('done'); expect(STILL).toBeGreaterThanOrEqual(1); expect(STILL).toBeLessThanOrEqual(3);
  });
  test('a creeping car has not stopped, and a stop far from the place is none', () => {
    const s = new SideStop({ x: 0, y: 0 }); for (let t = 0; t < 5; t += .05) expect(s.step(.05, 5, 0, .8)).toBe(false); for (let t = 0; t < 5; t += .05) expect(s.step(.05, NEAR + 5, 0, 0)).toBe(false); expect(s.state).toBe('open');
    // A short roll in between starts the count again.
    for (let t = 0; t < STILL - .2; t += .05) s.step(.05, 5, 0, 0); s.step(.05, 5, 0, 2); let hit = false; for (let t = 0; t < STILL - .2; t += .05) hit = s.step(.05, 5, 0, 0) || hit; expect(hit).toBe(false); expect(GONE).toBeGreaterThan(NEAR * 3);
  });
});
