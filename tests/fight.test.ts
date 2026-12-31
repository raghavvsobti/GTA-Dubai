import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { Brawl, COUNTER, SLIP, type BrawlEvent } from '../src/game/gang/brawl';
import { BLOWS, BREATH, Fists, type Move } from '../src/game/gang/fists';
import { FOURS, KNEEL, PROP, REACT, reaction, rising, type Hurt } from '../src/game/gang/react';
import { nature } from '../src/game/gang/folk';
import { ELB_L, ELB_R, FOOT_L, FOOT_R, HAND_L, HAND_R, HEAD, KNEE_L, KNEE_R, SH_L, SH_R, STAND } from '../src/core/ragdoll';
import { Punches } from '../src/render/gang/punch';
import { knuckles } from '../src/render/gang/blows';
import type { Ped } from '../src/core/walkers';
import { man } from './motionKit';
const DT = 1 / 60, ped = (x: number, y = 0, more: Partial<Ped> = {}) => ({ x, y, z: 0, h: Math.PI, v: 0, phase: 0, body: 0, clip: 'stand', base: 0, still: 0, ...more }) as unknown as Ped;
const street = (peds: Ped[], more: object = {}) => { let k = 1; return { peds, cops: [], ground: { solid: () => false, floor: () => 0 }, boxes: [], peace: () => false, cars: () => [], rnd: () => (k = (k * 16807) % 2147483647) / 2147483647, ...more } as unknown as ConstructorParameters<typeof Brawl>[0]; };
const me = () => ({ x: 0, y: 0, z: 0, h: 0, v: 0 });
const fighter = () => { for (let k = 1; k < 400; k++) if (nature(k).answer === 'fight') return k / 2 ** 31 + 1e-12; return .5; };

describe('fist fights', () => {
  test('reactions keep arms and legs at their length', () => { const d = (p: typeof STAND, a: number, b: number) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1], p[a][2] - p[b][2]); for (const [n, p] of [...Object.entries(REACT), ['fours', FOURS], ['kneel', KNEEL], ['prop', PROP]] as [string, typeof STAND][]) for (const [a, b] of [[SH_L, ELB_L], [ELB_L, HAND_L], [SH_R, ELB_R], [ELB_R, HAND_R], [KNEE_L, FOOT_L], [KNEE_R, FOOT_R]]) expect(Math.abs(d(p, a, b) / d(STAND, a, b) - 1), `${n} ${a}-${b}`).toBeLessThan(.2); });
  test('the place of a blow decides where the body goes', () => { const at = (h: Hurt) => reaction(h, 1, []); expect(at('back')[HEAD][0]).toBeLessThan(STAND[HEAD][0] - .1); expect(at('left')[HEAD][1]).toBeGreaterThan(.15); expect(at('right')[HEAD][1]).toBeLessThan(-.15); expect(at('fold')[HEAD][2]).toBeLessThan(1.4); expect(at('fold')[HEAD][0]).toBeGreaterThan(.2); const soft = reaction('back', .3, []); expect(Math.abs(soft[HEAD][0] - STAND[HEAD][0])).toBeLessThan(Math.abs(at('back')[HEAD][0] - STAND[HEAD][0])); });
  test('two ways to get up', () => { expect(rising(true, .1)).not.toBe(rising(false, .1)); expect(rising(true, 1)).toBe(STAND); });
  test('knuckles, palms, knee and foot meet the body closer than 3 cm at the moment of the blow', () => {
    const v = new THREE.Vector3(), w = new THREE.Vector3(), place = (x: number, y: number, z: number, o: THREE.Vector3) => { o.set(x, z, -y); }; const bad: string[] = [];
    for (const body of ['a', 'b', 'hero'] as const) for (const m of Object.keys(BLOWS) as Move[]) for (const from of [.75, .95, 1.1]) {
      const F = man(body === 'hero' ? 'a' : body, body === 'hero'), P = new Punches(), q = ped(from), b = new Brawl(street([q])), p = me(); b.fists.choose = () => m; b.punch(p); let near = 9;
      for (let i = 0; i < 50 && b.fists.move; i++) { b.step(DT, p, p, 0); F.p.place(p.x, p.y, 0, p.h); F.F.update(F.p, DT); P.pose(F.F, b, p, DT, place); F.f.root.updateWorldMatrix(true, true); const f = b.fists, B = F.F.bones; if (f.t < BLOWS[m].at - .02 || f.t > BLOWS[m].at + .06 || !b.mark.on) continue; place(b.mark.x, b.mark.y, b.mark.z, w); if (m === 'kick' || m === 'knee') B[m === 'kick' ? 'footR' : 'shinR'].getWorldPosition(v).add(m === 'kick' ? new THREE.Vector3(.05, .06, 0) : new THREE.Vector3(.06, 0, 0)); else if (m === 'shove' || m === 'throw') { P.palm(F.F, 'L', v); v.z -= -.13; } else knuckles(B, BLOWS[m].side, F.F.f.p.tall ?? 1, v); near = Math.min(near, v.distanceTo(w)); }
      if (near > .03) bad.push(`${body} ${m} ${from}: ${near.toFixed(3)}`);
    } expect(bad).toEqual([]);
  });
  test('breath goes with blows and comes back', () => { const f = new Fists(); for (let i = 0; i < 60 * 9; i++) { f.press(0); f.step(DT); } expect(f.breath).toBeLessThan(BREATH.low); for (let i = 0; i < 60 * 8; i++) f.step(DT); expect(f.breath).toBe(1); });
  test('a blow into nothing says so and carries on', () => { const b = new Brawl(street([])), p = me(), l: BrawlEvent[] = []; b.punch(p); for (let i = 0; i < 40; i++) { b.step(DT, p, p, 0); l.push(...b.events.splice(0)); } expect(l.some(e => e.t === 'miss')).toBe(true); });
  test('a guard at the last moment is a step aside and leaves him open', () => {
    const q = ped(1), b = new Brawl(street([q], { rnd: fighter })), p = me(), l: BrawlEvent[] = []; b.pulled(q, Math.PI); let up = 0; for (let i = 0; i < 60 * 14 && !l.some(e => e.t === 'slip'); i++) { const c = b.of(q); if (c && c.swing > .15 && c.swing < .3) { b.guard(true); up = 1; } else if (!c || c.swing < 0) b.guard(false); const h = b.health.v; b.step(DT, p, p, 0); l.push(...b.events.splice(0)); if (l.some(e => e.t === 'slip')) { expect(b.health.v).toBe(h); expect(b.of(q)!.open).toBeGreaterThan(COUNTER - .1); } } expect(up).toBe(1); expect(SLIP).toBeGreaterThan(.2); expect(l.some(e => e.t === 'slip')).toBe(true);
  });
  test('with several, one strikes at a time, they keep apart, and every state ends', () => {
    const l = [ped(1), ped(0, 1.2), ped(-1.1), ped(0, -1.2)], b = new Brawl(street(l, { rnd: fighter })), p = me(); for (const q of l) b.pulled(q, Math.atan2(q.y, q.x)); let most = 0, both = 0, near = 9; for (let i = 0; i < 60 * 14; i++) { b.health.v = 100; b.step(DT, p, p, 0); b.events.length = 0; const s = b.cases.filter(c => c.state === 'fight'); const n = s.filter(c => c.swing >= 0).length; most = Math.max(most, n); if (n > 1) both++; if (i > 360) for (let j = 0; j < s.length; j++) for (let k = 0; k < j; k++) near = Math.min(near, Math.hypot(s[j].q.x - s[k].q.x, s[j].q.y - s[k].q.y)); }
    expect(most).toBe(1); expect(both).toBe(0); expect(near).toBeGreaterThan(.45);
  });
  test('out of the guard it is a shove, and against a car a throw that dents it', () => {
    const run = (boxes: object[]) => { const q = ped(.9), b = new Brawl(street([q], { boxes })), p = me(), l: BrawlEvent[] = []; b.guard(true); for (let i = 0; i < 10; i++) b.step(DT, p, p, 0); b.punch(p); const m = b.fists.move; for (let i = 0; i < 50; i++) { b.step(DT, p, p, 0); l.push(...b.events.splice(0)); } return { m, l }; };
    expect(run([]).m).toBe('shove'); const t = run([{ x: 2.6, y: 0, z: 0, h: Math.PI / 2, len: 4.6, wid: 1.8, v: 0 }]); expect(t.m).toBe('throw'); expect(t.l.some(e => e.t === 'crash' && e.car)).toBe(true);
  });
});
test('the view goes from the eye on foot to the car without a jump', async () => {
  const { Glide, GLIDE } = await import('../src/render/glide'); const c = new THREE.PerspectiveCamera(52), g = new Glide(); c.position.set(0, 1.5, 0); g.begin(c); const was = c.position.clone(); let most = 0, n = 0; while (g.on && n++ < 200) { c.position.set(6, 3, 4); c.fov = 60; g.step(c, DT); most = Math.max(most, c.position.distanceTo(was)); was.copy(c.position); } expect(n * DT).toBeLessThan(GLIDE + .1); expect(most).toBeLessThan(.3); expect(c.position.x).toBeCloseTo(6, 1); expect(c.fov).toBe(60);
});
test('six fighters cost less than 0.3 ms a step', () => {
  const l = Array.from({ length: 6 }, (_, i) => ped(Math.cos(i) * 1.3, Math.sin(i) * 1.3)), b = new Brawl(street(l, { rnd: fighter })), p = me(); for (const q of l) b.pulled(q, Math.atan2(q.y, q.x)); for (let i = 0; i < 300; i++) { b.health.v = 100; b.step(DT, p, p, 0); b.events.length = 0; }
  const t: number[] = []; for (let i = 0; i < 400; i++) { b.health.v = 100; const a = performance.now(); b.step(DT, p, p, 0); t.push(performance.now() - a); b.events.length = 0; } t.sort((x, y) => x - y); expect(t[200]).toBeLessThan(.3);
});
