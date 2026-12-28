import { EF, type Edge, type Tile } from '../core/types';

/** A gap between two arms of one street that is narrower than this is no island, metres. The map draws only the two middle lines. */ export const NARROW = 2.4;
/** So far the fill reaches over the sandy inner edge of both arms, and so much of their outer edge it leaves alone, metres. */ const OVER = 1.7, KEEP = 1.2, STEP = 1.5;
/** One cross line of a fill: left and right end in metres of the tile, seen along the first arm, and metres along it. */
export interface Cross { x0: number; y0: number; x1: number; y1: number; s: number }

const plain = (e: Edge) => !!(e.flags & EF.ONEWAY) && !(e.flags & (EF.BRIDGE | EF.TUNNEL | EF.COVERED | EF.UNPAVED | EF.ROUNDABOUT)) && e.cls >= 2 && e.cls < 8 && e.o.every(o => Math.abs(o) < .3);
/** Where a street parts into one arm for each direction and the arms run beside each other, a thin strip of ground was left open between them: brown triangles with hard edges. Nearer to the split the arms lie over each other, and the sand at the inner edge of one lay on the asphalt of the other. Both are covered with asphalt. */
export function slivers(t: Pick<Tile, 'edges' | 'ox' | 'oy'>): { e: Edge; rows: Cross[] }[] {
  const at = new Map<number, Edge[]>(), out: { e: Edge; rows: Cross[] }[] = []; for (const e of t.edges) if (plain(e)) for (const n of new Set([e.a, e.b])) { const l = at.get(n); if (l) l.push(e); else at.set(n, [e]); }
  for (const e of t.edges) {
    if (!plain(e)) continue; const near = new Set([...at.get(e.a)!, ...at.get(e.b)!]);
    for (const f of near) {
      if (f.id <= e.id || !(e.a === f.b || e.b === f.a)) continue; let rows: Cross[] = []; const end = () => { if (rows.length > 1) out.push({ e, rows }); rows = []; };
      for (let i = 1; i < e.x.length; i++) {
        const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], l = Math.hypot(dx, dy); if (l < .01) continue; const tx = dx / l, ty = dy / l, n = Math.max(1, Math.ceil(l / STEP));
        for (let k = i === 1 ? 0 : 1; k <= n; k++) {
          const x = e.x[i - 1] + dx * k / n, y = e.y[i - 1] + dy * k / n; let d = 1e9, X = 0, Y = 0, co = 0;
          for (let j = 1; j < f.x.length; j++) { const ux = f.x[j] - f.x[j - 1], uy = f.y[j] - f.y[j - 1], m = ux * ux + uy * uy || 1, u = Math.max(0, Math.min(1, ((x - f.x[j - 1]) * ux + (y - f.y[j - 1]) * uy) / m)), qx = f.x[j - 1] + ux * u, qy = f.y[j - 1] + uy * u, q = Math.hypot(qx - x, qy - y); if (q < d) { d = q; X = qx; Y = qy; co = (ux * tx + uy * ty) / Math.sqrt(m); } }
          const gap = d - e.hw - f.hw; if (d < .25 || gap > NARROW || co > -.7) { end(); continue; }
          const nx = (X - x) / d, ny = (Y - y) / d, lo = Math.min(e.hw, d - f.hw), hi = Math.max(e.hw, d - f.hw), a = Math.max(lo - OVER, KEEP - e.hw), b = Math.min(hi + OVER, d + f.hw - KEEP), p = [x + nx * a - t.ox, y + ny * a - t.oy], q = [x + nx * b - t.ox, y + ny * b - t.oy], right = nx * ty - ny * tx > 0, [L, R] = right ? [p, q] : [q, p];
          rows.push({ x0: L[0], y0: L[1], x1: R[0], y1: R[1], s: e.s[i - 1] + (e.s[i] - e.s[i - 1]) * k / n });
        }
      }
      end();
    }
  }
  return out;
}
