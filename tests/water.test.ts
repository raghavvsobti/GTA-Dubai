import { beforeAll, describe, expect, test } from 'vitest';
import { writeFileSync } from 'node:fs';
import { waterAt } from '../src/core/shore';
import { EF } from '../src/core/types';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { Afloat, beach, flood, shoreNear, TIMES, wetAt } from '../src/core/water';
import type { World } from '../src/core/world';
import { Drive } from '../src/game/drive';
import type { RoadGraph } from '../src/core/graph';
import { loadGraph, loadWorld, Tiles } from './util';

/** The whole coast and the waters inside: name, tiles. */
const COAST: Record<string, string[]> = { 'JBR and Marina': ['-17_-18', '-17_-19', '-16_-19', '-16_-18'], 'Palm': ['-15_-14', '-14_-14'], 'Kite Beach': ['-10_-9', '-9_-8'], 'Jumeirah': ['-7_-6', '-5_-3'], 'canal': ['-4_-7', '-6_-5'], 'Burj lake': ['-3_-6'], 'creek': ['0_1', '1_1', '1_0'], 'Festival City': ['4_-3', '5_-3'], 'Ras Al Khor': ['3_-6'] };
const DT = 1 / 120, GAS = { steer: 0, throttle: 1, brake: 0, handbrake: false }, REST = { steer: 0, throttle: 0, brake: 0, handbrake: false };

describe('water has a bottom', () => {
  test('the sand goes down without a step and never comes up again', () => { let last = beach(0, 1.4); expect(last).toBeCloseTo(1.4); for (let o = .1; o < 80; o += .1) { const h = beach(o, 1.4); expect(h).toBeLessThanOrEqual(last + 1e-9); expect(last - h).toBeLessThan(.04); last = h; } expect(beach(500, 1.4)).toBe(-4.5); });
  test('nothing stands on open water, and every road, bridge and lane over it stays dry', async () => {
    const T = new Tiles(null), out: string[] = []; let lid = 0, wet = 0, decks = 0, sunk = 0;
    for (const [name, keys] of Object.entries(COAST)) {
      const l = keys.filter(k => T.have.has(k)); if (!l.length) continue; const w = T.world(l); w.bed = null; let before = 0, n = 0; const step = 9; const spots: [number, number][] = [];
      for (const k of l) { const [i, j] = k.split('_').map(Number); for (let x = i * 1000 + 4; x < i * 1000 + 1000; x += step) for (let y = j * 1000 + 4; y < j * 1000 + 1000; y += step) { if (!waterAt(w.tiles, x, y)) continue; const q = w.surface(x, y, w.terrain(x, y)); if (q.edge) continue; n++; spots.push([x, y]); if (q.z > w.tiles.get(k)!.water[0].z + .5) before++; } }
      flood(w); let after = 0; for (const [x, y] of spots) { const q = w.surface(x, y, 2), s = wetAt(w, x, y)!; if (q.z > s.level - .1 && !(shoreNear(w, x, y).soft && shoreNear(w, x, y).d < 11.5)) after++; } lid += before; wet += n; sunk += after; out.push(`${name}: ${n} places on water, a car stood on ${before} of them before, on ${after} now`);
      for (const k of l) for (const e of w.tiles.get(k)!.edges) { if (e.flags & EF.TUNNEL || !(e.lf + e.lb)) continue; const dir = e.lf ? 1 : -1; for (let s = 2; s < e.len; s += 12) { const m = w.at(e, dir, s, 0); if (!waterAt(w.tiles, m.x, m.y)) continue; decks++; const q = w.surface(m.x, m.y, m.z, e); expect(Math.abs(q.z - m.z), `${name} ${e.id} ${s}`).toBeLessThan(.3); } }
    }
    if (process.env.WATER_OUT) writeFileSync(process.env.WATER_OUT, out.join('\n') + `\nplaces on roads and bridges over water: ${decks}`); expect(wet).toBeGreaterThan(5000); expect(lid).toBeGreaterThan(5000); expect(sunk).toBe(0); expect(decks).toBeGreaterThan(100);
  }, 170000);
});

describe('a car in the water', () => {
  let w: World, g: RoadGraph; beforeAll(async () => { w = await loadWorld(['-10_-9', '-9_-9', '1_1', '0_1', '1_0']); flood(w); g = await loadGraph(); }, 90000);
  /** a place on the shore of this kind, with the way out to the sea */
  const shore = (k: string, soft: boolean) => { const t = w.tiles.get(k)!; for (let x = 60; x < 940; x += 7) for (let y = 60; y < 940; y += 7) { const X = t.ox + x, Y = t.oy + y; if (!waterAt(w.tiles, X, Y)) continue; const s = shoreNear(w, X, Y); if (s.d > 32 || s.d < 26 || s.soft !== soft) continue; for (let a = 0; a < 6.28; a += .2) { const c = Math.cos(a), q = Math.sin(a), land = [38, 44, 50, 56].every(r => !waterAt(w.tiles, X - c * r, Y - q * r) && !w.surface(X - c * r, Y - q * r, 2).edge && !w.solids.hit(X - c * r, Y - q * r, 3, 2)) && [10, 20, 30, 45, 60].every(r => waterAt(w.tiles, X + c * r, Y + q * r)); if (land) return { x: X - c * 50, y: Y - q * 50, h: a }; } } throw new Error('no shore ' + k); };
  const run = (c: Vehicle, a: Afloat, s: number, gas = GAS) => { for (let i = 0; i < s * 120; i++) { if (!a.on) c.step(DT, gas, 0); a.step(DT, c, i % 4 === 0); } };
  test('from the beach it slows in the shallows, floats nose down, the engine stops, it sinks', () => {
    const p = shore('-10_-9', true), c = new Vehicle(SPECS.corolla, w), a = new Afloat(w); c.gives = () => true; c.place(p.x, p.y, p.h); let t = 0; const z0 = c.z; while (!a.on && t < 40) { run(c, a, .1); t += .1; } expect(a.stage).toBe('float'); const names = a.news.map(n => n.t); expect(names).toContain('wade'); expect(c.kmh).toBeLessThan(45); expect(c.z).toBeLessThan(z0 - 1);
    run(c, a, 1); expect(c.pitch).toBeLessThan(-.02); expect(a.dead).toBe(false); run(c, a, 1.5); expect(a.dead).toBe(true); expect(c.power).toBe(0); expect(a.dark).toBe(false); const f = c.z; run(c, a, 6.5); expect(a.dark).toBe(true); expect(c.z).toBeLessThan(f - .3); run(c, a, 3); expect(a.stage).toBe('gone'); expect(a.news.filter(n => n.t === 'gone').length).toBe(1);
  });
  test('over the edge of a quay it falls in and does not come up the wall again', () => {
    const p = shore('1_1', false), c = new Vehicle(SPECS.patrol, w), a = new Afloat(w), solids = w.solids; (w as { solids: unknown }).solids = { near: () => ({ n: 0, d: new Float64Array(0) }), inside: () => false, room: () => 0 }; try { c.place(p.x, p.y, p.h); let t = 0; while (!a.on && t < 30) { run(c, a, .1); t += .1; } expect(a.on).toBe(true); expect(a.news.some(n => n.t === 'splash')).toBe(true); c.heading += Math.PI; run(c, a, TIMES.gone + .5); expect(waterAt(w.tiles, c.x, c.y)).toBe(true); expect(c.z).toBeLessThan(a.level - 1.5); } finally { (w as { solids: unknown }).solids = solids; }
  });
  test('a drive nobody looks after puts the car back on a road', () => {
    const p = shore('-10_-9', true), d = new Drive({ world: w, graph: g, car: 'camry', mode: 'explore', mission: null, route: null, dest: null, density: 'empty', seed: 3 }); d.car.gives = () => true; d.car.place(p.x, p.y, p.h); d.locate(); const got: string[] = []; for (let i = 0; i < 60 * 45 && !got.includes('back'); i++) { d.step(1 / 60, d.afloat.on ? REST : GAS, { wet: 0, night: false }); for (const e of d.events.splice(0)) got.push(e.t === 'water' ? e.what : e.t); }
    expect(got).toContain('gone'); expect(got).toContain('back'); expect(d.afloat.on).toBe(false); expect(d.car.power).toBe(1); expect(d.pos).toBeTruthy(); expect(waterAt(w.tiles, d.car.x, d.car.y) && !d.pos).toBe(false); d.step(.5, GAS, { wet: 0, night: false }); expect(d.afloat.on).toBe(false);
  });
  test('in a tunnel under the sea the car stays dry, on every road of it', async () => {
    const t = await loadWorld(['-19_-14', '-18_-14', '-19_-13', '-18_-13']); flood(t); let n = 0; for (const T of t.tiles.values()) for (const e of T.edges) { if (!(e.flags & EF.TUNNEL) || !(e.lf + e.lb)) continue; const dir = e.lf ? 1 : -1; for (let s = 3; s < e.len - 3; s += 15) for (let lane = 0; lane < (dir === 1 ? e.lf : e.lb); lane++) {
      const m = t.at(e, dir, s, lane); if (!waterAt(t.tiles, m.x, m.y)) continue; n++; const c = new Vehicle(SPECS.corolla, t), a = new Afloat(t); c.place(m.x, m.y, m.h); c.z = m.z; for (let k = 0; k < 6; k++) a.step(DT, c, true); expect(a.stage, `${e.id} ${s} ${lane}`).toBe('dry'); } } expect(n).toBeGreaterThan(20);
  }, 60000);
});
