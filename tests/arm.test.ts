import { describe, expect, test } from 'vitest';
import { inHouse } from '../src/core/passages';
import { Arm, free, inBlocks, type Block, type P3 } from '../src/core/arm';

/** Your car stands at 0 and looks along x. The camera of the game: 6.4 m behind the roof line. */
const T: P3 = { x: 0, y: 0, z: 1.2 }, D = 6.4, at = (l: number): P3 => ({ x: -Math.cos(l) * D, y: 0, z: 2.2 + Math.sin(l) * D }), CAR = 4.5;
const van = (gap: number): Block => ({ x: -(CAR / 2 + gap + 2.8), y: 0, z: 0, h: 0, len: 5.6, wid: 2, high: 2.5 });
const solid = (l: Block[], wall = Infinity) => (x: number, y: number, z: number, m: number) => inBlocks(l, x, y, z, m) || x < -wall + m;
const dist = (a: P3, b: P3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), dt = 1 / 60;
const settle = (a: Arm, s: ReturnType<typeof solid>, n = 240) => { let p = at(0); for (let i = 0; i < n; i++) p = a.step(T, at, s, dt); return p; };

describe('the camera behind the car', () => {
  test('free road: the usual place', () => { const p = settle(new Arm(), solid([])); expect(dist(p, at(0))).toBeLessThan(.01); });
  test('a van 1 m behind: the camera looks over it, outside of it and with a free line to the car', () => { const l = [van(1)], p = settle(new Arm(), solid(l)); expect(inBlocks(l, p.x, p.y, p.z, .25)).toBe(false); expect(free(T, p, .25, solid(l))).toBe(1); expect(p.z).toBeGreaterThan(2.8); expect(dist(p, T)).toBeGreaterThan(3); });
  test('a wall behind: the arm gets short and stays in front of it', () => { for (const w of [3, 4, 5]) { const p = settle(new Arm(), solid([], w)); expect(p.x).toBeGreaterThan(-w + .2); expect(dist(p, T)).toBeGreaterThan(1.5); } });
  test('no jump while a van comes near, stands and leaves again', () => {
    const a = new Arm(); let p = settle(a, solid([van(9)])), worst = 0, turn = 0, was = 0; const go = (gap: number) => { const l = [van(gap)], q = a.step(T, at, solid(l), dt), v = dist(q, p); expect(inBlocks(l, q.x, q.y, q.z, .1)).toBe(false); worst = Math.max(worst, v / dt); turn = Math.max(turn, Math.abs(v - was)); was = v; p = q; };
    for (let g = 9; g > 1; g -= 2 * dt) go(g); for (let i = 0; i < 180; i++) go(1); for (let g = 1; g < 9; g += 3 * dt) go(g); for (let i = 0; i < 300; i++) go(9);
    expect(worst).toBeLessThan(12); expect(turn).toBeLessThan(.12); expect(dist(p, at(0))).toBeLessThan(.1);
  });
  test('it does not swing to and fro at a van that stands still', () => { const a = new Arm(), l = [van(1)]; settle(a, solid(l)); const z: number[] = []; for (let i = 0; i < 300; i++) z.push(a.step(T, at, solid(l), dt).z); expect(Math.max(...z) - Math.min(...z)).toBeLessThan(.02); });
  test('after a move of the car the camera stands right at once', () => { const l = [van(1)], p = new Arm().step(T, at, solid(l), dt, true); expect(inBlocks(l, p.x, p.y, p.z, .25)).toBe(false); expect(p.z).toBeGreaterThan(2.8); });
  test('with no free place at all the camera stays out of your own car', () => { const a = new Arm(); let p = at(0); for (let i = 0; i < 240; i++) p = a.step(T, at, () => true, dt, i === 0, CAR / 2 + .5); expect(dist(p, T)).toBeCloseTo(CAR / 2 + .5, 5); });
  test('a courtyard and a passage of a house are open, its walls are not', () => {
    const b = { h: 25, mh: 0, rings: [[0, 0, 60, 0, 60, 60, 0, 60], [10, 10, 50, 10, 50, 50, 10, 50]] }; expect(inHouse(b, 5, 30, 3, 0, 0)).toBe(true); expect(inHouse(b, 30, 30, 3, 0, 0)).toBe(false); expect(inHouse(b, 5, 30, 26, 0, 0)).toBe(false); expect(inHouse(b, 70, 30, 3, 0, 0)).toBe(false);
  });
  test('a vehicle beside the car changes nothing', () => { const p = settle(new Arm(), solid([{ ...van(1), x: 0, y: 3.2 }])); expect(dist(p, at(0))).toBeLessThan(.01); });
});
