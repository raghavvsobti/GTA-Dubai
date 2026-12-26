import { existsSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import { grown, halfAt, TAPER, taperTile, tapers, type Tapers } from '../src/core/tapers';
import { decodeTile, gunzip } from '../src/core/tile';
import { EF, type Edge } from '../src/core/types';
import { World } from '../src/core/world';
import { bin, loadGraph } from './util';

/** Every joint of two pieces of Sheikh Zayed Road, from the border to the Trade Centre. */
let g: RoadGraph, T: Tapers, W: World, plain: World; const joints: [number, number][] = [];
beforeAll(async () => {
  g = await loadGraph(); T = tapers(g); const mine = (e: number) => /^Sheikh Zayed Road/.test(g.names[g.name[e]]?.[0] ?? '') && g.cls[e] < 2 && g.flags[e] & EF.ONEWAY && !(g.flags[e] & (EF.LINK | EF.CLOSED)), into = new Map<number, number[]>(), keys = new Set<string>();
  for (let e = 0; e < g.m; e++) if (mine(e)) { const l = into.get(g.b[e]) ?? []; l.push(e); into.set(g.b[e], l); const p = g.poly(e * 2); for (let i = 0; i < p.length; i += 2) keys.add(`${Math.floor(p[i] / 1000)}_${Math.floor(p[i + 1] / 1000)}`); }
  for (let e = 0; e < g.m; e++) if (mine(e)) for (const a of into.get(g.a[e]) ?? []) if (into.get(g.a[e])!.length === 1 && a !== e) joints.push([a, e]);
  W = new World(); plain = new World(); for (const k of keys) if (existsSync(new URL(`../public/world/t/${k}.json.gz`, import.meta.url))) { const j = JSON.parse(new TextDecoder().decode(await gunzip(await bin(`t/${k}.json.gz`)))); W.add(taperTile(decodeTile(j), T)); plain.add(decodeTile(j)); }
}, 60000);

const half = (e: Edge) => (e.lf + e.lb) * e.lw / 2;
/** Sideways jump at a joint of a line that lies `a` metres beside the first road and `b` beside the second. */
const jump = (w: World, i: Edge, o: Edge, a: number, b: number) => { const p = w.at(i, 1, i.len, a), q = w.at(o, 1, 0, b); return Math.abs((q.x - p.x) * Math.sin(p.h) - (q.y - p.y) * Math.cos(p.h)); };
const each = (w: World, f: (i: Edge, o: Edge) => void) => { for (const [a, b] of joints) { const i = w.edges.get(a), o = w.edges.get(b); if (i && o && Math.cos(w.at(i, 1, i.len, 0).h - w.at(o, 1, 0, 0).h) > .97) f(i, o); } };

describe('joints where the lane count changes', () => {
  it('keep the lane lines of Sheikh Zayed Road in one piece', () => {
    let n = 0, was = 0; const bad: string[] = []; each(plain, (i, o) => { if (Math.min(jump(plain, i, o, -half(i), -half(o)), jump(plain, i, o, half(i), half(o))) > .5) was++; });
    each(W, (i, o) => { if (i.lf === o.lf) return; n++; const l = jump(W, i, o, -half(i), -half(o)), r = jump(W, i, o, half(i), half(o)); if (Math.min(l, r) > .3) bad.push(`${i.id} to ${o.id}: ${i.lf} to ${o.lf} lanes, ${l.toFixed(2)} and ${r.toFixed(2)} m`); });
    expect(n).toBeGreaterThan(20); expect(was).toBeGreaterThan(20); expect(bad).toEqual([]);
  });
  it('open or close the road without a step where no ramp explains the change', () => { let n = 0; each(W, (i, o) => { const t = i.grow?.[2] || o.grow?.[0]; if (!t) return; n++; expect(jump(W, i, o, half(i) + grown(i, i.len), half(o) + grown(o, 0)), `${i.id} to ${o.id}`).toBeLessThan(.3); }); expect(n).toBeGreaterThan(5); });
  it('never bend a line harder than a car notices: 60 m or more, or the whole piece where it is shorter', () => {
    for (const e of W.edges.values()) if (e.grow) { for (const k of [1, 3]) if (e.grow[k - 1]) expect(e.grow[k]).toBeGreaterThanOrEqual(Math.min(60, e.len / 2) - .01); const q = T.get(e.id)!; if (!q.sa && !q.sb) continue; const p = plain.edges.get(e.id)!; for (let s = 1; s < e.len; s += 5) { const a = W.at(e, 1, s, 0), b = plain.at(p, 1, s, 0); expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(4 * e.lw / 2 + .2); } }
    expect(TAPER).toBeGreaterThanOrEqual(60);
  });
  it('leave length, stations and nodes of the network alone', () => { for (const e of W.edges.values()) { const p = plain.edges.get(e.id)!; expect(e.len).toBe(p.len); expect(e.a).toBe(p.a); expect(e.hw).toBe(p.hw); for (let i = 1; i < e.s.length; i++) expect(e.s[i]).toBeGreaterThan(e.s[i - 1]); expect(halfAt(e, e.len / 2, -1)).toBe(e.hw); } });
});
