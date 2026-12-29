import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { BANDS, backTrack, beepGap, nearest, sense, step } from '../src/core/sensors';
import type { RoadGraph } from '../src/core/graph';
import { SPECS, Vehicle, type Controls } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { Drive } from '../src/game/drive';
import { defaultSettings, fillKeys, KEYS, KEYS_V, newLayout, save } from '../src/game/save';
import { YARD_AT, YardRun } from '../src/game/yard';
import { centreScreen } from '../src/render/rearcam';
import { loadGraph, loadWorld, square } from './util';

let g: RoadGraph, w: World, d: Drive;
beforeAll(async () => { [g, w] = await Promise.all([loadGraph(), loadWorld(square(-1, -1, 1, 1))]); }, 60000);
const none: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: false }, env = { wet: 0, night: false };
const run = (sec: number, c: Partial<Controls> = {}, q = d) => { for (let i = 0; i < sec * 30; i++) q.step(1 / 30, { ...none, ...c }, env); };
const make = (car = 'corolla') => { const q = new Drive({ world: w, graph: g, car, mode: 'free', mission: null, route: null, dest: null, density: 'empty', maxTraffic: 0, seed: 1 }); q.traffic.max = 0; q.placeAt(g.snap(460, 296)!); return q; };
/** Metres along the nose since here. */
const from = (q = d) => { const { x, y, heading: h } = q.car; return () => (q.car.x - x) * Math.cos(h) + (q.car.y - y) * Math.sin(h); };
beforeEach(() => { d = make(); });

describe('the selector', () => {
  test('a drive starts in D', () => expect(d.car.selector).toBe('D'));
  test('standing still it takes every position', () => { for (const k of ['R', 'N', 'P', 'D', 'P', 'R'] as const) { expect(d.choose(k)).toBe('ok'); expect(d.car.selector).toBe(k); } });
  test('R, D and P are refused above walking speed, N is not', () => {
    run(4, { throttle: .8 }); expect(d.car.kmh).toBeGreaterThan(20); for (const k of ['R', 'P'] as const) { expect(d.choose(k)).toBe('fast'); expect(d.car.selector).toBe('D'); } expect(d.choose('N')).toBe('ok'); expect(d.choose('D')).toBe('ok');
    run(8, { brake: 1 }); d.choose('R'); run(4, { throttle: 1 }); expect(d.car.vx).toBeLessThan(-2); for (const k of ['D', 'P'] as const) { expect(d.choose(k)).toBe('fast'); expect(d.car.selector).toBe('R'); }
  });
  test('N does not pull, on an electric car as well', () => { for (const id of ['corolla', 'modely']) { const q = make(id); q.choose('N'); const m = from(q); run(2, { throttle: 1 }, q); expect(Math.abs(m())).toBeLessThan(.6); expect(q.car.selector).toBe('N'); } });
  test('P holds the car against the accelerator', () => { d.choose('P'); const m = from(); run(3, { throttle: 1 }); expect(Math.abs(m())).toBeLessThan(.05); expect(d.last.handbrake).toBe(true); d.choose('D'); run(2, { throttle: 1 }); expect(m()).toBeGreaterThan(2); });
  test('a new place starts in D again', () => { d.choose('P'); d.placeAt(g.snap(460, 296)!); expect(d.car.selector).toBe('D'); });
  test('a manual gearbox has no P, and P ends when the player changes to manual', () => { d.choose('P'); d.car.manual = true; expect(d.car.selector).toBe('N'); expect(d.choose('P')).toBe('no'); expect(d.choose('R')).toBe('ok'); expect(d.car.gear).toBe(-1); });
});

describe('the pedals', () => {
  test('R from the selector: the accelerator drives backwards and the brake brakes', () => { d.choose('R'); const m = from(); run(2, { throttle: .7 }); expect(m()).toBeLessThan(-1.5); expect(d.car.selector).toBe('R'); run(3, { brake: 1 }); expect(Math.abs(d.car.vx)).toBeLessThan(.05); const n = from(); run(2, { brake: 1 }); expect(Math.abs(n())).toBeLessThan(.1); expect(d.car.selector).toBe('R'); });
  test('the brake held at a standstill: the brake pedal drives backwards, the accelerator selects D', () => { const m = from(); run(3, { brake: 1 }); expect(m()).toBeLessThan(-1.5); expect(d.car.selector).toBe('R'); run(4, { throttle: 1 }); expect(d.car.selector).toBe('D'); expect(d.car.vx).toBeGreaterThan(0); });
  test('with the setting off the brake only holds the car', () => { d.car.holdReverse = false; const m = from(); run(4, { brake: 1 }); expect(Math.abs(m())).toBeLessThan(.05); expect(d.car.selector).toBe('D'); d.choose('R'); run(2, { throttle: .7 }); expect(m()).toBeLessThan(-1.5); });
  test('a press that stopped the car keeps it in D, however long. A new press at a standstill selects R', () => { run(3, { throttle: .8 }); run(9, { brake: 1 }); expect(d.car.selector).toBe('D'); expect(d.car.speed).toBeLessThan(.05); run(.3); expect(d.car.selector).toBe('D'); run(1, { brake: 1 }); expect(d.car.selector).toBe('R'); });
  test('after a stop, a new press on the brake drives backwards at once', () => { run(3, { throttle: .8 }); run(6, { brake: 1 }); run(.1); expect(d.car.selector).toBe('D'); run(1 / 30, { brake: 1 }); expect(d.car.selector).toBe('R'); const m = from(); run(.4, { brake: 1 }); expect(d.car.vx).toBeLessThan(-.4); expect(m()).toBeLessThan(0); });
  test('R chosen at speed is forgotten after four seconds, so it does not come at the next red light', () => { run(5, { throttle: 1 }); expect(d.choose('R')).toBe('fast'); run(5, { throttle: .3 }); run(9, { brake: 1 }); expect(d.car.selector).toBe('D'); });
  test('the brake in N or P does not select reverse', () => { for (const k of ['N', 'P'] as const) { d.choose(k); run(3, { brake: 1 }); expect(d.car.selector).toBe(k); } });
  test('nobody drives fast backwards', () => { d.choose('R'); run(8, { throttle: 1 }); expect(d.car.kmh).toBeLessThan(32); });
  test('the autopilot keeps its own pedals: select() ends the choice of the player', () => { d.choose('R'); d.car.select(-1); const m = from(); run(2, { brake: .7 }); expect(m()).toBeLessThan(-1); });
});

test('the hill task has no reverse gear, the parking tasks have one', async () => {
  const x = Math.floor(YARD_AT.x / 1000), y = Math.floor(YARD_AT.y / 1000), W = await loadWorld(square(x - 1, y - 1, x + 1, y + 1)), open = () => new Drive({ world: W, graph: g, car: 'corolla', mode: 'school', mission: null, route: null, dest: null, density: 'empty', practice: true });
  const q = open(), run1 = new YardRun({ world: W, drive: q, tasks: ['hill'], test: true, seed: 3 }); expect(q.choose('R')).toBe('no'); expect(q.car.selector).toBe('D'); run(2, { brake: 1 }, q); expect(q.car.selector).toBe('D'); expect(q.choose('N')).toBe('ok'); expect(q.choose('D')).toBe('ok'); run1.dispose();
  const r = open(), run2 = new YardRun({ world: W, drive: r, tasks: ['garage'], test: false, seed: 3 }); expect(r.choose('R')).toBe('ok'); expect(r.solids!().length).toBeGreaterThan(10); run2.dispose(); expect(r.solids).toBeNull();
}, 60000);

describe('parking sensors', () => {
  const car = { x: 10, y: 20, heading: 0, spec: { length: 4.6, width: 1.8 } }, empty = { boxes: [], posts: [], walls: [] };
  const wall = (x: number): [number, number, number, number] => [x, 0, x, 40];
  test('nothing near is silence', () => { const s = sense(car, empty); expect(nearest(s.rear)).toBe(Infinity); expect(beepGap(Infinity)).toBeNull(); expect(step(Infinity)).toBe(0); });
  test('a wall behind gives its distance in all three zones', () => { const s = sense(car, { ...empty, walls: [wall(10 - 2.3 - .8)] }); for (const v of s.rear) expect(v).toBeCloseTo(.8, 1); expect(nearest(s.front)).toBe(Infinity); });
  test('a car behind on the left is on the left', () => { const s = sense(car, { ...empty, boxes: [{ x: 10 - 2.3 - 1 - 2, y: 21.6, h: 0, len: 4, wid: 1.6 }] }); expect(s.rear[0]).toBeCloseTo(1, 1); expect(s.rear[2]).toBe(Infinity); });
  test('it turns with the car', () => { const s = sense({ ...car, heading: Math.PI / 2 }, { ...empty, posts: [{ x: 10, y: 20 + 2.3 + .7, r: .1 }] }); expect(s.front[1]).toBeCloseTo(.6, 1); expect(nearest(s.rear)).toBe(Infinity); });
  test('a car beside you and a wall out of reach do not beep', () => { const s = sense(car, { ...empty, boxes: [{ x: 10, y: 22.3, h: 0, len: 4, wid: 1.8 }], walls: [wall(10 - 2.3 - 2.4)] }); expect(nearest(s.rear)).toBe(Infinity); expect(nearest(s.front)).toBe(Infinity); });
  test('closer beeps faster, very close is one tone', () => { let last = 9; for (const m of [2, 1.5, 1, .6, .35]) { const b = beepGap(m)!; expect(b).toBeLessThan(last); last = b; } expect(beepGap(.3)).toBe(0); expect([1.8, .7, .2].map(step)).toEqual([1, 2, 3]); });
});

describe('the lines of the rear camera', () => {
  const s = SPECS.corolla; test('straight wheels give straight lines', () => { const [x, y] = backTrack(0, s, 2, .9); expect(x).toBeCloseTo(-s.length / 2 - 2, 5); expect(y).toBeCloseTo(.9, 5); });
  test('they bend to the side of the steering, and show where the car goes', () => {
    expect(backTrack(.4, s, 3, 0)[1]).toBeGreaterThan(.4); expect(backTrack(-.4, s, 3, 0)[1]).toBeLessThan(-.4); const c = new Vehicle(s, { surface: () => ({ z: 0, edge: null, paved: true, deck: false }), terrain: () => 0, buildingsNear: () => [], edgesNear: () => [] } as unknown as World); c.steer = .4; c.gear = -1; let run_ = 0; for (let i = 0; i < 2400 && run_ < 2; i++) { c.step(1 / 120, { ...none, steer: -1, throttle: .25 }, 0); c.steer = .4; run_ += Math.abs(c.vx) / 120; }
    const b = s.length / 2, [x, y] = backTrack(.4, s, run_, 0); expect(c.x - Math.cos(c.heading) * b).toBeCloseTo(x, 0); expect(c.y - Math.sin(c.heading) * b).toBeCloseTo(y, 0);
  });
  test('red, amber and green follow each other', () => { expect(BANDS.map(b => b.to)).toEqual([...BANDS.map(b => b.to)].sort((a, b) => a - b)); });
  test('the picture lies on the centre screen only', () => { const p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 2, 0, 0, 3, 0, 1, 3, 0, 1, 2], 3)); p.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, .5, 0, .5, 1, 0, 1, .5, 0, 1, 0, 1, 1, .5, 1], 2)); p.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); const c = centreScreen(p)!; expect(c.getAttribute('position').count).toBe(6); const u = Array.from({ length: 6 }, (_, i) => c.getAttribute('uv').getX(i)); expect(Math.min(...u)).toBe(0); expect(Math.max(...u)).toBe(1); });
});

describe('keys and old settings', () => {
  test('the selector has keys of its own', () => { const l = Object.values(KEYS).flat(); expect(new Set(l).size).toBe(l.length); for (const k of ['gearP', 'gearR', 'gearN', 'gearD'] as const) expect(KEYS[k].length).toBe(1); expect(KEYS.gearUp).toEqual(['KeyR']); expect(KEYS.gearDown).toEqual(['KeyG']); });
  test('Enter gets you out and in, and a save from before the new layout follows it', () => { expect(KEYS.door[0]).toBe('Enter'); const was = { ...KEYS, door: ['KeyG'], horn: ['KeyH'], lights: ['KeyL'], camera: ['KeyC'], lookBack: ['KeyB'], indicatorLeft: ['KeyQ'], gearDown: ['KeyF'], radioNext: ['KeyO'] }, now = fillKeys(newLayout(was, undefined)); expect(now.door).toEqual(['Enter', 'KeyF', 'NumpadEnter']); expect(now.horn).toEqual(['KeyE']); expect(now.camera).toEqual(['KeyV']); /* moved by the player: stays */ expect(now.radioNext).toEqual(['KeyO']); const l = Object.values(now).flat(); expect(new Set(l).size).toBe(l.length); /* chosen in the new layout: stays, even if it was the old key */ expect(fillKeys(newLayout({ ...KEYS, camera: ['KeyC'], lookBack: ['KeyV'] }, KEYS_V)).camera).toEqual(['KeyC']); });
  test('settings from before the selector load, and a key of the player keeps its job', () => { const { gearP: _p, gearR: _r, gearN: _n, gearD: _d, ...old } = KEYS, mine = fillKeys({ ...old, horn: ['Digit2'] }); expect(mine.horn).toEqual(['Digit2']); expect(mine.gearR).toEqual([]); expect(mine.gearP).toEqual(['Digit1']); });
  test('a key moved by the player stays moved', () => expect(fillKeys({ ...KEYS, gearR: ['KeyT'] }).gearR).toEqual(['KeyT']));
  test('the new settings have values', () => { const s = defaultSettings(); expect(s).toMatchObject({ holdReverse: true, sensors: 'sound', mirrorDip: false, reverseHint: false }); expect(save.settings()).toMatchObject({ holdReverse: true, sensors: 'sound' }); });
});
