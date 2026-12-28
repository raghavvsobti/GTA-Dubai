import { describe, expect, test, vi } from 'vitest';
import { SPECS, Vehicle, type Controls } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { Input } from '../src/game/input';
import { defaultSettings } from '../src/game/save';

const flat = () => { const e = { edgesNear: () => [], buildingsNear: () => [], terrain: () => 0, surface: () => ({ z: 0, edge: { flags: 0, o: [0], hw: 50, cls: 1, len: 1e9 }, paved: true, deck: false, edgeDist: 9 }), project: () => ({ lat: 0, s: 50, h: 0, o: 0, over: 0 }) }; return e as unknown as World; };
const DT = 1 / 120, idle: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: false };
const from = (id: string, kmh: number, c: (t: number) => Partial<Controls>, max = 12, wet = 0) => { const v = new Vehicle(SPECS[id], flat()); v.place(0, 0, 0, 0); v.vx = kmh / 3.6; let t = 0; while (v.speed > .05 && t < max) { v.step(DT, { ...idle, ...c(t) }, wet); t += DT; } return { v, t, m: Math.hypot(v.x, v.y) }; };

describe('brakes', () => {
  test('the handbrake stops every car at once, also with the foot on the accelerator', () => {
    for (const id of Object.keys(SPECS)) for (const throttle of [0, 1]) { const a = from(id, 60, () => ({ handbrake: true, throttle })), b = from(id, 100, () => ({ handbrake: true, throttle })); expect(a.m, id).toBeLessThan(12); expect(a.t, id).toBeLessThan(1.6); expect(b.m, id).toBeLessThan(33); expect(b.t, id).toBeLessThan(2.6); expect(Math.abs(b.v.heading), id).toBeLessThan(.02); }
  });
  test('it holds the stopped car against the accelerator', () => { const v = new Vehicle(SPECS.camry, flat()); v.place(0, 0, 0, 0); for (let i = 0; i < 360; i++) v.step(DT, { ...idle, throttle: 1, handbrake: true }, 0); expect(Math.abs(v.x)).toBeLessThan(.05); });
  test('with the wheel turned at speed the car slides round', () => { for (const id of ['camry', 'mustang', 'patrol']) { const { v, m } = from(id, 80, t => ({ handbrake: true, steer: Math.min(1, t * 2.5) })); expect(Math.abs(v.heading), id).toBeGreaterThan(.8); expect(m, id).toBeLessThan(30); } });
  test('handbrake, accelerator and a turned wheel together make a slide', () => { const v = new Vehicle(SPECS.mustang, flat()); v.place(0, 0, 0, 0); v.vx = 9; let most = 0; for (let i = 0; i < 600; i++) { v.step(DT, { ...idle, throttle: 1, steer: 1, handbrake: true }, 0); most = Math.max(most, Math.abs(v.heading)); } expect(most).toBeGreaterThan(.5); });
  test('the foot brake: 100 km/h to a stand within 42 m, longer on a wet road, and weaker than the handbrake', () => { for (const id of Object.keys(SPECS)) { const dry = from(id, 100, () => ({ brake: 1 })), wet = from(id, 100, () => ({ brake: 1 }), 12, 1); expect(dry.m, id).toBeLessThan(42); expect(wet.m, id).toBeGreaterThan(dry.m); expect(from(id, 100, () => ({ handbrake: true })).m).toBeLessThan(dry.m); } });
  test('the brake key bites within an eighth of a second', () => { const on = { addEventListener() {}, removeEventListener() {} }; vi.stubGlobal('window', on); vi.stubGlobal('document', on); const s = { ...defaultSettings(), input: 'keyboard' as const }, i = new Input(() => s, () => {}, () => true); i.held.add('brake'); let t = 0, b = 0; while (b < 1 && t < 1) { b = i.read(1 / 60, 20).brake; t += 1 / 60; } expect(t).toBeLessThan(.135); vi.unstubAllGlobals(); });
  test('in the free game a car that stands stays, in the school it creeps like an automatic', () => { for (const creep of [false, true]) { const v = new Vehicle(SPECS.camry, flat()); v.place(0, 0, 0, 0); v.creep = creep; for (let i = 0; i < 480; i++) v.step(DT, idle, 0); expect(v.x > .5).toBe(creep); } });
  test('every car drives off with the wheel fully turned, forward and in reverse, also with a damaged engine', () => { for (const id of Object.keys(SPECS)) for (const power of [1, .55]) for (const gear of [1, -1]) { const v = new Vehicle(SPECS[id], flat()); v.place(0, 0, 0, 0); v.power = power; if (gear < 0) v.select(-1); for (let i = 0; i < 240; i++) v.step(DT, { ...idle, throttle: 1, steer: 1 }, 0); expect(v.vx * gear, `${id} ${power} ${gear}`).toBeGreaterThan(1.2); } });
});
