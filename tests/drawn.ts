import type { Edge, Tile } from '../src/core/types';
import type { World } from '../src/core/world';
import { buildTile, type Geo } from '../src/render/mesh';

/** More than this inside of a lane counts as a fault, in metres. */ export const LIMIT = .05;
export interface Drawn { kind: string; x: number; y: number; edge: number; deep: number }
/** What the mesh of a tile really shows, against every lane near it: walls of ramps and tunnels, walls of houses, pavements and kerbs. w holds the tile and those around it. */
export function drawn(t: Tile, near: Edge[], w: World, seen: Record<string, number> = {}): Drawn[] {
  const m = buildTile({ ...t, street: undefined }, 1, null, near), out: Drawn[] = [];
  const look = (kind: string, x: number, y: number, lo: number, hi: number, limit: number) => {
    let best: Drawn | null = null; for (const e of w.edgesNear(x, y)) { if (e.cls >= 9) continue; const r = w.project(e, x, y); if (r.over > .01 || kind === 'pavement' && (r.s < .1 || r.s > e.len - .1) /* a slab may begin where a road ends */) continue; const deep = (e.lf + e.lb) * e.lw / 2 - r.d; if (deep < limit || best && best.deep > deep) continue; const z = w.centreZ(e, r.i, r.t); if (lo < z + (kind === 'pavement' ? .3 : 1.4) && hi > z + (kind === 'pavement' ? .02 : .5)) best = { kind, x, y, edge: e.id, deep }; } if (best) out.push(best); return !!best;
  };
  const upright = (g: Geo | null, kind: string, limit: number, skip: (v: number) => boolean) => { if (!g) return; const p = g.pos; for (let q = 0; q + 5 < g.idx.length; q += 3) {
    const a = g.idx[q], vs = [a, g.idx[q + 1], g.idx[q + 2]]; if (Math.abs(g.nor![a * 3 + 1]) > .3 || skip(a)) continue; seen[kind] = (seen[kind] ?? 0) + 1;
    // The triangle as a line on the ground, with its heights along it.
    const V = vs.map(v => [p[v * 3] + t.ox, t.oy - p[v * 3 + 2], p[v * 3 + 1]]); let i0 = 0, i1 = 1, L = -1; for (const [i, j] of [[0, 1], [1, 2], [0, 2]]) { const l = Math.hypot(V[i][0] - V[j][0], V[i][1] - V[j][1]); if (l > L) { L = l; i0 = i; i1 = j; } } if (L < .03) continue;
    const [A, B] = [V[i0], V[i1]], C = V[3 - i0 - i1], ux = (B[0] - A[0]) / L, uy = (B[1] - A[1]) / L, c = (C[0] - A[0]) * ux + (C[1] - A[1]) * uy, n = Math.max(1, Math.ceil(L / 1.5)); for (let k = 0; k < n; k++) { const s = L * (k + .5) / n, z0 = A[2] + (B[2] - A[2]) * s / L, z1 = s < c ? A[2] + (C[2] - A[2]) * s / (c || 1) : C[2] + (B[2] - C[2]) * (s - c) / (L - c || 1); if (look(kind, A[0] + ux * s, A[1] + uy * s, Math.min(z0, z1), Math.max(z0, z1), limit)) break; }
  } };
  upright(m.wall, 'wall of a ramp or passage', .3, a => { const k = m.wall!.attrs.aWall.data[a * 3]; return k > 2.5 && k < 3.5; /* quay */ });
  for (const g of m.buildings) upright(g, 'wall of a house', .15, () => false);
  if (m.walk) { const p = m.walk.pos, K = m.walk.attrs.aKind.data, I = m.walk.idx; for (let q = 0; q < I.length; q += 3) { const a = I[q], k = K[a]; if (k !== 0 && k !== 1 && k !== 3) continue; seen.pavement = (seen.pavement ?? 0) + 1;
    const V = [0, 1, 2].map(i => [p[I[q + i] * 3] + t.ox, t.oy - p[I[q + i] * 3 + 2], p[I[q + i] * 3 + 1]]), l = Math.max(Math.hypot(V[0][0] - V[1][0], V[0][1] - V[1][1]), Math.hypot(V[1][0] - V[2][0], V[1][1] - V[2][1]), Math.hypot(V[0][0] - V[2][0], V[0][1] - V[2][1])), n = Math.min(24, Math.max(1, Math.ceil(l / 1.2))); if (Math.abs((V[1][0] - V[0][0]) * (V[2][1] - V[0][1]) - (V[1][1] - V[0][1]) * (V[2][0] - V[0][0])) < .1) continue; /* a sliver of less than 5 dm² */
    done: for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) { const u = (i + 1 / 3) / n, v = (j + 1 / 3) / n, c = 1 - u - v, at = (d: number) => V[0][d] * u + V[1][d] * v + V[2][d] * c; if (look('pavement', at(0), at(1), at(2), at(2), LIMIT)) break done; } } }
  return out;
}
