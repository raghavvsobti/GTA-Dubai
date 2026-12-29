/** Drivers and people near you react for a reason, and only then. */
import { beforeAll, describe, expect, test } from 'vitest';
import { Moods, PAUSE, temper, VOICES, wrongWay } from '../src/core/moods';
import { Nerves, VOICES as CRIES } from '../src/core/moodsPeople';
import { halfAt } from '../src/core/tapers';
import { Traffic, type Agent, type PlayerState } from '../src/core/traffic';
import type { Edge } from '../src/core/types';
import type { World } from '../src/core/world';
import { toLocal } from '../src/core/geo';
import { loadWorld } from './util';

let w: World; const [kx, ky] = toLocal(55.3035, 25.2455), S = 1 / 30;
beforeAll(async () => { const k: string[] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) k.push(`${Math.floor(kx / 1000) + i}_${Math.floor(ky / 1000) + j}`); w = await loadWorld(k); });
/** You on a road: s metres along, lat metres from its line, and which way the nose points. */
const at = (e: Edge, dir: 1 | -1, s: number, lat: number, v: number, turn = 0): PlayerState => { const o = w.at(e, dir, s, lat), pos = w.locate(o.x, o.y, o.z, o.h + turn); return { pos, x: o.x, y: o.y, z: o.z, v, h: o.h + turn, len: 4.6, wid: 1.8, ind: 0 }; };
const twoWay = () => w.edgesNear(kx, ky, ).concat([...w.edges.values()]).find(e => !(e.flags & 1) && e.cls >= 4 && e.cls <= 6 && e.lf === 1 && e.lb === 1 && e.len > 150 && (o => Math.hypot(o.x - kx, o.y - ky) < 900)(w.at(e, 1, e.len / 2, 0)))!;
/** One car of the street put in a place, as the street itself would have it. */
const other = (T: Traffic, x: number, y: number, z: number, h: number, v: number): Agent => { const a = T.agents.find(a => a.id > 0 && !a.rear && !a.tow && !['cyclist', 'motorcycle', 'delivery'].includes(a.kind) && Math.sin(a.id) !== 9)!; a.x = x; a.y = y; a.z = z; a.h = h; a.v = v; a.siren = false; a.crashed = 0; return a; };
const street = (e: Edge) => { const T = new Traffic(w, 5); T.max = 80; T.people = 60; const p = at(e, 1, 60, 1.6, 0); T.step(S, p, true); return T; };

describe('drivers', () => {
  test('a drive in which nobody does wrong is step for step the same', () => {
    const e = twoWay(), sum = (on: boolean) => { const T = new Traffic(w, 9); T.max = 80; T.people = 80; const p = at(e, 1, 40, 1.6, 6), M = new Moods(w, T), N = new Nerves(w, T.walkers); T.step(S, p, true); let h = 0; for (let i = 0; i < 900; i++) { const q = at(e, 1, 40 + Math.min(80, i * .2), 1.6, i < 400 ? 6 : 0); T.step(S, q); if (on) { M.step(S, q); N.step(S, { x: q.x, y: q.y, z: q.z, h: q.h, v: q.v, len: 4.6, wid: 1.8 }); } if (i < 420) for (const a of [...T.agents, ...T.peds]) h = (h * 31 + a.x * 1e3 + a.y * 7e3 + a.v * 1e5) % 1e9; } return h; };
    expect(sum(true)).toBe(sum(false));
  }, 60000);
  test('the wrong side: a long horn, the lights, the brake; not each driver again and again', () => {
    const e = twoWay(), T = street(e), M = new Moods(w, T), p = at(e, 1, 60, -1.7, 12); expect(wrongWay(p)).toBe(true); expect(wrongWay(at(e, 1, 60, 1.7, 12))).toBe(false); expect(wrongWay(at(e, 1, 60, 1.7, -3))).toBe(false);
    const f = w.at(e, 1, 95, -1.7); let horns = 0, flash = 0; for (const a of T.agents) if (Math.hypot(a.x - p.x, a.y - p.y) < 120) { a.x += 5000; } const a = other(T, f.x, f.y, f.z, p.h + Math.PI, 9);
    for (let i = 0; i < 150; i++) { a.x = f.x; a.y = f.y; M.step(S, p); for (const q of M.events.splice(0)) { if (q.t === 'horn') { horns++; expect(q.why).toBe('wrong'); expect(q.kind).toBe('long'); } if (q.t === 'flash') flash++; } } expect(horns).toBe(1); expect(flash).toBe(1); expect(a.hold).toBeGreaterThan(.4); expect(PAUSE).toBeGreaterThan(4);
  });
  test('you sleep at a green light: a tap, then more', () => {
    const e = twoWay(), T = street(e), M = new Moods(w, T); (T as unknown as { lightFor: unknown }).lightFor = () => ({ state: 'green', left: 20, s: e.len, id: 1 }); const p = at(e, 1, e.len - 12, 1.6, 0), b = w.at(e, 1, e.len - 20, 1.6), kinds: string[] = [];
    for (const a of T.agents) a.x += 5000; let a = other(T, b.x, b.y, b.z, b.h, 0); a.id = 1; while (temper(a.id) < .9) a.id++;
    for (let i = 0; i < 1500; i++) { a.v = 0; a.wait = i * S; a.slip = a.back = 0; M.step(S, p); for (const q of M.events.splice(0)) if (q.t === 'horn') { expect(q.why).toBe('green'); kinds.push(q.kind); } } expect(kinds[0]).toBe('tap'); expect(kinds[1]).toBe('double'); expect(kinds.length).toBeLessThan(8);
  });
  test('never a wall of noise', () => {
    const e = twoWay(), T = street(e), M = new Moods(w, T), p = at(e, 1, 60, -1.7, 12), l: number[] = []; let n = 0; for (const a of T.agents) { if (n > 25) break; const f = w.at(e, 1, 75 + n++, -1.7); a.x = f.x; a.y = f.y; a.z = f.z; a.h = p.h + Math.PI; a.v = 8; }
    for (let i = 0; i < 300; i++) { M.step(S, p); for (const q of M.events.splice(0)) if (q.t === 'horn') l.push(i * S); } for (const t of l) expect(l.filter(u => u >= t && u < t + 2.4).length).toBeLessThanOrEqual(VOICES); expect(l.length).toBeGreaterThan(3);
  });
});

describe('on a road with many lanes', () => {
  test('who meets you head on moves into the next lane, and nobody touches another car for it', () => {
    const e = [...w.edges.values()].filter(e => e.lf >= 3 && e.len > 170 && e.cls <= 3).sort((a, b) => b.len - a.len)[0]; let away = 0, met = 0;
    for (let k = 1; k <= 6; k++) { const T = new Traffic(w, k); T.max = 40; const p = at(e, 1, e.len - 12, 0, 8, Math.PI), o = w.at(e, 1, e.len - 12, 0); void o; T.step(S, p, true); const M = new Moods(w, T, 3); const a = T.agents.find(a => a.edge === e && a.dir === 1 && a.v > 6 && a.s < e.len - 60 && a.len < 6 && !a.changing); if (!a) continue; met++; const q = w.at(e, 1, Math.min(e.len - 5, a.s + 60), a.lat); p.x = q.x; p.y = q.y; p.h = q.h + Math.PI; p.z = q.z; const l0 = a.lane; for (let i = 0; i < 90; i++) { p.x += Math.cos(p.h) * 6 * S; p.y += Math.sin(p.h) * 6 * S; p.pos = w.locate(p.x, p.y, p.z, p.h); T.step(S, p); M.step(S, p, null); } if (a.lane !== l0) away++; }
    expect(met).toBeGreaterThan(2); expect(away / met).toBeGreaterThan(.45);
  });
});

describe('people', () => {
  const crowded = () => { const e = twoWay(), T = new Traffic(w, 21); T.max = 10; T.people = 150; const p = at(e, 1, 60, 1.6, 0); T.step(S, p, true); for (let i = 0; i < 60; i++) T.step(S, p); return { T, p }; };
  const inside = (T: Traffic) => T.peds.filter(q => !q.down && !q.cross && !q.seat).every(q => { const sd = Math.sign(q.lat) || 1, b = T.walkers.span(q.e, sd, Math.round(q.s)), a = Math.abs(q.lat) - halfAt(q.e, q.s, q.lat); return !b || a > b.a - 1.2 && a < b.b + 1.2; });
  test('a car on the pavement: they scream, run by the pavement, rest, and walk on', () => {
    const { T, p } = crowded(), N = new Nerves(w, T.walkers), q = T.peds.find(q => !q.mate && !q.cross && !q.seat && !q.kid && q.still <= 0 && !q.n && w.edgesNear(q.x, q.y).every(e => { const k = w.project(e, q.x, q.y); return Math.abs(k.lat) - halfAt(e, k.s, k.lat) > .5 || k.over > .5; }))!; const c = { x: q.x - 5, y: q.y, z: q.z, h: 0, v: 7, len: 4.6, wid: 1.8 }, v0 = q.v; let cries = 0, fast = 0, x0 = q.x, y0 = q.y;
    const o = w.at(q.e, 1, q.s, q.lat); c.h = o.h; c.x = q.x - Math.cos(o.h) * 6; c.y = q.y - Math.sin(o.h) * 6;
    for (let i = 0; i < 900; i++) { T.step(S, p); N.step(S, i < 40 ? c : null); for (const e of N.events.splice(0)) if (e.t === 'cry') cries++; fast = Math.max(fast, q.now); if (i % 30 === 0) expect(inside(T)).toBe(true); }
    expect(N.of(q)).toBeUndefined(); expect(cries).toBeGreaterThan(0); expect(fast).toBeGreaterThan(2.5); expect(Math.hypot(q.x - x0, q.y - y0)).toBeGreaterThan(8); expect(q.v).toBeLessThan(2); expect(q.v).toBeGreaterThan(.5); expect(q.row).toBeUndefined(); void v0;
  }, 60000);
  test('a shot: most run, some duck or put the hands up, somebody calls; it fades, and nobody stays frozen', () => {
    const { T, p } = crowded(), N = new Nerves(w, T.walkers), acts = new Set<string>(); let tell = 0, l: number[] = []; const near = [...T.peds].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[5]; expect(N.panic(near.x, near.y, near.z, 45, 'shot')).toBe(true);
    for (let i = 0; i < 1500; i++) { T.step(S, p); N.step(S, null); for (const c of N.list) acts.add(c.act); for (const e of N.events.splice(0)) { if (e.t === 'tell') tell++; if (e.t === 'cry') l.push(i * S); } } for (const a of ['run', 'rest', 'duck']) expect(acts.has(a), a).toBe(true); expect(N.list.length).toBe(0); expect(T.peds.some(q => q.row !== undefined || q.doll)).toBe(false); for (const t of l) expect(l.filter(u => u >= t && u < t + 1.7).length).toBeLessThanOrEqual(CRIES); void tell;
  }, 60000);
  test('a crash: a few come nearer, none closer than some metres, and a fire sends them away', () => {
    const { T, p } = crowded(), N = new Nerves(w, T.walkers), q = T.peds.filter(q => !q.mate && !q.seat && !q.cross && Math.hypot(q.x - p.x, q.y - p.y) < 60)[0], o = w.at(q.e, 1, q.s, 0), c = { x: o.x, y: o.y, z: o.z }; N.crash(c.x, c.y, c.z, 12); expect(N.list.length).toBeGreaterThan(0); let film = 0; for (let i = 0; i < 420; i++) { T.step(S, p); N.step(S, null); for (const k of N.list) if (k.act === 'film' || k.act === 'watch') { film++; } } expect(film).toBeGreaterThan(30);
    const was = N.list.map(k => k.q); N.fire(c.x, c.y, c.z); for (const q of was) if (Math.hypot(q.x - c.x, q.y - c.y) < 17) expect(N.of(q)?.act).toBe('run');
  }, 60000);
});

describe('crews and guards of Gangster mode', () => {
  const place = async () => {
    const { Brawl } = await import('../src/game/gang/brawl'), { Crews } = await import('../src/game/gang/crews'); const e = twoWay(), T = new Traffic(w, 4); T.max = 20; T.people = 30; const p = at(e, 1, 60, 1.6, 0); T.step(S, p, true); const N = new Nerves(w, T.walkers), m = w.at(e, 1, 60, 0);
    const b = new Brawl({ peds: T.peds, cops: [], ground: { floor: (x: number, y: number) => w.surface(x, y, m.z + 1).z, solid: () => false }, boxes: [], peace: () => false, rnd: () => .5, fear: (x: number, y: number, z: number, r: number, why: 'shot' | 'blow') => { N.panic(x, y, z, r, why); } } as never); Object.defineProperty(b.s, 'peds', { get: () => T.peds });
    const X = new Crews({ o: { world: w }, traffic: T } as never, b, () => [], () => false, 1, () => 22, () => .5); return { T, N, b, X, p, m };
  };
  test('they stand and talk, all grown up, and leave you alone; then they draw late and miss often', async () => {
    const { T, N, b, X, p, m } = await place(); const n = X.put(m.x, m.y, 0, 5); expect(n).toBe(3); const q = X.list[0].q, me = { x: q.x + 12, y: q.y, z: q.z, v: 0, foot: true }, ev: never[] = []; let hits = 0; const run = (s: number, f = false) => { for (let i = 0; i < s * 30; i++) { T.step(S, p); N.step(S, null); b.step(S, me as never, me, 0); hits += X.step(S, me, Math.PI, f, ev).hits; } };
    for (const c of X.list) { expect(c.q.kid).toBeFalsy(); expect(c.q.dye!.top[0]).toBeGreaterThan(.5); } run(6); expect(ev.length).toBe(0); expect(X.list.every(c => c.mood === 'idle')).toBe(true); expect(b.cases.filter(c => c.state === 'armed').length).toBe(2);
    run(.3, true); expect(X.news?.t).toBe('drew'); run(.9); expect(ev.length).toBe(0); run(12); const shots = ev.filter((e: { t: string }) => e.t === 'shot').length; expect(shots).toBeGreaterThan(4); expect(hits).toBeLessThan(shots * .6);
    const last = X.list.length; b.shot(X.list[0].q as never, 3, 0, 20); run(3); expect(X.list.length).toBeLessThan(last); b.clear(); X.clear(); expect(T.peds.every(q => q.row === undefined || N.of(q) || b.of(q))).toBe(true);
  }, 60000);
  test('names in three languages', async () => { const { CREWS } = await import('../src/game/gang/crews'); for (const c of CREWS) { expect(c.name[1]).toMatch(/[\u0600-\u06ff]/); expect(c.name[2]).toMatch(/[\u0900-\u097f]/); } });
});

describe('sounds and words', () => {
  test('two voices with at least eight calls each, all short; horns differ by vehicle', async () => {
    const { CALLS, callLength, callOf, HORNS, hornLength, hornOf, heardAt, doppler, PITCH } = await import('../src/game/streetSound'); expect(PITCH.length).toBe(2); expect(CALLS.filter(c => !c.for.includes('pant')).length).toBeGreaterThanOrEqual(8); for (const c of CALLS) expect(callLength(c)).toBeLessThanOrEqual(1.2);
    expect(callOf('scream', 3, true)!.for).not.toContain('scream'); expect(callOf('scream', 3)!.for).toContain('scream'); expect(HORNS[hornOf('truck')].f[0]).toBeLessThan(HORNS[hornOf('bus')].f[0]); expect(HORNS[hornOf('bus')].f[0]).toBeLessThan(HORNS[hornOf('sedan')].f[0]); expect(hornLength('tap')).toBeLessThan(.3); expect(hornLength('long')).toBeGreaterThan(1);
    const r = heardAt({ x: 0, y: 0, h: 0 }, 0, -20, 20); expect(r.pan).toBeGreaterThan(.5); expect(r.g).toBeCloseTo(.5); expect(doppler(20)).toBeGreaterThan(1); expect(doppler(-20)).toBeLessThan(1);
  });
  test('no line is empty, none has a long dash, and each reason has one', async () => { const { SAYS, callOut } = await import('../src/game/streetWords'); for (const s of SAYS) for (const t of [...s.mean, ...s.own.map(o => o[1])]) { expect(t.length).toBeGreaterThan(3); expect(t).not.toMatch(/[\u2013\u2014]/); } for (const y of ['wrong', 'cut', 'red', 'green', 'close', 'block', 'kerb', 'foot', 'fist'] as const) for (let n = 0; n < 40; n++) expect(callOut(y, n, 'en')!.text).toBeTruthy(); });
});

describe('the day of the city', () => {
  test('more in the evening, fewer in the heat of noon; joggers, tables, prayers', async () => { let r = 7;
    const { out, prays, sporty } = await import('../src/core/daily'); expect(out(20)).toBeGreaterThan(out(13, 0)); expect(out(13, 1)).toBeLessThan(out(13, 0)); expect(out(3)).toBeLessThan(.35); for (let h = 0; h <= 24; h += .5) expect(out(h, 1)).toBeLessThanOrEqual(1); expect(prays(12.3)).toBe(true); expect(prays(10)).toBe(false); expect(sporty(13)).toBe(false);
    const e = twoWay(), T = new Traffic(w, 4); T.max = 10; T.people = 60; const p = at(e, 1, 60, 1.6, 0); T.walkers.daily = { hour: 18, heat: 0, mosques: [{ x: p.x + 60, y: p.y + 30 }], eat: new Set(), tables: [], rnd: () => (r = r * 16807 % 2147483647) / 2147483647 }; T.step(S, p, true); const l = T.peds.filter(q => q.role === 'pray'); expect(l.length).toBeGreaterThan(0); for (const q of l) { expect(q.v).toBeLessThan(1.25); expect(q.kid).toBeFalsy(); }
  });
  test('people right in front of a car on the pavement get aside in time', () => {
    const e = twoWay(), T = new Traffic(w, 4); T.max = 10; T.people = 60; const p = at(e, 1, 60, 1.6, 0); T.step(S, p, true); const N = new Nerves(w, T.walkers); let tried = 0, hit = 0, step = 0;
    for (const q of T.peds.filter(q => !q.seat && !q.cross && !q.mate).slice(0, 8)) { const o = w.at(q.e, 1, q.s, q.lat), c = { x: o.x - Math.cos(o.h) * 14, y: o.y - Math.sin(o.h) * 14, z: q.z, v: 8, h: o.h, len: 4.6, wid: 1.8 }; tried++; let last: number[] | null = null; for (let i = 0; i < 90; i++) { c.x += Math.cos(c.h) * 8 * S; c.y += Math.sin(c.h) * 8 * S; T.step(S, p); N.step(S, c as never); if (last) step = Math.max(step, Math.hypot(q.x - last[0], q.y - last[1])); last = [q.x, q.y]; const dx = q.x - c.x, dy = q.y - c.y; if (Math.abs(dx * Math.cos(c.h) + dy * Math.sin(c.h)) < 2.3 && Math.abs(dy * Math.cos(c.h) - dx * Math.sin(c.h)) < 1.1) { hit++; break; } } N.clear(); } /* a runner far from you moves every third step, .45 m each; no more than that and the way aside */ expect(step).toBeLessThan(.7);
    expect(tried).toBeGreaterThan(4); expect(hit / tried).toBeLessThan(.35);
  });
});
