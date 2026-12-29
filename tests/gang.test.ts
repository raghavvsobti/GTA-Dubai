import { describe, expect, test } from 'vitest';
import type { Ped } from '../src/core/walkers';
import { ELB_L, ELB_R, HAND_L, HAND_R, KNEE_L, FOOT_L, KNEE_R, FOOT_R, SH_L, SH_R, STAND } from '../src/core/ragdoll';
import { Brawl, LOCK, ROWS, STAY, type BrawlEvent, type Cop, type Street } from '../src/game/gang/brawl';
import { BLOWS, Fists, HOLD } from '../src/game/gang/fists';
import { adult, FAT, HP, nature, pocket, RICH } from '../src/game/gang/folk';
import { FULL, Health, QUIET } from '../src/game/gang/health';
import { levelFor, Sheet } from '../src/game/gang/heat';
import { FLINCH, GUARD, STRIKE, UP, WIND } from '../src/game/gang/poses';
import { gain, hospital, lose, pay } from '../src/game/gang/purse';
import { RANKS, rankOf, toNext } from '../src/game/gang/ranks';
import { GOALS, Goals, goalsOf, type GoalId } from '../src/game/gang/goals';
import { fresh, readGang } from '../src/game/gang/save';
import { Safe } from '../src/game/gang/safe';

const DT = 1 / 30, ped = (x: number, y = 0, more: Partial<Ped> = {}) => ({ x, y, z: 0, h: 0, v: 1.3, phase: 0, still: 0, ...more }) as Ped;
const street = (peds: Ped[], more: Partial<Street> = {}): Street => { let n = 1; return { peds, cops: [], ground: { floor: () => 0, solid: () => false }, boxes: [], peace: () => false, rnd: () => (n = n * 16807 % 2147483647) / 2147483647, ...more }; };
const me = () => ({ x: 0, y: 0, z: 0, h: 0, v: 0 });
/** Runs and keeps all that happened. */
const run = (b: Brawl, m: ReturnType<typeof me> | null, s: number, each?: () => void) => { const out: BrawlEvent[] = []; for (let i = 0; i < s / DT; i++) { each?.(); b.step(DT, m, m ?? { x: 0, y: 0 }, 0); out.push(...b.events.splice(0)); } return out; };
/** Hits until the person lies. */
const beat = (b: Brawl, m: ReturnType<typeof me>, q: Ped, s = 9) => run(b, m, s, () => { if (b.of(q)?.state === 'out') return; m.x = q.x - 1; m.y = q.y; m.h = 0; b.punch(m); });

describe('fists', () => {
  const play = (f: Fists, s: number, press: boolean, v = 0) => { const l: string[] = []; for (let t = 0; t < s; t += DT) { if (press) f.press(v); const m = f.step(DT); if (m) l.push(m); } return l; };
  test('three blows follow each other in rhythm and begin again', () => { expect(play(new Fists(), 2.2, true).slice(0, 5)).toEqual(['jab', 'cross', 'hook', 'jab', 'cross']); });
  test('after a pause the row starts with the first', () => { const f = new Fists(); f.press(0); expect(play(f, .5, false)).toEqual(['jab']); play(f, 1, false); f.press(0); expect(play(f, .5, false)).toEqual(['jab']); });
  test('out of a run it is a kick', () => { const f = new Fists(); f.press(5); expect(play(f, .7, false)).toEqual(['kick']); });
  test('each blow lands once, and a hit holds both for 60 ms', () => { const f = new Fists(); f.press(0); let n = 0, t = 0; while (f.move) { if (f.step(1 / 120)) { n++; f.meet(); } t += 1 / 120; } expect(n).toBe(1); expect(t).toBeCloseTo(BLOWS.jab.t + HOLD, 1); });
});
describe('who somebody is', () => {
  test('3 to 6 hits, AED 20 to 900, one in sixty has 3,000, and the same number is the same person', () => {
    let rich = 0; const answers = new Set<string>(), hp = new Set<number>(); for (let i = 0; i < 6000; i++) { const n = nature(i * 7919); answers.add(n.answer); hp.add(n.hp); if (n.cash === FAT) rich++; else { expect(n.cash).toBeGreaterThanOrEqual(20); expect(n.cash).toBeLessThanOrEqual(900); expect(n.cash % 5).toBe(0); } expect(nature(i * 7919)).toEqual(n); }
    expect([...hp].sort()).toEqual([HP[0], 4, 5, HP[1]]); expect(answers).toEqual(new Set(['run', 'yield', 'fight'])); expect(rich / 6000).toBeGreaterThan(.5 / RICH); expect(rich / 6000).toBeLessThan(1.6 / RICH);
  });
  test('only the number decides what is in a pocket: nothing about the person goes in', () => { expect(pocket.length).toBe(1); expect(nature.length).toBe(1); });
  test('children and those with them are left alone', () => { expect(adult(ped(0))).toBe(true); expect(adult(ped(0, 0, { kid: true }))).toBe(false); expect(adult(ped(0, 0, { kin: true }))).toBe(false); });
});
describe('a fight', () => {
  test('blows bring somebody down, the notes fall and are picked up once', () => {
    const q = ped(1), b = new Brawl(street([q])), m = me(), l = beat(b, m, q); expect(b.of(q)!.state).toBe('out'); expect(l.filter(e => e.t === 'down')).toHaveLength(1); const n = l.filter(e => e.t === 'drop'); expect(n).toHaveLength(1);
    const got = l.concat(run(b, m, 1, () => { const o = b.notes[0]; if (o) { m.x = o.x; m.y = o.y; } })).filter(e => e.t === 'cash'); expect(got).toHaveLength(1); expect(got[0]).toEqual({ t: 'cash', n: (n[0] as { n: number }).n }); expect(b.notes).toHaveLength(0);
  });
  test('it takes the hits the person has, not more', () => { const q = ped(1), b = new Brawl(street([q])), l = beat(b, me(), q), k = l.filter(e => e.t === 'blow' && e.mine).length; expect(k).toBe(b.of(q)!.n.hp); });
  test('a child is never hit, not by a fist and not by a car, and gives nothing', () => { const q = ped(1, 0, { kid: true, kin: true }), b = new Brawl(street([q])), l = run(b, me(), 4, () => b.punch(me())); expect(l.some(e => e.t === 'blow' || e.t === 'drop')).toBe(false); expect(q.down).toBeFalsy(); expect(b.struck(q, 0, 0, 0, 20)).toBe(false); });
  test('in a place of peace nothing lands and people step away', () => { const q = ped(1), b = new Brawl(street([q], { peace: () => true })), m = me(), l = run(b, m, 3, () => b.punch(m)); expect(l.some(e => e.t === 'blow')).toBe(false); expect(l.some(e => e.t === 'peace')).toBe(true); expect(q.x).toBeGreaterThan(2); expect(b.struck(q, 0, 0, 0, 20)).toBe(false); });
  test('who is out stays down, and is gone after a while or when you are far', () => { const q = ped(1), s = street([q]), b = new Brawl(s), m = me(); beat(b, m, q); run(b, m, 20); expect(b.of(q)?.state).toBe('out'); m.x = -40; run(b, m, STAY); expect(s.peds).toHaveLength(0); const r = ped(1), t = street([r]), c = new Brawl(t), n = me(); beat(c, n, r); n.x = 100; run(c, n, .2); expect(t.peds).toHaveLength(0); });
  test('a car counts too: fast is the end, slow is a fall and the person gets up', () => { const q = ped(1), b = new Brawl(street([q])); expect(b.struck(q, 0, 0, 0, 14)).toBe(true); expect(b.of(q)!.state).toBe('out'); expect(b.events.some(e => e.t === 'drop')).toBe(true); const r = ped(1), c = new Brawl(street([r])); c.struck(r, 0, 0, 0, 3); expect(c.of(r)!.state).toBe('fall'); run(c, null, 5); expect(['run', 'fight', 'rise']).toContain(c.of(r)?.state ?? 'run'); });
  test('a driver who is pulled out gets up and runs or fights', () => { const q = ped(0, 1.6), b = new Brawl(street([q])); b.pulled(q, Math.PI / 2); run(b, me(), 1); expect(q.y).toBeGreaterThan(1.6); run(b, me(), 3.5); expect(['run', 'fight', undefined]).toContain(b.of(q)?.state); });
  test('some fight back and a guard takes most of it', () => {
    const lost = (guard: boolean) => { for (let k = 1; k < 200; k++) { if (nature(k).answer !== 'fight') continue; const q = ped(1), b = new Brawl(street([q], { rnd: () => k / 2 ** 31 + 1e-12 })), m = me(); b.pulled(q, Math.PI); if (b.of(q)!.n.answer !== 'fight') continue; b.guard(guard); run(b, m, 9); return FULL - b.health.v; } return -1; };
    const open = lost(false), shut = lost(true); expect(open).toBeGreaterThan(20); expect(shut).toBeLessThan(open * .5);
  });
  test('the guard turns to the nearest one within 3 m', () => { const q = ped(0, 2.5), b = new Brawl(street([q])), m = me(); b.guard(true); run(b, m, .5); expect(m.h).toBeCloseTo(Math.PI / 2, 1); expect(LOCK).toBe(3); });
  test('somebody else has to see it', () => { const one = new Brawl(street([ped(1)])), m = me(), deeds = (l: BrawlEvent[]) => l.filter(e => e.t === 'deed').map(e => (e as { seen: boolean }).seen); expect(deeds(run(one, m, .5, () => one.punch(m)))).toEqual([false, false].slice(0, 1)); const two = new Brawl(street([ped(1), ped(9)])), n = me(); expect(deeds(run(two, n, .3, () => two.punch(n)))).toEqual([true]); });
  test('officers can be hit, go down and stay down', () => { const c: Cop = { x: 1, y: 0, z: 0, h: Math.PI, v: 0, dazed: 0, out: false }, b = new Brawl(street([], { cops: [c] })), m = me(), l = run(b, m, 6, () => { m.x = c.x - 1; m.y = c.y; m.h = 0; if (!c.out) b.punch(m); }); expect(c.out).toBe(true); expect(l.some(e => e.t === 'deed' && e.what === 'officer')).toBe(true); expect(l.some(e => e.t === 'drop')).toBe(false); });
  test('there are only so many rows of bones, and all of them come back', () => { const l = Array.from({ length: 20 }, (_, i) => ped(i * 3)), s = street(l), b = new Brawl(s); for (const q of [...l]) { b.struck(q, q.x - 1, 0, 0, 14); run(b, me(), .4); } const rows = b.cases.filter(c => c.row >= 0).map(c => c.row); expect(new Set(rows).size).toBe(rows.length); expect(rows.length).toBeLessThanOrEqual(ROWS); for (let i = 0; i < 40; i++) run(b, null, 2); expect(b.cases.every(c => c.row < 0 || c.state === 'out')).toBe(true); });
  test('arms and legs keep their length in every figure', () => { const d = (p: typeof STAND, a: number, b: number) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2]); for (const p of [GUARD, STRIKE, WIND, FLINCH, UP]) for (const [a, b] of [[SH_L, ELB_L], [ELB_L, HAND_L], [SH_R, ELB_R], [ELB_R, HAND_R], [KNEE_L, FOOT_L], [KNEE_R, FOOT_R]]) expect(Math.abs(d(p, a, b) / d(STAND, a, b) - 1), `${a}-${b}`).toBeLessThan(.16); });
});
describe('health', () => { test('heals after six quiet seconds, and nothing goes below zero', () => { const h = new Health(); expect(h.hit(40)).toBe(false); for (let t = 0; t < QUIET - .1; t += DT) h.step(DT); expect(h.v).toBe(60); for (let t = 0; t < 3; t += DT) h.step(DT); expect(h.v).toBe(FULL); expect(h.hit(400)).toBe(true); expect(h.v).toBe(0); expect(h.hit(5)).toBe(false); }); });
describe('money', () => {
  test('never below zero, a hospital keeps a tenth', () => { const p = { cash: 0, earned: 0 }; gain(p, 240); expect(p).toEqual({ cash: 240, earned: 240 }); expect(hospital(p)).toBe(24); expect(lose(p, 9999)).toBe(216); expect(p).toEqual({ cash: 0, earned: 240 }); expect(pay(p, 1)).toBe(false); expect(p.cash).toBe(0); });
  test('eight ranks by what came in', () => { expect(RANKS).toHaveLength(8); expect(rankOf(0)).toBe(0); expect(rankOf(1500)).toBe(1); expect(rankOf(1e9)).toBe(7); expect(rankOf(149999)).toBe(4); expect(rankOf(150000)).toBe(5); expect(toNext(1000)).toBe(500); expect(toNext(1e9)).toBe(0); for (const r of RANKS) for (const l of ['en', 'ar', 'hi'] as const) expect(r.name[l]).not.toMatch(/[—–]|^$/); });
});
describe('police', () => { test('a blow 1, somebody down 2, a car with a driver 1, an officer 3, more with each', () => { expect((['blow', 'down', 'car', 'officer'] as const).map(d => levelFor(d, 1))).toEqual([1, 2, 1, 3]); expect(levelFor('blow', 50)).toBe(1); expect(levelFor('down', 3)).toBe(3); expect(levelFor('officer', 99)).toBe(5); const s = new Sheet(); s.add('car'); s.add('car'); expect(s.add('car')).toBe(2); s.clear(); expect(s.add('car')).toBe(1); }); });
describe('goals of the day', () => {
  const day = (g: GoalId) => { for (let d = 1; ; d++) if (goalsOf(d).includes(g)) return d; };
  test('three different ones, the same for one day', () => { for (let d = 0; d < 300; d++) { const l = goalsOf(d); expect(new Set(l).size).toBe(3); expect(goalsOf(d)).toEqual(l); } });
  test('a taxi and then away from level 2', () => { const g = new Goals(day('taxi')); expect(g.feed({ t: 'lost', level: 3 }, 0)).not.toContain('taxi'); g.feed({ t: 'took', id: 'taxi_camry', kind: 'taxi' }, 1); expect(g.feed({ t: 'lost', level: 1 }, 2)).not.toContain('taxi'); expect(g.feed({ t: 'lost', level: 2 }, 3)).toContain('taxi'); expect(g.feed({ t: 'lost', level: 2 }, 4)).not.toContain('taxi'); });
  test('a thousand in five minutes, not in six', () => { const slow = new Goals(day('quick')); slow.feed({ t: 'cash', n: 600 }, 0); expect(slow.feed({ t: 'cash', n: 600 }, 360)).toEqual([]); expect(slow.feed({ t: 'cash', n: 500 }, 400)).toEqual(['quick']); });
  test('no goal names a person', () => { for (const g of Object.values(GOALS)) expect(g.text.en).not.toMatch(/hit|punch|person|people|man|woman|worker|driver|officer/i); });
});
describe('saved game', () => {
  test('starts without the word of the player, and bad data does no harm', () => { expect(fresh().adult).toBe(false); for (const x of [null, 3, 'a', [], { cash: -5, earned: 'x', adult: 1, at: { x: NaN }, done: ['nope', 'taxi', 'taxi', '__proto__'] }]) { const s = readGang(x); expect(s.cash).toBe(0); expect(s.adult).toBe(false); expect(s.at).toBeNull(); } expect(readGang({ done: ['nope', 'taxi', 'taxi'] }).done).toEqual(['taxi']); });
  test('comes back as it was', () => { const s = { ...fresh(), adult: true, car: 'patrol', cash: 320, earned: 900, at: { x: -10.5, y: 3, h: 1 }, day: 20000, done: ['bed' as const] }; expect(readGang(JSON.parse(JSON.stringify(s)))).toEqual(s); });
});
test('schools, hospitals and mosques are places of peace', () => { const s = new Safe([{ x: 0, y: 0, kind: 'mosque' }, { x: 500, y: 0, kind: 'school' }, { x: 900, y: 0, kind: 'hospital' }, { x: 2000, y: 0, kind: 'hotel' }]); expect([0, 500, 900, 2000, 250].map(x => s.at(x, 10))).toEqual([true, true, true, false, false]); });
