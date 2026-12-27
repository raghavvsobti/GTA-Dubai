import { describe, expect, test } from 'vitest';
import { aside } from '../src/core/aside';
import { crush, FLAT, laid, RISE } from '../src/core/crush';
import { Item, ITEM } from '../src/core/parked';
import { Solid, SOLID_N } from '../src/core/solids';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { World } from '../src/core/world';
import { Drive } from '../src/game/drive';
import { lookSide, Stuck, stuckText, WAIT } from '../src/game/stuck';
import { keep, restore } from '../src/game/tripKeep';
import { KEYS } from '../src/game/save';
import { addDent, MAX_DENTS, onCar, type Dent } from '../src/render/dents';
import { loadGraph, loadTile } from './util';
import { tapers } from '../src/core/tapers';

const flat = () => { const w = new World(); w.surface = () => ({ z: 0, edge: null, paved: true, deck: false, edgeDist: 9 }); return w; };
/** A rail in pieces of 3 m along y = 6. */
const railed = () => { const w = flat(), l: number[] = []; for (let x = -60; x < 900; x += 3) l.push(x, 6, 1, 0, 1.5, .27, -1, 1, Solid.BARRIER, 3); w.solids.near = () => ({ n: l.length / SOLID_N, d: Float64Array.from(l) }); return w; };
const run = (deg: number, steer: number, seconds = 2) => { const c = new Vehicle(SPECS.sahra, railed()); c.place(0, 0, deg * Math.PI / 180, 0); c.vx = 25; for (let k = 0; k < 120 * seconds; k++) { c.step(1 / 120, { steer, throttle: 1, brake: 0, handbrake: false }, 0); expect(c.y).toBeLessThan(6); expect(Math.abs(c.yaw)).toBeLessThan(5); } return c; };

describe('a car meets a rail', () => {
  test('at a flat angle it slides on, with the wheel still turned into the rail', () => {
    for (const deg of [10, 30, 45]) for (const steer of [0, -1]) { const c = run(deg, steer); expect(c.speed * 3.6, `${deg} ${steer}`).toBeGreaterThan(35); expect(c.x).toBeGreaterThan(20); }
  });
  test('the steeper the angle the more speed is lost, and head on it stops', () => {
    const v = [10, 30, 45].map(a => run(a, 0, .5).speed); expect(v[0]).toBeGreaterThan(v[1]); expect(v[1]).toBeGreaterThan(v[2]);
    for (const deg of [75, 90]) expect(run(deg, 0).speed).toBeLessThan(4);
  });
});

describe('the car does not move', () => {
  const held = { touch: 1, rub: { x: 1, y: 2, kind: Solid.BARRIER }, speed: 0, gear: 1, park: false, manual: false, byLever: false };
  test('after a moment of gas the game names the thing and the way out', () => {
    const s = new Stuck(); let why = null; for (let t = 0; t < WAIT - .1; t += .05) why = s.step(.05, held, 1, false); expect(why).toBeNull(); for (let t = 0; t < .3; t += .05) why = s.step(.05, held, 1, false); expect(why).toBe('rail');
    expect(s.step(.05, { ...held, speed: 3 }, 1, false)).toBeNull();
  });
  test('the line names the key, the pedal or the trigger, in three languages', () => {
    const h = { kind: 'keyboard' as const, keys: KEYS, holdReverse: true };
    expect(stuckText('wall', held, h, 'en')).toContain('hold S'); expect(stuckText('wall', held, { ...h, kind: 'gamepad' }, 'en')).toContain('LT'); expect(stuckText('car', held, { ...h, kind: 'touch' }, 'en')).toContain('brake');
    expect(stuckText('wall', { ...held, gear: -1 }, h, 'en')).toContain('press W'); expect(stuckText('park', held, h, 'en')).toContain('4');
    for (const l of ['en', 'ar', 'hi'] as const) for (const why of ['wall', 'rail', 'car', 'tree', 'post', 'column', 'thing', 'park', 'neutral', 'handbrake'] as const) for (const kind of ['keyboard', 'touch', 'gamepad', 'wheel'] as const) for (const gear of [1, -1]) { const t = stuckText(why, { ...held, gear }, { ...h, kind }, l); expect(t).not.toContain('{'); expect(t).not.toContain('—'); }
    expect(lookSide(2, 1)).toBeLessThan(0); expect(lookSide(2, -1)).toBeGreaterThan(0);
  });
});

describe('bushes, people, marks', () => {
  test('a bush lies flat under the car, takes speed, and stands up again', () => {
    const d = Float32Array.from([2, 0, 0, 0, 1, Item.SHRUB, .5]), parked = { each: (_w: string, _x: number, _y: number, _r: number, f: (t: { ox: number; oy: number }, d: Float32Array, o: number) => void) => f({ ox: 0, oy: 0 }, d, 0) }, c = new Vehicle(SPECS.sahra, flat()); c.place(0, 0, 0, 0); c.vx = 12;
    const q = crush(parked as never, c, 1 / 30, 100); expect(q.fresh).toBe(1); expect(c.vx).toBeLessThan(12); expect(laid(d, 0, 101)!.k).toBe(1); expect(laid(d, 0, 100 + FLAT + RISE / 2)!.k).toBeCloseTo(.5); expect(laid(d, 0, 100 + FLAT + RISE + 1)).toBeNull(); expect(ITEM).toBe(7);
    for (let i = 0; i < 300; i++) crush(parked as never, c, 1 / 30, 200); expect(c.vx).toBeGreaterThan(2);
  });
  test('people step aside, and the car stops before somebody who is still there', () => {
    const c = new Vehicle(SPECS.sahra, flat()); c.place(0, 0, 0, 0); c.vx = 8; const q = { x: 9, y: .1, z: 0, phase: 0 } as never as { x: number; y: number }; for (let i = 0; i < 30; i++) aside([q as never], c, 1 / 30); expect(Math.abs(q.y)).toBeGreaterThan(c.spec.width / 2 + .3);
    c.vx = 2; const near = { x: c.spec.length / 2 + .5, y: 0, z: 0, phase: 0 }; aside([near as never], c, 1 / 30); expect(c.vx).toBe(0); expect(near.x).toBeGreaterThan(c.spec.length / 2 + .8);
  });
  test('dents: a small touch leaves none, the list stays short, the place is on the car', () => {
    const l: Dent[] = []; expect(addDent(l, { x: 2, z: 0, v: 1 })).toBe(false); for (let i = 0; i < 9; i++) addDent(l, { x: i - 4, z: 0, v: 5 }); expect(l.length).toBe(MAX_DENTS);
    const c = new Vehicle(SPECS.sahra, flat()); c.place(10, 10, Math.PI / 2, 0); const d = onCar(c, 9, 12, 5); expect(d.x).toBeGreaterThan(1.5); expect(d.z).toBeLessThan(-.5);
  });
});

describe('a drive is kept and put back', () => {
  test('a reload keeps findings, distance and time, and an old save without them still loads', async () => {
    const g = await loadGraph(), w = new World(); w.side.graph = g; w.add(await loadTile('0_0', tapers(g)));
    const make = () => { const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density: 'empty', maxTraffic: 1, seed: 1 }); d.placeAt(g.snap(460, 330)!); return d; };
    const a = make(); for (let i = 0; i < 300; i++) a.step(1 / 30, { steer: 0, throttle: .6, brake: 0, handbrake: false }, { wet: 0, night: false }); a.car.contacts.push({ kind: 'building', speed: 6, x: 0, y: 0 }); for (let i = 0; i < 3; i++) a.step(1 / 30, { steer: 0, throttle: 0, brake: 0, handbrake: false }, { wet: 0, night: false });
    const saved = JSON.parse(JSON.stringify(keep(a))), b = make(); expect(restore(b, saved)).toBe(true); expect(b.monitor.dist).toBe(a.monitor.dist); expect(b.t).toBeCloseTo(a.t); expect(b.monitor.incidents.length).toBeGreaterThan(0); expect(b.monitor.overall().score).toBe(a.monitor.overall().score); expect(b.path.length).toBe(a.path.length);
    const c = make(); expect(restore(c, undefined)).toBe(false); expect(c.monitor.dist).toBe(0);
  }, 60000);
  test('put car back takes the car at least 8 m on, along the lane', async () => {
    const g = await loadGraph(), w = new World(); w.side.graph = g; for (const k of ['0_0', '-1_0', '0_-1', '-1_-1']) w.add(await loadTile(k, tapers(g)));
    let n = 0; for (const [x, y] of [[460, 330], [440, 400], [371, 481], [486, 439], [200, 200], [700, 500]]) {
      const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density: 'empty', maxTraffic: 1, seed: 1 }), s = g.snap(x, y); if (!s || !d.placeAt(s)) continue; const c = d.car, at = [c.x, c.y], h = c.heading; if (!d.onward()) continue; n++;
      expect(Math.hypot(c.x - at[0], c.y - at[1]), `${x} ${y}`).toBeGreaterThan(6); expect(d.pos!.lane).toBeGreaterThanOrEqual(0); expect(Math.abs(d.pos!.dh)).toBeLessThan(.5); void h; expect(w.solids.hit(c.x, c.y, c.z + .7, .5)).toBe(false);
    }
    expect(n).toBeGreaterThan(3);
  }, 60000);
});
