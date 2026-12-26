import { describe, expect, it } from 'vitest';
import { STROLLS } from '../src/core/strolls';
import { Strollers } from '../src/core/strollers';

describe('people in the souks', () => {
  it('are there when you are near and gone when you leave', () => { const s = new Strollers(3), [x, y] = STROLLS[0].pts[5]; expect(s.step(.1, x, y, 40).length).toBeGreaterThan(20); expect(s.step(.1, x + 5000, y, 40).length).toBe(0); });
  it('stay between the benches and the walls, go both ways and stop at windows, facing them', () => {
    for (const l of STROLLS) {
      const s = new Strollers(5, [l]), m = l.pts[Math.floor(l.pts.length / 2)]; let stops = 0; const dirs = new Set<number>();
      for (let t = 0; t < 1800; t++) for (const p of s.step(1 / 15, m[0], m[1], 40)) {
        dirs.add(p.dir); let best = 1e9, half = 0; for (let i = 1; i < l.pts.length; i++) { const [ax, ay, , ah] = l.pts[i - 1], [bx, by, , bh] = l.pts[i], u = Math.min(1, Math.max(0, ((p.x - ax) * (bx - ax) + (p.y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))), d = Math.hypot(p.x - ax - (bx - ax) * u, p.y - ay - (by - ay) * u); if (d < best) { best = d; half = Math.max(ah, bh); } }
        expect(best, l.id).toBeLessThan(half); if (l.middle && !p.wait) expect(Math.abs(p.lat), l.id).toBeGreaterThan(l.middle); if (p.wait > 0 && !p.v) { stops++; expect(p.clip).toBeDefined(); }
      }
      expect(stops).toBeGreaterThan(50); expect(dirs.size).toBe(2);
    }
  });
  it('walk without jumps', () => { const l = STROLLS[1], s = new Strollers(9, [l]), m = l.pts[6], was = new Map<object, [number, number]>(); for (let t = 0; t < 900; t++) for (const p of s.step(1 / 30, m[0], m[1], 30)) { const w = was.get(p); if (w) expect(Math.hypot(p.x - w[0], p.y - w[1])).toBeLessThan(.35); was.set(p, [p.x, p.y]); } });
});
