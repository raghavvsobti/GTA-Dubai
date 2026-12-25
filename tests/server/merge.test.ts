import { describe, expect, it } from 'vitest';
import { mergeProfiles } from '../../server/merge';
import { housed, lived, moveTo, newLife, payMonth, settled, wentOut } from '../../src/game/life';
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

describe('homes, months and evenings out on two devices', () => {
  const mix = (b: any, x: any, y: any): any => both(b, x, y);
  const later = '2026-12-12T00:00:00Z', at = (o: object) => profile({ home: null, properties: [], cars: [], money: 60000, life: newLife(0), ...o }) as any, upd = (p: any) => ({ ...p, updated: later });
  const base = moveTo(at({}), 'deira')!;
  it('a month that both devices counted pays once', () => { const a = payMonth(base, 'm1', 1), m = mix(base, a, upd(payMonth(base, 'm1', 1))); expect(a.money).not.toBe(base.money); expect(m.money).toBe(a.money); expect(Object.keys(m.life.months)).toEqual(['m1']); });
  it('a month of one device counts, also beside a mission of the other', () => { const a = payMonth(base, 'm1', 1), m = mix(base, a, upd({ ...base, money: base.money + 500 })); expect(m.money).toBe(a.money + 500); expect(m.life.months.m1).toBe(a.money - base.money); });
  it('the same move on both devices costs once', () => { const a = moveTo(base, 'jvc-one')!, m = mix(base, a, upd(moveTo(base, 'jvc-one')!)); expect(m.life.home).toBe('jvc-one'); expect(m.money).toBe(a.money); });
  it('two different moves: the newer home stays, the other move costs nothing', () => { const a = moveTo(base, 'jvc-one')!, b = upd(moveTo(base, 'jvc-studio')!), m = mix(base, a, b); expect(m.life).toMatchObject({ home: 'jvc-studio', deposit: b.life.deposit }); expect(m.money).toBe(b.money); expect(m.home).toBeNull(); });
  it('the move of one device survives a newer save of the other', () => { const a = moveTo(base, 'jvc-one')!, m = mix(base, a, upd({ ...base, xp: 900 })); expect(m.life).toMatchObject({ home: 'jvc-one', deposit: a.life!.deposit }); expect(m.money).toBe(a.money); });
  it('a villa that both devices bought costs once, two different ones cost both', () => {
    const rich = at({ money: 5e7 }), a = moveTo(rich, 'palm')!, b = upd(moveTo(rich, 'palm')!), c = upd(moveTo(rich, 'jumeirah')!), m = mix(rich, a, b), n = mix(rich, a, c);
    expect(m).toMatchObject({ money: a.money, home: 'palm', properties: ['palm'] }); expect(n.money).toBe(a.money + c.money - rich.money); expect([...n.properties].sort()).toEqual(['jumeirah', 'palm']); expect(n.home).toBe('jumeirah');
  });
  it('a home of the story: the old deposit comes back once', () => { const old = housed(at({}), 'part-karama'), s = housed(old, 'deira'); expect(s.money - old.money).toBe(960); expect(mix(old, s, upd(housed(old, 'deira'))).money).toBe(s.money); });
  it('drives and evenings add up, and no month is paid twice after the merge', () => {
    let a: any = base, b: any = base; for (let i = 0; i < 20; i++) a = lived(a); for (let i = 0; i < 15; i++) b = lived(b); b = upd(wentOut(b, 'dhow')); a = wentOut(a, 'dhow');
    const m = mix(base, a, b); expect(m.life.drives).toBe(35); expect(m.life.out.dhow).toBe(2); const next = lived(m); expect(Object.keys(next.life!.months)).toEqual(['m1']); expect(Object.keys(lived(next).life!.months)).toEqual(['m1']);
  });
  it('the end of the story on one device holds', () => { const s = at({ life: newLife(-1) }), m = mix(s, settled(lived(s)), upd(lived(s))); expect(m.life.from).toBeGreaterThanOrEqual(0); expect(m.life.from).toBeLessThanOrEqual(m.life.drives); });
  it('a save without life keeps the home of the other side', () => { const { life: _, ...old } = base as any, m = mix(old, base, upd(old)); expect(m.life).toEqual(base.life); expect(m.home).toBeNull(); });
  it('without a base the newer side counts, home and money together', () => { const m = mix(null, moveTo(base, 'jvc-one'), upd(base)); expect(m.money).toBe(base.money); expect(m.life.home).toBe('deira'); });
});
