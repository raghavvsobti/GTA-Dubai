/** What the police can see: 90 m ahead, 25 m around, never through a house or from one level of a bridge to the other. */
import { EF } from '../../core/types';
import type { World } from '../../core/world';
import { on } from './roads';

export const AHEAD = 90, AROUND = 25, /** while it has you in view it keeps you a little further */ KEEP = 125, /** a car that hides is found from here */ CLOSE = 12;
const CONE = Math.cos(1.05), CELL = 50, P = on();

/** Is there a house on the line? The height of the line counts: a low kiosk hides nobody. */
export function clear(w: World, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  const dx = bx - ax, dy = by - ay; let i = Math.floor(ax / CELL), j = Math.floor(ay / CELL); const ei = Math.floor(bx / CELL), ej = Math.floor(by / CELL), si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1;
  let tx = dx ? ((i + (dx > 0 ? 1 : 0)) * CELL - ax) / dx : Infinity, ty = dy ? ((j + (dy > 0 ? 1 : 0)) * CELL - ay) / dy : Infinity; const qx = dx ? CELL / Math.abs(dx) : Infinity, qy = dy ? CELL / Math.abs(dy) : Infinity;
  for (let n = 0; n < 40; n++) {
    const l = w.buildingsNear((i + .5) * CELL, (j + .5) * CELL);
    for (let k = 0; k < l.length; k++) {
      const t = l[k].t, b = l[k].b; if (b.posts?.length || b.h < 1.2) continue; const x = ax - t.ox, y = ay - t.oy, X = x + dx, Y = y + dy; if (Math.max(x, X) < b.minx || Math.min(x, X) > b.maxx || Math.max(y, Y) < b.miny || Math.min(y, Y) > b.maxy) continue;
      if (walled(b.rings[0], x, y, dx, dy) && b.h + w.terrain(ax + dx * CUT, ay + dy * CUT) > az + (bz - az) * CUT) return false;
    }
    if (i === ei && j === ej) return true; if (tx < ty) { i += si; tx += qx; } else { j += sj; ty += qy; }
  }
  return true;
}
/** where along the line it met the wall, 0 to 1 */ let CUT = .5;
function walled(r: Float32Array, x: number, y: number, dx: number, dy: number): boolean {
  let best = 2; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ex = r[i] - r[j], ey = r[i + 1] - r[j + 1], D = dx * ey - dy * ex; if (D > -1e-9 && D < 1e-9) continue; const qx = r[j] - x, qy = r[j + 1] - y, t = (qx * ey - qy * ex) / D, u = (qx * dy - qy * dx) / D; if (t > 0 && t < 1 && u >= 0 && u <= 1 && t < best) best = t; }
  CUT = best; return best < 1;
}
/** Distance and angle, before the look at the houses. reach: what a car sees ahead now. */
export function inView(ux: number, uy: number, uz: number, uh: number, x: number, y: number, z: number, reach: number, hidden: boolean): boolean {
  const dx = x - ux, dy = y - uy, d2 = dx * dx + dy * dy; if (hidden) return d2 < CLOSE * CLOSE && Math.abs(z - uz) < 3; if (d2 > reach * reach || Math.abs(z - uz) > 4.2) return false; if (d2 < AROUND * AROUND) return true;
  return dx * Math.cos(uh) + dy * Math.sin(uh) > Math.sqrt(d2) * CONE;
}
/** Is there a deck or a roof over this place? Nothing in the air sees it. */
export function covered(w: World, x: number, y: number, z: number): boolean {
  const l = w.edgesNear(x, y); for (let i = 0; i < l.length; i++) { const e = l[i], p = w.project(e, x, y, P); if (p.over > .5 || Math.abs(p.lat) > e.hw) continue; const h = w.centreZ(e, p.i, p.t); if (e.flags & (EF.TUNNEL | EF.COVERED) ? Math.abs(h - z) < 2 : h > z + 3.2) return true; }
  const b = w.buildingsNear(x, y); for (let i = 0; i < b.length; i++) { const t = b[i].t, q = b[i].b, X = x - t.ox, Y = y - t.oy; if (X < q.minx || X > q.maxx || Y < q.miny || Y > q.maxy) continue; const r = q.rings[0]; let c = false; for (let k = 0, j = r.length - 2; k < r.length; j = k, k += 2) if (r[k + 1] > Y !== r[j + 1] > Y && X < (r[j] - r[k]) * (Y - r[k + 1]) / (r[j + 1] - r[k + 1]) + r[k]) c = !c; if (c) return true; }
  return false;
}
/** A place where a car can stand between others: a car park, a yard, below a bridge or a roof. Asked once when you stop, so it may take a moment. */
export function cover(w: World, x: number, y: number, z: number): boolean {
  if (covered(w, x, y, z)) return true; const l = w.edgesNear(x, y); let road = false; for (const e of l) { const p = w.project(e, x, y, P); if (p.over < 1 && Math.abs(p.lat) < e.hw + .5 && e.cls < 8 && !(e.flags & EF.PRIVATE)) road = true; } return !road && w.parked.cars(x, y, 11).length >= 2;
}
