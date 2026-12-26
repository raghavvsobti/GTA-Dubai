import { describe, expect, it } from 'vitest';
import { Walkers, type Ped } from '../src/core/walkers';
import { World } from '../src/core/world';
import { inside } from '../src/core/vehicle';
import { loadTile } from './util';

describe('people who meet on a pavement', () => {
  const road = { id: 1, a: 1, b: 2, cls: 5, flags: 0, hw: 4, len: 600, o: [0], lanes: 2 } as never;
  const street = (list: Partial<Ped>[]) => {
    const flat = { tiles: new Map(), nodes: new Map(), edges: new Map([[1, road]]), edgesNear: () => [], buildingsNear: () => [], parked: { blocked: () => false }, at: (_: unknown, __: number, s: number, lat: number) => ({ x: s, y: lat, z: 0, h: 0, o: 0 }) }, k = new Walkers(flat as never, () => .5);
    k.peds = list.map(q => ({ x: q.s!, y: q.lat!, z: 0, h: 0, variant: 0, phase: 0, cross: null, e: road, to: 0, waitT: -1, last: null, own: .25, now: q.v!, ...q }) as Ped); return k;
  };
  const run = (k: Walkers, seconds: number, each: () => void) => { for (let i = 0; i < seconds * 15; i++) { k.step(1 / 15, { x: 300, y: 0, h: 0 }, 0, false, { clear: () => true }); each(); } };
  it.each([1, -1])('pass each other with half a metre between them, side %i', sd => {
    const k = street([{ s: 200, dir: 1, v: 1.3, lat: sd * 5.4 + .25 }, { s: 240, dir: -1, v: 1.2, lat: sd * 5.4 - .25 }]), [a, b] = k.peds; let near = 9; run(k, 40, () => { near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y)); }); expect(a.x).toBeGreaterThan(b.x); expect(near).toBeGreaterThanOrEqual(.499);
    expect(Math.sign(a.y - sd * 5.4)).toBe(1); expect(Math.sign(b.y - sd * 5.4)).toBe(-1);
  });
  it('a fast one stays behind two slow ones', () => { const k = street([{ s: 200, dir: 1, v: 1.6, lat: 5.65 }, { s: 204, dir: 1, v: 1.3, lat: 5.65 }, { s: 206, dir: 1, v: 1.1, lat: 5.65 }]), [a, b, c] = k.peds; let near = 9; run(k, 60, () => { near = Math.min(near, b.x - a.x, c.x - b.x); }); expect(near).toBeGreaterThan(.8); expect(a.x).toBeGreaterThan(262); });
  it.each([['Al Karama', 460, 330], ['Dubai Marina', -15600, -17300]] as const)('nobody stands still for long, on the carriageway or in a wall: %s', async (_, x, y) => {
    const w = new World(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) await loadTile(`${Math.floor(x / 1000) + i}_${Math.floor(y / 1000) + j}`).then(t => w.add(t)).catch(() => {});
    let seed = 7; const k = new Walkers(w, () => (seed = (seed * 16807) % 2147483647) / 2147483647), was = new Map<Ped, [number, number, number]>(), bad: string[] = []; let n = 0, close = 0, pairs = 0;
    for (let i = 0; i < 300 * 10; i++) {
      k.step(.1, { x, y, h: 0 }, 70, !i, { clear: () => true }); if (i % 10) continue;
      for (const q of k.peds) {
        n++; const o = was.get(q); if (!o || Math.hypot(q.x - o[0], q.y - o[1]) > 1) was.set(q, [q.x, q.y, i]); else if (i - o[2] > 200) bad.push(`stuck ${q.x.toFixed(1)} ${q.y.toFixed(1)}`); if (q.cross) continue;
        if (w.buildingsNear(q.x, q.y).some(({ t, b }) => inside(b.rings[0], q.x - t.ox, q.y - t.oy))) bad.push(`wall ${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
        if (w.edgesNear(q.x, q.y).some(e => { if (e.cls > 7) return false; const p = w.project(e, q.x, q.y); return Math.abs(p.lat) < e.hw - .3 && p.s > .5 && p.s < e.len - .5 && Math.abs(w.at(e, 1, p.s, p.lat).z - q.z) < 2; })) bad.push(`road ${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
        for (const u of k.peds) if (u !== q && !u.cross && u.e === q.e && u.lat * q.lat > 0) { pairs++; if (Math.hypot(u.x - q.x, u.y - q.y) < .45) close++; }
      }
    }
    expect(close / n).toBeLessThan(.01); expect([...new Set(bad)].slice(0, 5)).toEqual([]); expect(n).toBeGreaterThan(5000);
  }, 120000);
});
