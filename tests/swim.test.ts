import { beforeAll, describe, expect, test } from 'vitest';
import { Person } from '../src/core/person';
import { waterAt } from '../src/core/shore';
import { outOver, Swim, SWIM } from '../src/core/swim';
import { flood, shoreNear } from '../src/core/water';
import type { World } from '../src/core/world';
import { loadWorld } from './util';

const DT = 1 / 30, run = (s: Swim, t: number, on: boolean, fast = false, off = 0) => { for (let i = 0; i < t / DT; i++) s.step(DT, on, fast, off); };
test('strength goes down faster far out and in a sprint, comes back on the ground, and each word is said once', () => {
  const a = new Swim(), b = new Swim(), c = new Swim(); run(a, 25, true); run(b, 25, true, true); run(c, 25, true, false, 180); expect(b.power).toBeLessThan(a.power); expect(c.power).toBeLessThan(a.power); run(a, 200, true); expect(a.news).toEqual(['in', 'tired', 'last', 'gone']); expect(a.power).toBe(0); a.news.length = 0; run(a, 20, false); expect(a.power).toBe(1); run(a, 1, true); expect(a.news).toEqual(['in']); run(c, 30, true, false, 180); expect(c.news.filter(n => n === 'far').length).toBe(1);
});
describe('a person at the shore', () => {
  let w: World; beforeAll(async () => { w = await loadWorld(['-10_-9', '-9_-9', '1_1', '0_1', '1_0']); flood(w); }, 90000);
  const shore = (k: string, soft: boolean) => { const t = w.tiles.get(k)!; for (let x = 60; x < 940; x += 6) for (let y = 60; y < 940; y += 6) { const X = t.ox + x, Y = t.oy + y; if (!waterAt(w.tiles, X, Y)) continue; const s = shoreNear(w, X, Y); if (s.d > 20 || s.d < 14 || s.soft !== soft) continue; for (let a = 0; a < 6.28; a += .2) { const c = Math.cos(a), q = Math.sin(a), p = new Person(w); if ([22, 24, 26, 28].every(r => !waterAt(w.tiles, X - c * r, Y - q * r) && !w.surface(X - c * r, Y - q * r, 2).edge && p.free(X - c * r, Y - q * r, w.terrain(X - c * r, Y - q * r))) && [5, 10, 20, 30, 45].every(r => waterAt(w.tiles, X + c * r, Y + q * r))) return { x: X - c * 28, y: Y - q * 28, h: a, X, Y }; } } throw new Error('no shore'); };
  test('from the sand you wade, then swim, and walk out again', () => {
    const s = shore('-10_-9', true), p = new Person(w); p.swims = true; p.place(s.x, s.y, w.terrain(s.x, s.y), s.h); const go = { x: Math.cos(s.h), y: Math.sin(s.h), run: false }; let waded = false, last = p.z, jump = 0; for (let i = 0; i < 30 * 90 && !p.swimming; i++) { p.step(DT, go); if (p.deep > .3) waded = true; jump = Math.max(jump, Math.abs(p.z - last)); last = p.z; } expect(p.swimming).toBe(true); expect(waded).toBe(true); expect(jump).toBeLessThan(.1); expect(p.level - p.z).toBeCloseTo(SWIM.feet, 1); for (let i = 0; i < 90; i++) p.step(DT, go); expect(p.v).toBeLessThan(1); expect(p.v).toBeGreaterThan(.6);
    for (let i = 0; i < 30 * 120 && (p.deep > 0 || p.foot.water); i++) p.step(DT, { x: -go.x, y: -go.y, run: true }); expect(p.foot.water).toBe(false); expect(p.deep).toBe(0);
  });
  test('without swimming the water stays shut', () => { const s = shore('-10_-9', true), p = new Person(w); p.place(s.x, s.y, w.terrain(s.x, s.y), s.h); for (let i = 0; i < 30 * 60; i++) p.step(DT, { x: Math.cos(s.h), y: Math.sin(s.h), run: true }); expect(waterAt(w.tiles, p.x, p.y)).toBe(false); });
  test('nobody walks off a quay by accident; a jump ends in the water, and the wall can be climbed', () => {
    const s = shore('1_1', false), p = new Person(w); p.swims = true; p.place(s.x, s.y, w.terrain(s.x, s.y), s.h); const go = { x: Math.cos(s.h), y: Math.sin(s.h), run: true }, back = { x: -go.x, y: -go.y, run: true }; /* along the wall there may be a beach, and its sand is a way in. Over the edge there is none: no step down at any time, and dry feet for as long as the wall is what is near */ for (let i = 0; i < 30 * 20; i++) { const z = p.z; p.step(DT, go); expect(z - p.z).toBeLessThan(.25); if (p.foot.water && !shoreNear(w, p.x, p.y).soft) throw new Error('over the edge'); if (p.foot.water) break; } expect(p.swimming).toBe(false); expect(p.deep).toBe(0); p.place(s.x, s.y, w.terrain(s.x, s.y), s.h); for (let i = 0; i < 30 * 4; i++) p.step(DT, go);
    for (let i = 0; i < 12; i++) p.step(DT, back); for (let i = 0; i < 40 * 8 && !p.foot.water; i++) { if (i % 25 === 10) p.jump(); p.step(DT, go); } if (!p.foot.water) p.place(s.X, s.Y, 0, s.h); for (let i = 0; i < 60; i++) p.step(DT, go); expect(p.swimming).toBe(true); expect(p.lift).toBe(0);
    let o = null; for (let i = 0; i < 30 * 40 && !(o = outOver(p, s.h + Math.PI, p.level)); i++) p.step(DT, back); expect(o).toBeTruthy(); expect(p.leap.start(o)).toBe(true); for (let i = 0; i < 90; i++) p.step(DT, { x: 0, y: 0, run: false }); expect(p.foot.water).toBe(false); expect(p.z).toBeGreaterThan(p.level + .8);
  });
});
