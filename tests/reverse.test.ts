import { describe, expect, it } from 'vitest';
import { World } from '../src/core/world';
import { Drive } from '../src/game/drive';
import { loadGraph, loadTile } from './util';

/** The ways a player gets the car to drive backwards. */
const setup = async (car: string) => { const g = await loadGraph(), w = new World(); for (const k of ['0_0', '1_0', '0_1']) w.add(await loadTile(k)); const d = new Drive({ world: w, graph: g, car, mode: 'free', mission: null, route: null, dest: null, density: 'light', maxTraffic: 0, seed: 1 }); d.placeAt(g.snap(460, 296)!); return d; };
const run = (d: Drive, s: number, c: object = {}) => { const { x, y, heading: h } = d.car; for (let i = 0; i < s * 30; i++) d.step(1 / 30, { steer: 0, throttle: 0, brake: 0, handbrake: false, ...c }, { wet: 0, night: false }); return (d.car.x - x) * Math.cos(h) + (d.car.y - y) * Math.sin(h); };

describe.each(['sahra', 'modely', 'patrol'])('reverse in the %s', car => {
  it('the lever goes to R: the accelerator drives backwards, the brake stops, the lever goes back to D', async () => {
    const d = await setup(car); expect(d.car.lever(-1)).toBe(true); expect(run(d, 3, { throttle: .6 })).toBeLessThan(-3); expect(d.car.gear).toBe(-1);
    run(d, 3, { brake: 1 }); expect(d.car.speed).toBeLessThan(.2); expect(d.car.gear).toBe(-1); expect(d.car.lever(1)).toBe(true); expect(run(d, 2, { throttle: .6 })).toBeGreaterThan(2);
  }, 60000);
  it('holding the brake at a standstill still works, also with half a pedal, and the accelerator returns to D', async () => {
    const d = await setup(car); expect(run(d, 3, { brake: .4 })).toBeLessThan(-1); expect(d.car.gear).toBe(-1); run(d, 3, { throttle: 1 }); expect(d.car.gear).toBeGreaterThan(0);
  }, 60000);
  it('a rolling car takes R when it is slow enough, and never goes faster than 32 km/h backwards', async () => {
    const d = await setup(car); run(d, 2, { throttle: 1 }); expect(d.car.lever(-1)).toBe(false); expect(d.car.gear).toBeGreaterThan(0); run(d, 3.5, { brake: 1 }); expect(d.car.gear).toBe(-1); expect(d.car.byLever).toBe(true);
    let top = 0; for (let i = 0; i < 40; i++) { run(d, .1, { throttle: 1 }); top = Math.max(top, d.car.kmh); } expect(top).toBeLessThan(32); expect(top).toBeGreaterThan(15);
  }, 60000);
});
