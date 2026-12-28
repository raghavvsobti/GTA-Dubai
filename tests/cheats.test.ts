import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test } from 'vitest';
import type { Lang } from '../src/game/api';
import { Cheats, type CheatHost } from '../src/game/cheats/cheats';
import { cheats, clean, CODES, find, GROUPS } from '../src/game/cheats/store';
import { chw, codeText, WORDS } from '../src/game/cheats/words';
import { nextSignal } from '../src/game/cheats/city';
import { Swim } from '../src/core/swim';
import { light, wave } from '../src/core/signals';
import { gain } from '../src/game/gang/purse';
import type { Drive } from '../src/game/drive';
import { BRINGS, modelOf } from '../src/game/cheats/bring';
import { begin } from './policeSim';

const LANGS: Lang[] = ['en', 'ar', 'hi'], notes: string[] = [];
let drawn: readonly { model: number; rear: unknown }[] | null = null, d: Drive, may = true, gang = false, clock = 1, sky: unknown = null, now = { hour: 9, weather: 'clear' as never };
const host = (): CheatHost => ({ drive: () => d, may: () => may, playing: () => true, lang: () => 'en', note: t => { notes.push(t); }, release: () => {}, person: () => null, swim: () => swim, gang: () => gang, settings: () => ({ tc: true, density: 'normal', police: true }), most: () => 60, sky: () => now, setSky: f => { sky = f; if (f) now = { hour: f.hour ?? now.hour, weather: (f.weather ?? now.weather) as never }; }, clock: n => { clock = n; }, first: () => null, coat: { car: async () => {}, own: async () => {}, body: () => {}, bare: () => {}, extra: l => { drawn = l; }, cockpit: () => false }, wear: () => {}, fetch: () => {}, blink: () => {}, sound: () => {}, mended: () => {} });
const swim = new Swim(); let C: Cheats; const run = (n: number, ctl = { throttle: 0, brake: 0, steer: 0, handbrake: false }) => { for (let i = 0; i < n; i++) { C.step(1 / 30, true); d.step(1 / 30, ctl, { wet: 0, night: false }); } };
beforeEach(async () => { cheats.end(); may = true; gang = false; notes.length = 0; sky = null; ({ d } = await begin('downtown', 3, { police: true })); C = new Cheats(host()); }, 60000);

describe('the list', () => {
  test('at least fifty codes, each with its text in three languages', () => { expect(CODES.length).toBeGreaterThanOrEqual(50); expect(new Set(CODES.map(c => c.id)).size).toBe(CODES.length); for (const c of CODES) { expect(c.id).toMatch(/^[A-Z]{4,11}$/); expect(GROUPS).toContain(c.group); for (const l of LANGS) expect(codeText(c.id, l).length).toBeGreaterThan(3); if (c.kind !== 'go') expect(codeText(c.id, 'ar')).not.toBe(codeText(c.id, 'en')); } for (const w of WORDS) for (const l of LANGS) expect(chw(w, l).length).toBeGreaterThan(0); });
  test('no long dash in any text', () => { for (const f of ['words', 'store', 'cheats']) expect(readFileSync(`src/game/cheats/${f}.ts`, 'utf8')).not.toMatch(/[\u2013\u2014]/); });
  test('small letters, spaces and dashes do not matter', () => { expect(find(' garage ')?.id).toBe('GARAGE'); expect(find('No Police')?.id).toBe('NOPOLICE'); expect(find('snow-dubai')?.id).toBe('SNOWDUBAI'); expect(find('hello')).toBeNull(); expect(clean('  ')).toBe(''); });
  test('no code does nothing', () => { for (const c of CODES) expect(C.has(c.id), c.id).toBe(true); });
});
describe('the line', () => {
  test('says so when a code is wrong, and where codes do not work', () => { expect(C.run('XYZZY').ok).toBe(false); expect(C.state.value.say).toBe(chw('wrong1', 'en')); expect(cheats.used).toBe(false); may = false; for (const c of CODES) { expect(C.run(c.id), c.id).toEqual({ ok: false, text: chw('not_here', 'en') }); } expect(cheats.used).toBe(false); expect(cheats.any).toBe(false); });
  test('codes of Gangster mode stay there', () => { for (const c of CODES.filter(q => q.group === 'gang')) expect(C.run(c.id).text).toBe(chw('gang_only', 'en')); });
  test('the game runs at a tenth while it is open', () => { C.line(true); expect(C.pace).toBeCloseTo(.1); C.line(false); expect(C.pace).toBe(1); });
  test('says once that nothing is recorded', () => { C.run('TURBO'); C.run('HOPHOP'); expect(notes.filter(n => n.includes(chw('once', 'en')))).toHaveLength(1); });
  test('a place without codes ends them', () => { C.run('TURBO'); run(1); const p = d.car.spec.powerKw; may = false; C.step(.03, true); expect(cheats.any).toBe(false); expect(d.car.spec.powerKw).toBe(p / 2); });
});
/** What must be the same again after a code has ended. */
const facts = () => { const c = d.car, P = d.police!, T = d.traffic; return JSON.stringify([c.spec, c.assists.tc, c.pull, d.wrecks.pull, !!d.o.world.bed, P.blind, P.slow, P.grounded, T.only, T.density, T.max, wave.id, clock]); };
describe('every switch', () => {
  test.each(CODES.filter(c => c.kind !== 'go' && c.group !== 'gang').map(c => c.id))('%s goes on and off and leaves nothing behind', id => { d.traffic.max = 60; d.traffic.density = 'normal'; const was = facts(); expect(C.run(id).ok).toBe(true); expect(cheats.on(id)).toBe(true); run(20); expect(C.run(id.toLowerCase()).ok).toBe(true); expect(cheats.on(id)).toBe(false); run(1); expect(facts()).toBe(was); });
  test('CHEATSOFF ends them all, the drive still has no records', () => { d.traffic.max = 60; d.traffic.density = 'normal'; const was = facts(); for (const c of CODES) if (c.kind !== 'go') C.run(c.id); run(5); C.run('CHEATSOFF'); run(1); expect(cheats.any).toBe(false); expect(cheats.used).toBe(true); expect(facts()).toBe(was); C.end(); expect(cheats.used).toBe(false); });
});
describe('what they do', () => {
  test('a bus, a truck and a bicycle take the place of the car', async () => { const x = d.car.x; for (const [c, len] of [['BIGBUS', 12.185], ['LONGHAUL', 4.46], ['PEDALS', 1.72], ['FASTLANE', 4.5], ['YELLOWCAB', 4.9]] as const) { C.run(c); await new Promise(r => setTimeout(r)); expect(Math.abs(d.car.spec.length - len), c).toBeLessThan(.3); expect(Math.abs(d.car.x - x)).toBeLessThan(1); C.frame(.03); if (c === 'BIGBUS' || c === 'YELLOWCAB') expect(drawn).toHaveLength(1); if (c === 'LONGHAUL') expect(drawn![0].rear).toBeTruthy(); if (c === 'PEDALS') expect(drawn).toBeNull(); run(10); } for (const c of Object.keys(BRINGS) as (keyof typeof BRINGS)[]) expect(modelOf(c), c).toBeGreaterThanOrEqual(0); });
  test('GARAGE mends the car and puts the fire out', () => { d.car.damage = .97; d.burn.t = 2; expect(C.hurt).toBe(true); C.run('garage'); expect(d.car.damage).toBe(0); expect(d.burn.t).toBe(-1); expect(C.hurt).toBe(false); run(30, { throttle: 1, brake: 0, steer: 0, handbrake: false }); expect(d.car.vx).toBeGreaterThan(1); });
  test('TURBO is faster, and the numbers of the real car stay', () => { const spec = d.car.spec, at = { ...d.car }, go = () => { d.car.place(at.x, at.y, at.heading, at.z); const v = { throttle: 1, brake: 0, steer: 0, handbrake: false }; for (let i = 0; i < 360; i++) { C.step(1 / 120, true); d.car.step(1 / 120, v as never, 0); } return d.car.vx; }; const plain = go(), kw = spec.powerKw; C.run('TURBO'); const fast = go(); expect(fast).toBeGreaterThan(plain * 1.25); expect(spec.powerKw).toBe(kw); });
  test('TANKCAR takes no damage', () => { C.run('TANKCAR'); C.step(.03, true); d.car.damage = .8; C.step(.03, true); expect(d.car.damage).toBe(0); });
  test('HOPHOP jumps with the horn, only from the ground', () => { C.run('HOPHOP'); const z = d.car.z; C.action('horn', true); expect(d.car.vz).toBeGreaterThan(4); const v = d.car.vz; run(6); C.action('horn', true); expect(d.car.vz).toBeLessThan(v); expect(d.car.z).toBeGreaterThan(z + .5); run(90); expect(d.car.z).toBeLessThan(z + .6); });
  test('the police: five stars, away, and off for five minutes', () => { const P = d.police!; P.active = true; C.run('ALLCOPS'); expect(P.heat.level).toBe(5); run(30); C.run('NOPOLICE'); expect(P.heat.on).toBe(false); C.run('MORECOPS'); expect(P.heat.level).toBe(1); C.run('MORECOPS'); expect(P.heat.level).toBe(2); expect(C.police.more).toBe(true); C.run('DAYOFF'); expect(P.heat.on).toBe(false); expect(C.police.off).toBe(true); expect(cheats.rest('DAYOFF')).toBe(300); for (let i = 0; i < 301; i++) C.step(1, true); expect(C.police.off).toBe(false); expect(notes.at(-1)).toContain('DAYOFF'); });
  test('INVISIBLE: no police car sees you', () => { const P = d.police!; P.active = true; C.run('INVISIBLE'); C.step(.03, true); d.car.vx = 60; run(60); expect(P.heat.on).toBe(false); });
  test('GREENWAVE: the light in front of you is green, the crossing road is red', () => { let found = 0; for (let k = 0; k < 6000 && found < 3; k++) { const l = [...d.o.world.edges.values()], e = l[k * 7 % l.length]; if (!d.traffic.signalFor(e, 1)) continue; const g = d.traffic.signalFor(e, 1)!; d.placeAt({ edge: e.id, s: Math.max(0, g.s - 60), d: 0, dir: 1, x: 0, y: 0 } as never); d.locate(); const n = nextSignal(d); if (n?.id !== g.c.id) continue; found++; wave.id = n.id; wave.phase = n.phase; for (let t = 0; t < 90; t += 7) { expect(light(g.c, n.phase, t).state).toBe('green'); } wave.id = -1; } expect(found).toBe(3); });
  test('ONLYTAXIS and EMPTYROADS', () => { C.run('ONLYTAXIS'); run(40); const cars = d.traffic.agents.filter(a => a.kind !== 'cyclist' && a.kind !== 'police'); expect(cars.length).toBeGreaterThan(5); expect(cars.filter(a => a.kind !== 'taxi').map(a => a.kind + a.id)).toEqual([]); C.run('ONLYTAXIS'); C.run('EMPTYROADS'); run(5); expect(d.traffic.agents.length).toBeLessThan(5); });
  test('the clock: a day in five minutes, or no time at all', () => { C.run('FASTCLOCK'); C.step(.03, true); expect(clock).toBe(36); C.run('STOPCLOCK'); C.step(.03, true); expect(cheats.on('FASTCLOCK')).toBe(false); expect(clock).toBe(1); expect(sky).toMatchObject({ runs: false }); });
  test('no rank from a round with a cheat', () => { const p = { cash: 0, earned: 0 }; gain(p, 50); expect(p).toEqual({ cash: 50, earned: 50 }); C.run('TURBO'); gain(p, 50); expect(p).toEqual({ cash: 100, earned: 50 }); });
});
