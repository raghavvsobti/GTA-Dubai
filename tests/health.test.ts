import { describe, expect, test } from 'vitest';
import { Brawl } from '../src/game/gang/brawl';
import { COUNTER, lifeText, Thirst, type Counter } from '../src/game/drink';
import { crashHurt, DRINK, dropHurt, FEET, FULL, Health, QUIET, sideOf } from '../src/game/health';
import { CRASH, LANDING } from '../src/game/khalas/ending';

describe('one health for every mode', () => {
  test('six quiet seconds, then it grows, and a hit in between starts the wait again', () => { const h = new Health(); h.hit(60); for (let t = 0; t < QUIET - .1; t += .05) h.step(.05); expect(h.v).toBe(40); expect(h.heals).toBe(false); h.hit(5); for (let t = 0; t < 1; t += .05) h.step(.05); expect(h.v).toBe(35); for (let t = 0; t < QUIET; t += .05) h.step(.05); expect(h.heals).toBe(true); const v = h.v; h.step(1); expect(h.v).toBeGreaterThan(v + 10); for (let i = 0; i < 9; i++) h.step(1); expect(h.v).toBe(FULL); expect(h.heals).toBe(false); });
  test('Gangster mode uses the health that it is given', () => { const h = new Health(), b = new Brawl({ peds: [] } as never, h); h.hit(30); expect(b.health.v).toBe(70); });
  test('at zero nothing brings it back but the hospital', () => { const h = new Health(); expect(h.hit(200)).toBe(true); expect(h.hit(5)).toBe(false); h.step(60); h.lift(DRINK); expect(h.v).toBe(0); h.full(); expect(h.v).toBe(FULL); });
  test('fire makes one red edge for some points, not one in each picture', () => { const h = new Health(); for (let i = 0; i < 60; i++) h.hit(26 / 60, false, 1); expect(h.n).toBeGreaterThan(2); expect(h.n).toBeLessThan(6); expect(h.from).toBe(1); });
});
test('the red edge is on the side of the hit, as the eye looks', () => { const P = Math.PI; for (const yaw of [0, 1, 3, -2.8]) { expect(sideOf(yaw, yaw)).toBe('top'); expect(sideOf(yaw + P, yaw)).toBe('bottom'); expect(sideOf(yaw + P / 2, yaw)).toBe('left'); expect(sideOf(yaw - P / 2, yaw)).toBe('right'); } expect(sideOf(null, 0)).toBe('all'); });
test('a small bump in the car costs nothing, more speed costs more, and the end is where the crash ends it', () => { for (const end of [CRASH.free, CRASH.gang]) { expect(crashHurt(6, end)).toBe(0); let was = 0; for (let v = 9; v < end; v++) { const n = crashHurt(v, end); expect(n).toBeGreaterThan(was); expect(n).toBeLessThan(FULL); was = n; } expect(crashHurt(end, end)).toBe(FULL); } });
test('a jump over a wall costs nothing, a long way down does', () => { expect(dropHurt(5, FEET)).toBe(0); expect(dropHurt(11, FEET)).toBeGreaterThan(20); expect(dropHurt(11, FEET)).toBeLessThan(70); expect(dropHurt(FEET, FEET)).toBe(FULL); expect(dropHurt(LANDING.free * .5, LANDING.free)).toBe(0); });
describe('a karak', () => {
  const at: Counter[] = [{ x: 0, y: 0, what: 'karak' }, { x: 20, y: 0, what: 'water' }], all = () => at;
  test('gives half back at once, costs two dirhams, and the next cup takes a moment', () => { const h = new Health(), t = new Thirst(); h.hit(80); t.step(.1, { x: 3, y: 0 }, true, all); expect(t.here?.what).toBe('karak'); expect(t.drink(h, 100)).toEqual({ what: 'karak', paid: COUNTER.price }); expect(h.v).toBe(70); expect(t.drink(h, 100)).toBeNull(); t.step(.5, { x: 3, y: 0 }, true, all); expect(t.here).toBeNull(); for (let i = 0; i < 20; i++) t.step(.5, { x: 3, y: 0 }, true, all); expect(t.here).not.toBeNull(); });
  test('is free without money, and never puts anybody below nothing', () => { const t = new Thirst(), h = new Health(); h.hit(10); t.step(.1, { x: 18, y: 0 }, true, all); expect(t.drink(h, 0)).toEqual({ what: 'water', paid: 0 }); expect(h.v).toBe(FULL); });
  test('is not offered far away, in the car or to who is well', () => { const t = new Thirst(); t.step(1, { x: 200, y: 0 }, true, all); expect(t.here).toBeNull(); t.step(1, null, true, all); expect(t.here).toBeNull(); t.step(1, { x: 1, y: 0 }, false, all); expect(t.here).toBeNull(); });
  test('has its words in three languages', () => { for (const k of ['health', 'breath', 'low', 'fine', 'karak', 'water', 'had_karak', 'had_water', 'aed', 'free'] as const) { const l = (['en', 'ar', 'hi'] as const).map(x => lifeText(k, x, { n: 2 })); expect(new Set(l).size).toBe(3); for (const x of l) expect(x).not.toMatch(/[\u2013\u2014{}]/); } });
});
