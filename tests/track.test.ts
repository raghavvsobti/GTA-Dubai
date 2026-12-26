import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { circuitRow, LapClock, lapText, makeCircuit, nextCorner, placeOn, planLap, readCircuit, type Circuit, type RacewayRow } from '../src/game/play/track';
import { whyText } from '../src/ui/play/words';
import { loadGraph, loadWorld } from './util';

/** A test shape: two straights with two half circles. It stands for no real circuit. */
const oval = (L = 600, R = 60) => { const p: number[] = [], add = (x: number, y: number) => p.push(x, y); for (let x = 0; x < L; x += 5) add(x, 0); for (let a = -90; a < 90; a += 5) add(L + Math.cos(a * Math.PI / 180) * R, R + Math.sin(a * Math.PI / 180) * R); for (let x = L; x > 0; x -= 5) add(x, 2 * R); for (let a = 90; a <= 270; a += 5) add(Math.cos(a * Math.PI / 180) * R, R + Math.sin(a * Math.PI / 180) * R); return p; };
const C = makeCircuit(oval(), { width: 12 })!, car = SPECS.sunny, P = planLap(C, car);
const along = (c: Circuit, s: number) => { const i = Math.floor(((s % c.len) + c.len) % c.len / c.step) % c.n; return [c.x[i], c.y[i]] as const; };
const run = (k: LapClock, from: number, to: number, v: number, o: (s: number) => Partial<{ offWheels: number; hit: boolean }> = () => ({})) => { const dt = 1 / 30; let last = null; for (let s = from; v > 0 ? s < to : s > to; s += v * dt) last = k.step(dt, ...along(C, s), { offWheels: 0, hit: false, ...o(s) }) ?? last; return last; };

test('without a circuit in the map there is no track day', () => { for (const r of [undefined, null, [], [{ ring: true, pit: true, edges: [1], length: 3000 }], [{ ring: false, pit: false, edges: [1], length: 3000 }]]) expect(circuitRow(r)).toBeNull(); expect(readCircuit({} as never, undefined)).toBeNull(); expect(makeCircuit([0, 0, 1, 1], { width: 12 })).toBeNull(); });
test('an open line is no circuit', () => expect(makeCircuit(Array.from({ length: 200 }, (_, i) => i % 2 ? 0 : i * 5), { width: 12 })).toBeNull());
describe('the line', () => {
  test('stays on the road and starts on a straight', () => { for (const o of C.off) expect(Math.abs(o)).toBeLessThanOrEqual(12 / 2 - 1.6); expect(Math.abs(Math.sin(C.h[0]))).toBeLessThan(.05); expect(C.len).toBeCloseTo(1200 + Math.PI * 120, -1); });
  test('goes outside, inside, outside', () => { const at = (s: number) => C.off[Math.round(s / C.step) % C.n], mid = placeOn(C, 660, 60).s, into = placeOn(C, 560, 0).s; expect(at(mid)).toBeGreaterThan(2); expect(at(into)).toBeLessThan(-1); });
  test('gives a wider bend than the middle of the road', () => { const flat = makeCircuit(oval(), { width: 3.4 })!; expect(Math.max(...flat.off.map(Math.abs))).toBeLessThan(.01); expect(planLap(C, car).time).toBeLessThan(planLap(flat, car).time); });
});
describe('the lesson', () => {
  test('two bends, both to the left, each with a brake point before it', () => { expect(P.corners.length).toBe(2); for (const q of P.corners) { expect(q.way).toBe('left'); expect(q.from).toBeGreaterThan(q.v + 4); expect((q.at - q.brake + C.len) % C.len).toBeGreaterThan(15); expect((q.at - q.brake + C.len) % C.len).toBeLessThan(250); } });
  test('the speeds hold: tyres in the bend, brakes before it', () => { for (let i = 0; i < C.n; i++) { const b = P.v[(i + 1) % C.n], drop = (P.v[i] ** 2 - b ** 2) / (2 * C.step * .9); expect(drop).toBeLessThan(car.brake * 9.81); } const v = P.corners[0].v; expect(v * v / 65).toBeLessThan(car.grip * 9.81); });
  test('a wet road means slower bends and an earlier brake point', () => { const w = planLap(C, car, 1); expect(w.corners[0].v).toBeLessThan(P.corners[0].v); expect(w.time).toBeGreaterThan(P.time); });
  test('the next bend comes with its distance, negative inside the brake zone', () => { const q = P.corners[0]; expect(nextCorner(C, P, q.brake - 100)!.dist).toBeCloseTo(100, 0); expect(nextCorner(C, P, q.brake + 10)!.dist).toBeCloseTo(-10, 0); expect(nextCorner(C, P, q.at + 5)!.corner).toBe(P.corners[1]); });
});
describe('the clock', () => {
  test('counts from the first pass of the start line', () => { const k = new LapClock(C), l = run(k, -100, C.len + 30, 30)!; expect(l.no).toBe(1); expect(l.clean).toBe(true); expect(l.time).toBeCloseTo(C.len / 30, 0); expect(k.best).toBe(l.time); expect(k.t).toBeLessThan(2); });
  test('all four wheels off the road or a crash: the lap does not count, the next one does', () => { for (const bad of [{ offWheels: 4 }, { hit: true }]) { const k = new LapClock(C); const l = run(k, -50, C.len + 20, 30, s => s > 300 && s < 330 ? bad : {})!; expect(l.clean).toBe(false); expect(k.best).toBeNull(); expect(run(k, C.len + 20, 2 * C.len + 20, 30)!.clean).toBe(true); } const k = new LapClock(C); expect(run(k, -50, C.len + 20, 30, s => s > 300 && s < 330 ? { offWheels: 2 } : {})!.clean).toBe(true); });
  test('to and fro over the line, backwards or with a jump gives no lap', () => { const k = new LapClock(C); run(k, -50, 40, 20); run(k, 40, -40, -20); expect(run(k, -40, 40, 20)).toBeNull(); const b = new LapClock(C); expect(run(b, C.len + 50, -50, -30)).toBeNull(); const j = new LapClock(C); run(j, -20, 100, 30); run(j, C.len - 200, C.len + 40, 30); expect(j.laps.every(l => !l.clean)).toBe(true); });
  test('the time as text', () => { expect(lapText(83.456)).toBe('1:23.46'); expect(lapText(59.999)).toBe('1:00.00'); expect(lapText(5)).toBe('0:05.00'); });
});

describe('the circuit of the map', async () => {
  const man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')) as { raceways: RacewayRow[]; tiles: string[] }, g = await loadGraph(), c = readCircuit(g, man.raceways)!, near = new Set(man.raceways.flatMap(r => r.edges).flatMap(e => [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => `${g.tx[e] + i}_${g.ty[e] + j}`)))), w = await loadWorld(man.tiles.filter(k => near.has(k)));
  test('is the mapped ring of Dubai Autodrome, in its driving direction', () => { expect(c.name).toBe('Dubai Autodrome'); expect(Math.abs(c.len - 5408)).toBeLessThan(25); const row = circuitRow(man.raceways)!, e = w.edges.get(row.edges[4])!, q = w.at(e, 1, e.len / 2, 0), p = placeOn(c, q.x, q.y); expect(p.d).toBeLessThan(4); expect(Math.cos(c.h[Math.round(p.s / c.step) % c.n] - q.h)).toBeGreaterThan(.95); });
  test('the start is in the pit lane, facing the circuit, and a car that follows the line and the brake points drives a clean lap', () => {
    const pit = c.pit!, at = placeOn(c, pit.x, pit.y); expect(at.d).toBeGreaterThan(6); expect(at.d).toBeLessThan(60); expect(Math.cos(pit.h - c.h[Math.round(at.s / c.step) % c.n])).toBeGreaterThan(.9); expect(at.s).toBeLessThan(60);
    const car = new Vehicle(SPECS.sunny, w), plan = planLap(c, car.spec), k = new LapClock(c), i0 = c.n - 40, dt = 1 / 60; car.place(c.x[i0], c.y[i0], c.h[i0]); let lap = null, hits = 0, top = 0;
    for (let t = 0; t < 400 && !lap; t += dt) {
      const p = placeOn(c, car.x, car.y, k.s), v = Math.hypot(car.vx, car.vy), j = Math.round((p.s + 7 + v * .55) / c.step) % c.n, a = Math.atan2(c.ly[j] - car.y, c.lx[j] - car.x) - car.heading, L = Math.hypot(c.ly[j] - car.y, c.lx[j] - car.x), want = plan.v[Math.round((p.s + v * .25) / c.step) % c.n] * .93, delta = Math.atan(2 * car.spec.wheelbase * Math.sin(a) / L), lock = car.spec.maxSteer / (1 + (car.speed / 15) ** 1.7) + .012;
      car.step(dt, { steer: Math.max(-1, Math.min(1, -delta / lock)), throttle: v < want ? Math.min(1, (want - v) * .6) : 0, brake: v > want + .4 ? Math.min(1, (v - want) * .25) : 0, handbrake: false }, 0); hits += car.contacts.filter(q => q.speed > 1).length; car.contacts.length = 0; top = Math.max(top, v); lap = k.step(dt, car.x, car.y, { offWheels: car.offWheels, hit: false });
    }
    expect(hits).toBe(0); expect(lap).not.toBeNull(); expect(lap!.clean).toBe(true); expect(lap!.time).toBeGreaterThan(plan.time * .9); expect(lap!.time).toBeLessThan(plan.time * 1.3); expect(top).toBeGreaterThan(30);
  });
});
test('points along the pit lane leave no gap', async () => {
  const { along } = await import('../src/game/play/track'), l = along([0, 0, 30, 0, 30, 5], 12); expect(l[0]).toEqual({ x: 0, y: 0 }); expect(l.at(-1)).toEqual({ x: 30, y: 5 }); for (let i = 1; i < l.length; i++) { const d = Math.hypot(l[i].x - l[i - 1].x, l[i].y - l[i - 1].y); expect(d).toBeGreaterThan(0); expect(d).toBeLessThanOrEqual(12); }
});
test('a lost lap says why and at which bend', () => {
  const plan = planLap(C, SPECS.sunny), b = plan.corners[1], mid = (b.brake + ((b.at - b.brake + C.len) % C.len) / 2) % C.len, k = new LapClock(C); k.corners = plan.corners; const l = run(k, -50, C.len + 20, 30, s => Math.abs(s - mid) < 14 ? { offWheels: 4 } : {})!; expect(l.why).toEqual({ by: 'out', bend: 2 }); expect(k.clean).toBe(true); expect(k.why).toBeNull();
  const h = new LapClock(C); h.corners = plan.corners; expect(run(h, -50, C.len + 20, 30, s => Math.abs(s - mid) < 14 ? { hit: true } : {})!.why).toEqual({ by: 'hit', bend: 2 }); const ok = new LapClock(C); expect(run(ok, -50, C.len + 20, 30)!.why).toBeUndefined();
  for (const lang of ['en', 'ar', 'hi'] as const) { expect(whyText({ by: 'out', bend: 4 }, lang)).toContain('4'); expect(whyText({ by: 'hit', bend: null }, lang)).not.toMatch(/[{}]|null/); }
});
