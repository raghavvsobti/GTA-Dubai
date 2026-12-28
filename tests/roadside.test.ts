import { kmAt } from '../src/core/szr';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
// @ts-expect-error the package has no types
import draco3d from 'draco3d';
import { SPECS } from '../src/core/vehicle';
import { HALF, MASTS, POST, railed, Side, type Mast, type Row } from '../src/core/roadside';
import { Cls, EF, type Edge } from '../src/core/types';
import { Vehicle } from '../src/core/vehicle';
import { halfAt, tapers } from '../src/core/tapers';
import type { World } from '../src/core/world';
import { beam, girder, Mesher, nodes, walkway } from '../src/render/transit';
import { loadGraph, loadWorld, square } from './util';

const AREAS = { marina: square(-17, -20, -15, -18), bay: square(-6, -8, -3, -6), jebelAli: square(-26, -34, -24, -33), alKhail: square(-4, -9, -2, -8), e311: square(7, -13, 9, -11) };
type Area = { w: World; edges: Edge[]; rows: { e: Edge; r: Row }[]; masts: { e: Edge; m: Mast }[] }; const A = {} as Record<keyof typeof AREAS, Area>;
beforeAll(async () => { const g = await loadGraph(), joints = tapers(g); for (const k of Object.keys(AREAS) as (keyof typeof AREAS)[]) { const w = await loadWorld(AREAS[k], joints); w.side.graph = g; const edges = [...w.edges.values()]; A[k] = { w, edges, rows: edges.flatMap(e => w.side.of(e).rows.map(r => ({ e, r }))), masts: edges.flatMap(e => w.side.of(e).masts.map(m => ({ e, m }))) }; } }, 60000);
/** Distance of a point to every road surface at the same height. Below zero the point lies on the road. */
const room = (w: World, x: number, y: number, z: number) => { let d = 99; for (const e of w.edgesNear(x, y)) { if (e.cls >= Cls.TRACK) continue; const p = w.project(e, x, y); if (p.over > .3 || Math.abs(w.terrain(x, y) + p.o - z) > 1.5) continue; d = Math.min(d, Math.abs(p.lat) - halfAt(e, p.s, p.lat)); } return d; };

describe('guard rails', () => {
  it('stand outside the paved shoulder of every road, also between the posts', () => {
    for (const [k, a] of Object.entries(A)) { let bad = 0, n = 0; for (const { r } of a.rows) if (r.kind !== Side.TUBE) for (let i = 3; i < r.p.length; i += 3) for (const t of [0, .5]) { n++; const f = (o: number) => r.p[i + o] + (r.p[i - 3 + o] - r.p[i + o]) * t; if (room(a.w, f(0), f(1), f(2)) < HALF - .02) bad++; } expect(n, k).toBeGreaterThan(2000); expect(bad / n, k).toBeLessThan(.002); }
  });
  it('the wall between the two directions of the Trade Centre tunnel stands beside every lane and has no gap', async () => {
    const g = await loadGraph(), w = await loadWorld(square(-3, -3, 0, -1), tapers(g)); w.side.graph = g; let len = 0, all = 0;
    for (const e of w.edges.values()) { const tubes = w.side.of(e).rows.filter(r => r.kind === Side.TUBE); const c = w.at(e, 1, e.len / 2, 0); if (!(e.flags & EF.TUNNEL) || Math.hypot(c.x + 1050, c.y + 1700) > 300) continue; if (e.lf === 4 && tubes.length) all += e.len; for (const r of tubes) for (let i = 0; i < r.p.length; i += 3) {
      if (i) len += Math.hypot(r.p[i] - r.p[i - 3], r.p[i + 1] - r.p[i - 2]);
      for (const q of w.edgesNear(r.p[i], r.p[i + 1])) { const p = w.project(q, r.p[i], r.p[i + 1]); if (p.over < .1 && Math.abs(w.centreZ(q, p.i, p.t) - r.p[i + 2]) < 1.5 && Math.cos(p.h - Math.atan2(e.y[1] - e.y[0], e.x[1] - e.x[0])) ** 2 > .9) expect(Math.abs(p.lat), `${e.id} beside ${q.id}`).toBeGreaterThan((q.lf + q.lb) * q.lw / 2 + .04); }
    } }
    expect(all).toBeGreaterThan(250); expect(len / all).toBeGreaterThan(.85);
  });
  it('are open wherever a lane leaves or joins', () => {
    let ways = 0; const shut: string[] = [];
    for (const [k, { w, edges }] of Object.entries(A)) for (const e of edges) for (const q of railed(e) ? w.next(e, 1) : []) {
      if (Math.abs(q.turn) > 1 || !w.edges.has(q.edge.id)) continue; ways++; const path: number[][] = []; for (let s = 40; s >= 0; s -= 1) path.push(pt(w, e, 1, e.len - s, e.hw)); for (let s = 0; s <= 40; s++) path.push(pt(w, q.edge, q.dir, s, q.edge.hw));
      for (let i = 1; i < path.length; i++) { const [x, y, z] = path[i]; for (const o of w.edgesNear(x, y)) for (const r of railed(o) ? w.side.of(o).rows : []) for (let j = 3; j < r.p.length; j += 3) if (Math.abs(r.p[j + 2] - z) < 1.1 && cross(path[i - 1], path[i], r.p, j)) { shut.push(`${k} ${e.id} to ${q.edge.id}`); } }
    }
    expect(ways).toBeGreaterThan(300); expect([...new Set(shut)]).toEqual([]);
  });
  it('cover most of the motorway and keep their posts about four metres apart', () => { for (const [k, { edges, rows }] of Object.entries(A)) { let km = 0, len = 0; for (const e of edges) if (railed(e) && !(e.flags & EF.LINK) && Math.max(...e.o) < .3) km += e.len * 2; for (const { e, r } of rows) { const n = r.p.length / 3; if (n < 4 || e.flags & EF.LINK || !railed(e)) continue; for (let i = 1; i < n; i++) { const d = Math.hypot(r.p[i * 3] - r.p[i * 3 - 3], r.p[i * 3 + 1] - r.p[i * 3 - 2]); expect(d).toBeGreaterThan(POST * .6); expect(d).toBeLessThan(POST * 1.6); if (!(e.flags & EF.LINK)) len += d; } } expect(len / km, k).toBeGreaterThan(.55); } });
  it('stop a car and let it slide along, on both sides, at any speed', () => {
    const { w, rows } = A.marina; let n = 0; for (const { e, r } of rows) { if (!railed(e) || e.flags & EF.LINK || r.p.length < 60 || n >= 24) continue; const i = 27, h = Math.atan2(r.p[i + 1] - r.p[i - 2], r.p[i] - r.p[i - 3]); n++;
      for (const v of [8, 25, 45]) { const c = new Vehicle(Object.values(SPECS)[0], w), a = h - r.side * .35 * (v < 30 ? 1 : .5), back = 3.4; c.place(r.p[i] - Math.cos(h - r.side * Math.PI / 2) * back, r.p[i + 1] - Math.sin(h - r.side * Math.PI / 2) * back, a); c.vx = v; for (let t = 0; t < 90; t++) c.step(1 / 120, { steer: 0, throttle: 0, brake: 0, handbrake: false }, 0); const p = w.project(e, c.x, c.y); if (p.over < 1) expect(p.lat * r.side, `edge ${e.id} at ${v} m/s`).toBeLessThan(e.hw + .3); }
    } expect(n).toBeGreaterThan(10);
  });
  it('show concrete where the pictures show it', () => { expect(A.alKhail.rows.some(q => q.r.kind === Side.CONCRETE)).toBe(true); expect(A.e311.rows.some(q => q.r.kind === Side.CONCRETE)).toBe(true); expect(A.jebelAli.rows.every(q => q.r.kind === Side.STEEL || Math.max(...q.e.o) > .3)).toBe(true); });
  it('are laid out again when a neighbour tile comes', async () => { const w = await loadWorld(['-16_-19']), all = () => [...w.edges.values()].flatMap(e => w.side.of(e).rows).length; all(); const rev = w.side.rev; for (const t of (await loadWorld(['-17_-19'])).tiles.values()) w.add(t); expect(w.side.rev).toBeGreaterThan(rev); const both = all(), fresh = await loadWorld(['-17_-19', '-16_-19']); expect(both).toBe([...fresh.edges.values()].flatMap(e => fresh.side.of(e).rows).length); });
});

describe('masts', () => {
  it('keep the measured distance along Sheikh Zayed Road, also where road pieces meet', () => {
    for (const [k, gap] of [['jebelAli', MASTS.south.gap], ['marina', MASTS.city.gap]] as const) { const m = A[k].masts.map(q => q.m).filter(q => q.kind === 'tee'); expect(m.length, k).toBeGreaterThan(12); const near = m.map(a => Math.min(...m.filter(b => b !== a).map(b => Math.hypot(a.x - b.x, a.y - b.y)))); near.sort((a, b) => a - b); expect(near[near.length >> 1], k).toBeGreaterThan(gap * .94); expect(near[near.length >> 1], k).toBeLessThan(gap * 1.06); expect(near[0], k).toBeGreaterThan(gap * .8); }
  });
  it('stand in the median and on the edge of the bridge, never in a lane', () => { let n = 0; for (const a of Object.values(A)) for (const { m } of a.masts) { n++; expect(room(a.w, m.x, m.y, m.z), `${m.kind} at ${m.x.toFixed(0)}, ${m.y.toFixed(0)}`).toBeGreaterThan(m.kind === 'bow' ? 0 : .4); } expect(n).toBeGreaterThan(100); });
  it('come in pairs on the bridge at Business Bay', () => { const b = A.bay.masts.filter(q => q.m.kind === 'bow'); expect(b.filter(({ m }) => m.z - A.bay.w.terrain(m.x, m.y) > .8).length).toBeGreaterThan(30); /* picture 1695813593 shows them on the level road before the bridge too */ for (const { m } of b) { const { km } = kmAt(m.x, m.y); expect(km).toBeGreaterThan(4.9); expect(km).toBeLessThan(6.15); } });
});

describe('bridges', () => {
  it('stand on columns that keep clear of every road below', () => { let n = 0; for (const [k, a] of Object.entries(A)) for (const e of a.edges) for (const c of a.w.side.of(e).columns) { n++; expect(c.z - c.g, k).toBeGreaterThan(2.5); let d = 99; for (const q of a.w.edgesNear(c.x, c.y)) { if (q === e) continue; const p = a.w.project(q, c.x, c.y); if (p.over < .5 && p.o < c.z - c.g - .5) d = Math.min(d, Math.abs(p.lat) - q.hw); } expect(d, `${k} ${e.id}`).toBeGreaterThan(1.2); } expect(n).toBeGreaterThan(60); });
  it('paint no bar in a lane', () => { let n = 0; for (const { w, edges } of Object.values(A)) for (const e of edges) for (const b of w.side.of(e).bars) { /* yellow lines and red paint lie in the lanes on purpose, see szr.test.ts */ if (b.yellow || b.red !== undefined) continue; n++; for (const t of [-.45, 0, .45]) { const x = b.x + Math.cos(b.h) * b.len * t, y = b.y + Math.sin(b.h) * b.len * t; for (const q of w.edgesNear(x, y)) { const p = w.project(q, x, y); if (railed(q) && p.over < .1 && Math.abs(p.o + w.terrain(x, y) - b.z) < 1) expect(Math.abs(p.lat), `edge ${q.id}`).toBeGreaterThan((q.lf + q.lb) * q.lw / 2 - .1); } } } expect(n).toBeGreaterThan(100); });
  it('metro girder, beam and footbridge show their outside', () => {
    const N = nodes([0, 0, 12, 0, 10, 0, 12, 0, 20, 0, 12, 0], 4, 2, 3, [5, 5, 5]); for (const [name, f, mid] of [['girder', (m: Mesher) => girder(m, N, 0, 0, false), 11.5], ['beam', (m: Mesher) => beam(m, N.map(n => ({ ...n, w: 0 })), 0, 0), 12], ['walkway', (m: Mesher) => walkway(m, N, 0, 0), 13.4]] as const) {
      const m = new Mesher(); f(m); let side = 0, belly = 0; for (let i = 0; i < m.p.length; i += 3) { const y = m.p[i + 1], z = m.p[i + 2], ny = m.n[i + 1], nz = m.n[i + 2]; if (Math.abs(z) > (name === 'girder' ? 4.6 : name === 'beam' ? .41 : 2.2) && Math.abs(nz) > .9) side += Math.sign(nz * z); if (y < mid - 1 && Math.abs(ny) > .9) belly += Math.sign(ny); }
      expect(side, name).toBeGreaterThan(0); if (name !== 'walkway') expect(belly, name).toBeLessThan(0); }
  });
});

describe('models', () => {
  it('are light enough for hundreds of pieces', async () => {
    const f = 'public/assets/roadside/roadside.glb'; expect(readFileSync(f).length).toBeLessThan(160e3); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() }), doc = await io.read(f), tris: Record<string, number> = {};
    for (const n of doc.getRoot().listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) tris[n.getName()] = (tris[n.getName()] ?? 0) + p.getIndices()!.getCount() / 3;
    for (const n of ['fuelRoof', 'fuelPost', 'fuelPump', 'fuelName', 'fuelSign', 'rail', 'railEnd', 'railEndL', 'wall', 'fence', 'mast', 'tee', 'bow', 'flex', 'metroHead', 'pierShaft', 'pierHead']) { expect(tris[`${n}_near`], n).toBeLessThan(2000); expect(tris[`${n}_mid`], n).toBeLessThan(320); if (n !== 'metroHead') expect(tris[`${n}_far`], n).toBeLessThan(60); }
  });
});

const pt = (w: World, e: Edge, d: 1 | -1, s: number, hw: number) => { const p = w.at(e, d, s, 0); void hw; return [p.x, p.y, p.z]; };
const cross = (a: number[], b: number[], p: Float64Array, j: number) => { const s = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), x0 = p[j - 3], y0 = p[j - 2], x1 = p[j], y1 = p[j + 1]; return s(a[0], a[1], b[0], b[1], x0, y0) * s(a[0], a[1], b[0], b[1], x1, y1) < 0 && s(x0, y0, x1, y1, a[0], a[1]) * s(x0, y0, x1, y1, b[0], b[1]) < 0; };
