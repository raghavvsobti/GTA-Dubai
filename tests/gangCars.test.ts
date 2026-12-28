import { beforeAll, describe, expect, test } from 'vitest';
import { MODELS } from '../src/core/models';
import { paintNo } from '../src/core/paintNo';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { World } from '../src/core/world';
import { Drive } from '../src/game/drive';
import { change, haul, hold, lengthOf, nearest, specOf, type Look } from '../src/game/gang/cars';
import { loadGraph, loadWorld } from './util';

const NOT = new Set(['motorcycle', 'delivery', 'cyclist']), cars = MODELS.map((m, i) => [m.id, i] as const).filter(([, i]) => !NOT.has(MODELS[i].kind));
describe('every vehicle drives', () => {
  test.each(cars)('%s', (_, i) => {
    const s = specOf(i), c = new Vehicle(s, new World()); if (!SPECS[MODELS[i].id]) { expect(s.length).toBe(lengthOf(i)); expect(s.width).toBe(MODELS[i].wid); } expect(Object.values(s).every(v => typeof v !== 'number' || Number.isFinite(v))).toBe(true);
    c.place(0, 0, 0, 0); const go = (steer: number, throttle: number, brake: number, t: number) => { for (let k = 0; k < t * 120; k++) c.step(1 / 120, { steer, throttle, brake, handbrake: false }, 0); };
    go(0, 1, 0, 14); expect(c.vx * 3.6, 'speed after 14 s').toBeGreaterThan(45); expect(Math.abs(c.heading)).toBeLessThan(.01); while (c.vx > 9) go(0, 0, .6, .1); const h = c.heading; go(.6, .1, 0, 3); expect(Math.abs(c.heading - h), 'it turns').toBeGreaterThan(.35); expect(Math.abs(c.roll)).toBeLessThan(.25);
    go(0, 0, 1, 6); expect(Math.abs(c.vx)).toBeLessThan(.3); expect(Number.isFinite(c.x + c.y + c.z)).toBe(true);
  });
});
describe('taking a car', () => {
  let d: Drive; const worn: Look = { model: MODELS.findIndex(m => m.id === 'corolla'), rgb: '#d02020', id: -1 };
  beforeAll(async () => { const w = await loadWorld(['0_0', '0_1', '1_0', '1_1', '-1_0', '0_-1', '-1_-1', '1_-1']), g = await loadGraph(); d = new Drive({ world: w, graph: g, car: 'corolla', mode: 'free', mission: null, route: null, dest: null, density: 'normal', seed: 3 }); const s = g.snap(500, 500, { radius: 900 })!; d.placeAt(s); d.fill(); }, 60000);
  test('one of the traffic: its model and paint come along, the old car stays where it was with its paint and damage', () => {
    const a = d.traffic.agents.find(q => q.id > 0 && !q.rear && !q.tow && !NOT.has(q.kind) && Math.hypot(q.x - d.car.x, q.y - d.car.y) > 15)!; a.v = 1; const p = { x: a.x - Math.sin(a.h) * (a.wid / 2 + .6), y: a.y + Math.cos(a.h) * (a.wid / 2 + .6), z: a.z, h: 0 }, t = nearest(d, p)!; expect(t.agent).toBe(a); expect(t.driver).toBe(true); expect(hold(d, t)).toBe(true); expect(a.v).toBe(0);
    const was = { x: d.car.x, y: d.car.y }, n = d.traffic.agents.length; d.car.damage = .2; const r = change(d, t, worn)!; expect(r.look.model).toBe(a.model); expect(r.look.id).toBe(a.id); expect(r.driver).toBe(true); expect(d.car.x).toBeCloseTo(a.x, 3); expect(d.car.spec).toBe(specOf(a.model)); expect(d.car.damage).toBe(0); expect(d.traffic.agents).not.toContain(a); expect(d.traffic.agents).toHaveLength(n);
    const l = r.left!; expect(l.x).toBeCloseTo(was.x, 5); expect(l.y).toBeCloseTo(was.y, 5); expect(l.rgb).toBe('#d02020'); expect(l.id).toBeLessThan(0); expect(d.wrecks.cars.find(q => q.a === l)!.hurt).toBeCloseTo(.2);
    // Back into the first one: nobody is in it now, and it comes with its damage.
    const b = nearest(d, { x: l.x - Math.sin(l.h) * 1.6, y: l.y + Math.cos(l.h) * 1.6, z: l.z, h: 0 })!; expect(b.agent).toBe(l); expect(b.driver).toBe(false); const e = change(d, b, r.look)!; expect(e.look.rgb).toBe('#d02020'); expect(d.car.damage).toBeCloseTo(.2); expect(e.left!.u).toBe(a.u ?? paintNo(a.id));
  });
  test('a parked one', () => { const q = d.o.world.parked.cars(d.car.x, d.car.y, 900).find(q => !NOT.has(q.kind)); if (!q) return; const t = nearest(d, { x: q.x, y: q.y, z: q.z, h: 0 })!; expect(t.agent).toBeNull(); expect(t.driver).toBe(false); const r = change(d, t, worn)!; expect(r.look.model).toBe(q.model); expect(r.driver).toBe(false); expect(d.o.world.parked.cars(q.x, q.y, .5)).toHaveLength(0); });
  test('one that drives fast can not be taken, except when you stand in front of it', () => { const a = d.traffic.agents.find(q => q.id > 0 && !q.rear && !q.tow && !NOT.has(q.kind))!; a.v = 7; const at = (f: number, l: number) => ({ x: a.x + Math.cos(a.h) * f - Math.sin(a.h) * l, y: a.y + Math.sin(a.h) * f + Math.cos(a.h) * l, z: a.z, h: 0 }); expect(nearest(d, at(0, a.wid / 2 + .4))?.agent).not.toBe(a); expect(nearest(d, at(a.len / 2 + .8, 0))?.agent).toBe(a); });
  test('a trailer follows', () => { const r = { x: -8, y: 0, h: 0, len: 12 }, c = { x: 0, y: 0, heading: 0 }; for (let i = 0; i < 300; i++) { c.heading += .004; c.x += Math.cos(c.heading) * .1; c.y += Math.sin(c.heading) * .1; haul(r, c, 4.46); } expect(r.h).toBeGreaterThan(.3); expect(r.h).toBeLessThan(c.heading); expect(Math.hypot(r.x - c.x, r.y - c.y)).toBeLessThan(8.4); });
});
