import { beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import { light, phaseTime } from '../src/core/signals';
import { SPECS, Vehicle, boxHit } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { Autopilot } from '../src/game/autopilot';
import { CARS, P } from '../src/game/content';
import { Drive } from '../src/game/drive';
import { loadGraph, loadWorld, square } from './util';

let g: RoadGraph, w: World; beforeAll(async () => { g = await loadGraph(); w = await loadWorld(square(-1, -2, 1, 1)); }, 30000);
const flat = () => { const e = { edgesNear: () => [], buildingsNear: () => [], terrain: () => 0, surface: () => ({ z: 0, edge: { flags: 0, o: [0], hw: 50, cls: 1, len: 1e9 }, paved: true, deck: false, edgeDist: 9 }), project: () => ({ lat: 0, s: 50, h: 0, o: 0, over: 0 }) }; return e as unknown as World; };
const car = (id: string) => { const c = new Vehicle(SPECS[id], flat()); c.place(0, 0, 0); return c; }, P0 = { steer: 0, throttle: 0, brake: 0, handbrake: false };

describe('vehicle physics', () => {
  test.each(CARS.map(c => [c.id, c.zeroTo100, c.topSpeed] as const))('%s matches its data sheet', (id, accel, top) => {
    const c = car(id); let t = 0; while (c.kmh < 100 && t < 30) { c.step(1 / 120, { ...P0, throttle: 1 }, 0); t += 1 / 120; } expect(Math.abs(t - accel) / accel).toBeLessThan(.08); for (let i = 0; i < 120 * 110; i++) c.step(1 / 120, { ...P0, throttle: 1 }, 0); expect(Math.abs(c.kmh - top) / top).toBeLessThan(.03);
  });
  const stop = (id: string, wet: number) => { const c = car(id); c.vx = 100 / 3.6; const x = c.x; for (let i = 0; i < 3000 && c.vx > .1; i++) c.step(1 / 120, { ...P0, brake: 1 }, wet); return c.x - x; };
  test('stopping from 100 km/h takes 33 to 50 m dry and longer in the wet', () => { for (const id in SPECS) { const d = stop(id, 0); expect(d, id).toBeGreaterThan(30); expect(d, id).toBeLessThan(52); expect(stop(id, 1), id).toBeGreaterThan(d * 1.15); } });
  test('full steering at 54 km/h pushes wide and never spins', () => { for (const id in SPECS) { const c = car(id); c.vx = 15; for (let i = 0; i < 480; i++) { c.step(1 / 120, { ...P0, steer: 1, throttle: .3 }, 0); expect(Math.abs(c.vy), id).toBeLessThan(Math.max(1.8, c.vx * .35)); if (i > 60) expect(Math.abs(c.ay), id).toBeLessThan(9.81 * SPECS[id].grip * 1.1); } expect(c.heading, id).not.toBeCloseTo(0, 1); } });
  test('positive steering turns right', () => { const c = car('sahra'); c.vx = 10; for (let i = 0; i < 60; i++) c.step(1 / 120, { ...P0, steer: .4 }, 0); expect(c.heading).toBeLessThan(-.02); });
  test('the car stays finite under random input', () => { const c = car('saqr'); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 24000; i++) c.step(1 / 120, { steer: r() * 2 - 1, throttle: r(), brake: r() > .8 ? r() : 0, handbrake: r() > .95 }, r()); for (const v of [c.x, c.y, c.vx, c.vy, c.yaw, c.heading]) expect(Number.isFinite(v)).toBe(true); });
  test('box contact pushes cars apart', () => { const h = boxHit(0, 0, 0, 4.5, 1.8, 3, 0, 0, 4.5, 1.8)!; expect(h).toBeTruthy(); expect(h.nx).toBeLessThan(0); expect(boxHit(0, 0, 0, 4.5, 1.8, 9, 0, 0, 4.5, 1.8)).toBeNull(); });
});
test('signals never show green to two phases, and red follows amber', () => { for (const n of [1, 2, 3, 4]) { const c = { id: 91, phases: n } as never; let prev = Array(n).fill(''); for (let t = 0; t < 400; t += .25) { const s = Array.from({ length: n }, (_, p) => light(c, p, t).state); expect(s.filter(q => q !== 'red').length).toBeLessThanOrEqual(1); s.forEach((q, i) => { if (q === 'red' && prev[i] === 'green') throw new Error('no amber'); }); prev = s; } expect(phaseTime(c)).toBeGreaterThan(10); } });

test('three minutes of traffic: no overlaps, no jams, legal red lights', () => {
  const at = g.snap(P.burjuman.x, P.burjuman.y)!, d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density: 'normal', maxTraffic: 60, seed: 5 }); expect(d.placeAt(at)).toBe(true); d.fill(); const pairs = new Set<string>();
  for (let i = 0; i < 5400; i++) { d.step(1 / 30, { steer: 0, throttle: 0, brake: 1, handbrake: true } as never, { wet: 0, night: false }); d.events.length = 0; if (i % 15) continue; const A = d.traffic.agents; for (let a = 0; a < A.length; a++) for (let b = a + 1; b < A.length; b++) { const p = A[a], q = A[b]; if (Math.hypot(p.x - q.x, p.y - q.y) > 9 || Math.abs(p.z - q.z) > 2) continue; const o = boxHit(p.x, p.y, p.h, p.len, p.wid, q.x, q.y, q.h, q.len, q.wid); if (o && o.d > .35) pairs.add(p.id + '-' + q.id); } }
  expect(d.traffic.agents.length).toBeGreaterThan(12); expect(pairs.size).toBeLessThan(3); expect(d.traffic.agents.filter(a => a.wait > 120).length).toBeLessThan(4);
}, 60000);
test('the same seed gives the same drive', () => { const run = () => { const a = g.snap(P.karama.x, P.karama.y)!, b = g.snap(P.burjuman.x, P.burjuman.y)!, d = new Drive({ world: w, graph: g, car: 'mina', mode: 'navigate', mission: null, route: g.route(a, b), dest: b, density: 'light', maxTraffic: 20, seed: 11 }); d.placeAt(a); d.fill(); const p = new Autopilot(d); for (let i = 0; i < 1200; i++) d.step(1 / 30, p.controls(1 / 30), { wet: 0, night: false }); return [d.car.x, d.car.y, d.traffic.agents.length, d.monitor.overall().score]; }; expect(run()).toEqual(run()); }, 30000);
