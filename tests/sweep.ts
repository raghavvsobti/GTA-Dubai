import { SOLID_N, touches } from '../src/core/solids';
import type { Dir, Edge } from '../src/core/types';
import { angle, laneCentre, type World } from '../src/core/world';

const P = { nx: 0, ny: 0, d: 0, x: 0, y: 0 };
/** Solids that a car of 2 hl by 2 hw metres touches at a place by more than min metres: kind and depth of the deepest. */
export function clash(w: World, x: number, y: number, z: number, h: number, hl: number, hw: number, min: number): { kind: number; deep: number } | null {
  const { n, d } = w.solids.near(x, y), c = Math.cos(h), s = Math.sin(h); let r: { kind: number; deep: number } | null = null; for (let i = 0, o = 0; i < n; i++, o += SOLID_N) if (d[o + 7] > z + .25 && d[o + 6] < z + 1.3 && touches(x, y, c, s, hl, hw, d, o, P) && P.d > Math.max(min, r?.deep ?? 0)) r = { kind: d[o + 8], deep: P.d }; return r;
}
/** Solids that reach into a lane: a car 4.4 m long and 1.7 m wide in the middle of it touches them by more than 15 cm. */
export function blocked(w: World, edges: Iterable<Edge>, at: (x: number, y: number) => boolean) {
  const bad: string[] = []; for (const e of edges) { if (e.cls >= 9) continue; const got = new Set<number>(); for (const dir of [1, -1] as const) for (let l = 0; l < (dir > 0 ? e.lf : e.lb); l++) for (let s = Math.min(2.4, e.len / 2); s <= e.len - Math.min(2.4, e.len / 2) + .01; s += 1.5) {
    const p = w.at(e, dir, s, laneCentre(e, dir, l)); if (!at(p.x, p.y)) continue; const q = clash(w, p.x, p.y, p.z, p.h, 2.2, .85, .15); if (q && !got.has(q.kind)) { got.add(q.kind); bad.push(`kind ${q.kind} edge ${e.id} at ${p.x.toFixed(0)},${p.y.toFixed(0)} deep ${q.deep.toFixed(2)}`); } } } return bad;
}
/** Solids in the way of a turn: a car of 4.9 by 1.9 m with a turning circle of 11 m follows the middle of its lane through every connection of every road. `round` takes the turns in which it passes 180 degrees: no real car drives them in one go. */
export function turns(w: World, edges: Iterable<Edge>, at: (x: number, y: number) => boolean, round: string[] = []) {
  const bad: { kind: number; deep: number; turn: number; say: string }[] = [], lanes = (e: Edge, d: Dir) => d > 0 ? e.lf : e.lb; for (const e of edges) for (const dir of [1, -1] as const) {
    if (e.cls >= 9 || !lanes(e, dir)) continue; const end = w.at(e, dir, e.len, 0); if (!at(end.x, end.y)) continue;
    for (const q of w.next(e, dir)) {
      if (q.edge.cls >= 9 || !lanes(q.edge, q.dir) || Math.abs(q.turn) > 2.7) continue; const right = q.turn < -.4, line: { x: number; y: number; z: number }[] = [], l = right ? lanes(e, dir) - 1 : 0, m = right ? lanes(q.edge, q.dir) - 1 : 0; for (let s = Math.max(1.2, e.len - 24); s < e.len; s += 1) { const p = w.at(e, dir, s, laneCentre(e, dir, l)); line.push(p); }
      let a = q as { edge: Edge; dir: Dir }, k = m; for (let left = 22, i = 0; left > 0 && i < 12; i++) { k = Math.min(k, lanes(a.edge, a.dir) - 1); for (let s = Math.min(1, a.edge.len / 2); s <= a.edge.len && left > 0; s += 1, left--) line.push(w.at(a.edge, a.dir, s, laneCentre(a.edge, a.dir, k))); const n = w.next(a.edge, a.dir).filter(o => o.edge.cls < 9 && lanes(o.edge, o.dir)).sort((x, y) => Math.abs(x.turn) - Math.abs(y.turn))[0]; if (!n) break; a = n; }
      if (line.length < 12 || line.some((p, i) => i && Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) > 7)) continue; /* the map lets some slip roads start beside the road */ let x = line[0].x, y = line[0].y, h = Math.atan2(line[1].y - y, line[1].x - x), i = 0, past = false; const h0 = h; // x, y is the rear axle
      for (let g = 0; g < 200 && i < line.length - 4; g++) {
        while (i < line.length - 1 && Math.hypot(line[i].x - x, line[i].y - y) < 4.2) i++; /* No turn here is over 155 degrees. Past 180 the car goes round a point inside its own turning circle for ever: a driver aims at the next one in front. */ if (Math.abs(h - h0) > Math.PI) { if (!past) { past = true; round.push(`turn ${e.id}>${q.edge.id} at ${x.toFixed(0)},${y.toFixed(0)} turn ${q.turn.toFixed(1)}`); } while (i < line.length - 1 && Math.abs(angle(Math.atan2(line[i].y - y, line[i].x - x) - h)) > .9) i++; } const c = angle(Math.atan2(line[i].y - y, line[i].x - x) - h), r = Math.hypot(line[i].x - x, line[i].y - y), u = Math.max(-1 / 4.6, Math.min(1 / 4.6, 2 * Math.sin(c) / Math.max(r, 1))); h += u * .3; x += Math.cos(h) * .3; y += Math.sin(h) * .3; const X = x + Math.cos(h) * 1.4, Y = y + Math.sin(h) * 1.4; const z = line[Math.max(0, i - 3)].z;
        const o = clash(w, X, Y, z, h, 2.45, .95, .05); if (o) { bad.push({ ...o, turn: q.turn, say: `kind ${o.kind} turn ${e.id}>${q.edge.id} at ${X.toFixed(0)},${Y.toFixed(0)} deep ${o.deep.toFixed(2)} turn ${q.turn.toFixed(1)}` }); break; }
      }
    }
  } return bad;
}
