import { describe, expect, test } from 'vitest';
import { contactPoint, energy, impulse, inertia, resting, stepCar, stepThing, thingResting, walls, type Box, type Thing } from '../src/core/bodies';
import { Solid } from '../src/core/solids';
import { boxHit } from '../src/core/vehicle';
import { PROPS, Wrecks } from '../src/core/wrecks';
import { Item } from '../src/core/parked';
import { Drive } from '../src/game/drive';
import { tapers } from '../src/core/tapers';
import { World } from '../src/core/world';
import { loadGraph, loadTile } from './util';

const car = (x: number, y: number, h: number, v: number, m = 1500, len = 4.6, wid = 1.85): Box => ({ x, y, h, vx: Math.cos(h) * v, vy: Math.sin(h) * v, w: 0, m, I: inertia(m, len, wid), hl: len / 2, hw: wid / 2 });
const ke = (b: Box) => .5 * b.m * (b.vx ** 2 + b.vy ** 2) + .5 * b.I * b.w ** 2;
const hit = (a: Box, b: Box) => { const k = boxHit(a.x, a.y, a.h, a.hl * 2, a.hw * 2, b.x, b.y, b.h, b.hl * 2, b.hw * 2)!, p = contactPoint(a, b, k.nx, k.ny, { x: 0, y: 0 }); return impulse(a, b, k.nx, k.ny, p.x, p.y); };

describe('two cars', () => {
  test('momentum is kept, energy never grows, and a light car gives way more than a heavy one', () => {
    for (const [mb, angle, off] of [[1500, 0, 0], [1200, Math.PI / 2, 1.4], [12000, Math.PI / 2, 0], [2200, 2.4, .6]]) {
      const a = car(0, 0, 0, 12), b = car(0, off, angle, 0, mb); for (b.x = a.hl + b.hl + 2; !boxHit(a.x, a.y, a.h, a.hl * 2, a.hw * 2, b.x, b.y, b.h, b.hl * 2, b.hw * 2); ) b.x -= .05;
      const p = [a.m * a.vx + b.m * b.vx, a.m * a.vy + b.m * b.vy], L = () => a.m * (a.x * a.vy - a.y * a.vx) + a.I * a.w + b.m * (b.x * b.vy - b.y * b.vx) + b.I * b.w, l = L(), e = ke(a) + ke(b);
      expect(hit(a, b)).toBeGreaterThan(0); expect(a.m * a.vx + b.m * b.vx).toBeCloseTo(p[0], 6); expect(a.m * a.vy + b.m * b.vy).toBeCloseTo(p[1], 6); expect(L()).toBeCloseTo(l, 5); expect(ke(a) + ke(b)).toBeLessThanOrEqual(e + 1e-6);
      if (mb === 12000) expect(Math.hypot(b.vx, b.vy)).toBeLessThan(2.5);
      if (mb === 1200) expect(Math.abs(b.w)).toBeGreaterThan(.8); // hit beside its middle it turns
    }
  });
  test('friction brings a pushed car to rest, never faster than before, and walls keep it out', () => {
    const b = car(0, 0, 0, 0); b.vx = 9; b.vy = 7; b.w = 3; const wall = { n: 1, d: Float64Array.from([6, 0, 0, 1, 40, .2, -1, 3, Solid.HOUSE, 3]) }; let e = ke(b), t = 0;
    for (; t < 10 && !resting(b); t += 1 / 120) { stepCar(b, 1 / 120); walls(b, wall, .25, 1.3); expect(ke(b)).toBeLessThanOrEqual(e + 1e-6); e = ke(b); expect(boxHit(b.x, b.y, b.h, b.hl * 2, b.hw * 2 - .02, 6, 0, Math.PI / 2, 80, .38)).toBeNull(); }
    expect(t).toBeLessThan(5);
  });
});

describe('a thing that gives way', () => {
  test('flies, tips, gains no energy, stays above the ground and comes to rest', () => {
    for (const [m, hl, hw, tall] of Object.values(PROPS as Record<string, readonly number[]>)) for (const v of [1, 4, 14]) {
      const t: Thing = { x: 0, y: 0, h: .3, vx: v, vy: 1, w: 2, m, I: inertia(m, hl * 2, hw * 2), hl, hw, z: 5, vz: Math.min(3, v * .2), tall, tilt: 0, tiltW: v / tall, fall: 0 }; let e = energy(t, 5), s = 0;
      for (; s < 12 && !thingResting(t, 5); s += 1 / 120) { stepThing(t, 1 / 120, 5); expect(energy(t, 5), `${m} ${v}`).toBeLessThanOrEqual(e + .002 * m); e = Math.min(e, energy(t, 5)) ; expect(t.z).toBeGreaterThanOrEqual(5); expect(t.tilt).toBeLessThanOrEqual(Math.PI / 2 + 1e-9); }
      expect(s, `rest ${m} ${v}`).toBeLessThan(10); expect([0, Math.PI / 2]).toContain(t.tilt);
    }
  });
});

describe('in the city', () => {
  test('a car of the traffic is pushed, comes to rest with hazard lights and drives back into its lane', async () => {
    const g = await loadGraph(), w = new World(); w.side.graph = g; for (const k of ['0_0', '-1_0', '0_-1', '-1_-1']) w.add(await loadTile(k, tapers(g)));
    const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density: 'normal', seed: 3 }); d.placeAt(g.snap(460, 330)!); d.fill(); const c = d.car, W = (d as unknown as { wrecks: Wrecks }).wrecks;
    const a = d.traffic.agents.find(q => !q.rear && !q.tow && q.len < 5.4 && q.len > 3.5 && (q.kind === 'sedan' || q.kind === 'suv' || q.kind === 'taxi'))!; expect(a).toBeTruthy(); a.v = 0;
    c.place(a.x - Math.cos(a.h) * 7, a.y - Math.sin(a.h) * 7, a.h, a.z); d.locate(); const at = [a.x, a.y]; c.vx = 9; let fastest = 0;
    const go = (s: number, throttle: number) => { for (let i = 0; i < s * 30; i++) { d.step(1 / 30, { steer: 0, throttle, brake: throttle ? 0 : 1, handbrake: false }, { wet: 0, night: false }); fastest = Math.max(fastest, c.speed); } };
    go(1.5, .2); expect(a.loose).toBe(true); expect(a.crashed).toBeGreaterThan(0); expect(Math.hypot(a.x - at[0], a.y - at[1])).toBeGreaterThan(.5); expect(boxHit(c.x, c.y, c.heading, c.spec.length - .2, c.spec.width - .2, a.x, a.y, a.h, a.len, a.wid)).toBeNull(); expect(fastest).toBeLessThan(10);
    c.place(a.x - Math.cos(a.h) * 40, a.y - Math.sin(a.h) * 40, a.h, a.z); d.locate(); go(30, 0); expect(W.cars.length).toBe(0); expect(a.loose).toBe(false); expect(a.crashed).toBe(0);
  }, 90000);
  test('a parked car and a bin move when hit, a tree does not', async () => {
    const g = await loadGraph(), w = new World(); w.side.graph = g; for (const k of ['0_0', '-1_0', '0_-1', '-1_-1', '0_1', '1_0', '1_1']) w.add(await loadTile(k, tapers(g)));
    const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density: 'empty' }), W = (d as unknown as { wrecks: Wrecks }).wrecks;
    const p = w.parked.cars(460, 330, 300)[0]; expect(W.knock(p.x, p.y, Solid.CAR, 5)).toBe(true); expect(w.parked.cars(p.x, p.y, .5)).toEqual([]); expect(W.cars.length).toBe(1);
    let bin: [number, number] | null = null; w.parked.each('items', 460, 330, 400, (t, a, o) => { if (!bin && PROPS[a[o + 5]] && a[o + 5] !== Item.CONE) bin = [t.ox + a[o], t.oy + a[o + 1]]; }); if (bin) { expect(W.knock(bin[0], bin[1], Solid.THING, 5)).toBe(true); expect(W.tips.length).toBe(1); }
    let tree: [number, number] | null = null; w.parked.each('items', 460, 330, 400, (t, a, o) => { if (!tree && a[o + 5] <= Item.NEEM) tree = [t.ox + a[o], t.oy + a[o + 1]]; }); expect(tree).toBeTruthy(); expect(W.knock(tree![0], tree![1], Solid.TREE, 30)).toBe(false);
    w.parked.release(); expect(W.tips.length).toBe(0); expect(w.parked.cars(p.x, p.y, .5).length).toBe(1);
  }, 90000);
});
