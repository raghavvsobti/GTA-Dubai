import { beforeAll, describe, expect, test } from 'vitest';
import { CHAIN, FALL, FUSE, share } from '../src/core/blast';
import { FIRE, LIT, fumes } from '../src/core/burn';
import { Drive } from '../src/game/drive';
import { Brawl } from '../src/game/gang/brawl';
import { loadGraph, loadWorld } from './util';

let w: Awaited<ReturnType<typeof loadWorld>>, g: Awaited<ReturnType<typeof loadGraph>>;
beforeAll(async () => { w = await loadWorld(['0_0', '0_1', '1_0', '1_1', '-1_0', '0_-1', '-1_-1', '1_-1']); g = await loadGraph(); }, 60000);
const still = { steer: 0, throttle: 0, brake: 0, handbrake: true }, env = { wet: 0, night: false };
const make = (on = true) => { const d = new Drive({ world: w, graph: g, car: 'corolla', mode: 'explore', mission: null, route: null, dest: null, density: 'normal', seed: 5 }); d.placeAt(g.snap(300, 300)!); d.fill(); if (on) d.explosive(); return d; };
const run = (d: Drive, s: number) => { for (let i = 0; i < s * 30; i++) d.step(1 / 30, still, env); };
describe('a car on fire', () => {
  test('without the switch it burns out as before', () => { const d = make(false); d.car.damage = .8; d.burn.t = 0; run(d, 20); expect(d.car.damage).toBe(.8); expect(d.burn.blown).toBe(-1); expect(d.burn.stage(.8)).toBe(3); });
  test('blows up 8 to 12 seconds after the first flame, jumps, and the driver is thrown out', () => {
    const d = make(), B = d.blasts!; d.car.damage = .8; d.burn.t = 0; let t = 0, top = 0; const z = d.car.z; while (!B.fresh.length && t < 30) { run(d, .1); t += .1; } expect(t).toBeGreaterThan(LIT + FUSE[0] - .2); expect(t).toBeLessThan(LIT + FUSE[1] + .3); expect(B.thrown).toBe(true); expect(B.fresh[0].own).toBe(true);
    for (let i = 0; i < 40; i++) { run(d, .05); top = Math.max(top, d.car.z - z); } expect(top).toBeGreaterThan(.6); run(d, 2); expect(Math.abs(d.car.z - z)).toBeLessThan(.4); expect(d.burn.stage(d.car.damage)).toBe(4); expect(d.car.power).toBe(0); expect(d.burn.blown).toBeGreaterThan(0);
  });
  test('others near by are pushed, lose their panes and burn, never more than four at once, and the chain ends', () => {
    const d = make(), B = d.blasts!, l = d.traffic.agents.filter(a => !a.rear && !a.tow && a.kind === 'sedan' || a.kind === 'suv').slice(0, 7), a0 = l[0]; l.forEach((a, i) => { if (i) { a.x = a0.x + Math.cos(i) * (5 + i * .4); a.y = a0.y + Math.sin(i) * (5 + i * .4); a.z = a0.z; a.v = 0; } }); const q = d.wrecks.loose(a0)!; q.hurt = .9; B.light(q.burn, 1); let most = 0, n = 0;
    for (let i = 0; i < 60 * 10; i++) { run(d, .1); n += B.fresh.splice(0).length; most = Math.max(most, d.wrecks.cars.filter(c => c.burn.t >= 0 && c.burn.t < FIRE).length); } expect(q.burn.blown).toBeGreaterThan(0); expect(q.a.open).toBe(true); expect(n).toBeGreaterThan(1); expect(n).toBeLessThan(16); expect(most).toBeLessThanOrEqual(CHAIN); expect(d.wrecks.cars.every(c => c.burn.t < 0 || c.burn.t >= FIRE)).toBe(true);
  }, 60000);
  test('people within eight metres fall and get up, children never', () => {
    const d = make(), P = d.traffic.peds.filter(q => !q.kin && !q.kid && !q.seat), p = P[0], far = P[1], kid = P[2]; kid.kid = true; p.x = d.car.x + 5; p.y = d.car.y; p.z = d.car.z; kid.x = d.car.x; kid.y = d.car.y + 5; kid.z = d.car.z; far.x = d.car.x + FALL + 12; far.y = d.car.y; far.z = d.car.z; d.blasts!.at(d.car.x, d.car.y, d.car.z + .5); expect(p.down).toBe(true); expect(kid.down).toBeFalsy(); expect(far.down).toBeFalsy();
    for (let i = 0; i < 20 * 30 && p.down; i++) d.people!.rest(1 / 30); expect(p.down).toBe(false);
  });
  test('on foot the cars that were hit go on moving, and land', () => { const d = make(), a = d.traffic.agents.find(a => a.kind === 'sedan' && !a.rear)!, q = d.wrecks.loose(a)!, x = a.x, y = a.y, who = { x: d.car.x + 3, y: d.car.y, z: d.car.z, h: 0, v: 0 }; d.blasts!.at(x + 3, y, a.z + .5); let up = 0; for (let i = 0; i < 360; i++) { /* it may burn and go off itself */ d.watch(1 / 30, who); up = Math.max(up, q.up ?? 0); } expect(Math.hypot(a.x - x, a.y - y)).toBeGreaterThan(.7); expect(up).toBeGreaterThan(.1); expect(q.up).toBe(0); expect(a.pitch).toBeCloseTo(0); });
  test('a switch turns it off', () => { const d = make(); d.blasts!.off = true; d.car.damage = .8; d.burn.t = 0; run(d, 20); expect(d.burn.blown).toBe(-1); });
  test('the wreck goes on burning for a while, then only smokes', () => { expect(fumes(4, FIRE + 2, 0, 2).flame).toBe(1); expect(fumes(4, FIRE + 40, 0, 40).flame).toBe(0); expect(fumes(4, FIRE + 40, 0, 40).smoke).toBeGreaterThan(.3); expect(share(0, 8)).toBe(1); expect(share(9, 8)).toBe(0); });
});
test('in Gangster mode a blast is the end near by, further out people run, a place of peace is left out', () => {
  const mk = (x: number, o = {}) => ({ x, y: 0, z: 0, h: 0, v: 0, phase: 0, ...o }) as never, peds = [mk(2), mk(7), mk(15), mk(3, { kid: true }), mk(-4)] as never[], b = new Brawl({ peds, cops: [], ground: { floor: () => 0, solid: () => false }, boxes: [], peace: x => x < 0, rnd: () => .4 }); b.blast(0, 0, 0); expect(b.of(peds[0])!.state).toBe('out'); expect(b.of(peds[1])!.state).toBe('fall'); expect(b.of(peds[2])!.state).toBe('run'); expect(b.of(peds[3])).toBeUndefined(); expect(b.of(peds[4])).toBeUndefined();
});
