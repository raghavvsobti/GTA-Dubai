import { describe, expect, test } from 'vitest';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { KeySteer } from '../src/core/keySteer';
import type { World } from '../src/core/world';
const flat = () => ({ edgesNear: () => [], buildingsNear: () => [], terrain: () => 0, surface: () => ({ z: 0, edge: { flags: 0, o: [0], hw: 50, cls: 1, len: 1e9 }, paved: true, deck: false, edgeDist: 9 }), project: () => ({ lat: 0, s: 50, h: 0, o: 0, over: 0 }) }) as unknown as World;
/** The way of the car while keys are pressed. y grows to the left. */
const drive = (id: string, kmh: number, key: (t: number) => number, T: number, old = false) => {
  const v = new Vehicle(SPECS[id], flat()), k = new KeySteer(), dt = 1 / 60; v.place(0, 0, 0, 0); v.vx = kmh / 3.6; let st = 0, most = 0, jerk = 0, slip = 0, last = 0, a = 0; const at: [t: number, y: number, h: number][] = [];
  for (let t = 0; t < T; t += dt) { const d = key(t); if (old) { const r = (d ? (Math.sign(d) !== Math.sign(st) && st ? 5 : 2.4 / (1 + v.speed / 28)) : 3.6) * dt; st += Math.max(-r, Math.min(r, d - st)); } else st = k.step(d, v.speed, dt, v.lock, v.spec.wheelbase, 1, { dh: v.heading });
    const th = v.speed < kmh / 3.6 ? .5 : 0; for (let i = 0; i < 2; i++) v.step(1 / 120, { steer: st, throttle: th, brake: 0, handbrake: false }, 0); const n = v.yaw * v.speed; a += (n - a) * .3; most = Math.max(most, Math.abs(a)); jerk = Math.max(jerk, Math.abs(a - last) / dt); last = a; slip = Math.max(slip, v.slip); at.push([t, v.y, v.heading]); }
  return { y: v.y, h: v.heading, most, jerk, slip, at, v };
};
describe('steering with keys', () => {
  test('a short press moves you over softly and the car runs straight again', () => {
    for (const id of ['camry', 'patrol'].filter(i => SPECS[i])) for (const kmh of [60, 100, 140]) { const r = drive(id, kmh, t => t < .3 ? 1 : 0, 3.5); expect(-r.y, id + kmh).toBeGreaterThan(.5); expect(-r.y, id + kmh).toBeLessThan(5.5); expect(Math.abs(r.h), id + kmh).toBeLessThan(.02); expect(r.most, id + kmh).toBeLessThan(6); }
  });
  test('a long press at 120 km/h does not break the car away', () => { for (const id of Object.keys(SPECS)) { const r = drive(id, 120, () => -1, 2.5); expect(r.h, id).toBeGreaterThan(.2); expect(Math.abs(Math.atan2(r.v.vy, r.v.vx)), id).toBeLessThan(.14); } });
  test('in the car park the full lock is there within half a second', () => { const k = new KeySteer(); let s = 0; for (let i = 0; i < 30; i++) s = k.step(1, 2, 1 / 60, .6, 2.8); expect(s).toBeGreaterThan(.9); });
  test('the same press gives the same way at 30 and at 120 pictures a second', () => { const f = (n: number) => { const k = new KeySteer(); let s = 0; for (let i = 0; i < n * .4; i++) s = k.step(1, 28, 1 / n, .17, 2.8); return s; }; expect(Math.abs(f(30) - f(120))).toBeLessThan(.02); });
});
test.skipIf(!process.env.SHOW)('numbers', () => { for (const kmh of [30, 50, 100, 140]) for (const ms of [.1, .2, .35, .6]) for (const old of [true, false]) { const r = drive('camry', kmh, t => t < ms ? 1 : 0, 3.5, old); console.log(kmh, ms, old ? 'old' : 'new', 'over', (-r.y).toFixed(1), 'heading', (r.h * 57.3).toFixed(1), 'side', r.most.toFixed(1), 'jerk', r.jerk.toFixed(0)); } });
