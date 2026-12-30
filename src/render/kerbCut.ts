import { half } from '../core/passages';
import { terrainAt } from '../core/world';
import { EF, type Edge, type Tile } from '../core/types';

/** A shape with its box, and the number of the last question that met it. */ interface Lane { q: number[]; a: number; b: number; c: number; d: number; seen: number }
const NONE: readonly Lane[] = [];
/** Lanes as convex shapes, 2 cm wider than the lanes. Pavements and medians end there: the map data lays some of them across service roads and side roads. */
export class LaneStrips {
  private cells = new Map<number, Lane[]>(); private C = 20; private look = 0;
  /** top: height of the paving that a slab would have at a point. A lane well above or below it is another level. */ constructor(t: Tile, roads: readonly Edge[], top: (x: number, y: number) => number) {
    for (const e of roads) {
      if (e.cls >= 9 && !(e.flags & EF.RACEWAY)) continue; const W = (e.lf + e.lb) * e.lw / 2 + .02; if (W < .5) continue;
      for (let i = 1; i < e.x.length; i++) {
        const ax = e.x[i - 1] - t.ox, ay = e.y[i - 1] - t.oy, bx = e.x[i] - t.ox, by = e.y[i] - t.oy, l = Math.hypot(bx - ax, by - ay); if (l < .05) continue; const n = Math.ceil(l / 1.5); let on = false; for (let k = 0; k <= n && !on; k++) { const u = k / n; for (const m of [0, W * .8, -W * .8]) { const x = ax + (bx - ax) * u + (by - ay) / l * m, y = ay + (by - ay) * u - (bx - ax) / l * m, d = top(x, y) - terrainAt(t, x, y) - e.o[i - 1] - (e.o[i] - e.o[i - 1]) * u; on ||= d < .75 && d > -1.3; } } if (!on) continue; const ux = (bx - ax) / l, uy = (by - ay) / l;
        this.add([ax + uy * W, ay - ux * W, bx + uy * W, by - ux * W, bx - uy * W, by + ux * W, ax - uy * W, ay + ux * W]);
        if (i + 1 < e.x.length) { const cx = e.x[i + 1] - t.ox - bx, cy = e.y[i + 1] - t.oy - by, m = Math.hypot(cx, cy) || 1, vx = cx / m, vy = cy / m, turn = ux * vy - uy * vx; if (Math.abs(turn) > .003) { const s = turn > 0 ? 1 : -1, /* the outer corner, a little pointed: rounded corners of lanes fit inside */ hx = uy + vy, hy = -ux - vx, f = Math.min(1.4, 2 / (hx * hx + hy * hy || 1)) * W * s, p = [bx, by, bx + uy * W * s, by - ux * W * s, bx + hx * f, by + hy * f, bx + vy * W * s, by - vx * W * s]; this.add(s > 0 ? p : [p[0], p[1], p[6], p[7], p[4], p[5], p[2], p[3]]); } }
      }
    }
  }
  private add(q: number[]) { const C = this.C; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < q.length; i += 2) { a = Math.min(a, q[i]); c = Math.max(c, q[i]); b = Math.min(b, q[i + 1]); d = Math.max(d, q[i + 1]); } if (c < 0 || d < 0 || a > 1000 || b > 1000) return; const o: Lane = { q, a: a - .01, b: b - .01, c: c + .01, d: d + .01, seen: 0 }; for (let i = Math.floor(a / C); i <= Math.floor(c / C); i++) for (let j = Math.floor(b / C); j <= Math.floor(d / C); j++) { const k = i * 1000 + j; (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(o); } }
  private near(p: number[]): number[][] { const C = this.C; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } const l: number[][] = [], n = ++this.look, big = c - a > C || d - b > C; for (let i = Math.floor(a / C); i <= Math.floor(c / C); i++) for (let j = Math.floor(b / C); j <= Math.floor(d / C); j++) if (!big || touches(p, (i + .5) * C, (j + .5) * C, C / 2)) for (const o of this.cells.get(i * 1000 + j) ?? NONE) { if (o.seen === n) continue; o.seen = n; if (o.a < c && o.c > a && o.b < d && o.d > b && !apart(o.q, p)) l.push(o.q); } return l; }
  /** What is left of a triangle beside the lanes, and the new edges that need a kerb, each with the lane on its right. Null when no lane touches it. */
  cut(tri: number[]): { left: number[][]; kerbs: number[][] } | null {
    const hit = this.near(tri).filter(q => { let r = tri; for (let i = 0; i < q.length && r.length; i += 2) { const j = (i + 2) % q.length; r = half(r, q[i], q[i + 1], q[j], q[j + 1], 1); } return r.length > 0; }); if (!hit.length) return null;
    let left = [tri]; for (const q of hit) { const next: number[][] = []; for (const p of left) { let rest = p, any = p; for (let i = 0; i < q.length && any.length; i += 2) { const j = (i + 2) % q.length; any = half(any, q[i], q[i + 1], q[j], q[j + 1], 1); } if (!any.length) { next.push(p); continue; } for (let i = 0; i < q.length && rest.length; i += 2) { const j = (i + 2) % q.length, out = half(rest, q[i], q[i + 1], q[j], q[j + 1], -1); if (out.length) next.push(out); rest = half(rest, q[i], q[i + 1], q[j], q[j + 1], 1); } } left = next; }
    const kerbs: number[][] = []; for (const p of left) { let area = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) area += p[j] * p[i + 1] - p[i] * p[j + 1]; const s = area > 0 ? 1 : -1;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const dx = p[i] - p[j], dy = p[i + 1] - p[j + 1], l = Math.hypot(dx, dy); if (l < .05) continue; const x = (p[i] + p[j]) / 2 + dy / l * .01 * s, y = (p[i + 1] + p[j + 1]) / 2 - dx / l * .01 * s; if (hit.some(q => within(q, x, y))) kerbs.push(s > 0 ? [p[j], p[j + 1], p[i], p[i + 1]] : [p[i], p[i + 1], p[j], p[j + 1]]); } }
    return { left, kerbs };
  }
  /** The parts of an edge outside of the lanes, from 0 to 1. */
  free(x0: number, y0: number, x1: number, y1: number): [number, number][] {
    const shut: [number, number][] = []; for (const q of this.near([x0, y0, x1, y1])) { let a = 0, b = 1; for (let i = 0; i < q.length && a < b; i += 2) { const j = (i + 2) % q.length, dx = q[j] - q[i], dy = q[j + 1] - q[i + 1], f = dx * (y0 - q[i + 1]) - dy * (x0 - q[i]), g = dx * (y1 - q[i + 1]) - dy * (x1 - q[i]); if (f <= 0 && g <= 0) b = -1; else if (f < 0) a = Math.max(a, f / (f - g)); else if (g < 0) b = Math.min(b, f / (f - g)); } if (b - a > 1e-3) shut.push([a, b]); }
    if (!shut.length) return [[0, 1]]; shut.sort((a, b) => a[0] - b[0]); const out: [number, number][] = []; let at = 0; for (const [a, b] of shut) { if (a > at + 1e-3) out.push([at, a]); at = Math.max(at, b); } if (at < 1 - 1e-3) out.push([at, 1]); return out;
  }
}
/** May a square around x, y meet this line or triangle? A long thin one passes few squares of the box around it. */
function touches(p: number[], x: number, y: number, r: number): boolean {
  const N = p.length, s = N > 4 && (p[2] - p[0]) * (p[5] - p[1]) - (p[4] - p[0]) * (p[3] - p[1]) < 0 ? -1 : 1; for (let i = 0, j = N - 2; i < N; j = i, i += 2) { const dx = p[i] - p[j], dy = p[i + 1] - p[j + 1]; if ((dx * (y - p[j + 1]) - dy * (x - p[j])) * s < -(Math.abs(dx) + Math.abs(dy)) * r - 1e-6) return false; } return true;
}
/** All points of p lie outside of the same side of q, so the two never meet. */
const apart = (q: number[], p: number[]) => { for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length, dx = q[j] - q[i], dy = q[j + 1] - q[i + 1]; let k = 0; while (k < p.length && dx * (p[k + 1] - q[i + 1]) - dy * (p[k] - q[i]) < 0) k += 2; if (k >= p.length) return true; } return false; };
const within = (q: number[], x: number, y: number) => { for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length; if ((q[j] - q[i]) * (y - q[i + 1]) - (q[j + 1] - q[i + 1]) * (x - q[i]) < 0) return false; } return true; };
