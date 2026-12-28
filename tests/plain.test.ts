import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { RoadGraph } from '../src/core/graph';
import { levelPlain, plainTile, replacePlain, roughHeight } from '../src/core/plain';
import { tapers, taperTile, type Tapers } from '../src/core/tapers';
import { decodeTile } from '../src/core/tile';
import type { Tile } from '../src/core/types';
import { World } from '../src/core/world';
import { Traffic } from '../src/core/traffic';
import { along, onWay, ROAD_AHEAD, soon, wanted } from '../src/render/tileOrder';

const file = (f: string) => gunzipSync(readFileSync(`public/world/${f}`)), json = (f: string) => JSON.parse(file(f).toString()); let g: RoadGraph, joints: Tapers;
const real = (k: string) => taperTile(decodeTile(json(`t/${k}.json.gz`)), joints), PLACES = ['0_0', '-3_-4', '-5_-5', '-9_-10', '-14_-15'];
beforeAll(() => { g = new RoadGraph(); g.parse(new Uint8Array(file('graph.bin.gz')).slice().buffer); joints = tapers(g); });

describe('a plain piece of the map', () => {
  it('has the roads of the real one: numbers, lanes, limits, turns, and nearly the same line', () => {
    const w = new World(), off: number[] = []; let slim = 0, all = 0;
    for (const k of PLACES) { const a = plainTile(g, w, k, joints), b = real(k), at = new Map(a.edges.map(e => [e.id, e])); expect(a.edges.length, k).toBe(b.edges.length);
      for (const e of b.edges) { const p = at.get(e.id)!; expect([p.a, p.b, p.lf, p.lb, p.speed, p.cls, p.name], `${k} ${e.id}`).toEqual([e.a, e.b, e.lf, e.lb, e.speed, e.cls, e.name]); all++; if (Math.abs(p.hw - e.hw) > .05) { slim++; expect(p.hw).toBeGreaterThan(e.hw); } expect(p.turnF).toEqual(e.turnF); expect(p.turnB).toEqual(e.turnB); for (let i = 0; i < e.x.length; i++) off.push(w.project(p, e.x[i], e.y[i]).d); } }
    off.sort((a, b) => a - b); expect(off[off.length >> 1]).toBeLessThan(.3); expect(off[Math.floor(off.length * .95)]).toBeLessThan(3.2); /* some streets are measured narrower than their class, none is wider */ expect(slim / all).toBeLessThan(.1);
  }, 60000);
  it('joins the ground of the pieces beside it, and a road comes down from a bridge without a step', () => {
    const w = new World(); for (const k of ['-4_-4', '-2_-4', '-3_-5', '-3_-3']) w.add(real(k)); w.add(plainTile(g, w, '-3_-4', joints)); let worst = 0; for (let i = 5; i < 1000; i += 25) for (const [ax, ay, bx, by] of [[-3000.01, -4000 + i, -2999.99, -4000 + i], [-2000.01, -4000 + i, -1999.99, -4000 + i], [-3000 + i, -4000.01, -3000 + i, -3999.99], [-3000 + i, -3000.01, -3000 + i, -2999.99]]) worst = Math.max(worst, Math.abs(w.terrain(ax, ay) - w.terrain(bx, by))); expect(worst).toBeLessThan(.25);
    let joinsUp = 0; for (const e of w.edges.values()) if (e.tile === '-3_-4') { for (let i = 1; i < e.x.length; i++) expect(Math.abs(e.o[i] - e.o[i - 1])).toBeLessThan(.06 * (e.s[i] - e.s[i - 1]) + .05); for (const [n, o] of [[e.a, e.o[0]], [e.b, e.o[e.o.length - 1]]]) for (const q of w.nodes.get(n) ?? []) if (q.tile !== e.tile) { const u = q.a === n ? q.o[0] : q.o[q.o.length - 1]; if (Math.abs(u) > .5) { joinsUp++; expect(Math.abs(u - o)).toBeLessThan(.6); } } } expect(joinsUp).toBeGreaterThan(0);
  }, 60000);
  it('follows when the piece beside it gets its real heights: no step at the border, and the roads stay the same objects', () => {
    const w = new World(), f = roughHeight(json('far.json.gz')), step = (k: string) => { const [x, y] = k.split('_').map(n => +n * 1000); let m = 0; for (let i = 5; i < 1000; i += 25) m = Math.max(m, Math.abs(w.terrain(x - .01, y + i) - w.terrain(x + .01, y + i))); return m; }, bridges = () => { let m = 0; for (const l of w.nodes.values()) for (const a of l) for (const b of l) if (a.tile !== b.tile) { const o = (e: typeof a) => e.a === e.b ? 0 : w.nodes.get(e.a) === l ? e.o[0] : e.o[e.o.length - 1]; m = Math.max(m, Math.abs(o(a) - o(b))); } return m; };
    for (const [a, b] of [['-4_-4', '-3_-4'], ['81_-50', '82_-50']]) { const p = plainTile(g, w, a, joints, f); w.add(p); const q = plainTile(g, w, b, joints, f); w.add(q); const roads = [...q.edges]; replacePlain(w, p, real(a)); const before = step(b), high = bridges(); levelPlain(q, plainTile(g, w, b, joints, f)); expect(before, b).toBeGreaterThan(.2); expect(step(b), b).toBeLessThan(.25); expect(step(b)).toBeLessThan(before); expect(bridges()).toBeLessThanOrEqual(high); expect(q.edges.every((e, i) => e === roads[i] && w.edges.get(e.id) === e)).toBe(true); w.remove(a); w.remove(b); }
  }, 60000);
  it('carries a car, and gives way to the real one without taking the road from under it', () => {
    const w = new World(), p = plainTile(g, w, '0_0', joints); w.add(p); const e = p.edges.find(q => q.cls < 7 && q.len > 80 && !q.lb)!, at = w.at(e, 1, e.len / 2, 0), pos = w.locate(at.x, at.y, at.z, at.h)!; expect(pos.edge).toBe(e); expect(w.surface(at.x, at.y, at.z).paved).toBe(true); w.parked.add(p); w.solids; w.side.touch(0, 0);
    const t = real('0_0'), truth = t.edges.find(q => q.id === e.id)!, line = [...truth.x]; replacePlain(w, p, t); expect(w.tiles.get('0_0')).toBe(t); expect(w.edges.get(e.id)).toBe(e); expect([...e.x]).toEqual(line); expect(e.tile).toBe('0_0'); expect(w.edges.size).toBe(t.edges.length); expect(new Set([...w.nodes.values()].flat()).size).toBe(t.edges.length);
    const b = w.at(e, 1, e.len / 2, 0); expect(w.locate(b.x, b.y, b.z, b.h)!.edge).toBe(e);
  }, 60000);
  it('is made in little time (a few ms, the bound is for a busy machine)', () => { const w = new World(); for (const k of ['-4_-4', '-2_-4']) w.add(real(k)); plainTile(g, w, '1_1', joints); const c = process.cpuUsage(); for (const k of PLACES) plainTile(g, w, k, joints); expect(process.cpuUsage(c).user / 1000 / PLACES.length).toBeLessThan(100); }, 60000);
  it('knows the rough height of the land', () => { const f = json('far.json.gz'), h = roughHeight(f); expect(h(0, 0)).toBeGreaterThan(0); expect(h(82500, -49500)).toBeGreaterThan(150); expect(Number.isFinite(h(1e7, -1e7))).toBe(true); });
});

describe('the worker', () => {
  const got: any[] = [], self = { postMessage: (m: unknown) => { got.push(m); }, onmessage: null as null | ((e: { data: unknown }) => Promise<void>) };
  it('draws a plain piece, gives up a request that is taken back, and goes on after a line that hangs', async () => {
    vi.stubGlobal('self', self); let cut = 0; vi.stubGlobal('fetch', (_: string, o?: RequestInit) => new Promise((__, no) => { o?.signal?.addEventListener('abort', () => { cut++; no(new Error('aborted')); }); }));
    await import('../src/render/tile.worker'); const p = plainTile(g, new World(), '-5_-5', joints); await self.onmessage!({ data: { id: 0, plain: p, detail: 1, splat: 64 } }); const m = got.at(-1)!; expect(m.plain).toBe('-5_-5'); expect(m.mesh.road.idx.length).toBeGreaterThan(300); expect(m.mesh.ground.idx.length).toBeGreaterThan(300); expect(m.mesh.buildings).toHaveLength(0);
    const job = self.onmessage!({ data: { id: 7, url: 'x', city: '', detail: 0, splat: 64 } }); await self.onmessage!({ data: { stop: 7 } }); await job; expect(cut).toBeGreaterThan(0); expect(got.at(-1)).toMatchObject({ id: 7, error: expect.stringContaining('aborted') });
    vi.useFakeTimers(); const slow = self.onmessage!({ data: { id: 8, url: 'x', city: '', detail: 0, splat: 64 } }); await vi.advanceTimersByTimeAsync(41000); vi.useRealTimers(); await slow; expect(got.at(-1).id).toBe(8); vi.unstubAllGlobals();
  }, 60000);
});

describe('order of the tiles', () => {
  const have = new Set(Array.from({ length: 400 }, (_, i) => `${i % 20 - 10}_${Math.floor(i / 20) - 10}`)), v = 200 / 3.6;
  it('standing: the nearest first', () => { const l = wanted(have, 480, 470, 0, 0, 1300); expect(l[0]).toBe('0_0'); expect(l.slice(1, 5).sort()).toEqual(['-1_0', '0_-1', '0_1', '1_0']); });
  it('driving: what you reach comes before what you leave, and nothing that was wanted is missing', () => { const l = wanted(have, 500, 500, v * 7, 0, 1300); expect(l.slice(0, 2)).toEqual(['0_0', '1_0']); expect(l).toContain('2_0'); expect(l.indexOf('2_0')).toBeLessThan(l.indexOf('-1_0')); for (const k of wanted(have, 500, 500, 0, 0, 1300)) expect(l).toContain(k); });
  it('at 200 km/h a tile is asked for at least 15 s before the car is on it, on every tier, and its file 25 s before', () => {
    for (const R of [900, 1300, 1900]) { let first = 0, file = 0; for (let t = 0; t < 60; t += .1) { const x = 500 + v * t; if (!first && wanted(have, x, 500, v * 7, 0, R).includes('4_0')) first = (4000 - x) / v; if (!file && (first || soon(have, x, 500, v * 7, 0, R).includes('4_0'))) file = (4000 - x) / v; } expect(first, `radius ${R}`).toBeGreaterThan(15); expect(file, `file ${R}`).toBeGreaterThan(25); }
  });
  it('the way ahead: the tiles under the car within the next seconds', () => { expect(onWay(have, 500, 500, 0, 0)).toEqual(['0_0']); expect(onWay(have, 500, 500, v * 7, 0, 15)).toEqual(['0_0', '1_0']); expect(onWay(have, 990, 500, 0, 0)).toEqual(['0_0', '1_0']); });
  it('there is a road as far as the autopilot and the other cars look, also when you stand', () => { expect(along(have, 500, 500, 0)).toEqual(['0_0', '1_0']); expect(along(have, 1000 - 550, 500, 0)).toContain('1_0'); expect(along(have, 1000 - 700, 500, 0)).toEqual(['0_0']); expect(along(have, 30, 500, 0)[0]).toBe('-1_0'); expect(ROAD_AHEAD).toBeGreaterThan(new Traffic(new World(), 1).radius * 1.08 + 150); });
  it('real pieces are asked for long before a plain one has to stand in', () => { for (const R of [900, 1300, 1900]) for (const kmh of [60, 100, 140, 200]) { const u = kmh / 3.6; let at = 0; for (let x = 0; x < 4000 && !at; x += 5) if (wanted(have, x + .1, 500, u * 7, 0, R).includes('4_0')) at = 4000 - x; expect(at - ROAD_AHEAD, `${R} ${kmh}`).toBeGreaterThan(280); } });
  it('files travel ahead at speed only', () => { expect(soon(have, 500, 500, 5 * 7, 0, 1300)).toEqual([]); });
});
