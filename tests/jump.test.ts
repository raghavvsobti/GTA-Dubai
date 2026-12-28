import { describe, expect, it } from 'vitest';
import { JUMP } from '../src/core/jump';
import { FOOT, Person, type Body } from '../src/core/person';
import { Solid } from '../src/core/solids';
import type { Put } from '../src/core/solids';
import { loadWorld } from './util';

const DT = 1 / 60, STILL = { x: 0, y: 0, run: false };
/** A flat free place in Karama that is 4 m from everything, and a person there who looks east. */
async function place(add?: (put: Put, x: number, y: number, z: number) => void) {
  const w = await loadWorld(['0_0', '0_1', '1_0', '1_1']), p = new Person(w); let at: [number, number, number] | null = null;
  for (let x = 150; x < 850 && !at; x += 3) for (let y = 150; y < 850 && !at; y += 3) { const z = p.ground.at(x, y, w.terrain(x, y)).z; let ok = p.free(x, y, z); for (let a = -2; a <= 5 && ok; a += .5) for (let b = -2; b <= 2 && ok; b += .5) ok = p.free(x + a, y + b, z) && Math.abs(p.ground.at(x + a, y + b, z).z - z) < .05 && !w.edgesNear(x + a, y + b).some(e => { const q = w.project(e, x + a, y + b); return Math.abs(q.lat) < e.hw + 1.5 && q.over < 2; }); if (ok) at = [x, y, z]; }
  const [x, y, z] = at!; if (add) w.solids.add((_a, _b, _c, _d, put) => add(put, x, y, z)); p.place(x, y, z, 0); if (add) expect(w.solids.near(x + .8, y).n).toBeGreaterThan(0); return { w, p, x, y, z };
}
const thing = (h: number, deep = .3, kind = Solid.THING) => (put: Put, x: number, y: number, z: number) => put(x + .8, y, Math.PI / 2, 3, deep, z - .3, z + h, kind);

describe('a jump', () => {
  it('goes up by about 45 cm, takes just over half a second and ends on the ground', async () => {
    const { p, x, y } = await place(); expect(p.jump()).toBe(true); expect(p.jump()).toBe(false); let top = 0, t = 0, air = 0; do { p.step(DT, STILL); t += DT; if (p.leap.air) air += DT; top = Math.max(top, p.lift); } while (p.leap.on && t < 3); expect(top).toBeGreaterThan(.42); expect(top).toBeLessThan(.47); expect(air).toBeGreaterThan(.5); expect(air).toBeLessThan(.6); expect(p.lift).toBe(0); expect(Math.hypot(p.x - x, p.y - y)).toBeLessThan(.02);
    expect(p.jump()).toBe(false); for (let i = 0; i < 12; i++) p.step(DT, STILL); expect(p.jump()).toBe(true);
  }, 60000);
  it('a runner keeps the speed in the air, without the key and without a turn', async () => {
    const { p } = await place(); p.v = 5; p.jump(); p.step(.07, { x: 1, y: 0, run: true }); const v = p.v, x = p.x; let t = 0; while (p.leap.air && t < 2) { p.step(DT, { x: 0, y: 1, run: false }); t += DT; } expect(p.v).toBeGreaterThan(v * .95); expect(p.x - x).toBeGreaterThan(v * .45); expect(Math.abs(p.h)).toBeLessThan(.12);
  }, 60000);
  it.each([[.5, .3], [.8, .5], [.89, .3]])('climbs over a thing of %f m, the feet never go through it', async (h, deep) => {
    const { p, x, y, z } = await place(thing(h, deep)); p.step(DT, STILL); expect(p.jump()).toBe(true); expect(p.leap.over).not.toBe(null); let t = 0, low = 9; while (p.leap.on && t < 3) { p.step(DT, STILL); t += DT; if (Math.abs(p.x - x - .8) < deep / 2) low = Math.min(low, p.z + p.lift - z); }
    expect(p.x).toBeGreaterThan(x + .8 + deep / 2 + FOOT.body - .02); expect(Math.abs(p.y - y)).toBeLessThan(.05); expect(low).toBeGreaterThan(h); expect(t).toBeLessThan(1.4); expect(p.lift).toBe(0); expect(p.solid(p.x, p.y, p.z)).toBe(false);
  }, 60000);
  it.each([['a fence of 1.1 m', thing(1.1)], ['a wall', thing(3, .3, Solid.HOUSE)], ['a car', thing(.85, 1.2, Solid.CAR)], ['a deep block', thing(.8, 3.2)]])('never over %s', async (_, add) => {
    const { p, x, y } = await place(add as never); let through = 0; for (let k = 0; k < 4; k++) { p.jump(); expect(p.leap.over).toBe(null); for (let i = 0; i < 60; i++) { p.step(DT, { x: 1, y: 0, run: true }); if (Math.abs(p.y - y) < 1.4 && p.x > x + .8) through++; } p.place(x, y, p.z, 0); for (let i = 0; i < 12; i++) p.step(DT, STILL); } expect(through).toBe(0); expect(p.solid(p.x, p.y, p.z, FOOT.body - .01)).toBe(false);
  }, 60000);
  it('nobody climbs down in front of a car', async () => {
    const { p, x, y, z } = await place(thing(.8)); const car: Body = { x: x + 1.7, y: y - 16, z, h: Math.PI / 2, len: 4.6, wid: 1.8, v: 14 }; p.step(DT, STILL); p.jump([car]); expect(p.leap.over).toBe(null);
  }, 60000);
  it('jumps in the streets of Karama never end in a wall, in water or in the air', async () => {
    const { p, w } = await place(); let seed = 7, over = 0, n = 0; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, bad: string[] = [];
    for (let k = 0; k < 40; k++) { const x = 200 + rnd() * 500, y = 100 + rnd() * 500, z = p.ground.at(x, y, w.terrain(x, y)).z; if (!p.free(x, y, z)) continue; let a = rnd() * 6.283; p.place(x, y, z, a);
      for (let i = 0; i < 1500; i++) { if (i % 60 === 0) a += (rnd() - .5) * 2; if (i % 25 === 0 && p.jump()) { n++; if (p.leap.over) over++; } p.step(DT, { x: Math.cos(a), y: Math.sin(a), run: rnd() < .5 }); if (!p.leap.over) { if (p.solid(p.x, p.y, p.z, FOOT.body - .01)) bad.push(`inside ${p.x} ${p.y}`); if (p.foot.water) bad.push('water'); if (Math.abs(p.ground.at(p.x, p.y, p.z).z - p.z) > .001) bad.push('off the ground'); } if (p.lift > JUMP.climb + 1) bad.push(`high ${p.lift}`); } }
    expect(bad.slice(0, 5)).toEqual([]); expect(n).toBeGreaterThan(300); expect(over).toBeLessThan(n / 3);
  }, 120000);
});
