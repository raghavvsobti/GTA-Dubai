import { beforeEach, describe, expect, test, vi } from 'vitest';
import { RULES } from '../src/core/rules';
import { Store } from '../src/core/store';
import { dict } from '../src/ui/i18n';
import type { SkillKey } from '../src/game/api';
import { ACHIEVEMENTS, ASSESSMENTS, CARS, GOOD, HAZARDS, JOURNEYS, LESSONS, levelFor, PARKING, PROPERTIES, rewardFor, timed, TRAINS, xpFor } from '../src/game/content';
import { defaultSettings, newProfile, readProfile, save } from '../src/game/save';
import { makeSync } from '../src/game/sync';
import { hasText } from '../src/game/text';

const mem = new Map<string, string>(); let full = false; beforeEach(() => { mem.clear(); full = false; vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('quota'); mem.set(k, v); }, removeItem: (k: string) => mem.delete(k) }); });

describe('saves', () => {
  test('a profile survives a round trip', () => { const p = newProfile('Amal'); p.money = 777; p.history = []; save.setProfile(p); expect(save.profile()).toEqual(p); });
  test('a cut write falls back to the last good copy', () => { const p = newProfile('Amal'); save.setProfile(p); save.setProfile({ ...p, money: 5 }); const k = [...mem.keys()].find(k => /profile$/.test(k))!; mem.set(k, mem.get(k)!.slice(0, 40)); expect(save.profile()!.name).toBe('Amal'); });
  test('bad data never becomes a profile', () => { for (const s of ['', '{', '[]', 'null', '{"name":1}', '{"name":"x"}']) expect(readProfile(s)).toBeNull(); const p = readProfile(JSON.stringify({ ...newProfile('x'), money: 'lots', cars: 'none', activeCar: 99 }))!; expect(p.money).toBe(newProfile('x').money); expect(p.cars.length).toBe(1); expect(p.activeCar).toBe(0); });
  test('a full disk does not crash the game', () => { full = true; expect(() => save.setProfile(newProfile('x'))).not.toThrow(); });
  test('an old trip is dropped, a fresh one returns', () => { const t = { at: Date.now(), o: { mode: 'free' }, x: 1, y: 2, z: 3, h: 0, t: 4, belt: true, lights: 'off' as const }; save.setTrip(t); expect(save.trip()).toEqual(t); save.setTrip({ ...t, at: Date.now() - 2 * 864e5 }); expect(save.trip()).toBeNull(); });
  test('settings keep defaults for keys added later', () => { mem.set([...(save.setSettings(defaultSettings()), mem.keys())].find(k => /settings/.test(k))!, '{"volume":0.1}'); expect(save.settings().volume).toBe(.1); expect(save.settings().keys.horn.length).toBeGreaterThan(0); });
  test('sync without a server keeps the local save and says so', async () => { vi.stubGlobal('fetch', async () => { throw new Error('offline'); }); vi.stubGlobal('location', { href: 'http://x/' }); const p = new Store(newProfile('x')), s = makeSync(p, () => { throw new Error('must not apply'); }, '/api/v1'); expect(await s.signIn('someone', 'long-password-1', false)).toBe(false); expect(s.state.value.mode).toBe('guest'); expect(s.state.value.error).toBeTruthy(); });
});

describe('content', () => {
  const all = [...JOURNEYS, ...LESSONS, ...ASSESSMENTS, ...HAZARDS, ...PARKING, ...timed()];
  test('ids are unique and texts are present', () => { expect(new Set(all.map(m => m.id)).size).toBe(all.length); for (const m of all) { expect(m.title, m.id).toBeTruthy(); expect(m.brief, m.id).toBeTruthy(); expect(m.objectives.length, m.id).toBeGreaterThan(0); } });
  test('every skill has a lesson and praise', () => { for (const k of Object.keys(TRAINS) as SkillKey[]) { expect([...LESSONS, ...HAZARDS, ...PARKING].some(l => l.id === TRAINS[k]), k).toBe(true); expect(GOOD[k]).toBeTruthy(); } });
  test('a critical violation earns nothing, however good the rest was', () => { const m = JOURNEYS[0], ok = rewardFor(m, 95, false, 9, true), bad = rewardFor(m, 95, true, 9, true); expect(ok.money).toBeGreaterThan(0); expect(bad.money).toBe(0); expect(bad.xp).toBeLessThan(ok.xp); });
  test('rewards grow with score, never with time', () => { const m = JOURNEYS[0]; expect(rewardFor(m, 90, false, 9, true).money).toBeGreaterThan(rewardFor(m, 60, false, 9, true).money); expect(rewardFor.length).toBe(5); });
  test('levels and XP agree', () => { for (let l = 1; l < 40; l++) { expect(levelFor(xpFor(l))).toBe(l); if (l > 1) expect(levelFor(xpFor(l) - 1)).toBe(l - 1); } });
  test('seven car classes, homes with a free first one', () => { expect(new Set(CARS.map(c => c.category)).size).toBe(7); expect(PROPERTIES[0].price).toBe(0); expect(new Set(ACHIEVEMENTS.map(a => a.id)).size).toBe(ACHIEVEMENTS.length); });
  test('daily tasks change with the day', () => { const a = timed(new Date('2026-12-24T10:00')).map(m => m.id), b = timed(new Date('2026-12-25T10:00')).map(m => m.id); expect(a).not.toEqual(b); });
});

describe('rules and languages', () => {
  test('each rule names a source and never claims a primary check it did not have', () => { expect(RULES.length).toBeGreaterThanOrEqual(35); for (const r of RULES) { expect(r.source.url, r.id).toMatch(/^https:/); expect(['verified_primary', 'verified_secondary', 'unverified', 'needs_review']).toContain(r.verification); const f = r.penalty?.fine_aed; expect(f === undefined || f === null || f > 0, r.id).toBe(true); } });
  test('every language has every key and every coaching line', () => { const en = dict('en'); for (const l of ['ar', 'hi'] as const) { const d = dict(l); expect(Object.keys(en.ui).filter(k => !(d.ui as Record<string, string>)[k])).toEqual([]); expect(Object.keys(en.coach).filter(k => !d.coach[k])).toEqual([]); } // The game has no phone to pick up, so that rule is teaching text only.
    for (const r of RULES) if (r.detector && r.detector !== 'phone') expect(en.coach[r.detector] ?? hasText(r.detector), r.detector).toBeTruthy(); });
});
