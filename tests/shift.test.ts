import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { tapers } from '../src/core/tapers';
import { World } from '../src/core/world';
import { Autopilot } from '../src/game/autopilot';
import { SHIFTS } from '../src/game/content';
import { Drive } from '../src/game/drive';
import { depositFor, FOR_SALE, RENTS } from '../src/game/life';
import { newProfile } from '../src/game/save';
import { nextHome, Shift, SHIFT, windowFor } from '../src/game/shift';
import { loadGraph, loadTile } from './util';

/** Drives along the x axis at v m/s from x0 to x1, then stands for `stand` seconds. */
const go = (s: Shift, x0: number, x1: number, v: number, stand = 0) => { let hit = 0; const dt = .05; for (let x = x0; x <= x1; x += v * dt) if (s.step(dt, x, 0, v)) hit++; for (let t = 0; t < stand; t += dt) if (s.step(dt, x1, 0, 0)) hit++; return hit; };
const doors = [{ x: 500, y: 0 }, { x: 1500, y: 0 }];

describe('delivery shift', () => {
  test('three parcels in time and without a finding pay the full sum', () => {
    const s = new Shift(doors, 600); expect(s.of).toBe(3); expect(s.now).toBe(1); expect(go(s, 0, 500, 12, 3)).toBe(1); expect(s.now).toBe(2); expect(go(s, 500, 1500, 12, 3)).toBe(1); go(s, 1500, 2500, 12); s.arrive();
    expect(s.pay()).toEqual({ delivered: 3, of: 3, late: 0, smooth: 3, base: 3 * SHIFT.per, bonus: 3 * SHIFT.smooth, pay: 180 });
  });
  test('speed brings nothing: the same shift driven three times as fast pays the same, and less with a finding', () => {
    const calm = new Shift(doors, 600), fast = new Shift(doors, 600); for (const [s, v] of [[calm, 10], [fast, 30]] as const) { go(s, 0, 500, v, 3); if (s === fast) s.spoil(); go(s, 500, 1500, v, 3); go(s, 1500, 2500, v); s.arrive(); }
    expect(fast.t).toBeLessThan(calm.t / 2); expect(calm.pay().pay).toBe(180); expect(fast.pay().pay).toBe(180 - SHIFT.smooth); expect(fast.pay().smooth).toBe(2);
  });
  test('a finding takes the bonus of its own leg only', () => { const s = new Shift(doors, 600); s.spoil(); go(s, 0, 500, 12, 3); go(s, 500, 1500, 12, 3); go(s, 1500, 2500, 12); s.arrive(); expect(s.legs.map(l => l.smooth)).toEqual([false, true, true]); expect(s.pay().bonus).toBe(2 * SHIFT.smooth); });
  test('a door that the car only passes gets no parcel, and its parcel is not paid', () => {
    const s = new Shift(doors, 600); expect(go(s, 0, 1000, 12)).toBe(0); expect(go(s, 1000, 1500, 12, 3)).toBe(1); go(s, 1500, 2500, 12); s.arrive(); expect(s.pay()).toMatchObject({ delivered: 2, of: 3, pay: 2 * (SHIFT.per + SHIFT.smooth) });
  });
  test('a parcel after the window pays nothing, and the clock shows what is left', () => {
    const s = new Shift(doors, 60); expect(s.left).toBe(60); go(s, 0, 500, 12, 3); expect(s.left).toBeLessThan(20); expect(s.left).toBeGreaterThan(0); go(s, 500, 1500, 12, 3); expect(s.left).toBe(0); go(s, 1500, 2500, 12); s.arrive();
    expect(s.pay()).toMatchObject({ delivered: 3, late: 2, base: SHIFT.per, pay: SHIFT.per + SHIFT.smooth });
  });
  test('the window is wide: 1.6 times the route time and 20 seconds for each door, in whole minutes', () => { expect(windowFor(300, 3)).toBe(540); expect(windowFor(300, 3)).toBeGreaterThan(300 * 1.5); expect(windowFor(0, 0)).toBe(0); expect(SHIFT.wide).toBeGreaterThanOrEqual(1.5); });
  test('an end without a door on the way is one parcel', () => { const s = new Shift([], 100); expect(s.of).toBe(1); s.step(1, 0, 0, 5); s.arrive(); s.arrive(); expect(s.pay()).toMatchObject({ delivered: 1, of: 1, pay: 60 }); });
});

describe('the parcel shift in Business Bay', () => {
  test('a calm pilot that stops at each door hands over three parcels inside the window', async () => {
    const m = SHIFTS[0], g = await loadGraph(), joints = tapers(g), man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')), have = new Set<string>(man.tiles), w = new World(); expect(m.shift).toBe(true); expect(m.via!.length).toBe(2); expect(m.reward).toBe(3 * (SHIFT.per + SHIFT.smooth));
    const s = [m.from, ...m.via!, m.to].map(p => g.snap(p.x, p.y)!); for (let i = 0; i < s.length; i++) expect(Math.hypot(s[i].x - [m.from, ...m.via!, m.to][i].x, s[i].y - [m.from, ...m.via!, m.to][i].y), `a road at door ${i}`).toBeLessThan(25);
    s[0] = g.leaving(s[0], s[1]); const r = g.routeVia(s)!, b = s.at(-1)!; expect(r.length).toBeGreaterThan(2500); expect(r.length).toBeLessThan(8000);
    const near = async (x: number, y: number) => { for (let i = Math.floor((x - 700) / 1000); i <= Math.floor((x + 700) / 1000); i++) for (let j = Math.floor((y - 700) / 1000); j <= Math.floor((y + 700) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !w.tiles.has(k)) w.add(await loadTile(k, joints)); } };
    await near(s[0].x, s[0].y); const d = new Drive({ world: w, graph: g, car: 'sunny', mode: 'mission', mission: m, route: r, dest: { x: b.x, y: b.y }, via: m.via, density: 'empty', maxTraffic: 0, seed: 5 }); expect(d.placeAt(s[0])).toBe(true); d.fill();
    const shift = new Shift(m.via!.map(p => { const q = g.snap(p.x, p.y)!; return { x: q.x, y: q.y }; }), windowFor(r.time, 3)), ap = new Autopilot(d), dets: string[] = []; let top = 0;
    for (let n = 1; !d.arrived && d.t < shift.window * 2; n++) {
      const c = ap.controls(1 / 30), door = shift.door, at = door && Math.hypot(door.x - d.car.x, door.y - d.car.y) < 30;
      d.step(1 / 30, at ? { ...c, throttle: 0, brake: 1 } : c, { wet: 0, night: false }); shift.step(1 / 30, d.car.x, d.car.y, d.car.vx); top = Math.max(top, d.car.vx * 3.6); if (n % 30 === 0) await near(d.car.x, d.car.y);
      for (const e of d.events) if (e.t === 'finding') { shift.spoil(); dets.push(e.f.det); } d.events.length = 0;
    }
    expect(d.arrived, `at ${d.car.x.toFixed(0)}, ${d.car.y.toFixed(0)} after ${d.t.toFixed(0)} s, findings ${dets.join()}`).toBe(true); shift.arrive(); const pay = shift.pay();
    expect(pay.delivered, `findings ${dets.join()}`).toBe(3); expect(pay.late).toBe(0); expect(shift.t).toBeLessThan(shift.window); expect(pay.base).toBe(3 * SHIFT.per); expect(pay.pay).toBeGreaterThanOrEqual(3 * SHIFT.per); expect(pay.pay).toBeLessThanOrEqual(m.reward);
    // The window leaves room: the calm pilot used less than three quarters of it, without going over 80 km/h.
    expect(shift.t / shift.window).toBeLessThan(.75); expect(top).toBeLessThan(80);
  }, 240000);
  test('the result names what is missing for the next home up', () => {
    const p = { ...newProfile('Amal'), money: 500, properties: [], home: null }, first = RENTS.filter(h => h.step === 1).sort((x, y) => x.rent - y.rent)[0], h = nextHome(p)!; expect(h.id).toBe(first.id); expect(h.left).toBe(first.rent + depositFor(first) + first.rent * 2 - 500);
    expect(nextHome({ ...p, money: 1e7 })!.left).toBe(0); const more = nextHome({ ...p, money: p.money + 180 })!; expect(h.left - more.left).toBe(180);
    // An owner looks at the cheapest home to buy that is not their own.
    const own = { ...newProfile('Amal'), money: 0 }, buy = FOR_SALE.filter(q => !own.properties.includes(q.id)).sort((x, y) => x.price! - y.price!)[0], n = nextHome(own); if (own.properties.length) { expect(n!.id).toBe(buy.id); expect(n!.left).toBe(buy.price); }
    expect(nextHome({ ...own, properties: FOR_SALE.map(q => q.id) })).toBeNull();
  });
});
