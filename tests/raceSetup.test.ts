import { expect, test } from 'vitest';
import { SPECS } from '../src/core/vehicle';
import { COURSES, course } from '../src/game/race/courses';
import { airs, daily, DUNE, fits, isDaily, key, lengthOf, medal, mergeRace, onCourse, prize, readRace, rivalCars, settle, sizes, surprise, tail, TEAMS, FIRST, dice, type RaceSave } from '../src/game/race/setup';
import { clock, WORDS } from '../src/game/race/words';
import { newProfile, readProfile } from '../src/game/save';
import { load } from './raceUtil';

test('three languages for every word, no long dashes, no two courses with one name', () => {
  const all = [...Object.values(WORDS), ...COURSES.flatMap(c => [c.name, c.line]), ...TEAMS.map(t => t.name)]; for (const t of all) { expect(t.length).toBe(3); expect(t.every(s => s.trim().length > 0 && !/[\u2013\u2014]/.test(s)), t[0]).toBe(true); expect(/[\u0600-\u06ff]/.test(t[1]), t[0]).toBe(true); expect(/[\u0900-\u097f]/.test(t[2]), t[0]).toBe(true); }
  for (const t of Object.values(WORDS)) for (const s of t) expect((s.match(/\{n\}/g) ?? []).length, t[0]).toBe((t[0].match(/\{n\}/g) ?? []).length); expect(new Set(COURSES.map(c => c.name[0])).size).toBe(COURSES.length); expect(new Set(COURSES.map(c => c.id)).size).toBe(COURSES.length);
});
test('every course has lengths that fit on it, with room to slow down', () => { for (const d of COURSES) { const c = load(d.id); for (const n of sizes(d, c)) { const m = lengthOf(d, c, n); expect(m, d.id).toBeGreaterThan(1500); if (!d.laps) expect(c.from + m + tail(d), d.id).toBeLessThanOrEqual(c.len + 1); } } });
test('sand: the right cars first, a low car only with a warning, soft tyres', () => {
  const d = course('lahbab')!; for (const id of DUNE) { expect(SPECS[id], id).toBeTruthy(); expect(fits(id, d)).toBe('good'); } for (const id of ['p911', 'mustang', 'mini', 'sclass']) { expect(fits(id, d)).toBe('stuck'); expect(fits(id, course('szr')!)).toBe('good'); }
  const s = onCourse({ ...FIRST, car: 'p911', weather: 'fog' }, 'lahbab', null); expect(DUNE).toContain(s.car); expect(s.tyres).toBe('soft'); expect(airs(d)).toContain(s.weather); expect(onCourse(s, 'szr', null).tyres).toBe('road');
  for (let i = 0; i < 40; i++) for (const id of rivalCars('mustang', d, 7, dice(i))) expect(DUNE).toContain(id);
});
test('surprise and the race of the day are always possible, and the day is the same for everybody', () => {
  const r = dice(4), seen = new Set<string>(); let s = FIRST; for (let i = 0; i < 300; i++) { const n = surprise(r, s); expect(n.course).not.toBe(s.course); expect(settle(n)).toEqual(n); expect(fits(n.car, course(n.course)!)).not.toBe('stuck'); seen.add(n.course); s = n; } expect(seen.size).toBeGreaterThan(COURSES.length * .8);
  for (let day = 20000; day < 20060; day++) { expect(daily(day)).toEqual(daily(day)); expect(isDaily({ ...daily(day), car: 'corolla' }, day)).toBe(true); expect(isDaily({ ...daily(day), level: 'easy' }, day)).toBe(false); }
});
test('small money: the place counts, the same medal again pays a quarter, nothing for the last', () => { const s = { ...FIRST, rivals: 7 }; expect(prize(s, 1, 9000, 0)).toBe(150); expect(prize(s, 2, 9000, 0)).toBe(90); expect(prize(s, 4, 9000, 0)).toBe(0); expect(prize(s, 1, 9000, 3)).toBeLessThan(45); expect(prize({ ...s, level: 'expert' }, 1, 24000, 0)).toBeLessThan(700); expect(medal(2, 1)).toBe(0); expect(medal(3, 3)).toBe(1); });
test('the save: old ones go on, broken parts are left out, two devices keep the better of both', () => {
  const old = { ...newProfile('A') }, a: RaceSave = { v: 1, best: { 'szr:5:clear': { t: 100, car: 'mustang' } }, medals: { szr: 2 }, last: FIRST, daily: { day: 5, place: 3 } }, b: RaceSave = { v: 1, best: { 'szr:5:clear': { t: 90, car: 'p911' }, 'palm:0:rain': { t: 200, car: 'mini' } }, medals: { szr: 1, palm: 3 }, daily: { day: 5, place: 1 } };
  expect(readProfile(JSON.stringify(old))!.race).toBeUndefined(); expect(readProfile(JSON.stringify({ ...old, race: a }))!.race).toEqual(a); expect(readRace({ v: 1, best: { x: { t: 'a' } }, medals: { nowhere: 3, szr: 9 }, last: { course: 1 } })).toEqual({ v: 1, best: {}, medals: {} }); expect(readRace(3)).toBeUndefined();
  const m = mergeRace(a, b)!; expect(m.best['szr:5:clear'].t).toBe(90); expect(m.medals).toEqual({ szr: 2, palm: 3 }); expect(m.daily).toEqual({ day: 5, place: 1 }); expect({ ...mergeRace(b, a)!, last: 0 }).toEqual({ ...m, last: 0 }); expect(key(FIRST)).toBe('szr:5:clear'); expect(clock(83.44)).toBe('1:23.4');
});
