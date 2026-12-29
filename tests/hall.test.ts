import { h } from 'preact';
import { describe, expect, test, vi } from 'vitest';
import { Store } from '../src/core/store';
import { SPECS } from '../src/core/vehicle';
import { CARS } from '../src/game/content';
import { BIKE_CARS } from '../src/game/fun/bikes';
import { HALL, Hall } from '../src/game/hall';
import { newProfile } from '../src/game/save';
import { terraceShapes, UP } from '../src/render/terrace';
import { Garage } from '../src/ui/garage/Garage';
import { groundOf, lineOf } from '../src/ui/garage/words';
import { extra, has, settle, show } from './miniDom';

const ALL = [...CARS, ...BIKE_CARS], LIVE = { calm: false, idle: false };
const run = (q: Hall<string>, s: number, o = LIVE, set = vi.fn()) => { let far = 0; for (let t = 0; t < s; t += 1 / 60) { const was = q.shift; q.step(1 / 60, o, set); if (q.seen) far = Math.max(far, Math.abs(q.shift - was)); } return { set, far }; };

describe('a car comes to the terrace', () => {
  test('the old one leaves, the new one is set out of sight and stands still at the end', () => {
    const q = new Hall<string>(), set = vi.fn(); q.leave(); run(q, .1, LIVE, set); expect(q.shift).toBeGreaterThan(0); expect(set).not.toHaveBeenCalled(); q.bring('b'); run(q, 1.2, LIVE, set); expect(set).toHaveBeenCalledExactlyOnceWith('b'); expect(q.shift).toBe(0); expect(q.speed).toBe(0); expect(q.seen).toBe(true);
  });
  test('while the new one loads the place is empty, however long that takes', () => { const q = new Hall<string>(); q.leave(); run(q, 5); expect(q.seen).toBe(false); q.bring('b'); run(q, 1); expect(q.seen).toBe(true); });
  test('only the last of many quick choices comes', () => { const q = new Hall<string>(), set = vi.fn(); q.leave(); q.bring('b'); q.leave(); q.bring('c'); run(q, 2, LIVE, set); expect(set).toHaveBeenCalledExactlyOnceWith('c'); });
  test('less motion: the car changes at once and nothing turns', () => { const q = new Hall<string>(), set = vi.fn(); q.leave(); q.bring('b'); q.step(1 / 60, { calm: true, idle: true }, set); expect(set).toHaveBeenCalledWith('b'); expect(q.shift).toBe(0); run(q, 6, { calm: true, idle: true }); expect(q.turn).toBe(0); });
  test('a drive that begins in the middle of it gets the car', () => { const q = new Hall<string>(), set = vi.fn(); q.leave(); q.bring('b'); q.flush(set); expect(set).toHaveBeenCalledExactlyOnceWith('b'); q.flush(set); expect(set).toHaveBeenCalledOnce(); expect(q.shift).toBe(0); });
  test('it turns slowly by itself after a rest, and at once with the hand', () => { const q = new Hall<string>(), idle = { calm: false, idle: true }; run(q, HALL.rest - .2, idle); expect(q.turn).toBe(0); run(q, 4, idle); expect(q.turn).toBeGreaterThan(.2); expect(q.turn).toBeLessThan(1); q.home(); q.drag(100); run(q, .5, idle); expect(q.turn).toBeCloseTo(.62, 1); });
});
test('nothing of the terrace stands where cars drive in, and it reaches the street', () => {
  const { solid, light, glass } = terraceShapes(); for (const g of [solid, light, glass]) for (const v of g.attributes.position.array) expect(Number.isFinite(v)).toBe(true);
  const p = solid.attributes.position; let low = 0; for (let i = 0; i < p.count; i++) low = Math.min(low, p.getY(i)); expect(low).toBeCloseTo(-UP);
  const l = light.attributes.position; for (let i = 0; i < l.count; i++) if (Math.hypot(l.getX(i), l.getZ(i)) < 4) expect(l.getY(i) < .05 || l.getY(i) > 4).toBe(true);
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) < 4.5) expect(p.getY(i) <= 0 || p.getY(i) > 4).toBe(true);
});
describe('the words of a car', () => {
  test('every car and motorbike has its own line in three languages, no dashes', () => { for (const l of ['en', 'ar', 'hi'] as const) { const all = ALL.map(c => lineOf(c, l)); expect(new Set(all).size).toBe(all.length); for (const [i, t] of all.entries()) { expect(t).not.toMatch(/[—–]/); if (l !== 'en') expect(t, ALL[i].id).not.toBe(lineOf(ALL[i], 'en')); } } });
  test('the ground comes from the car itself', () => { expect(groundOf(ALL.find(c => c.id === 'p911')!, SPECS.p911)).toBe('road'); expect(['sand', 'any']).toContain(groundOf(ALL.find(c => c.id === 'patrol')!, SPECS.patrol)); expect(groundOf(ALL.find(c => c.id === 'mini')!, SPECS.mini)).toBe('town'); });
});
describe('the choice of a car', () => {
  const api = () => ({ cars: CARS, profile: new Store(newProfile('Meera')), stage: vi.fn(), orbit: vi.fn(), ahead: vi.fn(), ignite: vi.fn(), sync: { state: new Store({ save: 'ok' }) }, story: { view: new Store({ state: null }) } });
  const cars = (r: Awaited<ReturnType<typeof show>>) => r.all(e => has(e, 'line-car')), main = (r: Awaited<ReturnType<typeof show>>) => r.all(e => has(e, 'btn-go'))[0];
  test('all cars stand in the line, a press picks one, the main button starts it', async () => {
    const a = api(); extra.api = a; const pick = vi.fn(), act = vi.fn(), r = await show(h(Garage, { title: 'Car', car: 'mini', onPick: pick, go: { text: 'Choose where', act } })); expect(cars(r)).toHaveLength(ALL.length); cars(r)[2].click(); expect(pick).toHaveBeenCalledOnce(); main(r).click(); expect(act).toHaveBeenCalledOnce(); expect(a.ignite).toHaveBeenCalledWith('mini'); await vi.advanceTimersByTimeAsync(500); expect(a.ahead).toHaveBeenCalled();
  });
  test('a race shows only its cars, says why one does not fit and keeps the button shut', async () => {
    extra.api = api(); const act = vi.fn(), why = (id: string) => id === 'mini' ? 'Too small for the sand.' : null, r = await show(h(Garage, { title: 'Race', car: 'mini', cars: ['mini', 'patrol'], why, onPick: vi.fn(), go: { text: 'Choose the road', act } })); await settle();
    expect(cars(r)).toHaveLength(2); expect(cars(r)[0].text).toContain('Patrol'); expect(r.text).toContain('Too small for the sand.'); expect('disabled' in main(r).attrs || (main(r) as unknown as { disabled?: boolean }).disabled).toBe(true);
  });
});
