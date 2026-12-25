import { describe, expect, test } from 'vitest';
import data from '../data/vehicles.json';
import { mergeProfiles } from '../server/merge';
import { carId, OLD_CARS } from '../src/core/carIds';
import { MODELS, nameOf, pickModel, REAL_NAMES } from '../src/core/models';
import { CAR_KINDS, parkModel } from '../src/core/parked';
import { SPECS } from '../src/core/vehicle';
import { CARS } from '../src/game/content';
import { newProfile, readProfile } from '../src/game/save';

const ids = data.models.map(m => m.id);
describe('the list of cars', () => {
  test('every row is complete, has a source and a level', () => {
    expect(ids.length).toBeGreaterThanOrEqual(16); expect(new Set(ids).size).toBe(ids.length); expect(new Set(data.models.map(m => m.neutral)).size).toBe(ids.length);
    for (const m of data.models) { expect(m.source.length, m.id).toBeGreaterThan(10); expect(['verified_primary', 'verified_secondary', 'unverified'], m.id).toContain(m.level); expect(m.len).toBeGreaterThan(3.5); expect(m.len).toBeLessThan(6); expect(m.wheelbase).toBeLessThan(m.len - 1); expect(m.neutral.toLowerCase(), m.id).not.toContain(m.make.toLowerCase()); }
  });
  test('the wheel radius fits the tyre size', () => { for (const m of data.models) { const [w, a, d] = m.tyre.match(/\d+/g)!.map(Number), r = d * .0127 + w * a / 1e5; expect(Math.abs(m.wheelR - r), `${m.id} ${m.wheelR} ${r.toFixed(3)}`).toBeLessThan(.02); } });
  test('one switch chooses the names', () => { const m = data.models[0]; expect(nameOf(m)).toBe(REAL_NAMES ? `${m.make} ${m.model}` : m.neutral); expect(CARS.map(c => c.name).sort()).toEqual(data.models.map(nameOf).sort()); });
  test('physics, showroom and data file hold the same cars', () => {
    expect(Object.keys(SPECS).sort()).toEqual([...ids].sort()); expect(CARS.map(c => c.id).sort()).toEqual([...ids].sort());
    for (const m of data.models) { const s = SPECS[m.id]; expect([s.mass, s.wheelbase, s.length, s.width, s.wheelR, s.drive]).toEqual([m.mass, m.wheelbase, m.len, m.wid, m.wheelR, m.drive]); }
    for (let i = 1; i < CARS.length; i++) expect(CARS[i].price).toBeGreaterThanOrEqual(CARS[i - 1].price);
  });
});
describe('old saves', () => {
  test('every old car has a new one, and its name still finds its physics', () => { for (const [old, id] of Object.entries(OLD_CARS)) { expect(ids).toContain(id); expect(ids).not.toContain(old); expect(carId(old)).toBe(id); expect(SPECS[old]).toBe(SPECS[id]); } expect(carId('patrol')).toBe('patrol'); });
  test('taxi and school car drive like the car below the livery', () => { expect(SPECS.taxi_camry).toBe(SPECS.camry); expect(SPECS.school_car).toBe(SPECS.corolla); });
  test('a save keeps its cars with colour, distance and damage', () => {
    const raw = { ...newProfile('Test'), cars: [{ spec: 'sahra', colour: '#111111', odometer: 5000, damage: 7 }, { spec: 'saqr', colour: '#222222', odometer: 1, damage: 0 }], activeCar: 1 }, p = readProfile(JSON.stringify(raw))!;
    expect(p.cars).toEqual([{ spec: 'camry', colour: '#111111', odometer: 5000, damage: 7 }, { spec: 'p911', colour: '#222222', odometer: 1, damage: 0 }]); expect(p.activeCar).toBe(1); expect(CARS.some(c => c.id === newProfile('Test').cars[0].spec)).toBe(true);
  });
  test('a device with the old id and one with the new id do not make two cars', () => { const p = (spec: string) => ({ ...newProfile('Test'), id: 'x', cars: [{ spec, colour: '#111111', odometer: 5, damage: 0 }] }), m = mergeProfiles(p('sahra'), p('sahra'), p('camry')); expect(m.cars).toEqual([{ spec: 'camry', colour: '#111111', odometer: 5, damage: 0 }]); });
});
describe('traffic', () => {
  test('the mix follows the shares', () => { const n = new Map<string, number>(); for (let i = 0; i < 4000; i++) { const m = MODELS[pickModel('suv', i)]; n.set(m.id, (n.get(m.id) ?? 0) + 1); } expect(n.size).toBeGreaterThan(8); expect(n.get('patrol')!).toBeGreaterThan(n.get('gclass')! * 2); });
  test('a parked model fits its bay', () => { for (let k = 0; k < CAR_KINDS.length; k++) for (let i = 0; i < 300; i++) { const m = MODELS[parkModel(k, i * 977, 5.44)]; expect(m.len).toBeLessThanOrEqual(5.44); if (k < 4) expect(m.kind === CAR_KINDS[k] || m.id === 'corolla').toBe(true); } });
});
