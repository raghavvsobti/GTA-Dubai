import { expect, test } from 'vitest';
import { SPECS, Vehicle } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { wheelTwist } from '../src/render/wheelTravel';

function braking(simulation?: boolean, wet = 0, handbrake = false) {
  const world = { terrain: () => 0, surface: () => ({ z: 0, edge: null, paved: true }) } as unknown as World;
  const car = new Vehicle(SPECS.corolla, world);
  car.place(0, 0, 0);
  car.vx = 20;
  if (simulation !== undefined) car.assists.simulation = simulation;
  let abs = false;
  for (let i = 0; i < 1200 && car.vx > 0; i++) {
    car.step(1 / 120, { throttle: 0, steer: 0, brake: handbrake ? 0 : 1, handbrake }, wet);
    abs ||= car.absActive;
  }
  expect(car.vx).toBe(0);
  const distance = car.x;
  car.place(0, 0, 0);
  expect(car.absActive).toBe(false);
  return { distance, abs };
}

test('casual preserves old saves and simulation respects tyre grip', () => {
  const casual = braking(false), dry = braking(true), wet = braking(true, 1);
  expect(braking()).toEqual(casual);
  expect(dry.distance).toBeGreaterThan(casual.distance);
  expect(wet.distance).toBeGreaterThan(dry.distance);
  expect(wet.abs).toBe(true);
  const lever = braking(true, 0, true);
  expect(lever.abs).toBe(false);
  expect(lever.distance).toBeGreaterThan(dry.distance);
});

test('only diagonal bumps require extra wheel travel', () => {
  expect(wheelTwist([2, 2, 1, 1])).toBe(0);
  expect(wheelTwist([1, 2, 1, 2])).toBe(0);
  expect(wheelTwist([.2, 0, 0, 0])).toBeCloseTo(.05);
  expect(wheelTwist([0, 1, 1, 0])).toBe(-.1);
});
