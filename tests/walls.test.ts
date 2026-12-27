import { expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { loadGraph } from './util';
import { taperTile, tapers } from '../src/core/tapers';
import { besideKeys, clearRoads, decodeTile, gunzip, reaching } from '../src/core/tile';
import type { Tile } from '../src/core/types';
import { World } from '../src/core/world';
import { buildTile } from '../src/render/mesh';

/** The whole map: every wall of a ramp, a bridge, a cutting and a tunnel, as the game draws it, against every lane near it. */
it('no wall stands in a lane', async () => {
  const joints = tapers(await loadGraph()), all = new Map<string, Tile>();
  for (const f of readdirSync('public/world/t')) if (f.endsWith('.json.gz')) { const b = readFileSync('public/world/t/' + f), raw = await gunzip(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); all.set(f.slice(0, -8), taperTile(clearRoads(decodeTile(JSON.parse(new TextDecoder().decode(raw)))), joints)); }
  const bad: string[] = []; let walls = 0;
  for (const [key, t] of all) {
    if (!t.edges.some(e => e.flags & 8 || e.o.some(o => Math.abs(o) > .3))) continue;
    const near = besideKeys(t).flatMap(k => all.has(k) ? reaching(t, all.get(k)!) : []), m = buildTile({ ...t, buildings: [], parts: [] }, 1, null, near).wall; if (!m) continue;
    const w = new World(); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = all.get(`${t.tx + i}_${t.ty + j}`); if (q) w.add(q); }
    const p = m.pos, kinds = m.attrs.aWall.data;
    for (let q = 0; q < m.idx.length; q += 6) {
      const vs = [...new Set(m.idx.slice(q, q + 6))], kind = kinds[vs[0] * 3]; if (vs.length !== 4 || Math.abs(m.nor![vs[0] * 3 + 1]) > .3 || kind > 2.5 && kind < 3.5 /* quay */) continue; walls++;
      const V = vs.map(v => [p[v * 3] + t.ox, t.oy - p[v * 3 + 2], p[v * 3 + 1]]).sort((a, b) => a[2] - b[2]), a = V[0], b = V.slice(1).find(v => Math.hypot(v[0] - a[0], v[1] - a[1]) > .05), top = Math.min(V[2][2], V[3][2]); if (!b) continue;
      for (const f of [.05, .25, .5, .75, .95]) { const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, foot = a[2] + (Math.min(b[2], V[1][2] + .3) - a[2]) * f;
        // From half a metre over the road to the height of a car, and more than 30 cm inside the outer lane line. A bridge that passes above does not count.
        for (const e of w.edgesNear(x, y)) { if (e.cls >= 9) continue; const r = w.project(e, x, y); if (r.over > .01 || r.d > (e.lf + e.lb) * e.lw / 2 - .3) continue; const z = w.centreZ(e, r.i, r.t); if (foot < z + 1.4 && top > z + .5) bad.push(`${key}: ${x.toFixed(0)}, ${y.toFixed(0)} on ${e.id}`); } }
    }
  }
  expect(walls).toBeGreaterThan(2e5); expect([...new Set(bad)]).toEqual([]);
}, 900000);
