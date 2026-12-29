import { expect, test } from 'vitest';
import { Field, LEVELS, type Entry, waits } from '../src/core/raceField';
import { at, find, pace, placeAt, raceCar } from '../src/core/raceLine';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { World } from '../src/core/world';
import { COURSES } from '../src/game/race/courses';
import { FILE, load } from './raceUtil';

const DRY = { wet: 0, sand: 1, roll: .012 }, IDS = ['p911', 'sclass', 'mustang', 'x5', 'camry', 'modely', 'gclass'], entry = (id: string, form = 1): Entry => ({ car: raceCar(SPECS[id]), len: SPECS[id].length, wid: SPECS[id].width, form });

test('every course is in the file, with room for two cars and no jump between its points', () => {
  for (const d of COURSES) {
    const c = load(d.id); expect(c.n, d.id).toBeGreaterThan(200); expect(c.loop, d.id).toBe(d.kind !== 'road' && !(d.sand && !d.sand.laps)); let least = 99;
    for (let i = c.loop ? 0 : 1; i < c.n; i++) { const a = at(c, i - 1); expect(Math.hypot(c.x[i] - c.x[a], c.y[i] - c.y[a]), `${d.id} ${i}`).toBeLessThan(c.step * 1.6); expect(Math.abs(c.z[i] - c.z[a]), `${d.id} height ${i}`).toBeLessThan(c.sand ? 3 : 1.6); least = Math.min(least, c.l[i] + c.r[i]); expect(c.off[i], d.id).toBeLessThanOrEqual(c.l[i]); expect(-c.off[i], d.id).toBeLessThanOrEqual(c.r[i]); }
    expect(least, d.id).toBeGreaterThan(4.2);
  } expect(Object.keys(FILE.courses).length).toBe(COURSES.length);
});
test('a place on the course and back', () => { for (const id of ['downtown', 'szr']) { const c = load(id); for (const s of [70, 900.5, c.len - 40]) { const p = placeAt(c, s, 2), f = find(c, p.x, p.y, s + 12); expect(Math.abs(f.s - s)).toBeLessThan(.7); expect(Math.abs(f.side - 2)).toBeLessThan(.3); expect(Math.abs(find(c, p.x, p.y).s - s)).toBeLessThan(.7); } } });

/** An endless straight. */ const flat = () => { const c = load('szr'); c.k.fill(0); c.z.fill(0); c.off.fill(0); c.l.fill(9); c.r.fill(9); return c; };
test('a rival has the pull and the top speed of its car, as the player has it', () => {
  for (const id of ['corolla', 'p911', 'sclass', 'patrol', 'modely']) {
    const w = new World(), v = new Vehicle(SPECS[id], w); v.assists.tc = true; (w as unknown as { surface: unknown }).surface = () => ({ z: 0, edge: { flags: 0, cls: 1 }, paved: true, deck: false }); let t = 0; while (v.vx < 100 / 3.6 && t < 40) { v.step(1 / 120, { steer: 0, throttle: 1, brake: 0, handbrake: false }, 0); t += 1 / 120; } let top = 0; for (let i = 0; i < 120 * 90; i++) { v.step(1 / 120, { steer: 0, throttle: 1, brake: 0, handbrake: false }, 0); top = Math.max(top, v.vx); }
    const f = new Field(flat(), 23000, [entry(id)], DRY, 'expert', 3), r = f.cars[0]; r.wait = 0; r.slip = 1e9; let q = 0; while (r.v < 100 / 3.6 && q < 40) { f.step(1 / 60, null); q += 1 / 60; } let best = 0; for (let i = 0; i < 60 * 90; i++) { f.step(1 / 60, null); r.slip = 1e9; best = Math.max(best, r.v); }
    console.log(id, '0-100', t.toFixed(1), q.toFixed(1), 'top', (top * 3.6).toFixed(0), (best * 3.6).toFixed(0)); expect(q / t, id).toBeGreaterThan(.82); expect(q / t, id).toBeLessThan(1.2); expect(best / top, id).toBeGreaterThan(.93); expect(best / top, id).toBeLessThan(1.07);
  }
});
test('seven rivals race without passing through each other or leaving the road, and the better level is faster', () => {
  const times: number[] = [];
  for (const level of ['easy', 'normal', 'hard', 'expert'] as const) {
    const c = load('downtown'), f = new Field(c, c.len * 2, IDS.map((id, i) => entry(id, 1 - (i % 3) * .015)), DRY, level, 7); let swaps = 0, was = '', deep = 0;
    for (let i = 0; i < 60 * 400 && f.cars.some(r => !r.done); i++) { f.step(1 / 60, null); const o = f.order(null).map(r => r.n).join(''); if (o !== was) { swaps++; was = o; }
      for (const a of f.cars) { const q = f.at(a.p); expect(a.side).toBeLessThan(q.l); expect(-a.side).toBeLessThan(q.r); for (const b of f.cars) if (a.n < b.n) { const d = Math.abs(a.p - b.p), s = Math.abs(a.side - b.side), x = Math.min((a.len + b.len) / 2 - d, (a.wid + b.wid) / 2 - s); deep = Math.max(deep, x); } } }
    expect(f.cars.every(r => r.done), level).toBe(true); expect(deep, `${level} overlap`).toBeLessThan(.35); expect(swaps).toBeGreaterThan(2); times.push(Math.min(...f.cars.map(r => r.time))); console.log(level, times.at(-1)!.toFixed(1), 's', swaps, 'changes of the order, deepest', deep.toFixed(2), 'last', Math.max(...f.cars.map(r => r.time)).toFixed(1));
  } for (let i = 1; i < 4; i++) expect(times[i]).toBeLessThan(times[i - 1]); expect(LEVELS.hard.mercy).toBe(0);
});
test('rain costs time, sand costs more', () => { const c = load('downtown'), car = raceCar(SPECS.p911); expect(pace(c, car, { wet: 1 }).time).toBeGreaterThan(pace(c, car).time * 1.05); expect(pace(c, car, { sand: .5, roll: .11 }).time).toBeGreaterThan(pace(c, car, { wet: 1 }).time); });
test('a race step with seven rivals and the player takes under 1.5 ms', () => { const c = load('downtown'), f = new Field(c, c.len * 9, IDS.map(id => entry(id)), DRY, 'hard', 2), you = { p: -60, side: 0, v: 0, len: 4.6, wid: 1.9 }; const ms: number[] = []; for (let i = 0; i < 6000; i++) { you.v = Math.min(45, you.v + .1); you.p += you.v / 60; const t = performance.now(); f.step(1 / 30, you); ms.push(performance.now() - t); } ms.sort((a, b) => a - b); console.log('median', ms[3000].toFixed(3), '99 %', ms[5940].toFixed(3)); expect(ms[3000]).toBeLessThan(.5); expect(ms[5940]).toBeLessThan(1.5); });
test('the ones ahead of you wait on easy and normal, more the farther they are, and nobody waits on hard', () => {
  expect(waits('easy', 0)).toBe(1); expect(waits('easy', 100)).toBeLessThan(1); expect(waits('easy', 400)).toBeCloseTo(1 - LEVELS.easy.mercy); expect(waits('normal', 400)).toBeGreaterThan(waits('easy', 400)); expect(waits('hard', 400)).toBe(1); expect(waits('expert', 400)).toBe(1);
  // Somebody who loses 12 s in a wall after the start is back in the race on easy and on normal.
  const c = load('downtown'), run = (level: 'easy' | 'normal' | 'hard') => { const f = new Field(c, c.len * 3, IDS.map((id, i) => entry(id, 1 - (i % 3) * .015)), DRY, level, 3), P = pace(c, raceCar(SPECS.camry), { skill: .66 }), you = { p: -60, side: 0, v: 0, len: 4.6, wid: 1.9 }; let t = 0, free = 0; for (; you.p < f.total && t < 900; t += 1 / 30) { const k = ((Math.floor((c.from + you.p) / c.step) % c.n) + c.n) % c.n; if (free === 0 && you.p > 300) free = t + 12; you.v = t < free ? 0 : Math.min(you.v + 4 / 30, P.v[k]); you.p += you.v / 30; f.step(1 / 30, you); } return 1 + f.cars.filter(r => r.done && r.time < t).length; };
  const e = run('easy'), n = run('normal'); console.log('after 12 s in a wall: easy', e, 'normal', n, 'hard', run('hard')); expect(e).toBeLessThanOrEqual(3); expect(n).toBeLessThanOrEqual(6);
});
