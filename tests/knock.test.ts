import { describe, expect, test } from 'vitest';
import { aside } from '../src/core/aside';
import { BODY_KG, endsDrive, Falls, HARD, MAX_FALLS, SOFT } from '../src/core/knock';
import { HEAD, N, Ragdoll, STAND, type Box, type Ground } from '../src/core/ragdoll';
import { SPECS, Vehicle } from '../src/core/vehicle';
import type { Ped } from '../src/core/walkers';
import { World } from '../src/core/world';
import { Down } from '../src/game/foot/down';

const flat = () => new World(), ped = (x: number, y = 0) => ({ x, y, z: 0, h: 0, phase: 0 }) as Ped;
/** Flat ground with a wall from x = 8 on. */
const ground: Ground = { floor: () => 0, solid: x => x > 8 };

describe('people and cars', () => {
  test('a slow car stops softly before a person, a fast one reaches somebody who is too near', () => {
    const c = new Vehicle(SPECS.sahra, flat()); let hit = 0; const met = { hit: () => ++hit > 0, jump: () => {} };
    c.place(0, 0, 0, 0); c.vx = SOFT * .8; const a = ped(c.spec.length / 2 + .5); aside([a], c, 1 / 30, met); expect(c.vx).toBe(0); expect(hit).toBe(0);
    c.vx = 12; const b = ped(c.spec.length / 2 + .3); aside([b], c, 1 / 30, met); expect(hit).toBe(1); expect(c.vx).toBe(12);
  });
  test('somebody who has the time gets out of the way', () => {
    const c = new Vehicle(SPECS.sahra, flat()); c.place(0, 0, 0, 0); c.vx = 12; const q = ped(30, .1); let hit = 0, jumped = 0;
    for (let i = 0; i < 60; i++) { aside([q], c, 1 / 30, { hit: () => ++hit > 0, jump: () => jumped++ }); c.x += c.vx / 30; }
    expect(hit).toBe(0); expect(Math.abs(q.y)).toBeGreaterThan(c.spec.width / 2 + .3); expect(c.vx).toBe(12);
  });
  test('in a bend people on the pavement straight ahead stay there, and somebody on the arc gets out of the way', () => {
    // A bend of 18 m to the left and to the right, forwards and backwards, at 23 km/h. The outer pavement begins 2 m beside the line.
    for (const t of [1, -1]) for (const dir of [1, -1]) {
      const c = new Vehicle(SPECS.sahra, flat()), R = 18; c.place(0, 0, 0, 0); c.vx = 6.4 * dir; const at = (a: number, out: number) => ped(Math.sin(a) * (R + out) * dir, t * (R - Math.cos(a) * (R + out)));
      const walkers = [2.4, 3, 3.6].flatMap(o => [.4, .5, .6, .7].map(a => at(a, o))), was = walkers.map(q => [q.x, q.y]), on = at(.85, .1); let hit = 0;
      for (let i = 0; i < 70; i++) { c.yaw = c.vx / R * t; aside([...walkers, on], c, 1 / 30, { hit: () => ++hit > 0, jump: () => {} }); const h = c.heading + c.yaw / 60; c.x += Math.cos(h) * c.vx / 30; c.y += Math.sin(h) * c.vx / 30; c.heading += c.yaw / 30; }
      expect(hit).toBe(0); walkers.forEach((q, i) => expect(Math.hypot(q.x - was[i][0], q.y - was[i][1])).toBeLessThan(.02)); expect(Math.abs(Math.hypot(on.x, on.y - t * R) - R)).toBeGreaterThan(c.spec.width / 2 + .3);
    }
  });
  test('a hit body falls, stays above the ground, out of the wall and out of the car, and is down', () => {
    const f = new Falls(), q = ped(6), car: Box = { x: 3.5, y: 0, z: 0, h: 0, len: 4.6, wid: 1.9, top: .95, vx: 12, vy: 0 }; expect(f.hit(q, { x: 3.5, y: 0, heading: 0, vx: 12 })).toBe(true); expect(q.down).toBe(true); expect(f.hit(q, { x: 3.5, y: 0, heading: 0, vx: 12 })).toBe(false);
    for (let i = 0; i < 150; i++) {
      car.x += car.vx / 30; car.vx = Math.max(0, car.vx - 9 / 30); if (car.x + car.len / 2 > 7.8) { car.x = 7.8 - car.len / 2; car.vx = 0; }
      f.step(1 / 30, ground, [car], () => {}); const p = f.list[0].doll.p;
      for (let k = 0; k < N; k++) { expect(p[k * 3 + 2]).toBeGreaterThan(0); expect(p[k * 3]).toBeLessThanOrEqual(8); }
    }
    const p = f.list[0].doll.p; for (let k = 0; k < N; k++) expect(Math.abs(p[k * 3] - car.x) < car.len / 2 && Math.abs(p[k * 3 + 1] - car.y) < car.wid / 2 && p[k * 3 + 2] < car.top - .05).toBe(false);
    // Knees stay ahead of the straight leg and elbows behind the straight arm.
    const v = (i: number) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], sub = (a: number[], b: number[]) => a.map((x, k) => x - b[k]), add = (a: number[], b: number[]) => a.map((x, k) => x + b[k]);
    const l = sub(add(v(0), v(2)), add(v(1), v(3))), u = sub(add(v(2), v(3)), add(v(0), v(1))), w = [l[1] * u[2] - l[2] * u[1], l[2] * u[0] - l[0] * u[2], l[0] * u[1] - l[1] * u[0]], n = Math.hypot(...w);
    for (const [a, m, b, way] of [[0, 9, 10, 1], [1, 11, 12, 1], [2, 5, 6, -1], [3, 7, 8, -1]]) expect(way * sub(v(m), add(v(a), v(b)).map(x => x / 2)).reduce((s, x, k) => s + x * w[k] / n, 0)).toBeGreaterThan(-.06);
    expect(p[HEAD * 3 + 2]).toBeLessThan(1.3); expect(f.list[0].hard).toBe(12 >= HARD);
  });
  test('beside a car that stands the body ends up outside it, with room', () => {
    for (const y of [.2, .9, -.7]) {
      const f = new Falls(), q = ped(2.5, y), car: Box = { x: 0, y: 0, z: 0, h: 0, len: 4.6, wid: 1.9, top: .95, vx: 0, vy: 0 }; f.hit(q, { x: 0, y: 0, heading: 0, vx: 6 });
      for (let i = 0; i < 30 * 5; i++) f.step(1 / 30, { floor: () => 0, solid: () => false }, [car], () => {});
      const p = f.list[0].doll.p; for (let k = 0; k < N; k++) expect(Math.max(Math.abs(p[k * 3]) - car.len / 2, Math.abs(p[k * 3 + 1]) - car.wid / 2)).toBeGreaterThan(.3);
    }
  });
  test('at 50 km/h somebody stays down for good, a bus needs less; who lies longest makes room for the next', () => {
    const f = new Falls(), g = { floor: () => 0, solid: () => false }, l = Array.from({ length: MAX_FALLS + 1 }, (_, i) => ped(0, i * 6)); let up = 0; const run = (s: number) => { for (let i = 0; i < 30 * s; i++) f.step(1 / 30, g, [], () => up++); };
    f.hit(l[0], { x: -3, y: 0, heading: 0, vx: 15 }); run(12); expect([f.list[0].out, l[0].down, up]).toEqual([true, true, 0]); expect(f.list[0].doll.p[HEAD * 3 + 2]).toBeLessThan(.45);
    const bus = new Falls(); bus.hit(ped(0), { x: -3, y: 0, heading: 0, vx: 11.8, kg: 12000 }); expect(bus.list[0].out).toBe(true); const car = new Falls(); car.hit(ped(0), { x: -3, y: 0, heading: 0, vx: 11.8, kg: 1500 }); expect(car.list[0].out).toBe(false);
    for (let i = 1; i <= MAX_FALLS; i++) { expect(f.hit(l[i], { x: -3, y: i * 6, heading: 0, vx: 15 })).toBe(true); run(6); } expect(f.gone).toEqual([l[0]]); expect(l[0].doll).toBeUndefined(); expect(up).toBe(0);
  });
  test('after a light hit they get up and scold once, after a hard one they stay seated; never more than four', () => {
    const f = new Falls(), a = ped(0), b = ped(0, 5); let n = 0; f.hit(a, { x: -3, y: 0, heading: 0, vx: 4 }); f.hit(b, { x: -3, y: 5, heading: 0, vx: 12.5 });
    for (let i = 0; i < 30 * 20; i++) f.step(1 / 30, { floor: () => 0, solid: () => false }, [], () => n++);
    expect(n).toBe(1); expect(a.down).toBe(false); expect(a.doll).toBeUndefined(); expect(b.down).toBe(true); expect(f.list[1].doll.p[HEAD * 3 + 2]).toBeGreaterThan(.5);
    for (let i = 0; i < MAX_FALLS - 1; i++) expect(f.hit(ped(i), { x: -3, y: 0, heading: 0, vx: 5 })).toBe(true); expect(f.hit(ped(9), { x: 0, y: 0, heading: 0, vx: 5 })).toBe(false);
    f.drop(() => false); expect(f.busy).toBe(false);
  });
  test('a standing doll keeps its shape, and only a drive with rules fails', () => {
    const d = new Ragdoll(); d.stand(0, 0, 0, 0); expect(d.p[HEAD * 3 + 2]).toBeCloseTo(STAND[HEAD][2]); expect(BODY_KG).toBe(75);
    expect([endsDrive('free', false, false), endsDrive('free', true, false), endsDrive('test', false, false), endsDrive('free', false, true), endsDrive('explore', false, false)]).toEqual([false, true, true, true, false]);
  });
});

describe('the player on foot', () => {
  test('a car knocks down, the player lies and gets up again, a standing car does nothing', () => {
    const d = new Down(), p = { x: 0, y: 0, z: 0, h: 0, v: 1, free: () => true, place(x: number, y: number) { this.x = x; this.y = y; }, ground: { at: () => ({ on: 'pave' }) } };
    const car = { x: -2, y: 0, z: 0, h: 0, len: 4.6, wid: 1.9, v: 0 }; expect(d.step(p as never, 1 / 30, [car])).toBe(false); car.v = 8; expect(d.step(p as never, 1 / 30, [car])).toBe(true);
    car.x = 50; for (let i = 0; i < 40; i++) d.step(p as never, 1 / 30, [car]); expect(d.lies).toBe(1); for (let i = 0; i < 120; i++) d.step(p as never, 1 / 30, [car]); expect(d.t).toBe(-1); expect(d.lies).toBe(0); expect(Math.hypot(p.x, p.y)).toBeGreaterThan(1);
  });
});
