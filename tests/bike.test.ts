import { describe, expect, test } from 'vitest';
import { BIKES, BikeState, bikeOf, bikeRow, CHOICE, restLean } from '../src/core/bike';
import { MODELS } from '../src/core/models';
import { SPECS, Vehicle } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { BIKE_CARS } from '../src/game/fun/bikes';
import { kindOf } from '../src/game/fun/cars';
import { specOf } from '../src/game/gang/cars';

const flat = () => ({ edgesNear: () => [], buildingsNear: () => [], terrain: () => 0, surface: () => ({ z: 0, edge: { flags: 0, o: [0], hw: 50, cls: 1, len: 1e9 }, paved: true, deck: false, edgeDist: 9 }), project: () => ({ lat: 0, s: 50, h: 0, o: 0, over: 0 }) }) as unknown as World;
const still = { v: 0, yaw: 0, ax: 0, throttle: 0, air: false, hit: 0 }, make = (id: string) => { const c = new Vehicle(SPECS[id], flat()); c.place(0, 0, 0, 0); return c; }, go = (c: Vehicle, steer: number, throttle: number, brake: number, t: number, each?: () => void) => { for (let k = 0; k < t * 120; k++) { c.step(1 / 120, { steer, throttle, brake, handbrake: false }, 0); each?.(); } };
describe('two wheels', () => {
  test('they answer by their id, but no list of cars shows them', () => { for (const b of BIKES) { expect(SPECS[b.id]).toBe(b.spec); expect(Object.keys(SPECS)).not.toContain(b.id); expect(b.spec.width).toBeLessThan(1); } });
  test('those of the street become ours', () => { for (const [id, to] of [['bike_touring', 'bike_tour'], ['bike_delivery', 'bike_cargo'], ['cyclist', 'bike_pedal']]) { expect(bikeOf(id)).toBe(to); expect(specOf(MODELS.findIndex(m => m.id === id)).id).toBe(to); } expect(bikeOf('scooter')).toBeUndefined(); expect(bikeOf('corolla')).toBeUndefined(); });
  test.each(BIKES.map(b => b.id))('%s drives, turns and stops', id => {
    const c = make(id), top = SPECS[id].vmax; go(c, 0, 1, 0, 40); expect(c.kmh).toBeGreaterThan(top * .82); expect(c.kmh).toBeLessThan(top + 6); expect(Math.abs(c.heading)).toBeLessThan(.01); while (c.vx > 8) go(c, 0, 0, .6, .1); const h = c.heading; go(c, .5, .15, 0, 2); expect(Math.abs(c.heading - h)).toBeGreaterThan(.3); go(c, 0, 0, 1, 5); expect(Math.abs(c.vx)).toBeLessThan(.3); expect(Number.isFinite(c.x + c.y + c.z + c.roll)).toBe(true);
  });
  test('the sport one is quicker than any car, the bicycle slower than all', () => { const t100 = (id: string) => { const c = make(id); let t = 0; while (c.kmh < 100 && t < 30) { go(c, 0, 1, 0, .1); t += .1; } return t; }; expect(t100('bike_sport')).toBeLessThan(4.6); expect(t100('bike_sport')).toBeLessThan(t100('bike_tour')); expect(SPECS.bike_pedal.vmax).toBeLessThan(40); });
  test('leans into the bend, never deeper than it can, and stands up again', () => {
    const s = new BikeState(bikeRow('bike_sport')!); for (let i = 0; i < 200; i++) s.step(1 / 60, { ...still, v: 15, yaw: .4 }); expect(s.lean).toBeGreaterThan(.45); expect(s.lean).toBeLessThan(.75); for (let i = 0; i < 300; i++) s.step(1 / 60, { ...still, v: 30, yaw: -2 }); expect(s.lean).toBeCloseTo(-s.row.most, 2); for (let i = 0; i < 200; i++) s.step(1 / 60, still); expect(Math.abs(s.lean)).toBeLessThan(.01); expect(s.foot).toBeGreaterThan(.95);
  });
  test('the front wheel comes up at full power only, and comes down', () => {
    const run = (id: string, throttle: number) => { const c = make(id), s = new BikeState(bikeRow(id)!); let up = 0; go(c, 0, throttle, 0, 5, () => { s.step(1 / 120, { v: c.vx, yaw: c.yaw, ax: c.ax, throttle, air: false, hit: 0 }); up = Math.max(up, s.nose); }); go(c, 0, 0, .3, 2, () => s.step(1 / 120, { v: c.vx, yaw: c.yaw, ax: c.ax, throttle: 0, air: false, hit: 0 })); expect(s.nose).toBeLessThan(.02); return up; };
    expect(run('bike_sport', 1)).toBeGreaterThan(.12); expect(run('bike_sport', 1)).toBeLessThan(.75); expect(run('bike_sport', .6)).toBeLessThan(.01); expect(run('bike_scooter', 1)).toBe(0); expect(run('bike_pedal', 1)).toBe(0);
  });
  test('a hard hit throws you, a touch does not', () => { const s = new BikeState(bikeRow('bike_tour')!); expect(s.step(1 / 60, { ...still, v: 9, hit: 3 })).toBe(0); expect(s.down).toBe(false); expect(s.step(1 / 60, { ...still, v: 9, hit: 9 })).toBe(9); expect(s.down).toBe(true); expect(Math.abs(restLean(s))).toBeGreaterThan(1); s.step(1 / 60, still); expect(s.down).toBe(false); });
  test('three to choose from, in a group of their own', () => { expect(BIKE_CARS.map(b => b.id)).toEqual(CHOICE); for (const b of BIKE_CARS) expect(kindOf(b, SPECS[b.id])).toEqual(['bike']); });
});
