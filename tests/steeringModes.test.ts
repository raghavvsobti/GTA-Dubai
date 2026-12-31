import { test, expect } from 'vitest';
import { KeySteer, responseGain, axis, chassisResponse } from '../src/core/keySteer';
import { SPECS, Vehicle } from '../src/core/vehicle';
import type { World } from '../src/core/world';

const speeds = [60, 100, 140, 180, 220];
test('speed response saturates and fine touch retains full lock', () => {
  speeds.forEach((k, i) => expect(responseGain(k / 3.6)).toBeCloseTo([1.10, 1.25, 1.35, 1.40, 1.40][i]));
  expect(axis(.05, .06, 1)).toBe(0);
  expect(axis(1, .06, .3)).toBe(1);
  expect(axis(.25, .06, .5)).toBeLessThan(axis(.25, .06, 1));
  expect(chassisResponse(SPECS.p911)).toBeGreaterThan(chassisResponse(SPECS.patrol));
});

test('steering modes respond in order and reverse without waiting for release', () => {
  const r = (['arcade','balanced','simulation'] as const).map(mode => {
    const k = new KeySteer();
    const move = (d: number) => k.step(d, 28, 1/60, .17, 2.8, 1, null, false, mode);
    const start = move(1);
    for (let i = 0; i < 24; i++) move(1);
    for (let i = 0; i < 12; i++) move(-1);
    expect(move(-1)).toBeLessThan(0);
    return start;
  });
  expect(r[0]).toBeGreaterThan(r[1]);
  expect(r[1]).toBeGreaterThan(r[2]);
});

const flat = { terrain: () => 0, surface: () => ({ z: 0, edge: null, paved: true }) } as unknown as World;
test.each(speeds)('tap, change lane and release across the fleet at %i km/h', speed => {
  for (const spec of Object.values(SPECS)) {
    const run = (frames: number) => {
      const car = new Vehicle(spec, flat), k = new KeySteer();
      car.place(0, 0, 0); car.vx = speed / 3.6;
      for (let frame = 0; frame < 210; frame++) {
        const d = frame < frames ? 1 : 0;
        const steer = k.step(d, car.speed, 1/60, car.lock, spec.wheelbase, 1, { dh: car.heading }, false, 'balanced', chassisResponse(spec));
        const throttle = car.speed < speed / 3.6 ? .5 : 0;
        for (let i = 0; i < 2; i++) car.step(1/120, { manualSteering: !!d, steer, throttle, brake: 0, handbrake: false }, 0);
      }
      expect(Math.abs(car.heading), spec.id).toBeLessThan(.025);
      return -car.y;
    };
    const tap = run(6), lane = run(36);
    expect(Math.abs(tap), spec.id).toBeLessThan(.9);
    expect(lane, spec.id).toBeGreaterThan(1);
    expect(lane, spec.id).toBeLessThan(4);
  }
});

test.each(speeds)('steady bends retain steering authority without spin at %i km/h', speed => {
  for (const spec of Object.values(SPECS)) {
    const car = new Vehicle(spec, flat), k = new KeySteer();
    car.place(0, 0, 0); car.vx = speed / 3.6;
    for (let frame = 0; frame < 150; frame++) {
      const steer = k.step(-1, car.speed, 1/60, car.lock, spec.wheelbase, 1, null, false, 'balanced', chassisResponse(spec));
      const throttle = car.speed < speed / 3.6 ? .5 : 0;
      for (let i = 0; i < 2; i++) car.step(1/120, { manualSteering: true, steer, throttle, brake: 0, handbrake: false }, 0);
    }
    expect(car.heading, spec.id).toBeGreaterThan(.10);
    expect(Math.abs(Math.atan2(car.vy, car.vx)), spec.id).toBeLessThan(.14);
  }
});

test('sustained steering retains the selected sensitivity after the initial press', () => {
  for (const speed of [60, 100, 140, 180, 220]) {
    const turn = (feel: number) => {
      const k = new KeySteer(), v = speed / 3.6, lock = .61 / (1 + (v / 15) ** 1.7) + .012;
      let q = 0;
      for (let i = 0; i < 120; i++) q = k.step(1, v, 1 / 60, lock, 2.8, feel);
      return q;
    };
    expect(turn(.5)).toBeLessThan(turn(1));
    expect(turn(1.5)).toBeGreaterThan(turn(1));
  }
});
