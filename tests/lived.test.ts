import { expect, test } from 'vitest';
import { bent, look, MAT, shopUnits, type Wall } from '../src/render/grammar';
import { garden, services, wayIn, windows, type Kit } from '../src/render/lived';
import { Dresser } from '../src/render/grammar';
import { baseOf, buildTile } from '../src/render/mesh';
import { loadTile } from './util';

const wall = (L: number): Wall => ({ x0: 0, y0: 0, dx: 1, dy: 0, L, ta: 0, tb: 0, ca: true, cb: true });
type P = { u: number; z: number; l: number; h: number; d: number; out: number; mat: number };
const kit = (open: Kit['open'], near = true) => { const l: P[] = []; const put: Kit['put'] = (_w, u, z, q, h, d, _c, mat, _r, out = 0) => { l.push({ u, z, l: q, h, d, out, mat }); }; return { l, k: { put, set: put, fence: () => {}, crossed: () => false, open, near: () => near } as Kit }; };

test('the way in stays in its shop unit and close to the wall where people walk', () => {
  for (const L of [11, 16, 24, 50]) for (let s = .01; s < 1; s += .07) { const { l, k } = kit(() => true), i = wayIn(k.put, look(0, s, 17), wall(L), 0, [.4, .4, .4]); expect(i).toBeGreaterThanOrEqual(0); const { w } = shopUnits(L); for (const p of l) { expect(p.u - p.l / 2).toBeGreaterThan(i * w - .01); expect(p.u + p.l / 2).toBeLessThan((i + 1) * w + .01); if (p.z < 2.6) expect(p.out + p.d).toBeLessThan(.45); } }
});
test('cupboards on a wall do not stand on the walking space', () => { for (let s = .01; s < 1; s += .03) { const { l, k } = kit(() => true); services(k.put, look(0, s, 17), wall(20), 0, true, 6, 3.3); for (const p of l) expect(p.out + p.d).toBeLessThan(.5); } });
test('a garden wall stands only where the ground is free, and has a gate', () => {
  let gates = 0; for (let s = .003; s < 1; s += .02) { const l = look(1, s, 8), a = kit(() => false); expect(garden(a.k, l, wall(14), 0, -1, [.4, .4, .4], [.6, .6, .6])).toBe(0); expect(a.l.length).toBe(0); const far = kit(() => true, false); garden(far.k, l, wall(14), 0, -1, [.4, .4, .4], [.6, .6, .6]); expect(far.l.length).toBe(0);
    const b = kit((_w, u) => u < 9); garden(b.k, l, wall(14), 0, -1, [.4, .4, .4], [.6, .6, .6]); for (const p of b.l) { expect(p.u).toBeLessThan(10.3); expect(p.out + p.d).toBeLessThan(3.6); } const c = kit(() => true); garden(c.k, l, wall(14), 0, 7, [.4, .4, .4], [.6, .6, .6]); if (c.l.some(p => p.mat === MAT.LIGHT)) gates++; } expect(gates).toBeGreaterThan(45);
});
test('shutters cover the window and nothing else', () => { let n = 0; for (let s = .01; s < 1; s += .01) { const { l, k } = kit(() => true); windows(k.put, look(0, s, 17), wall(20), 0, 0, 17, 6, 3.3); n += l.length; for (const p of l) { expect(p.z).toBeGreaterThan(0); expect(p.z + p.h).toBeLessThan(17.4); expect(p.out + p.d).toBeLessThan(.6); } } expect(n).toBeGreaterThan(300); });
test('parts on a wall that follows a road stay on its pieces', () => {
  const m = new Map<number, Wall>(); for (let i = 0; i < 20; i++) bent(m, 1, 40, i * .8, 0, (i + 1) * .8, 0, i * .8, (i + 1) * .8); bent(m, 1, 40, 16, 0, 16.8, .4, 16, 16.9); const w = m.get(1)!; expect(w.path!.length).toBe(2); expect(w.path![0].w.L).toBeCloseTo(16, 6);
  const d = new Dresser({ buildings: [], edges: [], ox: 0, oy: 0 } as never); d.box(w, 20, 1, 40, .2, .1, [.5, .5, .5], 0, 0); d.box(w, 5, 1, .4, .2, .1, [.5, .5, .5], 0, 0); d.box(w, 30, 1, .4, .2, .1, [.5, .5, .5], 0, 0); d.box(w, 5, 1, .4, .2, 1.2, [.5, .5, .5], 0, 0); expect(d.done().reduce((a, c) => a + c.pos.length / 3, 0)).toBe(3);
});
test('houses beside a road are dressed like the others', async () => {
  const t = await loadTile('0_0'), m = buildTile(t, 1), at = new Map<number, number>(); for (const c of m.parts) for (let i = 0; i < c.pos.length / 3; i++) { const k = Math.floor(c.pos[i * 3] / 4) * 1000 + Math.floor(-c.pos[i * 3 + 2] / 4); at.set(k, (at.get(k) ?? 0) + 1); }
  let bare = 0, n = 0; for (const b of t.buildings) { if (!b.gate || b.kind > 2 || b.h < 6 || baseOf(b, t) < -50) continue; n++; let q = 0; for (let x = Math.floor(b.minx / 4); x <= Math.floor(b.maxx / 4); x++) for (let y = Math.floor(b.miny / 4); y <= Math.floor(b.maxy / 4); y++) q += at.get(x * 1000 + y) ?? 0; if (q < 12) bare++; } expect(n).toBeGreaterThan(80); expect(bare / n).toBeLessThan(.08);
}, 60000);
