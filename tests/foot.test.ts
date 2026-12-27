import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { exitAt } from '../src/core/door';
import { packPavement } from '../src/core/pavement';
import { FOOT, Person, type Body } from '../src/core/person';
import { Traffic, type PlayerState } from '../src/core/traffic';
import type { World } from '../src/core/world';
import { halfAt } from '../src/core/tapers';
import { boxHit } from '../src/core/vehicle';
import { kerbTop } from '../src/render/mesh';
import { loadWorld, square } from './util';

const PLACES = [['Karama', 471, 333], ['Downtown', -3300, -4700], ['Burj Khalifa', -2600, -5300], ['Marina', -15600, -17300], ['Deira', -240, 2700], ['Jumeirah', -6900, -2600], ['Sheikh Zayed Road', -3100, -3400], ['Palm', -16149, -14473], ['Kite Beach', -9250, -8905], ['Old town', -2500, 1500]] as const;
const world = async (x: number, y: number, r = 330) => { const w = await loadWorld(square(Math.floor((x - r) / 1000), Math.floor((y - r) / 1000), Math.floor((x + r) / 1000), Math.floor((y + r) / 1000)).filter(k => existsSync(new URL(`../public/world/t/${k}.json.gz`, import.meta.url)))); for (const t of w.tiles.values()) t.pave = packPavement(t.sidewalks, t.fillets, kerbTop(t)); return w; };
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** A free place on the ground near a point. */
function start(p: Person, x: number, y: number, rnd: () => number, far = 200): boolean { for (let i = 0; i < 400; i++) { const a = rnd() * 6.283, r = rnd() * far, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (!p.w.tiles.has(`${Math.floor(X / 1000)}_${Math.floor(Y / 1000)}`)) continue; if (p.free(X, Y, p.w.terrain(X, Y))) { p.place(X, Y, p.w.terrain(X, Y), a); return true; } } return false; }

describe('on foot', () => {
  it.each(PLACES)('never inside a solid, never through the ground: %s', async (_, x, y) => {
    const w = await world(x, y), rnd = dice(17), bad: string[] = []; let far = 0, walks = 0, stuck = 0; const p = new Person(w);
    for (let k = 0; k < 24; k++) {
      if (!start(p, x, y, rnd)) continue; walks++; let a = p.h, run = rnd() < .5; const x0 = p.x, y0 = p.y; let most = 0, way = p.way;
      for (let i = 0; i < 60 * 60; i++) {
        if (i % 90 === 0) { a += (rnd() - .5) * 2.4; run = rnd() < .5; if (rnd() < .1) a = rnd() * 6.283; } const z = p.z, X = p.x, Y = p.y; p.step(i % 7 ? 1 / 60 : .05, { x: Math.cos(a), y: Math.sin(a), run });
        if (!p.w.tiles.has(`${Math.floor(p.x / 1000)}_${Math.floor(p.y / 1000)}`)) break;
        const g = p.ground.at(p.x, p.y, p.z).z, at = `${p.x.toFixed(2)} ${p.y.toFixed(2)} ${p.z.toFixed(2)}`; if (p.solid(p.x, p.y, p.z, FOOT.body - .01)) bad.push(`inside ${at}`); if (Math.abs(g - p.z) > .001) bad.push(`off the ground ${at} ${g}`); if (p.foot.water) bad.push(`water ${at}`); if (Math.abs(p.z - z) > FOOT.step * 2) bad.push(`fell ${at} from ${z}`); if (Math.hypot(p.x - X, p.y - Y) > .05 * FOOT.run + .02) bad.push(`jumped ${at}`); most = Math.max(most, Math.hypot(p.x - x0, p.y - y0)); if (bad.length > 5) break;
      }
      far += p.way - way; if (most < 4) stuck++;
    }
    console.log(_, walks, Math.round(far / walks), 'm each', stuck, 'stay near'); expect(bad).toEqual([]); expect(walks).toBeGreaterThan(15); expect(far / walks).toBeGreaterThan(60); expect(stuck).toBeLessThan(4);
  }, 240000);

  it('walks 1.4 m/s, runs 4.5 m/s, stops and turns softly', async () => {
    const w = await world(471, 333, 60), p = new Person(w), e = [...w.edges.values()].find(e => e.len > 120 && Math.hypot(e.x[0] - 471, e.y[0] - 333) < 300 && e.x.length < 5)!, m = w.at(e, 1, 20, 0); p.place(m.x, m.y, m.z, m.h); const go = (s: number, run: boolean, x = Math.cos(m.h), y = Math.sin(m.h)) => { for (let i = 0; i < s * 60; i++) p.step(1 / 60, { x, y, run }); };
    go(3, false); expect(p.v).toBeCloseTo(FOOT.walk, 1); go(3, true); expect(p.v).toBeCloseTo(FOOT.run, 1); const a = p.way; go(1.5, false, 0, 0); expect(p.v).toBe(0); expect(p.way - a).toBeGreaterThan(.5); expect(p.way - a).toBeLessThan(2); const h = p.h; p.step(1 / 60, { x: -Math.cos(h), y: -Math.sin(h), run: false }); expect(Math.abs(p.h - h)).toBeLessThan(.1);
  }, 60000);

  it('steps up a kerb and slides along a wall', async () => {
    const w = await world(471, 333, 200), p = new Person(w); let kerbs = 0, slid = 0; for (const e of w.edges.values()) { if (e.len < 40 || e.cls < 4 || Math.hypot(e.x[0] - 471, e.y[0] - 333) > 260) continue; const m = w.at(e, 1, e.len / 2, 0); p.place(m.x, m.y, m.z, m.h); const z = p.z; for (let i = 0; i < 60 * 8; i++) p.step(1 / 60, { x: Math.sin(m.h), y: -Math.cos(m.h), run: false }); if (p.foot.on === 'pave' && p.z > z + .05) kerbs++; const q = [p.x, p.y]; for (let i = 0; i < 240; i++) p.step(1 / 60, { x: Math.sin(m.h) + Math.cos(m.h), y: Math.sin(m.h) - Math.cos(m.h), run: false }); if (Math.hypot(p.x - q[0], p.y - q[1]) > 2) slid++; if (kerbs > 12 && slid > 12) break; }
    expect(kerbs).toBeGreaterThan(8); expect(slid).toBeGreaterThan(8);
  }, 60000);

  it.each([['Karama', 471, 333], ['Downtown', -3300, -4700], ['Marina', -15600, -17300]] as const)('gets out beside the car, never into something: %s', async (_, x, y) => {
    const w = await world(x, y), p = new Person(w), rnd = dice(5); let ok = 0, all = 0, left = 0; const es = [...w.edges.values()].filter(e => e.cls <= 7 && e.len > 25 && Math.hypot(e.x[0] - x, e.y[0] - y) < 400);
    for (let k = 0; k < 150; k++) { const e = es[Math.floor(rnd() * es.length)], s = 6 + rnd() * (e.len - 12), m = w.at(e, 1, s, (rnd() - .3) * (halfAt(e, s, 1) - 1.1)), c: Body = { ...m, len: 4.6, wid: 1.85, v: 0 }, q = exitAt(p, c, []); all++; if (typeof q === 'string') continue; ok++; if (q.side === 1) left++; expect(p.free(q.x, q.y, q.z)).toBe(true); expect(boxHit(c.x, c.y, c.h, c.len, c.wid, q.x, q.y, 0, FOOT.body, FOOT.body)).toBeFalsy(); expect(Math.hypot(q.x - c.x, q.y - c.y)).toBeLessThan(3.4); }
    expect(ok / all).toBeGreaterThan(.95); expect(left / all).toBeGreaterThan(.7);
  }, 60000);
});

/** Traffic with a person who walks over the roads all the time. */
async function crossing(w: World, x: number, y: number, seed: number, wild: boolean) {
  const t = new Traffic(w, seed), rnd = dice(seed), p = new Person(w); t.density = 'peak'; t.people = 20; const roads = [...w.edges.values()].filter(e => e.cls >= 2 && e.cls <= 5 && e.len > 40 && !e.o.some(o => Math.abs(o) > .3) && Math.hypot(e.x[0] - x, e.y[0] - y) < 260), kerb = () => { for (let i = 0; i < 200; i++) { const e = roads[Math.floor(rnd() * roads.length)], s = rnd() * e.len, m = w.at(e, 1, s, halfAt(e, s, 1) + 1.2); if (p.free(m.x, m.y, m.z)) { p.place(m.x, m.y, m.z, m.h); return; } } }; kerb(); const far: PlayerState = { pos: null, x: x + 5, y: y + 5, z: -50, v: 0, h: 0, len: 4.5, wid: 1.8, ind: 0 };
  let touched = 0, waited = 0, near = 0, closest = 9, moved = 0; t.eye = { x: p.x, y: p.y, h: 0 }; t.step(1 / 30, far, true); let a = 0;
  const ways = () => { const es = w.edgesNear(p.x, p.y).filter(e => e.cls <= 6 && Math.abs(w.at(e, 1, w.project(e, p.x, p.y).s, 0).z - p.z) < 1.5); let best = 40, h = rnd() * 6.283; for (const e of es) { const q = w.project(e, p.x, p.y); if (q.d < best) { best = q.d; const m = w.at(e, 1, q.s, -Math.sign(q.lat || 1) * (halfAt(e, q.s, -q.lat) + 1.5)); h = Math.atan2(m.y - p.y, m.x - p.x); } } return h; };
  for (let i = 0; i < 30 * 240; i++) {
    if (i % 1200 === 1199) kerb(); if (i % 60 === 0) a = ways(); const bodies: Body[] = t.near(p.x, p.y).filter(b => b.id > 0).map(b => ({ x: b.x, y: b.y, z: b.z, h: b.h, len: b.len, wid: b.wid, v: b.v })); const stop = !wild && i % 300 > 200; const x0 = p.x, y0 = p.y; p.step(1 / 30, { x: stop ? 0 : Math.cos(a), y: stop ? 0 : Math.sin(a), run: wild && i % 400 > 200 }, bodies); moved += Math.hypot(p.x - x0, p.y - y0);
    t.eye = { x: p.x, y: p.y, h: p.h }; t.guests.update(w, { x: p.x, y: p.y, z: p.z, h: p.h, v: p.v }); t.step(1 / 30, far);
    for (const b of t.agents) { if (Math.abs(b.x - p.x) + Math.abs(b.y - p.y) > 25 || Math.abs(b.z - p.z) > 2) continue; const k = Math.cos(b.h), s = Math.sin(b.h), dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(Math.max(0, Math.abs(dx * k + dy * s) - b.len / 2), Math.max(0, Math.abs(dy * k - dx * s) - b.wid / 2)); near++; if (b.v > .6 && d < closest) closest = d; if (b.v < .1 && t.guests.cross.length) waited++; if (b.v > .6 && d < FOOT.body - .03) touched++; }
  }
  return { touched, waited, near, closest, moved };
}
describe('cars and a person on the road', () => {
  it.each([['Karama', 471, 333], ['Downtown', -3300, -4700], ['Deira', -240, 2700]] as const)('nobody is run over: %s', async (_, x, y) => {
    const w = await world(x, y, 480); for (const seed of [3, 11, 29]) for (const wild of [false, true]) { const r = await crossing(w, x, y, seed, wild); console.log(_, seed, wild, JSON.stringify(r)); expect(r.touched, `${_} ${seed}`).toBe(0); expect(r.near).toBeGreaterThan(100); }
  }, 400000);
});
