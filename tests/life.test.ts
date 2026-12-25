import { describe, expect, test } from 'vitest';
import type { Profile } from '../src/game/api';
import { depositFor, FOR_SALE, homeOf, homes, housed, lived, mayGo, mayMove, migrate, missionPay, month, moveCost, moveTo, newLife, nextMonth, outings, payMonth, RENTS, settled, wentOut } from '../src/game/life';
import { newProfile, readProfile } from '../src/game/save';
import { newStory } from '../src/game/story/engine';
import { SCRIPT } from '../src/game/story/script';
import { LOOK } from '../src/game/story/types';

const free = (o: Partial<Profile> = {}): Profile => ({ ...newProfile('A'), properties: [], home: null, cars: [], ...o });
const story = (o: object, p: Partial<Profile> = {}): Profile => free({ story: { ...newStory(SCRIPT, LOOK), ...o }, life: newLife(-1), ...p });

describe('homes', () => {
  test('nine homes to rent on four steps, six to buy, each step costs more', () => {
    expect(RENTS.length).toBe(9); expect(FOR_SALE.map(h => h.id).sort()).toEqual(['bay', 'downtown', 'jumeirah', 'marina', 'mirdif', 'palm']); expect(new Set(homes().map(h => h.id)).size).toBe(15);
    const low = [1, 2, 3, 4].map(s => Math.min(...RENTS.filter(h => h.step === s).map(h => h.rent))); expect([...low].sort((a, b) => a - b)).toEqual(low); for (const h of FOR_SALE) expect(h.price).toBeGreaterThan(Math.max(...RENTS.map(r => r.rent * 3 + depositFor(r))));
  });
  test('a move costs the first month and five percent of the year, and two months stay in the account', () => {
    const h = homeOf('deira')!; expect(depositFor(h)).toBe(1980); expect(moveCost(free({ money: 11880 }), 'deira')).toEqual({ first: 3300, deposit: 1980, back: 0, pay: 5280, keep: 6600, short: 0 });
    expect(moveTo(free({ money: 11879 }), 'deira')).toBeNull(); const p = moveTo(free({ money: 11880 }), 'deira')!; expect(p).toMatchObject({ money: 6600, home: null, life: { home: 'deira', deposit: 1980, moved: -5280 } }); expect(moveTo(p, 'deira')).toBeNull();
  });
  test('the old deposit comes back, a step down brings money', () => { const p = moveTo(free({ money: 90000 }), 'marina-two')!, q = moveTo(p, 'part-intl')!; expect(moveCost(p, 'part-intl').pay).toBe(1000 + 600 - 7860); expect(q.money).toBe(p.money + 6260); });
  test('a bought home has no rent and stays', () => { const p = moveTo(free({ money: 9e6 }), 'mirdif')!; expect(p).toMatchObject({ home: 'mirdif', properties: ['mirdif'], life: { home: '', deposit: 0 } }); expect(month(p).rent).toBe(0); const q = moveTo(p, 'deira')!; expect(q.properties).toEqual(['mirdif']); const r = moveTo(q, 'mirdif')!; expect(r.money).toBe(q.money + 1980); });
  test('in the story the ladder opens with the first studio', () => { const s = { licence: 'full' as const, beat: 'winter' }; expect(mayMove(story({}))).toBe(false); expect(mayMove(story(s, { life: { ...newLife(-1), home: 'part-karama' } }))).toBe(false); expect(mayMove(story(s, { life: { ...newLife(-1), home: 'deira' } }))).toBe(true); });
  test('a home from the story: one change after a reload does not bring the old deposit twice', () => { const a = housed(free({ money: 1000 }), 'part-karama'), b = housed(a, 'deira'), c = housed(b, 'jvc-studio', true); expect(b.money).toBe(1960); expect(c.money).toBe(1960); expect(c.life!.deposit).toBe(2700); });
});

describe('months', () => {
  const home = (id: string, money: number) => free({ money, life: { ...newLife(0), home: id, deposit: depositFor(homeOf(id)!) } });
  test('thirty drives are a month: wage in, rent and living costs out, once', () => {
    let p = home('deira', 5000); for (let i = 0; i < 29; i++) p = lived(p); expect(p.money).toBe(5000); expect(nextMonth(p)).toBe(1); p = lived(p);
    expect(p.money).toBe(5000 + 8500 - 3300 - 1700); expect(p.life!.note).toMatchObject({ n: 1, wage: 8500, rent: 3300, food: 1700, balance: 8500 }); expect(payMonth(p, 'm1', 1)).toBe(p); expect(nextMonth(p)).toBe(30);
  });
  test('money never falls below zero, and the second short month moves one step down with the deposit back', () => {
    const p = home('marina-two', 3000), a = payMonth(p, 'm1', 1); expect(a.money).toBe(0); expect(a.life).toMatchObject({ home: 'marina-two', late: 1 }); expect(a.life!.note).toMatchObject({ late: true });
    const b = payMonth(a, 'm2', 2); expect(b.life).toMatchObject({ home: 'jvc-one', deposit: 3960, late: 0 }); expect(b.money).toBe(7860 - 3960); expect(b.life!.note!.movedTo!.en).toBe('One bedroom'); expect(month(b).rest).toBeGreaterThan(-1);
  });
  test('while the story runs, drives count no month', () => { let p = story({ licence: 'full' }); for (let i = 0; i < 40; i++) p = lived(p); expect(p.life!.months).toEqual({}); p = settled({ ...p, story: { ...p.story!, beat: '' } }); expect(p.life!.from).toBe(40); expect(nextMonth(p)).toBe(30); });
});

describe('evenings out', () => {
  test('each has a price, a place and three languages', () => { const l = outings(free()); expect(l.map(o => o.id)).toEqual(['club', 'safari', 'dhow', 'skydeck', 'beachclub']); for (const o of l) { expect(o.cost).toBeGreaterThan(100); for (const t of [o.name, o.what]) for (const k of ['en', 'ar', 'hi'] as const) expect(t[k]).toBeTruthy(); } });
  test('nobody goes without a licence, without money or twice on one evening', () => {
    expect(mayGo(story({}), 'dhow')).toBe(false); expect(mayGo(free({ money: 100 }), 'dhow')).toBe(false); const p = free({ money: 1000 }); expect(mayGo(p, 'dhow')).toBe(true); let q = wentOut(p, 'dhow', 'taxi'); expect(q.money).toBe(1000 - 180 - 130); expect(mayGo(q, 'dhow')).toBe(false); for (let i = 0; i < 3; i++) q = lived(q); expect(mayGo(q, 'dhow')).toBe(true); expect(q.life!.out.dhow).toBe(1);
  });
  test('club and safari open with their evening in the story', () => { const s = { licence: 'full' as const, beat: 'winter' }; expect(mayGo(story(s, { money: 5000 }), 'club')).toBe(false); expect(mayGo(story({ ...s, done: { 'club-night': 'x' } }, { money: 5000 }), 'club')).toBe(true); });
});

describe('older saves', () => {
  const old = (o: object, p: object) => { const { life: _, ...v } = { ...newProfile('A'), ...p, story: o && { ...newStory(SCRIPT, LOOK), ...o } } as Profile; return readProfile(JSON.stringify(v))!; };
  test('in the first weeks the home becomes a partition of the same district, and the difference comes back', () => { const p = old({ beat: 'visa', done: { 'first-home': 'x' }, choices: { 'first-home': 'karama' } }, { money: 3000, home: 'karama', properties: ['karama'] }); expect(p).toMatchObject({ money: 3000 + 5600 - 2560, home: null, properties: [], life: { home: 'part-karama', deposit: 960, from: -1 } }); expect(readProfile(JSON.stringify(p))).toEqual(p); });
  test('who is past the first commute keeps the home', () => { const p = old({ beat: 'winter', licence: 'full', done: { 'first-home': 'x', commute: 'x' }, choices: { 'first-home': 'deira' } }, { money: 3000, home: 'deira', properties: ['deira'] }); expect(p).toMatchObject({ money: 3000, home: 'deira', properties: ['deira'], life: { home: '', from: -1 } }); });
  test('without a story, and after it, nothing changes', () => { const p = readProfile(JSON.stringify({ ...newProfile('A'), money: 77, life: undefined }))!; expect(p).toMatchObject({ money: 77, home: 'karama', properties: ['karama'], life: { home: '', from: 0 } }); });
  test('a broken life becomes a clean one', () => { const p = readProfile(JSON.stringify({ ...newProfile('A'), life: { home: 'castle', drives: 'x', months: { a: 'b', c: 4 } } }))!; expect(p.life).toMatchObject({ home: '', drives: 0, months: { c: 4 } }); });
});

test('a mission pays enough to climb', () => expect(missionPay(free())).toBeGreaterThan(300));
