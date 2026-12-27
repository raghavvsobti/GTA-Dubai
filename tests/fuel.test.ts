import { existsSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CANOPIES, isCanopy, ISLAND, type Station } from '../src/core/fuel';
import { halfAt, tapers } from '../src/core/tapers';
import { SPECS, Vehicle } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { loadGraph, loadWorld } from './util';

const all: { w: World; s: Station; c: typeof CANOPIES[number] }[] = [];
beforeAll(async () => { const joints = tapers(await loadGraph()); for (const c of CANOPIES) { const X = Math.floor(c[0] / 1000), Y = Math.floor(c[1] / 1000), k: string[] = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (existsSync(`public/world/t/${X + i}_${Y + j}.json.gz`)) k.push(`${X + i}_${Y + j}`); if (!k.includes(`${X}_${Y}`)) continue; const w = await loadWorld(k, joints); all.push({ w, c, s: w.side.fuel.near(c[0], c[1], 1)[0] }); } }, 900000);
/** Distance to the nearest road surface at this height. */
const room = (w: World, x: number, y: number, z: number) => { let d = 99; for (const e of w.edgesNear(x, y)) { const p = w.project(e, x, y); if (p.over < .5 && Math.abs(w.centreZ(e, p.i, p.t) - z) < 4) d = Math.min(d, p.d - halfAt(e, p.s, p.lat)); } return d; };

describe('petrol stations', () => {
  it('replace the flat roofs of the map', () => { expect(all.length).toBe(CANOPIES.length); expect(all.length).toBeGreaterThan(70); let n = 0; for (const { w, c } of all) if (w.buildingsNear(c[0], c[1]).length || [...w.tiles.values()].some(t => t.buildings.some(b => b.kind === 11 && isCanopy(t.ox + (b.minx + b.maxx) / 2, t.oy + (b.miny + b.maxy) / 2)))) n++; expect(n / all.length).toBeGreaterThan(.95); });
  it('have nothing in a lane', () => {
    let signs = 0; for (const { w, s } of all) {
      for (const [x, y] of s.columns) expect(room(w, x, y, s.z)).toBeGreaterThan(.3); for (const [x, y] of s.pumps) for (const k of [-1, 0, 1]) expect(room(w, x - Math.sin(s.h) * k * ISLAND[0], y + Math.cos(s.h) * k * ISLAND[0], s.z)).toBeGreaterThan(ISLAND[1]);
      if (s.sign) { signs++; for (const k of [-1.2, 0, 1.2]) expect(room(w, s.sign.x - Math.sin(s.sign.h) * k, s.sign.y + Math.cos(s.sign.h) * k, s.sign.z)).toBeGreaterThan(.8); }
    } expect(signs / all.length).toBeGreaterThan(.9);
  });
  it('have pumps and columns under the roof', () => { let bare = 0; for (const { s } of all) { if (!s.pumps.length || s.columns.length < 2) bare++; for (const [x, y] of [...s.columns, ...s.pumps]) { const u = (x - s.x) * Math.cos(s.h) + (y - s.y) * Math.sin(s.h), v = (y - s.y) * Math.cos(s.h) - (x - s.x) * Math.sin(s.h); expect(Math.abs(u)).toBeLessThan(s.long / 2); expect(Math.abs(v)).toBeLessThan(s.wide / 2); } } expect(bare / all.length).toBeLessThan(.15); });
  it('stop a car at a pump', () => { const { w, s } = all.find(q => q.s.pumps.length > 2)!, [x, y] = s.pumps[0], a = s.h, c = new Vehicle(Object.values(SPECS)[0], w); c.place(x - Math.cos(a) * 5, y - Math.sin(a) * 5, a); c.vx = 6; for (let t = 0; t < 240; t++) c.step(1 / 120, { steer: 0, throttle: 0, brake: 0, handbrake: false }, 0); expect((c.x - x) * Math.cos(a) + (c.y - y) * Math.sin(a)).toBeLessThan(0); });
});
