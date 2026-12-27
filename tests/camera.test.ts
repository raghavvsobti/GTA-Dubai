import { expect, test } from 'vitest';
import { Arm, type P3 } from '../src/core/arm';
import { inHouse } from '../src/core/passages';
import { tapers } from '../src/core/tapers';
import type { World } from '../src/core/world';
import { World as W } from '../src/core/world';
import { loadGraph, loadTile } from './util';

const LEN = 4.7, D = LEN * .95 + 1.9;
const solid = (w: World) => (X: number, Y: number, z: number, m: number) => { const u = z - w.terrain(X, Y), q = m * .7; return w.buildingsNear(X, Y).some(({ t, b }) => [[0, 0], [q, 0], [-q, 0], [0, q], [0, -q]].some(([i, j]) => inHouse(b, X - t.ox + i, Y - t.oy + j, u, t.ox, t.oy))); };

/** The camera has room behind the car on nearly every metre of road in dense parts of the city, in courtyards and passages too. */
test('the view from behind keeps its distance in Dubai Marina and Karama', async () => {
  const g = await loadGraph(), joints = tapers(g);
  for (const at of ['-17_-19', '3_-1']) {
    const w = new W(), [i, j] = at.split('_').map(Number); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) try { w.add(await loadTile(`${i + a}_${j + b}`, joints)); } catch { /* sea */ }
    const s = solid(w); let n = 0, near = 0; for (const e of w.tiles.get(at)!.edges) if (e.cls <= 8) for (let k = 6; k < e.len - 6; k += 12) {
      const p = w.at(e, 1, k, 0), z = p.z + 1.2, T: P3 = { x: p.x, y: p.y, z }; const q = new Arm().step(T, l => ({ x: p.x - Math.cos(l) * D * Math.cos(p.h), y: p.y - Math.cos(l) * D * Math.sin(p.h), z: z + 1 + Math.sin(l) * D }), s, 1 / 60, true); n++; if (Math.hypot(q.x - p.x, q.y - p.y, q.z - z) < LEN / 2 + .5) near++;
    }
    expect(n).toBeGreaterThan(200); expect(near / n, `${near} of ${n} places in ${at}`).toBeLessThan(.005);
  }
}, 60000);
