import { describe, expect, it } from 'vitest';
import { mergeProfiles } from '../../server/merge';
import { profile } from './helpers';

const both = (base: any, a: any, b: any) => { const x = mergeProfiles(base, a, b), y = mergeProfiles(base, b, a); expect(y).toEqual(x); return x; };
const trip = (id: string, date: string) => ({ id, date }) as any;
const place = (name: string, x: number) => ({ name, x, y: 0, kind: 'road' });

describe('mergeProfiles', () => {
  it('returns the same profile when both sides are equal', () => {
    const base = profile(), a = profile({ money: 5000 });
    expect(mergeProfiles(base, a, structuredClone(a))).toEqual(a);
  });
  it('applies both money changes to a known base', () => {
    const m = both(profile({ money: 1000 }), profile({ money: 1500, updated: '2026-12-11T00:00:00Z' }), profile({ money: 700, updated: '2026-12-12T00:00:00Z' }));
    expect(m.money).toBe(1200);
  });
  it('never makes money negative', () => expect(both(profile({ money: 100 }), profile({ money: 10, xp: 101 }), profile({ money: 5 })).money).toBe(0));
  it('takes the newest money value without a base', () => expect(both(null, profile({ money: 1, updated: '2026-12-11T00:00:00Z' }), profile({ money: 900 })).money).toBe(1));
  it('keeps the highest progress and the earliest achievement', () => {
    const m = both(profile(), profile({ xp: 900, level: 3, distance: 4, achievements: { a: '2026-12-05', b: '2026-12-06' }, missionsDone: { m1: 90 }, roads: { r: .5 }, streak: { days: 9, last: '2026-12-09' } }),
      profile({ xp: 200, level: 5, distance: 40, achievements: { a: '2026-12-03', c: '2026-12-07' }, missionsDone: { m1: 70, m2: 60 }, roads: { r: .8 }, streak: { days: 2, last: '2026-12-12' } }));
    expect(m).toMatchObject({ xp: 900, level: 5, distance: 40, achievements: { a: '2026-12-03', b: '2026-12-06', c: '2026-12-07' }, missionsDone: { m1: 90, m2: 60 }, roads: { r: .8 }, streak: { days: 9, last: '2026-12-12' } });
  });
  it('unions cars, homes, commutes and places', () => {
    const car = (spec: string, odometer = 0) => ({ spec, colour: 'red', odometer, damage: 0 }), run = (id: string, runs: number, familiarity: number) => ({ id, name: id, from: place('a', 1), to: place('b', 2), runs, familiarity, best: runs });
    const base = profile({ cars: [car('compact', 10)] });
    const m = both(base, profile({ updated: '2026-12-12T00:00:00Z', cars: [car('compact', 20), car('suv')], activeCar: 1, properties: ['p1'], commutes: [run('c', 3, .2)], saved: [place('Home', 10)] }),
      profile({ cars: [car('compact', 50), car('suv'), car('ev')], properties: ['p1', 'p2'], commutes: [run('c', 1, .7), run('d', 1, .1)], saved: [place('Home', 10.2), place('Work', 5)] }));
    // Each side bought its own suv with its own money, so both stay.
    expect(m.cars.map(c => c.spec)).toEqual(['compact', 'suv', 'suv', 'ev']);
    expect(m.cars[0].odometer).toBe(50); expect(m.cars[m.activeCar].spec).toBe('suv');
    expect([...m.properties].sort()).toEqual(['p1', 'p2']); expect(m.commutes).toHaveLength(2);
    expect(m.commutes.find(c => c.id === 'c')).toMatchObject({ runs: 3, familiarity: .7 }); expect(m.saved.map(s => s.name)).toEqual(['Home', 'Work']);
  });
  it('pairs cars when the base is unknown', () => { const c = [{ spec: 'suv', colour: 'red', odometer: 1, damage: 0 }]; expect(both(null, profile({ cars: c, xp: 1 }), profile({ cars: c })).cars).toHaveLength(1); });
  it('keeps the newest 200 trips once each', () => {
    const day = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * 864e5).toISOString();
    const m = both(null, profile({ history: Array.from({ length: 150 }, (_, i) => trip(`a${i}`, day(i * 2))) }), profile({ xp: 1, history: [trip('a149', day(298)), ...Array.from({ length: 150 }, (_, i) => trip(`b${i}`, day(i * 2 + 1)))] }));
    expect(m.history).toHaveLength(200); expect(m.history[0].id).toBe('b149'); expect(new Set(m.history.map(h => h.id)).size).toBe(200);
  });
  it('is stable when the two sides have the same timestamp', () => { const m = both(null, profile({ name: 'A', home: 'x' }), profile({ name: 'B' })); expect(m.home).toBe('x'); });
  it('keeps the first car of the story, once', () => {
    const c = { spec: 'sunny', colour: '#fff', odometer: 0, damage: 0 }, base = profile({ cars: [] }), old = profile({ cars: [], xp: 1, updated: '2026-12-20T00:00:00Z' });
    expect(both(base, profile({ cars: [c] }), old).cars).toEqual([c]); expect(both(base, profile({ cars: [{ ...c, odometer: 7 }] }), profile({ cars: [c], xp: 1 })).cars).toEqual([{ ...c, odometer: 7 }]); expect(both(base, old, profile({ cars: [] })).cars).toEqual([]);
  });
  it('keeps both sides of fields it does not know', () => {
    const old = { updated: '2026-12-01T00:00:00Z' }, m: any = both(profile(), { ...profile({ ...old, xp: 1 }), visited: ['frame', 'opera'], seen: { a: '2026-12-02', b: '2026-12-05' }, colour: 'red' }, { ...profile(), visited: ['opera', 'burj'], seen: { a: '2026-12-01' }, only: ['x'], colour: 'blue' });
    expect([...m.visited].sort()).toEqual(['burj', 'frame', 'opera']); expect(m.seen).toEqual({ a: '2026-12-01', b: '2026-12-05' }); expect(m.only).toEqual(['x']); expect(m.colour).toBe('blue');
  });
  it('does not change its inputs and handles odd keys', () => {
    const a = profile({ missionsDone: JSON.parse('{"__proto__":5}') }), b = profile({ xp: 1 }), s = JSON.stringify([a, b]);
    const m = both(null, a, b); expect(JSON.stringify([a, b])).toBe(s); expect(Object.hasOwn(m.missionsDone, '__proto__')).toBe(true); expect(({} as any).polluted).toBeUndefined();
  });
});
