import { describe, expect, test } from 'vitest';
import type { Drive } from '../src/game/drive';
import { around, begin, Runner } from './policeSim';

const DT = 1 / 30, ENV = { wet: 0, night: false }, GO = { steer: 0, throttle: .4, brake: 0, handbrake: false }, STAND = { steer: 0, throttle: 0, brake: 1, handbrake: true };
const said = (d: Drive) => { const o: string[] = []; for (const e of d.events.splice(0)) if (e.t === 'police') o.push(e.what); return o; };
/** A patrol car of the traffic stands 15 m behind you, and looks at you or away. */
function patrol(d: Drive) { const T = d.traffic, c = d.car; for (let i = 0; i < 60 && !T.agents.some(a => a.kind === 'police'); i++) T.patrol(d.player()); const a = T.agents.find(q => q.kind === 'police')!; expect(a).toBeTruthy(); a.x = c.x - Math.cos(c.heading) * 15; a.y = c.y - Math.sin(c.heading) * 15; a.z = c.z; a.h = c.heading; return a; }

describe('what starts it', () => {
  test('only what somebody sees. A red light without police is nothing, with a patrol car behind you it is level 1', async () => {
    const { d } = await begin('downtown', 3), P = d.police!; d.watch(0, null); d.traffic.agents = d.traffic.agents.filter(a => a.kind !== 'police'); P.finding('red_light'); P.finding('wrong_way'); P.crime('speed'); P.crime('crash'); expect(P.heat.state).toBe('none'); patrol(d); P.finding('tailgating'); P.finding('no_belt'); expect(P.heat.state, 'small faults').toBe('none'); P.finding('red_light'); expect(P.heat.state).toBe('chase'); expect(P.heat.level).toBe(1); expect(P.units.filter(u => u.siren)).toHaveLength(1); expect(d.traffic.agents.some(a => a.kind === 'police')).toBe(false);
  }, 60000);
  test('a person was hit and nobody of the police is near: somebody calls, they come 6 to 10 seconds later and search', async () => {
    const { d } = await begin('deira', 4), P = d.police!; d.watch(0, null); d.traffic.agents = d.traffic.agents.filter(a => a.kind !== 'police'); P.units.length = 0; said(d); P.crime('person'); expect(P.heat.state).toBe('called'); let t = 0; while (P.heat.state === 'called' && t < 20) { d.step(DT, STAND, ENV); t += DT; } expect(t).toBeGreaterThan(5.9); expect(t).toBeLessThan(10.2); expect(P.heat.level).toBe(1); expect(said(d)).toEqual(['called', 'start']); let near = 1e9; for (let i = 0; i < 30 * 60; i++) { d.step(DT, STAND, ENV); for (const u of P.units) if (u.mode !== 'post') near = Math.min(near, u.far); } expect(near, 'they come to the place').toBeLessThan(60);
  }, 90000);
});
describe('on foot', () => {
  const chase = async (seed: number) => { const { d } = await begin('downtown', seed, { density: 'light' }), c = d.car; for (let i = 0; i < 10; i++) d.step(DT, STAND, ENV); d.chase(2, { x: c.x - Math.cos(c.heading) * 30, y: c.y - Math.sin(c.heading) * 30, z: c.z, h: c.heading, v: 6 }); return d; };
  test('who stands beside the car is caught by an officer, and stands beside the car again afterwards', async () => { const d = await chase(3), P = d.police!, c = d.car, p = { x: c.x + Math.sin(c.heading) * 2, y: c.y - Math.cos(c.heading) * 2, z: c.z, h: c.heading, v: 0 }; let officers = 0, caught = false; for (let i = 0; i < 30 * 40 && !caught; i++) { d.watch(DT, p); officers = Math.max(officers, P.officers.length); caught = P.heat.state === 'caught'; } expect(officers).toBeGreaterThan(0); expect(caught).toBe(true); for (let i = 0; i < 30 * 6; i++) d.watch(DT, p); expect(d.freed).toBe(true); expect(P.officers).toHaveLength(0); expect(P.heat.state).toBe('none'); }, 60000);
  test('an officer is a little slower than your sprint', async () => { const { RUN } = await import('../src/game/police/foot'); expect(RUN).toBeLessThan(6); expect(RUN).toBeGreaterThan(4.5); });
});
describe('at heat 0', () => {
  test('no search for roads, no bodies, next to no time', async () => {
    const { d } = await begin('downtown', 2), P = d.police!, tick = P.tick.bind(P), fast = P.fast.bind(P), T: number[] = []; let ms = 0; P.fast = (a, b) => { const t = performance.now(); fast(a, b); ms += performance.now() - t; }; P.tick = (a, b, c) => { const t = performance.now(); tick(a, b, c); T.push(ms + performance.now() - t); ms = 0; };
    for (let i = 0; i < 900; i++) d.step(DT, i % 200 < 120 ? GO : STAND, ENV); expect(P.heat.state).toBe('none'); expect(P.units.length).toBeLessThan(2); expect(P.officers).toHaveLength(0); expect(P.roads.size).toBe(0); T.sort((a, b) => a - b); expect(T[450]).toBeLessThan(.02);
  }, 60000);
  test('a car without police (story, lessons, tests) has none at all', async () => { const { d } = await begin('downtown', 2, { police: false }); expect(d.police).toBeNull(); for (let i = 0; i < 60; i++) d.step(DT, GO, ENV); expect(d.traffic.extra).toHaveLength(0); }, 60000);
});
describe('pictures between two steps', () => {
  test('police cars, officers and helicopter move evenly at 60, 120 and 144 pictures a second, and stand where they are for the simulation', async () => {
    for (const hz of [60, 120, 144]) {
      const { d, w } = await begin('downtown', 5, { density: 'light' }), P = d.police!, run = new Runner(d, .5, 5); d.chase(5); const was = new Map<number, { x: number; y: number }>(), jump = { car: 0, heli: 0 }; let seen = 0, air = 0, keep = { ...STAND, brake: 0, handbrake: false }, acc = 0;
      for (let i = 0; i < hz * 14; i++) { const dt = 1 / hz; if ((acc += dt) >= DT) { acc -= DT; d.back(); keep = run.controls(); } d.step(dt, keep, ENV); if (i % (hz * 2) === 0) await around(w, d.car.x, d.car.y, 600); const true0 = P.units.map(u => u.x); d.show();
        for (const u of P.units) { const o = was.get(u.id); if (o && u.chases && u.knock <= 0 && Math.abs(u.v) > 6 && i > hz * 2) { jump.car = Math.max(jump.car, Math.abs(Math.hypot(u.x - o.x, u.y - o.y) - Math.hypot(u.vx, u.vy) * dt)); seen++; } was.set(u.id, { x: u.x, y: u.y }); } const h = P.heli; if (h) { const o = was.get(h.id); if (o && h.v > 6) { jump.heli = Math.max(jump.heli, Math.abs(Math.hypot(h.x - o.x, h.y - o.y) - h.v * dt)); air++; } was.set(h.id, { x: h.x, y: h.y }); }
        d.back(); expect(P.units.map(u => u.x)).toEqual(true0); d.show(); }
      expect(seen, `${hz}`).toBeGreaterThan(100); expect(air).toBeGreaterThan(100); expect(jump.car, `${hz} cars`).toBeLessThan(.12); expect(jump.heli, `${hz} helicopter`).toBeLessThan(.05);
    }
  }, 120000);
});
