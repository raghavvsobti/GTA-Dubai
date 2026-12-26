import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { tapers } from '../src/core/tapers';
import { World } from '../src/core/world';
import { Autopilot } from '../src/game/autopilot';
import { Drive, type DriveEvent } from '../src/game/drive';
import { GROUND, groundOf } from '../src/core/ground';
import { SPECS } from '../src/core/vehicle';
import { DESERT, EXPLORE, heard, leavesMap, mapOnly, mayStart, ROLL, roll } from '../src/game/explore';
import type { Mode, Profile } from '../src/game/api';
import { newProfile } from '../src/game/save';
import { seenKey, SightBook, type Sight } from '../src/game/sights';
import { AWARDS } from '../src/game/sightsText';
import { STORY_MISSIONS } from '../src/game/story/missions';
import { Store } from '../src/core/store';
import { loadGraph, loadTile } from './util';

const MODES: Mode[] = ['free', 'navigate', 'commute', 'school', 'assessment', 'mission', 'memory', 'hazard', 'parking'];

describe('Explore mode', () => {
  test('it opens without a licence and without the story, and every other mode still needs what it needed', () => {
    expect(mayStart({ mode: 'explore' }, false)).toBe(true); expect(mayStart({ mode: 'explore' }, true)).toBe(true);
    for (const mode of MODES) { expect(mayStart({ mode }, false), mode).toBe(false); expect(mayStart({ mode }, true), mode).toBe(true); expect(mayStart({ mode, story: true }, false), `${mode} in the story`).toBe(true); }
    expect(EXPLORE.hour).toBeGreaterThan(17.5); expect(EXPLORE.hour).toBeLessThan(18.7); expect(EXPLORE.weather).toBe('clear');
  });

  test('the look ahead starts rolling on Sheikh Zayed Road, under the limit, and a foot on the pedal keeps the speed', async () => {
    const m = STORY_MISSIONS.find(q => q.id === 's-one-year')!, g = await loadGraph(), joints = tapers(g), man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')), have = new Set<string>(man.tiles);
    const a = g.snap(m.from.x, m.from.y)!, b = g.snap(m.to.x, m.to.y)!, r = g.route(g.leaving(a, b), b)!;
    const run = async (throttle: number) => {
      const w = new World(), near = async (x: number, y: number) => { for (let i = Math.floor((x - 700) / 1000); i <= Math.floor((x + 700) / 1000); i++) for (let j = Math.floor((y - 700) / 1000); j <= Math.floor((y + 700) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !w.tiles.has(k)) w.add(await loadTile(k, joints)); } };
      await near(a.x, a.y); const d = new Drive({ world: w, graph: g, car: 'sunny', mode: 'mission', mission: m, route: r, dest: { x: b.x, y: b.y }, density: 'empty', maxTraffic: 0, seed: 3 }); expect(d.placeAt(g.leaving(a, b))).toBe(true); roll(d.car); d.fill();
      const limit = d.pos!.edge.speed, at: number[] = []; let hits = 0; for (let n = 1; n <= 600; n++) { d.step(1 / 30, { steer: 0, throttle, brake: 0, handbrake: false }, { wet: 0, night: false }); if (n % 150 === 0) { at.push(d.car.vx); await near(d.car.x, d.car.y); } hits += d.events.filter(e => e.t === 'impact').length; d.events.length = 0; }
      return { limit, at, hits, on: !!d.pos };
    };
    const coast = await run(0), foot = await run(.6);
    expect(ROLL * 3.6).toBeGreaterThan(70); expect(ROLL * 3.6, `limit ${coast.limit}`).toBeLessThan(coast.limit);
    // No pedal: the car rolls on in its lane for the first seconds and loses speed. Nothing is hit.
    expect(coast.at[0] * 3.6, 'after 5 s without a pedal').toBeGreaterThan(55); expect(coast.at[3], 'the car slows without a pedal').toBeLessThan(coast.at[0]); expect(coast.hits).toBe(0); expect(coast.on).toBe(true);
    // A foot on the pedal keeps it: that is the reason to press.
    expect(foot.at[3], 'after 20 s with the pedal').toBeGreaterThan(coast.at[3] + 5); expect(foot.at[0] * 3.6).toBeGreaterThan(75); expect(foot.hits).toBe(0);
  }, 180000);

  test('a run with speeding, a red light and a crash changes no score, fine, XP, money, skill or history, and the map is saved', async () => {
    // A real drive on the signals lesson of the story, foot down all the way: the autopilot only steers.
    const m = STORY_MISSIONS.find(q => q.id === 's-lesson-signals')!, g = await loadGraph(), joints = tapers(g), man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')), have = new Set<string>(man.tiles), w = new World();
    const a = g.snap(m.from.x, m.from.y)!, b = g.snap(m.to.x, m.to.y)!, r = g.route(g.leaving(a, b), b)!;
    const near = async (x: number, y: number) => { for (let i = Math.floor((x - 700) / 1000); i <= Math.floor((x + 700) / 1000); i++) for (let j = Math.floor((y - 700) / 1000); j <= Math.floor((y + 700) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !w.tiles.has(k)) w.add(await loadTile(k, joints)); } };
    await near(a.x, a.y); const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'explore', mission: null, route: r, dest: { x: b.x, y: b.y }, density: 'empty', maxTraffic: 0, seed: 3 }); expect(d.placeAt(g.leaving(a, b))).toBe(true); d.fill();
    const ap = new Autopilot(d), all: DriveEvent[] = [], seen = (k: string) => all.some(e => e.t === 'finding' && e.f.det === k); let top = 0, hits = 0, go = 0;
    // Foot down until the car is far over the limit. Then by the book to the first red light, over it with the foot down, and off the road into whatever stands there.
    for (let n = 1; d.t < 240 && !d.arrived && !(hits && seen('red_light')); n++) {
      const c = ap.controls(1 / 30), l = d.pos && d.traffic.lightFor(d.pos.edge, d.pos.dir), wild = !seen('speeding') || go > 0; if (!go && !wild && l?.state === 'red' && l.left > 6 && d.car.vx < .5) go = d.t;
      d.step(1 / 30, !wild ? c : seen('red_light') ? { steer: 1, throttle: 1, brake: 0, handbrake: false } : { ...c, throttle: 1, brake: 0, handbrake: false }, { wet: 0, night: false }); top = Math.max(top, d.car.vx); if (n % 30 === 0) await near(d.car.x, d.car.y);
      for (const e of d.events) { all.push(e); if (go && e.t === 'impact') hits++; } d.events.length = 0;
    }
    expect(go, 'the autopilot met a red light').toBeGreaterThan(0);
    const dets = new Set(all.flatMap(e => e.t === 'finding' ? [e.f.det] : []));
    // The simulation saw all of it. That is the proof that the drive was wild.
    for (const k of ['red_light', 'speeding', 'collision']) expect(dets.has(k), `${k} in ${[...dets].join()}`).toBe(true); expect(hits).toBeGreaterThan(0); expect(d.monitor.overall().critical).toBeTruthy(); expect(d.monitor.overall().score).toBeLessThan(80);
    // None of it reaches the player, apart from the crash itself.
    const got = all.filter(e => heard(e, true)); expect(got.some(e => e.t === 'impact')).toBe(true); for (const e of got) expect(['finding', 'tip', 'hazard', 'toll']).not.toContain(e.t); expect(all.filter(e => heard(e, false)).length).toBe(all.length);
    // And the profile keeps everything but the map.
    const p: Profile = { ...newProfile('Amal'), xp: 120, money: 4321, discovered: ['Dubai Mall'] }, before = JSON.parse(JSON.stringify(p)), patch = mapOnly(p, d, () => 'Al Quoz', n => g.names[n]?.[0], ['Dubai Mall', 'Burj Khalifa']);
    expect(Object.keys(patch).sort()).toEqual(['discovered', 'districts', 'roads']); expect(p).toEqual(before); const after = { ...p, ...patch };
    for (const k of ['xp', 'level', 'money', 'skills', 'history', 'achievements', 'missionsDone', 'streak', 'distance', 'cars', 'commutes'] as const) expect(after[k], k).toEqual(before[k]);
    expect(after.discovered).toEqual(['Dubai Mall', 'Burj Khalifa']); expect(after.districts['Al Quoz']).toBeGreaterThan(0); expect(Object.keys(after.roads).length).toBeGreaterThan(0);
  }, 120000);

  test('a place of the 99 counts as seen, and brings no XP, no money and no award', () => {
    const sight = (n: number): Sight => ({ n, id: `p${n}`, group: 'g', name: `Place ${n}`, ar: '', hi: '', kind: 'landmark', tags: ['towers'], district: 'Downtown Dubai', x: n * 3000, y: 60, ax: n * 3000, ay: 6, r: 40 } as Sight);
    const run = (plain: boolean) => { const a = AWARDS.find(q => q.of)!, last = a.of!.at(-1)!, profile = new Store({ discovered: a.of!.slice(0, -1).map(seenKey), achievements: {}, xp: 0, money: 100, level: 1 }), notes: string[] = [];
      const b = new SightBook({ profile: () => profile, hud: { objective: '' }, lang: () => 'en', scene: () => ({ world: null }), car: () => null, home: () => ({ x: 0, y: 0 }), plain: () => plain, note: (t: string) => notes.push(t), guide: () => {}, visit: async () => {}, leave: () => {}, sky: () => {} } as never);
      b.load({ total: 99, missing: [], places: Array.from({ length: 99 }, (_, i) => sight(i + 1)) }); b.arrived(last * 3000, 0); return { p: profile.value, last, a }; };
    const x = run(true); expect(x.p.discovered).toContain(seenKey(x.last)); expect(x.p.xp).toBe(0); expect(x.p.money).toBe(100); expect(x.p.achievements).toEqual({}); expect(x.p.level).toBe(1);
    const y = run(false); expect(y.p.discovered).toContain(seenKey(y.last)); expect(y.p.xp).toBeGreaterThan(0); expect(y.p.money).toBeGreaterThan(100); expect(y.p.achievements).toHaveProperty([y.a.name.en]);
  });

  test('the desert near Al Lahbab: the start is on a road at the sand, the car set for it has four driven wheels', async () => {
    const g = await loadGraph(), joints = tapers(g), have = new Set<string>(JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).tiles), w = new World(), a = g.snap(DESERT.x, DESERT.y)!;
    expect(Math.hypot(a.x - DESERT.x, a.y - DESERT.y), 'a road at the start').toBeLessThan(150); expect(SPECS[DESERT.car].drive).toBe('awd'); for (const l of [DESERT.name, DESERT.ar, DESERT.hi]) { expect(l.trim()).toBeTruthy(); expect(l).not.toMatch(/[—–]/); } expect(DESERT.ar).toMatch(/[\u0600-\u06ff]/); expect(DESERT.hi).toMatch(/[\u0900-\u097f]/);
    for (let i = 28; i <= 30; i++) for (let j = -24; j <= -22; j++) if (have.has(`${i}_${j}`)) w.add(await loadTile(`${i}_${j}`, joints));
    // Open sand begins within 400 m of the start: a point without a road and without a house around it.
    let sand = 1e9; for (let dx = -400; dx <= 400; dx += 40) for (let dy = -400; dy <= 400; dy += 40) { const x = a.x + dx, y = a.y + dy; if (groundOf(w.tiles, x, y) === GROUND.sand && !w.edgesNear(x, y).length && !w.buildingsNear(x, y).length) sand = Math.min(sand, Math.hypot(dx, dy)); } expect(sand).toBeLessThan(400);
  }, 120000);
  test('the car is turned back before the last piece of the map, in every direction, and never inside the map', () => {
    const have = new Set<string>(JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).tiles), has = (k: string) => have.has(k);
    expect(leavesMap(has, DESERT.x, DESERT.y, 0, 20)).toBe(false); expect(leavesMap(has, -2600, -5100, 1, 30)).toBe(false);
    // East of the desert the map ends. A car that drives east is stopped while it still has ground under it, with 100 m to spare.
    for (const h of [0, .4, -.4]) { let x = DESERT.x, y = DESERT.y, turned = false; for (let n = 0; n < 4000 && !turned; n++) { if (leavesMap(has, x, y, h, 30)) turned = true; else { x += Math.cos(h) * 10; y += Math.sin(h) * 10; } expect(have.has(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`), `ground under the car at ${x.toFixed(0)}, ${y.toFixed(0)}`).toBe(true); }
      expect(turned, `heading ${h}`).toBe(true); expect(leavesMap(has, x, y, h + Math.PI, 0), 'turned around, the way is free').toBe(false); const ex = x + Math.cos(h) * 100, ey = y + Math.sin(h) * 100; expect(have.has(`${Math.floor(ex / 1000)}_${Math.floor(ey / 1000)}`)).toBe(true); }
    // Backwards counts too.
    const gone = (k: string) => !k.startsWith('1_'); expect(leavesMap(gone, 900, 500, 0, 5)).toBe(true); expect(leavesMap(gone, 900, 500, 0, -5)).toBe(false); expect(leavesMap(gone, 2100, 500, 0, -5)).toBe(true);
  });
});
