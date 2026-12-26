import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { EF } from '../src/core/types';
import type { RoadGraph } from '../src/core/graph';
import type { SkillKey } from '../src/game/api';
import { timed } from '../src/game/content';
import { dailyId, dailyMission, dailyScore, cardsNeeded, dailySeed, dailyStreak, dayText, dubaiDay, limitTime, newPlay, putBest, readPlay, routeOf, ROUTES, untilNext, windowFor, type DailyInput } from '../src/game/play/daily';
import { newProfile, readProfile } from '../src/game/save';
import { placeName } from '../src/ui/i18n';
import { mergeProfiles } from '../server/merge';
import { loadGraph } from './util';

const at = (s: string) => Date.parse(s);
describe('the route of the day', () => {
  test('the day changes at midnight in Dubai, wherever the player is', () => {
    expect(dubaiDay(at('2026-12-25T19:59:59Z'))).toBe(dubaiDay(at('2026-12-24T20:00:00Z'))); expect(dubaiDay(at('2026-12-25T20:00:00Z'))).toBe(dubaiDay(at('2026-12-25T19:59:59Z')) + 1); expect(dayText(dubaiDay(at('2026-12-25T21:00:00Z')))).toBe('2026-12-26'); expect(untilNext(at('2026-12-25T19:00:00Z'))).toBe(3600);
  });
  test('one day gives one mission, on every device', () => { const a = dailyMission(20812), b = dailyMission(20812); expect(a).toEqual(b); expect(dailySeed(20812)).toBe(dailySeed(20812)); expect(a.id).toBe(dailyId(20812)); expect(timed(new Date('2026-12-25T19:00:00Z'))[0].id).toBe(timed(new Date('2026-12-24T21:00:00Z'))[0].id); });
  test('no route comes back before all others had their day, and neighbours share no place', () => {
    const n = ROUTES.routes.length; expect(n).toBeGreaterThan(120); const seen = new Set(Array.from({ length: n }, (_, i) => routeOf(20000 + i).join())); expect(seen.size).toBe(n);
    let close = 0; for (let i = 1; i < n; i++) { const [a, b] = ROUTES.routes[i], [c, d] = ROUTES.routes[i - 1]; if ([c, d].includes(a) || [c, d].includes(b)) close++; } expect(close).toBeLessThan(3);
  });
  test('the places have a name in all three languages', () => { for (const [name, ar, hi, x, y, kind, district] of ROUTES.places) { const p = { name, ar, hi: hi || undefined, x, y, kind, district }; expect(ar, name).toMatch(/[\u0600-\u06ff]/); expect(placeName(p, 'hi'), name).toMatch(/[\u0900-\u097f]/); } });
});

describe('every route is checked against the map', () => {
  let g: RoadGraph; beforeAll(async () => { g = await loadGraph(); });
  test('it starts and ends on a road, is legal, 3 to 12 km long, without a private road or a turn on the spot', () => {
    const bad: string[] = []; for (const [a, b, m] of ROUTES.routes) {
      const [A, , , ax, ay] = ROUTES.places[a], [B, , , bx, by] = ROUTES.places[b], s = g.snap(ax, ay), e = g.snap(bx, by), no = (t: string) => bad.push(`${A} to ${B}: ${t}`); if (!s || !e || s.d > 200 || e.d > 200) { no('no road'); continue; }
      const r = g.route(g.leaving(s, e), e); if (!r) { no('no way'); continue; } if (r.length < 3000 || r.length > 12000) no(`${Math.round(r.length)} m`); if (Math.abs(r.length - m) > m * .1) no(`${m} m in the list, ${Math.round(r.length)} m on the map`);
      for (let i = 0; i < r.arcs.length; i++) { const k = r.arcs[i], f = g.flags[k >> 1]; if (f & (EF.PRIVATE | EF.CLOSED | EF.UNPAVED)) no('private, closed or unpaved'); if (k & 1 && f & EF.ONEWAY) no('against a one-way road'); if (i && (g.arcEnd(r.arcs[i - 1]) !== g.arcStart(k) || g.banned(r.arcs[i - 1], k))) no('a turn that is not allowed'); if (i && r.arcs[i - 1] === (k ^ 1)) no('a turn on the spot'); }
      const w = windowFor(r.length, limitTime(g, r)); if (w.early < r.length / (140 / 3.6) || w.late < w.early * 2) no('window');
    }
    expect([...new Set(bad)]).toEqual([]);
  }, 240000);
});

describe('the score', () => {
  const all: SkillKey[] = ['braking', 'steering', 'lane'], drive = (o: Partial<DailyInput> = {}): DailyInput => ({ overall: 90, critical: false, skills: Object.fromEntries(all.map(k => [k, 90])), overT: 0, time: 900, window: { early: 500, late: 1500 }, ...o });
  test('a perfect drive has 100 points', () => expect(dailyScore(drive({ overall: 100, skills: { braking: 100, steering: 100, lane: 100 } })).score).toBe(100));
  test('every arrival inside the window counts the same', () => { const s = new Set([500, 700, 1000, 1500].map(time => dailyScore(drive({ time })).score)); expect(s.size).toBe(1); });
  test('no way to win points with speed: sooner never gives more, above the limit always less', () => {
    for (const overall of [40, 75, 100]) for (const late of [900, 1500]) { let last = -1; for (let time = late; time > 0; time -= 10) { const s = dailyScore(drive({ overall, time, window: { early: 500, late } })).score; if (last >= 0) expect(s).toBeLessThanOrEqual(last); last = s; } }
    let last = 101; for (const overT of [0, 4, 10, 30, 60]) { const s = dailyScore(drive({ overT })).score; expect(s).toBeLessThan(last); last = s; } expect(dailyScore(drive({ time: 300 })).parts.time).toBe(0);
  });
  test('the window opens when a drive at the limit without one stop would arrive', () => { const w = windowFor(9000, 540); expect(w.early).toBe(540); expect(w.late).toBeGreaterThan(540 * 2.4); });
  test('a critical mistake caps the score', () => expect(dailyScore(drive({ critical: true, overall: 100 })).score).toBeLessThanOrEqual(45));
  test('a skill that the drive did not measure gives no free points', () => expect(dailyScore(drive({ overall: 60, skills: {} })).parts).toMatchObject({ smooth: 60, lane: 60 }));
});

describe('best scores in the save', () => {
  test('only a better score replaces the old one', () => { let p = putBest(newPlay(), 'd-1', 70); expect(putBest(p, 'd-1', 60)).toBe(p); p = putBest(p, 'd-1', 88); expect(p.best['d-1']).toBe(88); });
  test('days in a row, with today still open', () => { let p = newPlay(); for (const d of [100, 101, 103, 104, 105]) p = putBest(p, dailyId(d), 50); expect(dailyStreak(p, 105)).toBe(3); expect(dailyStreak(p, 106)).toBe(3); expect(dailyStreak(p, 107)).toBe(0); });
  test('the list of days stays short, missions stay', () => { let p = putBest(newPlay(), 'karama-burj', 91); for (let i = 0; i < 450; i++) p = putBest(p, dailyId(i), 50); expect(Object.keys(p.best).length).toBe(401); expect(p.best['karama-burj']).toBe(91); expect(p.best['d-0']).toBeUndefined(); expect(p.best['d-449']).toBe(50); });
  test('a save from before the daily drive loads', () => { const old = { ...newProfile('Asha') } as Record<string, unknown>; delete old.play; expect(readProfile(JSON.stringify(old))!.play).toEqual(newPlay()); expect(readPlay({ v: 1, best: { a: 'x', b: 300, c: 50 }, cards: 'yes' })).toEqual({ v: 1, best: { b: 100, c: 50 }, cards: false }); });
  test('two devices keep the better score of each drive', () => { const base = newProfile('Asha'), t = (n: number) => new Date(1e12 + n).toISOString(), a = { ...base, updated: t(1), play: { ...newPlay(), best: { x: 50, y: 90 }, cards: true } }, b = { ...base, updated: t(2), play: { ...newPlay(), best: { x: 70, z: 10 } } }, m = mergeProfiles(base, a, b); expect(m.play).toEqual({ v: 1, best: { x: 70, y: 90, z: 10 }, cards: true }); expect(mergeProfiles(base, b, a).play).toEqual(m.play); });
});
test('the server and the game read the same list', () => expect(JSON.parse(readFileSync(new URL('../src/game/play/daily-routes.json', import.meta.url), 'utf8')).routes.length).toBe(ROUTES.routes.length));
test('the first cards: once, on a street, never on a track day, in the story or while the car drives itself', () => {
  const street = { story: false, track: false, auto: false }, first = { play: newPlay(), history: [] }; expect(cardsNeeded(first, street)).toBe(true); expect(cardsNeeded({ history: [] }, street)).toBe(true); expect(cardsNeeded(first, { ...street, track: true })).toBe(false); expect(cardsNeeded(first, { ...street, story: true })).toBe(false); expect(cardsNeeded(first, { ...street, auto: true })).toBe(false);
  expect(cardsNeeded({ ...first, history: [1] }, street)).toBe(false); expect(cardsNeeded({ play: { ...newPlay(), cards: true }, history: [] }, street)).toBe(false);
});
