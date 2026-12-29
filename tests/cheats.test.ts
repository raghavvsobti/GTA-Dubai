import { KeySteer } from '../src/core/keySteer';
import { Vehicle } from '../src/core/vehicle';
import { hand, tuned } from '../src/game/cheats/tune';
import { seat } from '../src/core/ground';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { Input } from '../src/game/input';
import { defaultSettings } from '../src/game/save';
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
import { boom, type Mob } from '../src/game/cheats/rough';
import { Arsenal } from '../src/game/gang/arms';
import { Health } from '../src/game/gang/health';
import { airOf, CARPET, CEILING, Flight, HELI } from '../src/core/flight';
import { GARAGES, level, plane, toMap } from '../src/core/garage';
import { Person } from '../src/core/person';
import { begin } from './policeSim';

const LANGS: Lang[] = ['en', 'ar', 'hi'], notes: string[] = [];
let drawn: readonly { model: number; rear: unknown }[] | null = null, d: Drive, may = true, gang = false, clock = 1, sky: unknown = null, now = { hour: 9, weather: 'clear' as never };
const host = (): CheatHost => ({ drive: () => d, may: () => may, playing: () => true, lang: () => 'en', note: t => { notes.push(t); }, release: () => {}, person: () => null, swim: () => swim, life: () => life, gang: () => gang, settings: () => ({ tc: true, density: 'normal', police: true }), most: () => 60, sky: () => now, setSky: f => { sky = f; if (f) now = { hour: f.hour ?? now.hour, weather: (f.weather ?? now.weather) as never }; }, clock: n => { clock = n; }, first: () => null, coat: { car: async () => {}, own: async () => {}, body: () => {}, bare: () => {}, extra: l => { drawn = l; }, cockpit: () => false }, wear: () => {}, fetch: () => {}, blink: () => {}, sound: () => {}, mended: () => {}, mob: () => mob, fire: (x, y, z) => { fires.push([x, y, z]); }, load: async () => {}, mounted: () => {}, climb: () => climb, pin: () => pin, famous: () => ({ x: 1, y: 2, name: 'Tower' }), travel: async p => { trips.push(p); }, road: () => { trips.push('road'); }, hint: () => 'keys' });
let mob: Mob | null = null, climb = 0, pin: { x: number; y: number } | null = null; const fires: number[][] = [], trips: unknown[] = [];
const swim = new Swim(), life = new Health(); let C: Cheats; const run = (n: number, ctl = { throttle: 0, brake: 0, steer: 0, handbrake: false }) => { for (let i = 0; i < n; i++) { C.step(1 / 30, true); d.step(1 / 30, ctl, { wet: 0, night: false }); } };
beforeEach(async () => { cheats.end(); may = true; gang = false; mob = null; climb = 0; pin = null; trips.length = fires.length = 0; notes.length = 0; sky = null; ({ d } = await begin('downtown', 3, { police: true })); C = new Cheats(host()); }, 60000);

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

const go = (o: Partial<{ throttle: number; brake: number; steer: number }> = {}) => ({ throttle: 0, brake: 0, steer: 0, handbrake: false, ...o }), tickFor = (sec: number, o = go()) => { for (let i = 0; i < sec * 30; i++) { C.step(1 / 30, true); d.step(1 / 30, o, { wet: 0, night: false }); C.frame(1 / 30); } }, soon = () => new Promise(r => setTimeout(r));
describe('the helicopter', () => {
  const up = async (sec = 6) => { C.run('CHOPPER'); await soon(); climb = 1; tickFor(sec); climb = 0; };
  test('climbs, hangs in the air, flies ahead, turns, and lands softly', async () => {
    const z = d.car.z; await up(12); expect(C.fly).toBe('heli'); expect(d.car.z).toBeGreaterThan(z + 60); expect(d.fly!.high()).toBe(true); tickFor(2); const h = d.car.z; tickFor(3); expect(Math.abs(d.car.z - h)).toBeLessThan(1.5);
    climb = 1; tickFor(12); climb = 0; const x = d.car.x, y = d.car.y; tickFor(5, go({ throttle: 1 })); expect(Math.hypot(d.car.x - x, d.car.y - y)).toBeGreaterThan(60); const a = d.car.heading; tickFor(1.5, go({ steer: 1 })); expect(d.car.heading).toBeLessThan(a - .3);
    tickFor(6); climb = -1; tickFor(60); climb = 0; expect(d.car.damage).toBe(0); expect(C.mount!.flight!.down).toBe(true); expect(C.height).toBe(0);
  });
  test('nobody flies over 900 m', async () => { await up(1); d.car.z = CEILING - 30; climb = 1; tickFor(12); expect(d.car.z).toBeLessThanOrEqual(CEILING); });
  test('a house stops it, and a hard hit costs it', async () => {
    await up(4); const w = d.o.world; let hit = false; for (let k = 0; k < 12 && !hit; k++) { d.car.heading = k * .52; tickFor(7, go({ throttle: 1 })); hit = d.car.damage > .05; const f = C.mount!.flight!; for (const { t, b } of w.buildingsNear(d.car.x, d.car.y)) for (const r of b.rings) { let c = false; const X = d.car.x - t.ox, Y = d.car.y - t.oy; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > Y !== r[j + 1] > Y && X < (r[j] - r[i]) * (Y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; if (c) expect(f.z).toBeGreaterThan(w.terrain(d.car.x, d.car.y) + b.h - 1); } } expect(hit).toBe(true);
    C.run('GARAGE'); tickFor(.1); expect(d.car.damage).toBe(0);
  });
  test('broken it only sinks', async () => { await up(9); d.car.damage = .87; climb = 1; tickFor(20); expect(C.broken).toBe(true); expect(C.mount!.flight!.down).toBe(true); });
  test('the drive over, or a code for a car: nothing flies any more', async () => { await up(3); C.run('FASTLANE'); await soon(); expect(d.fly).toBeNull(); expect(d.car.spec.id).toBe('p911'); C.run('CHOPPER'); await soon(); expect(d.fly).not.toBeNull(); C.end(); expect(d.fly).toBeNull(); expect(C.fly).toBe(''); });
});
describe('more to ride', () => {
  test('CARPET: gas climbs, brake sinks, and off means down first', () => { C.run('CARPET'); const z = d.car.z, id = d.car.spec.id; tickFor(6, go({ throttle: 1 })); expect(C.fly).toBe('carpet'); expect(d.car.z).toBeGreaterThan(z + 8); C.run('CARPET'); expect(d.fly).not.toBeNull(); tickFor(40); expect(d.fly).toBeNull(); expect(d.car.damage).toBeLessThan(.02); expect(d.car.spec.id).toBe(id); });
  test('SHIPOFSAND walks slowly', async () => { C.run('SHIPOFSAND'); await soon(); expect(d.car.spec.id).toBe('cheat_camel'); tickFor(12, go({ throttle: 1 })); expect(d.car.vx).toBeGreaterThan(1.2); expect(d.car.vx).toBeLessThan(5); expect(C.fly).toBe(''); });
});
describe('Gangster mode', () => {
  beforeEach(() => { gang = true; mob = { save: { cash: 5, earned: 5 }, guns: { arms: new Arsenal() }, brawl: { boom: null, health: new Health() }, view: { aim: false }, lands: null } as never; });
  test('CASHVAN brings cash and no rank', () => { C.run('CASHVAN'); expect(mob!.save).toMatchObject({ cash: 10005, earned: 5 }); });
  test('TOYBOX, STICKY and ENDLESS', () => { const A = mob!.guns!.arms; C.run('TOYBOX'); for (const a of ['bat', 'karak', 'samoom', 'haboob', 'halwa', 'shamal'] as const) expect(A.has(a), a).toBe(true); C.run('STICKY'); expect(A.left('halwa')).toBe(10); C.run('ENDLESS'); A.take('karak'); A.stock.karak = [0, 0]; C.step(.03, true); expect(A.loaded).toBe(12); });
  test('NOKHALAS and FRESHKARAK', () => { const H = life; H.full(); H.hit(60); C.run('FRESHKARAK'); expect(H.v).toBe(100); C.run('NOKHALAS'); expect(H.hit(500)).toBe(false); expect(H.v).toBe(100); C.run('NOKHALAS'); expect(H.hit(500)).toBe(true); });
  test('SLOWAIM only while you aim', () => { C.run('SLOWAIM'); expect(C.pace).toBe(1); (mob!.view as { aim: boolean }).aim = true; expect(C.pace).toBeCloseTo(.35); });
  test('FIREWORKS where the shot ends', () => { C.run('FIREWORKS'); C.step(.03, true); mob!.lands!({ x: 1, y: 2, z: 3 }); expect(fires).toEqual([[1, 2, 3]]); C.run('FIREWORKS'); C.step(.03, true); expect(mob!.lands).toBeNull(); });
  test('BOOMFIST throws a car', () => { run(40); const a = d.traffic.agents.find(q => q.id > 0 && !q.loose && q.len < 5.5)!, me = { x: a.x + Math.sin(a.h) * (a.wid / 2 + .6), y: a.y - Math.cos(a.h) * (a.wid / 2 + .6), z: a.z, h: a.h + Math.PI / 2 }; expect(boom(d, me)).toBeGreaterThan(0); expect(a.loose).toBe(true); const x = a.x, y = a.y; for (let i = 0; i < 120; i++) d.wrecks.step(d.car, 1 / 120); expect(Math.hypot(a.x - x, a.y - y)).toBeGreaterThan(3); });
});
describe('trips', () => { test('PINJUMP needs a pin, SURPRISE and UNSTUCK do not', () => { expect(C.run('PINJUMP').ok).toBe(false); pin = { x: 7, y: 8 }; expect(C.run('PINJUMP').ok).toBe(true); expect(C.run('SURPRISE').ok).toBe(true); expect(C.run('UNSTUCK').ok).toBe(true); expect(trips).toEqual([{ x: 7, y: 8 }, { x: 1, y: 2, name: 'Tower' }, 'road']); }); });

test('every vehicle from a code drives away', async () => { const slow: string[] = []; for (const c of ['FASTLANE', 'BIGDUNE', 'TWOWHEELS', 'PEDALS', 'YELLOWCAB', 'BIGBUS', 'LONGHAUL'] as const) { C.run(c); await soon(); tickFor(3, go({ throttle: 1 })); if (d.car.vx < 1.5) slow.push(`${c} ${d.car.vx} gear ${d.car.gear} power ${d.car.power} park ${d.car.park}`); d.onward(); } expect(slow).toEqual([]); });

test('a bike stands on open sand', () => { const line = [.7, .7, -.7, -.7].map(x => ({ x, z: 0 })), q = seat(5, 5, .3, line, x => x * .1); for (const v of [q.z, q.pitch, q.roll, ...q.lift]) expect(Number.isFinite(v)).toBe(true); expect(q.pitch).toBeGreaterThan(.05); });

describe('car parks have a roof', () => {
  const put = (g: (typeof GARAGES)[number], u: number, v: number, k = 0) => { const [x, y] = toMap(g, u, v); d.car.place(x, y, g.h, level(g, k, u, v)); return { x, y, z: level(g, k, u, v) }; };
  test('no helicopter, bus, truck or camel comes inside, a bike does', async () => { for (const g of GARAGES) { put(g, 90, g.aisles[1].v); for (const c of ['CHOPPER', 'BIGBUS', 'LONGHAUL', 'SHIPOFSAND']) expect(C.run(c).text, `${g.id} ${c}`).toBe(chw('roof', 'en')); expect(C.run('TWOWHEELS').ok).toBe(true); await soon(); } });
  test('CARPET stays under it, and comes to rest on it from above', () => { for (const g of GARAGES) { const v = g.aisles[1].v, q = put(g, 90, v), air = airOf(d.o.world), f = new Flight(CARPET, air, q.x, q.y, q.z, g.h); for (let i = 0; i < 240; i++) f.step(1 / 30, { ahead: 0, turn: 0, up: 1 }); expect(f.z - q.z, g.id).toBeLessThan(g.rise - .3); expect(f.z - q.z).toBeGreaterThan(.3);
    const h = new Flight(HELI, air, q.x, q.y, q.z + 60, g.h); h.rev = 1; for (let i = 0; i < 1800; i++) h.step(1 / 30, { ahead: 0, turn: 0, up: -1 }); expect(h.down).toBe(true); expect(h.floor.on).toBe('roof'); expect(h.z, g.id).toBeGreaterThan(plane(g, 90, v) + g.rise * g.floors - .4); expect(h.damage).toBe(0); } });
  test('HOPHOP and MOONJUMP keep their head down', () => { for (const g of GARAGES) { const v = g.aisles[1].v, q = put(g, 90, v); if (!cheats.on('HOPHOP')) C.run('HOPHOP'); let top = 0; d.car.contacts.length = 0; C.action('horn', true); for (let i = 0; i < 60; i++) { run(1); top = Math.max(top, d.car.z - q.z); } expect(top).toBeGreaterThan(.4); expect(top, g.id).toBeLessThan(1.5); expect(d.car.z).toBeCloseTo(level(g, 0, 90, v), 0);
    const p = new Person(d.o.world); p.place(q.x, q.y, q.z, 0); p.shy = 1; p.leap.spring = 2.7; p.leap.start(); let l = 0; for (let i = 0; i < 90; i++) { p.step(1 / 30, { x: 0, y: 0 } as never); l = Math.max(l, p.z + p.lift - q.z); } expect(l).toBeGreaterThan(.6); expect(l, g.id).toBeLessThan(1); expect(p.lift).toBe(0); expect(p.z).toBeCloseTo(q.z, 5); const up = level(g, 1, 90, v); p.place(q.x, q.y, up, 0); expect(p.z).toBeCloseTo(up, 5); } });
});

test('GLUE holds a bend and DRIFTKING slides through it, with the keys, and nobody spins', () => {
  const bend = (id: string) => { const c = d.car, was = c.spec, w = d.o.world, K = new KeySteer(), ride = new Vehicle(tuned(was, q => q === id), { ...w, tiles: w.tiles, overlay: null, terrain: () => 0, surface: () => ({ z: 0, edge: null, paved: true, deck: false, edgeDist: 9 }), solids: { near: () => ({ n: 0, d: [] }), hit: () => null } } as never); ride.assists = { ...ride.assists, tc: id !== 'DRIFTKING' }; ride.place(0, 0, 0, 0); ride.vx = 24; let slip = 0, long = 0, mid = 0; for (let i = 0; i < 270; i++) { ride.step(1 / 60, { throttle: .8, brake: 0, steer: K.step(-1, ride.vx, 1 / 60, ride.lock, ride.spec.wheelbase, hand(q => q === id)), handbrake: false } as never, 0); const a = Math.abs(Math.atan2(ride.vy, ride.vx)); slip = Math.max(slip, a); if (a > .25) long += 1 / 60; if (i === 179) mid = ride.vx; } return { turn: ride.heading, slip, long, mid, v: ride.vx }; };
  const plain = bend(''), glue = bend('GLUE'), drift = bend('DRIFTKING'); expect(glue.turn).toBeGreaterThan(plain.turn * 1.8); expect(glue.slip).toBeLessThan(.2); expect(plain.slip).toBeLessThan(.12); expect(drift.slip).toBeGreaterThan(.35); expect(drift.long).toBeGreaterThan(1.8); expect(drift.slip).toBeLessThan(1); expect(drift.mid).toBeGreaterThan(12); expect(drift.v, 'still rolling, not turned round').toBeGreaterThan(8);
});

test('the keys pull harder with GLUE, in the input of the game', () => {
  const on = { addEventListener() {}, removeEventListener() {} }; vi.stubGlobal('window', on); vi.stubGlobal('document', on); const s = { ...defaultSettings(), input: 'keyboard' as const }, pull = () => { const i = new Input(() => s as never, () => {}, () => true); i.held.add('left'); let q = 0; for (let k = 0; k < 60; k++) q = i.read(1 / 60, 25).steer; return Math.abs(q); };
  try { const a = pull(); expect(a).toBeGreaterThan(.05); C.run('GLUE'); expect(pull()).toBeGreaterThan(a * 1.5); } finally { vi.unstubAllGlobals(); }
});
