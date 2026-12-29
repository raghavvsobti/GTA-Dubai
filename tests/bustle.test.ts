/** The street when nobody does anything wrong, room between two bodies, and the two pulses of the headlights. */
import { describe, expect, test } from 'vitest';
import { Bustle, type BustleEvent } from '../src/core/bustle';
import type { Agent } from '../src/core/traffic';
import type { Ped } from '../src/core/walkers';
import { callOut, SAYS } from '../src/game/streetWords';
import { callOf, CALLS } from '../src/game/streetSound';
import { flashes, LONG } from '../src/render/glare';
import { APART, makeRoom, MOST, type Aside } from '../src/render/room';

const seeded = (s: number) => () => (s = s * 16807 % 2147483647) / 2147483647;
const ped = (x: number, y: number, more: Partial<Ped> = {}) => ({ x, y, z: 0, still: 0, ...more }) as Ped, car = (x: number, more: Partial<Agent> = {}) => ({ id: x, x, y: 0, z: 0, h: 0, v: 8, wait: 0, kind: 'saloon', crashed: 0, ...more }) as unknown as Agent;
const run = (peds: Ped[], cars: Agent[], minutes: number, share = 1, afraid = false) => { const B = new Bustle(seeded(5)), out: BustleEvent[] = []; for (let i = 0; i < minutes * 120; i++) B.step(.5, peds, cars, 0, 0, share, afraid, out); return out; };

describe('bustle', () => {
  const many = Array.from({ length: 16 }, (_, i) => ped(4 + i * 1.7, 3 + i % 4, i % 5 ? {} : { still: 9, clip: 'talk' })), cars = [car(20), car(40), car(-30, { v: 0, wait: 6, by: {} as Agent })];
  test('a full street has a few horns and voices a minute, not a wall of them', () => { const l = run(many, cars, 10), taps = l.filter(e => e.t === 'tap').length / 10, talk = l.filter(e => e.t !== 'tap').length / 10; expect(taps).toBeGreaterThan(3); expect(taps).toBeLessThan(9); expect(talk).toBeGreaterThan(6); expect(talk).toBeLessThan(20); const words = l.filter(e => e.t === 'hail' && e.words).length; expect(words).toBeGreaterThan(5); expect(words).toBeLessThan(30); });
  test('an empty street, the night and a street in fear are quiet', () => { expect(run([ped(5, 5)], cars, 5)).toHaveLength(0); expect(run(many, cars, 5, 1, true)).toHaveLength(0); expect(run(many, cars, 10, .2).length).toBeLessThan(run(many, cars, 10).length / 3); });
  test('no child is made to call, and no crew', () => { const l = run([...many.map((q, i) => i % 2 ? { ...q, kid: true } as Ped : { ...q, firm: true } as Ped)], [], 5); expect(l).toHaveLength(0); });
  test('friendly words in three languages, and voices for them', () => { expect(SAYS.filter(s => s.on.includes('hail')).length).toBeGreaterThan(3); for (const l of ['en', 'ar', 'hi'] as const) for (let n = 0; n < 40; n++) expect(callOut('hail', n, l)!.text).toBeTruthy(); for (const w of ['hail', 'laugh'] as const) { expect(callOf(w, 3, true)).toBeTruthy(); expect(CALLS.filter(c => c.for.includes(w)).every(c => c.for.length === 1)).toBe(true); } });
});
describe('room between bodies', () => {
  const scene = (l: object[]) => { const m = new Map<object, Aside>(l.map(p => [p, { ox: 0, oy: 0 }])); return { m, step: () => makeRoom(l as never, p => m.get(p), 0, 0, 1 / 60), gap: (a: { x: number; y: number }, b: { x: number; y: number }) => { const p = m.get(a)!, q = m.get(b)!; return Math.hypot(a.x + p.ox - b.x - q.ox, a.y + p.oy - b.y - q.oy); } }; };
  test('two who stand in one another are drawn apart, and nobody goes far', () => { for (const d of [0, .1, .3, .5]) { const a = ped(1, 1), b = ped(1 + d, 1), s = scene([a, b]); for (let i = 0; i < 30; i++) s.step(); expect(s.gap(a, b)).toBeGreaterThan(APART - .05); for (const o of s.m.values()) expect(Math.hypot(o.ox, o.oy)).toBeLessThanOrEqual(MOST + 1e-6); } });
  test('who has bones of his own stays, the other one makes room; then both come back', () => { const a = ped(0, 0) as Ped & { doll?: unknown }, b = ped(.3, 0); a.doll = new Float32Array(39); const s = scene([a, b]); for (let i = 0; i < 30; i++) s.step(); expect(s.m.get(a)!.ox).toBe(0); expect(s.gap(a, b)).toBeGreaterThan(APART - .05); b.x = 5; for (let i = 0; i < 400; i++) s.step(); expect(Math.abs(s.m.get(b)!.ox)).toBeLessThan(.01); });
});
test('the headlights: two pulses, then nothing', () => { let on = 0, was = false; for (let t = -50; t < 1400; t += 5) { const f = flashes(LONG, t); if (f && !was) on++; was = f; } expect(on).toBe(2); expect(was).toBe(false); expect(flashes(undefined, 10)).toBe(false); });
