import { describe, expect, test } from 'vitest';
import { Burn, FIRE, fumes, HEAVY, LIGHT, LIT, MEDIUM } from '../src/core/burn';
import { stepBack } from '../src/core/aside';
import { Drive } from '../src/game/drive';
import { keep, restore } from '../src/game/tripKeep';
import { tapers } from '../src/core/tapers';
import { World } from '../src/core/world';
import { loadGraph, loadTile } from './util';

describe('the stages of a crash', () => {
  test('grow with the damage, fire only after a hard hit, and the engine weakens and stops', () => {
    const b = new Burn(); expect([0, LIGHT, MEDIUM, HEAVY].map(d => b.stage(d))).toEqual([0, 1, 2, 2]); expect([b.power(0), b.power(LIGHT), b.power(MEDIUM)]).toEqual([1, 1, .55]);
    b.hit(HEAVY, 2); expect(b.t).toBe(-1); b.hit(MEDIUM, 20); expect(b.t).toBe(-1); b.hit(HEAVY, 10); expect(b.stage(HEAVY)).toBe(3); expect(b.power(HEAVY)).toBe(0);
    for (let i = 0; i < FIRE * 30 + 2; i++) b.step(1 / 30, HEAVY); expect(b.stage(HEAVY)).toBe(4); expect(b.power(HEAVY)).toBe(0);
    b.step(1 / 30, 0); expect(b.stage(0)).toBe(0); expect(b.power(0)).toBe(1);
  });
  test('no fire in the yard or on the track', () => { const b = new Burn(); b.off = true; b.hit(1, 30); expect(b.stage(1)).toBe(2); });
  test('steam, then smoke, then flames that burn out; rain damps them', () => {
    expect(fumes(2, 0).steam).toBe(1); expect(fumes(3, 1).flame).toBe(0); expect(fumes(3, 1).smoke).toBeGreaterThan(0); expect(fumes(3, LIT + 6).flame).toBe(1); expect(fumes(3, LIT + 6, 1).flame).toBeLessThan(.6);
    expect(fumes(4, FIRE).flame).toBe(0); expect(fumes(4, FIRE).burnt).toBe(1); expect(fumes(4, FIRE + 90).smoke).toBe(0);
  });
  test('people step back, and a reload keeps the fire', async () => {
    const p = [{ x: 3, y: 0, phase: 0 }, { x: 30, y: 0, phase: 0 }] as never as Parameters<typeof stepBack>[0]; for (let i = 0; i < 300; i++) stepBack(p, { x: 0, y: 0 }, 1 / 30); expect(p[0].x).toBeCloseTo(9, 1); expect(p[1].x).toBe(30);
    const g = await loadGraph(), w = new World(); w.side.graph = g; w.add(await loadTile('0_0', tapers(g)));
    const make = () => new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density: 'empty' }), a = make(); a.car.damage = .8; a.burn.t = 12;
    const b = make(); restore(b, JSON.parse(JSON.stringify(keep(a)))); expect(b.burn.t).toBe(12); expect(b.burn.stage(b.car.damage)).toBe(3);
  }, 90000);
  test('a thin sign post goes over, a metro column does not, and a motorbike is pushed', async () => {
    const g = await loadGraph(), w = new World(); w.side.graph = g; w.add(await loadTile('0_0', tapers(g)));
    const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density: 'empty' }), W = d.wrecks;
    w.standing.set('limits', [[500, 500, .05, 0, 3, 2]]); w.standing.set('rail', [[520, 500, .98, 0, 8, 5]]); expect(W.knock(520, 500, 2, 20)).toBe(false); expect(W.knock(500, 500, 2, 2)).toBe(false); expect(W.knock(500, 500, 2, 12)).toBe(true); expect(w.standing.down.length).toBe(1);
    { const n = w.solids.near(500, 500); let found = false; for (let i = 0; i < n.n; i++) if (Math.hypot(n.d[i * 10] - 500, n.d[i * 10 + 1] - 500) < .2) found = true; expect(found).toBe(false); }
    const bike = { kind: 'motorcycle', rear: null, tow: null, x: 0, y: 0, h: 0, z: 0, v: 5, len: 2.1, wid: .8, id: 1, claims: [] }; expect(W.loose(bike as never)).toBeTruthy();
  }, 90000);
});
