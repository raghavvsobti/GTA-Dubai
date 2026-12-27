import { describe, expect, test } from 'vitest';
import { signalPost } from '../src/core/signals';
import { SOLID_N, Solid } from '../src/core/solids';
import { tapers } from '../src/core/tapers';
import { LAMP_UP } from '../src/core/tile';
import type { Edge, Tile } from '../src/core/types';
import { World } from '../src/core/world';
import { blocked } from './sweep';
import { loadGraph, loadTile } from './util';

/** Tiles in all corners of the map, on both sides of zero: a mistake with the origin of a tile stays unseen in 0_0. */
const TILES = ['1_2', '3_3', '7_-2', '10_-9', '2_-1', '-2_-6', '-3_-6', '-5_-8', '-16_-19', '-17_-19', '-12_-32', '0_0'], g = await loadGraph(), J = tapers(g);
const around = async (k: string) => { const w = new World(), [a, b] = k.split('_').map(Number); w.side.graph = g; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) try { w.add(await loadTile(`${a + i}_${b + j}`, J)); } catch { /* the map ends here */ } return { w, t: w.tiles.get(k)! }; };
/** Where src/render/actors.ts draws a lamp, a palm or a shelter. */
const drawn = (w: World, t: Tile, p: { x: number; y: number; o: number }) => { const x = p.x + t.ox, y = p.y + t.oy; return { x, y, z: w.terrain(x, y) + p.o }; };
/** Metres from the nearest kerb, negative on the road, for roads between lo and hi above the foot. */
const kerb = (w: World, q: { x: number; y: number; z: number }, lo = -99, hi = 99) => { let m = 99, by: Edge | null = null, h = 0; for (const e of w.edgesNear(q.x, q.y)) { const p = w.project(e, q.x, q.y); if (p.over > .3) continue; const z = w.at(e, 1, p.s, p.lat).z - q.z; if (z < lo || z > hi) continue; const d = Math.abs(p.lat) - e.hw; if (d < m) { m = d; by = e; h = p.h; } } return { m, by, h }; };

describe('lamps, palms and bus shelters', () => {
  test.each(TILES)('stand beside the roads of tile %s, not on them, and the solid ones stand where they are drawn', async k => {
    const { w, t } = await around(k); expect(t.lamps.length).toBeGreaterThan(50); let near = 0;
    for (const l of t.lamps) { const q = drawn(w, t, l); if (kerb(w, q).m < 5) near++; expect(kerb(w, q, -4.5, LAMP_UP[l.k]).m, `lamp at ${q.x.toFixed(1)}, ${q.y.toFixed(1)}`).toBeGreaterThan(0); }
    expect(near / t.lamps.length, 'lamps beside a road').toBeGreaterThanOrEqual(.9);
    for (const p of t.palms) { const q = drawn(w, t, p); expect(kerb(w, q, -4.5, 8).m, `palm at ${q.x.toFixed(1)}, ${q.y.toFixed(1)}`).toBeGreaterThan(0); }
    for (const b of t.bus) { const q = drawn(w, t, b); expect(kerb(w, q, -4.5, 3).m, `shelter at ${q.x.toFixed(1)}, ${q.y.toFixed(1)}`).toBeGreaterThan(1.3); }
    /* the solid list has the same lamps at the same places */ let has = 0, want = 0;
    for (const l of t.lamps) { const q = drawn(w, t, l); if (w.side.replaced(l, t.ox, t.oy)) continue; want++; const { n, d } = w.solids.near(q.x, q.y); for (let i = 0, o = 0; i < n; i++, o += SOLID_N) if (d[o + 8] === Solid.POST && Math.hypot(d[o] - q.x, d[o + 1] - q.y) < .05) { has++; break; } }
    expect(has / want, 'lamps in the solid list').toBeGreaterThan(.99);
    expect(blocked(w, t.edges, () => true).filter(l => new RegExp(`^kind (${Solid.POST}|${Solid.TREE}|${Solid.THING}) `).test(l)), 'posts, trees and shelters in a lane').toEqual([]);
  }, 120e3);
  test('the lamp in the U-turn near Media City stands clear of the bumper of a car that swings round', async () => {
    const { w } = await around('-10_-14'), e = w.edges.get(117206)!; let n = 0; for (const t of w.tiles.values()) for (const l of t.lamps) { const q = drawn(w, t, l), p = w.project(e, q.x, q.y); if (p.over > .3 || p.s > 12 || Math.abs(p.lat) > 9) continue; n++; expect(Math.abs(p.lat) - e.hw).toBeGreaterThan(1.9); } expect(n).toBeGreaterThan(0);
  }, 60e3);
  test('signal posts stand beside the roads and do not reach through a bridge', async () => {
    let n = 0; const bad: string[] = []; for (const k of ['-1_-1', '-5_-8', '0_0']) { const { w, t } = await around(k); for (const c of t.signals) for (const a of c.ap) { const e = w.edges.get(a.edge); if (!e) continue; const p = signalPost(w, e, a.dir, a.s); n++; const m = kerb(w, p, -3, 7).m; if (m < 0) bad.push(`${k} road ${e.id} at ${p.x.toFixed(0)}, ${p.y.toFixed(0)}: ${m.toFixed(1)}`); } } expect(n).toBeGreaterThan(15); expect(bad).toEqual([]);
  }, 60e3);
  test('shelters stand along the road with their back to it turned away', async () => {
    let near = 0, by = 0, along = 0, n = 0; for (const k of TILES) { const { w, t } = await around(k); for (const b of t.bus) { const q = drawn(w, t, b), r = kerb(w, q); n++; /* the map has some of them at the back of a wide pavement, up to 13 m */ if (r.m < 10) near++; if (r.m > 5) continue; by++; const c = Math.cos(b.h - r.h); /* the glass wall, measured from the same road */ const wall = w.project(r.by!, q.x + Math.sin(b.h) * .9, q.y - Math.cos(b.h) * .9); if (Math.abs(c) > .9 && Math.abs(wall.lat) - r.by!.hw > r.m) along++; } }
    expect(n).toBeGreaterThan(30); expect(near / n).toBeGreaterThanOrEqual(.9); expect(by / n).toBeGreaterThan(.6); expect(along / by).toBeGreaterThanOrEqual(.95);
  }, 200e3);
});
