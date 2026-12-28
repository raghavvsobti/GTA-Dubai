import { describe, expect, test } from 'vitest';
import type { World } from '../src/core/world';
import { EF } from '../src/core/types';
import { clear } from '../src/game/police/eyes';

import { carsOf, plan } from '../src/game/police/blocks';
import { Ground, legal } from '../src/game/police/roads';
import { GAP_W } from '../src/game/police/types';
import type { Drive } from '../src/game/drive';
import { around, begin, lead, PLACES, Runner } from './policeSim';

const DT = 1 / 30, ENV = { wet: 0, night: false }, STAND = { steer: 0, throttle: 0, brake: 1, handbrake: true }, KEYS = Object.keys(PLACES) as (keyof typeof PLACES)[];
/** Is the middle of a car inside a house? */
function indoors(w: World, x: number, y: number) { return w.buildingsNear(x, y).some(({ t, b }) => { if (b.gate || b.posts?.length) return false; const r = b.rings[0], X = x - t.ox, Y = y - t.oy; let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > Y !== r[j + 1] > Y && X < (r[j] - r[i]) * (Y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; }); }
const events = (d: Drive) => { const o: string[] = []; for (const e of d.events.splice(0)) if (e.t === 'police') o.push(e.what); return o; };

describe('police cars come from where you do not look', () => {
  test('20 seeds: never in view, on a road, not in a house, in the legal direction, at most six of them', async () => {
    let n = 0, blocks = 0; for (let s = 1; s <= 20; s++) {
      const { d, w } = await begin(KEYS[Math.floor((s - 1) / 5)], s), P = d.police!, run = new Runner(d, .8, s), known = new Set<number>(), g = new Ground(); d.chase((s % 3 + 3) as 3);
      for (let i = 0; i < 30 * 25; i++) {
        const patrols = d.traffic.agents.filter(a => a.kind === 'police').map(a => ({ x: a.x, y: a.y }));
        d.step(DT, run.controls(), ENV); if (i % 60 === 0) await around(w, d.car.x, d.car.y, 600); const c = d.car; expect(P.units.filter(u => u.mode !== 'post' && u.mode !== 'leave' && u.mode !== 'wreck').length).toBeLessThanOrEqual(6);
        for (const u of P.units) { if (known.has(u.id) || u.mode === 'post') continue; known.add(u.id); if (patrols.some(a => Math.hypot(a.x - u.x, a.y - u.y) < 3)) continue; /* a patrol car of the traffic joined, it was there before */ const dx = u.x - c.x, dy = u.y - c.y, m = Math.hypot(dx, dy), why = `seed ${s} unit ${u.id} ${u.mode} ${m.toFixed(0)} m`; n++; if (u.mode === 'block') blocks++;
          expect(m, why).toBeGreaterThan(80); expect(m > 170 || !clear(w, u.x, u.y, u.z + 1.3, c.x, c.y, c.z + 1.6), why).toBe(true); expect(indoors(w, u.x, u.y), why).toBe(false); if (u.mode === 'block') continue; g.look(w, u.x, u.y, u.z, u.h, null); expect(g.edge, why).toBeTruthy(); expect(g.out, why).toBeLessThan(.6); expect(g.edge!.flags & EF.TUNNEL, why).toBe(0); expect(legal(g.edge!, g.dir), why).toBe(true); }
        if (P.heat.state === 'none' || P.heat.state === 'caught') break;
      }
    }
    expect(n).toBeGreaterThan(40); expect(blocks).toBeGreaterThan(1);
  }, 170000);
});
describe('who gives up is caught, and drives again', () => {
  test('20 seeds: a car that stands is caught within 40 seconds. Six seconds later it stands on a road somewhere else', async () => {
    for (let s = 1; s <= 20; s++) {
      const { d, w } = await begin(KEYS[Math.floor((s - 1) / 5)], s, { density: 'light' }), P = d.police!, x = d.car.x, y = d.car.y; d.chase((s % 5 + 1) as 1, { x: x - Math.cos(d.car.heading) * 25, y: y - Math.sin(d.car.heading) * 25, z: d.car.z, h: d.car.heading, v: 8 }); let caught = -1, free = -1; const said: string[] = [];
      for (let i = 0; i < 30 * 60 && free < 0; i++) { d.step(DT, STAND, ENV); said.push(...events(d)); if (caught < 0 && P.heat.state === 'caught') caught = i * DT; if (caught >= 0 && !P.holds) free = i * DT; }
      expect(caught, `seed ${s}`).toBeGreaterThan(2.9); expect(caught, `seed ${s}`).toBeLessThan(40); expect(free - caught, `seed ${s}`).toBeLessThan(6); expect(P.heat.level).toBe(0); expect(said.filter(q => q === 'caught')).toHaveLength(1);
      const c = d.car; expect(Math.hypot(c.x - x, c.y - y), `seed ${s}`).toBeGreaterThan(20); d.locate(); expect(d.pos, `seed ${s}`).toBeTruthy(); expect(indoors(w, c.x, c.y)).toBe(false); expect(c.power).toBeGreaterThan(0); expect(P.units.filter(u => u.mode !== 'post')).toHaveLength(0);
    }
  }, 170000);
});
describe('a road block', () => {
  test('its gap is free and wide enough for every car', async () => {
    let n = 0; for (const k of KEYS) for (let s = 1; s <= 12; s++) {
      const { d, w } = await begin(k, s, { density: 'empty' }), c = d.car, g = new Ground().look(w, c.x, c.y, c.z, c.heading, null), b = plan(w, g, c.x, c.y, c.z, c.heading, 20, (_x, _y, o) => { o.length = 0; return o; }, s % 2); if (!b) continue; n++; const cars = carsOf(b, w); expect(cars.length).toBeGreaterThan(0); expect(cars.length).toBeLessThan(3);
      const C = Math.cos(b.h), S = Math.sin(b.h); for (const q of cars) { const lat = (q.y - b.y) * C - (q.x - b.x) * S, half = Math.abs(Math.sin(q.h - b.h)) * 2.48 + Math.abs(Math.cos(q.h - b.h)) * 1; expect(Math.abs(lat - b.gap) - half, `${k} ${s}`).toBeGreaterThan(GAP_W / 2 - .35); }
    } expect(n).toBeGreaterThan(8);
  }, 120000);
});
describe('a chase', () => {
  test('an average driver shakes off one car most of the time', async () => {
    let away = 0, n = 0; for (let s = 1; s <= 8; s++) { const { d, w } = await begin('deira', s), run = new Runner(d, .5, s), from = lead(d, run); if (!from) continue; n++; d.traffic.agents = d.traffic.agents.filter(a => Math.hypot(a.x - from.x, a.y - from.y) > 9); events(d); d.chase(1, from); for (let i = 0; i < 30 * 150; i++) { d.step(DT, run.controls(), ENV); if (i % 60 === 0) await around(w, d.car.x, d.car.y, 600); const e = events(d); if (e.includes('lost')) { away++; break; } if (e.includes('caught')) break; } }
    expect(n).toBeGreaterThan(5); expect(away / n).toBeGreaterThan(.5);
  }, 170000);
  test('it ends without a word when a job begins', async () => { const { d } = await begin('downtown', 1); d.chase(5); for (let i = 0; i < 300; i++) d.step(DT, { steer: 0, throttle: .4, brake: 0, handbrake: false }, ENV); events(d); d.police!.quit(); d.police!.active = false; for (let i = 0; i < 60; i++) d.step(DT, STAND, ENV); expect(events(d)).toEqual([]); expect(d.police!.units).toHaveLength(0); expect(d.traffic.extra).toHaveLength(0); d.police!.crime('person'); expect(d.police!.heat.state).toBe('none'); }, 60000);
});
