/** The choice of the car in Explore: the differences are real ones of the physics, and the city rewards. */
import { describe, expect, test } from 'vitest';
import { sandDrag } from '../src/core/ground';
import { SPECS, Vehicle } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { CARS } from '../src/game/content';
import { FILTERS, kindOf, onSand, pickBars } from '../src/game/fun/cars';
import { districtAt, districtsOf, EVERY, exploredIn, districtKey, nextFirst, Surprise } from '../src/game/fun/city';

const flat = () => ({ edgesNear: () => [], buildingsNear: () => [], terrain: () => 0, surface: () => ({ z: 0, edge: { flags: 0, o: [0], hw: 50, cls: 1, len: 1e9 }, paved: true, deck: false, edgeDist: 9 }), project: () => ({ lat: 0, over: 0, s: 0 }) }) as unknown as World;
const order = (f: (id: string) => number, ids: string[]) => [...ids].sort((a, b) => f(b) - f(a));

describe('the cars differ', () => {
  test('top speed and time to 100 put them in the order of the data sheets', () => {
    expect(order(id => SPECS[id].vmax, ['sunny', 'patrol', 'p911'])).toEqual(['p911', 'patrol', 'sunny']);
    const to100 = (id: string) => { const c = new Vehicle(SPECS[id], flat()); c.place(0, 0, 0); let t = 0; while (c.kmh < 100 && t < 30) { c.step(1 / 120, { steer: 0, throttle: 1, brake: 0, handbrake: false }, 0); t += 1 / 120; } return t; };
    expect(order(id => -to100(id), ['sunny', 'mustang', 'p911', 'camry'])).toEqual(['p911', 'mustang', 'camry', 'sunny']);
  });
  test('the same hit hurts a heavy 4x4 least and a small or low car most', () => {
    const hurt = (id: string) => { const c = new Vehicle(SPECS[id], flat()); c.place(0, 0, 0); c.vx = 10; c.pushed(0, 0, 0, 8, 2, 0, 'vehicle'); return c.damage; };
    expect(hurt('patrol')).toBeGreaterThan(0); expect(order(hurt, ['patrol', 'camry', 'sunny'])).toEqual(['sunny', 'camry', 'patrol']); expect(SPECS.patrol.strength).toBeGreaterThan(SPECS.p911.strength);
  });
  test('a low sports car is slow on sand, a 4x4 is not', () => {
    const drag = (id: string) => sandDrag(SPECS[id].drive, 1, 1, 0, 0, SPECS[id].sandy);
    expect(drag('p911')).toBeGreaterThan(drag('patrol') * 1.5); expect(onSand(SPECS.patrol)).toBeGreaterThan(onSand(SPECS.mustang));
  });
  test('every car has bars from 0 to 1 and a kind, and every filter has a car', () => {
    for (const c of CARS) { expect(kindOf(c, SPECS[c.id]).length, c.id).toBeGreaterThan(0); for (const [k, v] of pickBars(CARS, SPECS, c.id)) { expect(v, `${c.id} ${k}`).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(1); } }
    for (const f of FILTERS.slice(1)) expect(CARS.some(c => kindOf(c, SPECS[c.id]).includes(f as never)), f).toBe(true);
  });
});

describe('what pulls you on', () => {
  test('districts, a next goal that changes, a surprise about every three minutes that a crash puts off', () => {
    const d = districtsOf([{ n: 1, district: 'A' }, { n: 2, district: 'B' }, { n: 3, district: 'A' }]);
    expect([...d.keys()]).toEqual(['A', 'B']); expect(d.get('A')).toEqual({ picture: 1, places: [1, 3] }); expect([...exploredIn(['photo:1', districtKey('B')])]).toEqual(['B']);
    expect([nextFirst(0, ['job', 'stamp']), nextFirst(1, ['job', 'stamp']), nextFirst(1, [undefined, 'stamp'])]).toEqual([['job', 'stamp'], ['stamp', 'job'], ['stamp']]);
    const at = [{ district: 'A', ax: 0, ay: 0 }, { district: 'B', ax: 400, ay: 0 }]; expect([districtAt(at, 100, 0), districtAt(at, 350, 0), districtAt(at, 5000, 0)]).toEqual(['A', 'B', '']);
    const s = new Surprise(() => .5), mean = (EVERY[0] + EVERY[1]) / 2; expect(s.step(mean - 1)).toBeNull(); expect(s.step(2)?.kind).toBe('gift'); expect(s.step(mean + 1)?.kind).toBe('double');
    expect(s.step(mean - 2)).toBeNull(); s.crash(); expect(s.step(3)).toBeNull();
  });
});
