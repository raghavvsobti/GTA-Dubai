/** Traffic and parked versions of the private cars: one source per car (cars/<id>.ts), four meshes each. Only the art pipeline and the fallback use this file. */
import * as THREE from 'three';
import { Buf, Prim, Sty, V2, V3, T, box, latheZ, mix, outline, quad, rbox, sphere, tube, clamp, fromGeo } from './geo';
import { coarse, prim, refine, split, ST, Surface, VROW, type BodySpec, type Skin } from './carbody';
import type { CabinSpec } from './interior';
import { buildShell, buildWheel, lodFor, stations, type Style, type WheelStyle } from './shell';
import type { CarDef } from './cars/kit';

type Level = 0 | 1 | 2;
const FLIP = new THREE.Matrix4().makeScale(1, 1, -1);
const GLASS: Sty = { c: 0x0b1013, r: 0.05, p: 2 }, HEAD: Sty = { c: 0xd6dde4, r: 0.12, p: 3 }, TAIL: Sty = { c: 0x9c0b0a, r: 0.15, p: 4 }, IL: Sty = { c: 0xd8791c, r: 0.2, p: 5 }, IR: Sty = { ...IL, p: 6 }, BLK: Sty = { c: 0x0c0d0e, r: 0.6 }, PAINT: Sty = { ...ST.paint, r: 0.24 };

/** Turn a closed or cap-like surface so that it faces away from a point inside it. */
function outward(g: Prim, c: V3 = [0, 1, 0]): Prim {
  let s = 0; for (let t = 0; t < g.i.length; t += 3) { const [a, b, d] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], p = g.p, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2]; s += (uy * vz - uz * vy) * (p[a] - c[0]) + (uz * vx - ux * vz) * (p[a + 1] - c[1]) + (ux * vy - uy * vx) * (p[a + 2] - c[2]); }
  if (s < 0) for (let t = 0; t < g.i.length; t += 3) { const q = g.i[t + 1]; g.i[t + 1] = g.i[t + 2]; g.i[t + 2] = q; }
  let m = 0; for (let t = 0; t < g.i.length; t += 3) { const [a, b, d] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], p = g.p, n = g.n; m += ((p[b + 1] - p[a + 1]) * (p[d + 2] - p[a + 2]) - (p[b + 2] - p[a + 2]) * (p[d + 1] - p[a + 1])) * n[a] + ((p[b + 2] - p[a + 2]) * (p[d] - p[a]) - (p[b] - p[a]) * (p[d + 2] - p[a + 2])) * n[a + 1] + ((p[b] - p[a]) * (p[d + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[d] - p[a])) * n[a + 2]; }
  if (m < 0) g.n = g.n.map(q => -q); return g;
}

/** Rings through [height, forward, half width, half depth], closed at both ends. */
function limb(rows: [number, number, number, number][], n: number, e = 2): Prim {
  const g: Prim = { p: [], n: [], i: [] }; for (const [y, x, w, d] of rows) for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e); g.p.push(x + q(c) * d, y, q(s) * w); const l = Math.hypot(c / d, s / w); g.n.push(c / d / l, 0, s / w / l); }
  const R = rows.length; for (let r = 0; r + 1 < R; r++) for (let k = 0; k < n; k++) { const a = r * n + k, b = r * n + (k + 1) % n; g.i.push(a, a + n, b, b, a + n, b + n); } for (const [r, f] of [[0, 1], [R - 1, 0]]) for (let k = 1; k + 1 < n; k++) g.i.push(r * n, r * n + (f ? k : k + 1), r * n + (f ? k + 1 : k));
  // slope of the outline gives the normal its height
  for (let r = 0; r < R; r++) { const a = rows[Math.max(0, r - 1)], b = rows[Math.min(R - 1, r + 1)], t = (a[2] + a[3] - b[2] - b[3]) / 2 / Math.max(1e-4, Math.abs(b[0] - a[0])); for (let k = 0; k < n; k++) { const o = (r * n + k) * 3, l = Math.hypot(1, t); g.n[o] /= l; g.n[o + 1] = (b[0] > a[0] ? t : -t) / l; g.n[o + 2] /= l; } }
  return g;
}
/** The person at the wheel: head with hair, neck, shoulders, both arms on the rim. Part 10, hidden in parked cars. */
export function driver(b: Buf, c: CabinSpec, fine = false) {
  const [ex, ey, ez] = c.eye, n = fine ? 18 : 8, cloth = 0xcfd2d2, skin = 0x9a6b4b, who = (g: Prim, col: number, m: THREE.Matrix4, r = 0.8) => b.add(outward(g, [0, 0, 0]), { c: col, r, p: 10 }, m), hx = ex - 0.045, at = (y: number, x: number, w: number, d: number) => [y, x, w, d] as [number, number, number, number];
  // head: chin, jaw, cheeks, brow, crown
  who(limb(fine ? [at(-0.128, 0.03, 0.02, 0.02), at(-0.115, 0.022, 0.042, 0.048), at(-0.075, 0.008, 0.062, 0.078), at(-0.02, 0.002, 0.071, 0.09), at(0.04, 0, 0.073, 0.094), at(0.085, -0.006, 0.062, 0.08), at(0.108, -0.01, 0.03, 0.04)] : [at(-0.122, 0.024, 0.035, 0.04), at(-0.05, 0.006, 0.067, 0.083), at(0.04, 0, 0.073, 0.093), at(0.1, -0.01, 0.04, 0.05)], n), skin, T(hx, ey, ez), 0.6);
  who(limb([at(0.012, -0.056, 0.074, 0.05), at(0.05, -0.02, 0.0775, 0.083), at(0.085, -0.012, 0.07, 0.088), at(0.115, -0.014, 0.044, 0.056), at(0.122, -0.016, 0.012, 0.016)], n), 0x15100d, T(hx, ey, ez), 0.55); who(limb([at(-0.2, -0.025, 0.056, 0.056), at(-0.06, -0.012, 0.05, 0.052)], fine ? 14 : 6), skin, T(hx, ey, ez), 0.6);
  if (fine) { who(limb([at(-0.03, 0.094, 0.014, 0.016), at(-0.012, 0.094, 0.009, 0.012), at(0.02, 0.09, 0.005, 0.004)], 6), skin, T(hx, ey, ez), 0.6); for (const e of [-1, 1]) who(limb([at(-0.03, -0.002, 0.008, 0.013), at(0.0, -0.006, 0.011, 0.02), at(0.022, -0.008, 0.007, 0.014)], 6), skin, T(hx, ey, ez + e * 0.076), 0.6); }
  // trunk leans on the backrest
  who(limb(fine ? [at(-0.7, 0.02, 0.17, 0.12), at(-0.5, 0, 0.165, 0.115), at(-0.33, -0.005, 0.19, 0.12), at(-0.24, -0.012, 0.215, 0.1), at(-0.195, -0.018, 0.19, 0.075), at(-0.165, -0.02, 0.09, 0.058), at(-0.15, -0.02, 0.062, 0.058)] : [at(-0.66, 0.02, 0.17, 0.12), at(-0.33, -0.005, 0.195, 0.12), at(-0.215, -0.015, 0.205, 0.085), at(-0.155, -0.02, 0.07, 0.06)], n, 2.5), cloth, T(hx - 0.01, ey, ez, 0, 0, 0.1));
  for (const e of [-1, 1]) { const a: V3 = [ex - 0.075, ey - 0.25, ez + e * 0.2], q: V3 = [ex + 0.1, ey - 0.48, ez + e * 0.24], h: V3 = [c.dashX - 0.19, c.dashTop - 0.055, ez + e * 0.165], l: V3 = [mix(q[0], h[0], 0.88), mix(q[1], h[1], 0.88), mix(q[2], h[2], 0.88)], add = (g: Prim, col: number) => b.add(g, { c: col, r: 0.8, p: 10 }); add(tube([a, q, l], t => mix(0.055, 0.034, t), fine ? 10 : 5), cloth); add(tube([l, h, [h[0] + 0.03, h[1] + 0.03, h[2] - e * 0.02]], t => mix(0.027, 0.03, t), fine ? 8 : 5), skin); }
}
/** Seats, dashboard, roof lining and a driver (part 10), light enough for every car on the road. */
function cabin(b: Buf, S: Surface, d: BodySpec, c: CabinSpec, openings: ((q: Skin['v'][number]) => number)[]) {
  const [ex, ey, ez] = c.eye, dark: Sty = { c: 0x17181a, r: 0.85 }, seat: Sty = { c: c.seat, r: 0.65 }, x1 = d.sCowl - 0.02, x0 = c.bulkhead ?? (d.deck ? d.sDeck + 0.1 : Math.max(d.cR - 0.3, -d.L / 2 + 0.3)), n = 5, st = Array.from({ length: n + 1 }, (_, i) => mix(x0, x1, i / n));
  let up = S.grid(st, [0.35, 0.68, 0.95, 1.14, 1.4, 1.62, 2]); for (const f of openings) { up = refine(S, up, f, 0.25, 1); up = split(up, f)[1]; } const [lo, hi] = split(up, q => q.v - 1.14); b.addSym(prim(hi, -0.03, true), { c: 0xa49f94, r: 0.95 }); b.addSym(prim(lo, -0.05, true), { c: c.trim, r: 0.85 });
  const w = d.plan(ex) - 0.1; b.add(box(x1 - x0, 0.02, w * 2), dark, T((x0 + x1) / 2, c.floor, 0)); b.add(rbox(0.5, 0.3, w * 2 - 0.06, 0.06), dark, T(c.dashX + 0.27, c.dashTop - 0.15, 0)); b.add(rbox(0.6, 0.3, 0.2, 0.03), dark, T(c.dashX - 0.35, c.floor + 0.2, 0));
  const y = ey - 0.72, one = (x: number, z: number, wd: number) => { b.add(rbox(0.5, 0.17, wd, 0.05), seat, T(x + 0.1, y, z)); b.add(rbox(0.15, 0.62, wd - 0.03, 0.06), seat, T(x - 0.26, y + 0.33, z, 0, 0, 0.3)); }, rest = (x: number, z: number) => b.add(rbox(0.1, 0.18, 0.26, 0.04), seat, T(x - 0.38, y + 0.74, z, 0, 0, 0.2));
  for (const z of [ez, -ez]) { one(ex, z, 0.52); rest(ex, z); } const rx = c.rearX ?? ex - 0.85; if (c.rear !== 'none' && rx - 0.5 > x0 - 0.2) { one(rx, 0, w * 2 - 0.12); rest(rx, ez); rest(rx, -ez); }
  { const g = new THREE.TorusGeometry(0.185, 0.015, 4, 12); b.add(fromGeo(g), dark, T(c.dashX - 0.16, c.dashTop - 0.06, ez, 0, Math.PI / 2, 0).multiply(T(0, 0, 0, 0.35, 0, 0))); b.add(box(0.02, 0.05, 0.34), dark, T(c.dashX - 0.15, c.dashTop - 0.06, ez, 0, 0, 0.35)); }
  driver(b, c);
}
/** Dark hairline on the body side following a door polygon. */
function shutLine(b: Buf, S: Surface, poly: Style['doors'][number], w = 0.006) {
  const o = outline(poly, 0.05, 2), P: V3[] = [], N: V3[] = []; const flush = () => { for (let i = 0; i + 1 < P.length; i++) { const a = P[i], c = P[i + 1], n = N[i], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, u: V3 = [-dy / l * w, dx / l * w, 0]; const g = quad([a[0] - u[0], a[1] - u[1], a[2]], [c[0] - u[0], c[1] - u[1], c[2]], [c[0] + u[0], c[1] + u[1], c[2]], [a[0] + u[0], a[1] + u[1], a[2]]); for (let k = 0; k < g.n.length; k += 3) { g.n[k] = n[0]; g.n[k + 1] = n[1]; g.n[k + 2] = n[2]; } const f = outward(g, [a[0], a[1], 0]); f.n = f.n.map((q, k) => n[k % 3]); b.addSym(f, { ...ST.gap }); } P.length = 0; N.length = 0; };
  for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length], m = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.2)); for (let j = 0; j < m; j++) { const x = mix(p[0], q[0], j / m), y = mix(p[1], q[1], j / m); if (y > S.d.shl(x) - 0.03 || y < S.d.low(x) + 0.05) { flush(); continue; } const W = S.skin(x, y); P.push([x, y, W[2] + 0.006]); N.push([0, 0.05, 1]); } }
  flush();
}
function carBody(d: BodySpec, st: Style, lv: 0 | 1, cab?: CabinSpec): { b: Buf; glass: Buf; S: Surface; plates: number[] } {
  const { V_SILL: a, V_CRS: q, V_CHR: c } = VROW, lod = lodFor(d, false);
  if (lv === 0) { lod.fine = 0.075; lod.stations = stations(d, 0.32, 5, [d.sCowl, d.sDeck]); lod.rows = [0, a, q, 0.51, c, 0.86, 1, 1.13, 1.37, 1.57, 1.68, 2]; }
  else { lod.fine = 0.13; lod.stations = stations(d, 0.45, 4, [d.sCowl, d.sDeck, st.wsTop, d.xF, d.xR, ...(d.deck ? [] : [d.cR + 0.3])]); lod.rows = [0, a, c, 1, 1.13, 1.57, 2]; }
  const lite: Style = lv === 0 ? { ...st, blacks: st.blacks.filter(q => !q.sty) } : { ...st, blacks: [], grilles: st.grilles.filter(q => { const y = q.poly.map(e => e[1]); return Math.max(...y) - Math.min(...y) > 0.1 && q.poly[0][0] === 0; }), pillars: [] };
  coarse.tol = lv === 0 ? [0.005, 0.965, 0.75] : [0.012, 0.9, 1.5]; const sh = (() => { try { return buildShell(d, lite, lod); } finally { coarse.tol = null; } })(), P = sh.parts, h = new Buf(), left = new Buf();
  for (const g of [P.paint, P.trim, ...(cab ? [] : [P.glass]), P.head, P.tail]) h.append(g); const glass = new Buf().append(P.glass).append(P.glass, FLIP), b = new Buf().append(h).append(h, FLIP).append(P.once), skin = st.paintSty ?? PAINT;
  left.append(P.ind, FLIP); left.part.fill(5); b.append(P.ind).append(left);
  if (cab) cabin(b, sh.S, d, cab, sh.openings); const [mx, my, mz] = st.mirror, my2 = my + 0.02;
  if (lv === 0) {
    for (const p of st.doors) shutLine(b, sh.S, p);
    b.addSym(rbox(0.12, 0.13, 0.19, 0.04), skin, T(mx, my2, mz + 0.03)); b.addSym(quad([mx - 0.062, my2 - 0.05, mz - 0.05], [mx - 0.062, my2 - 0.05, mz + 0.11], [mx - 0.062, my2 + 0.05, mz + 0.11], [mx - 0.062, my2 + 0.05, mz - 0.05]), { c: 0x8d979f, r: 0.05, m: 1 }); b.addSym(box(0.05, 0.03, 0.14), BLK, T(mx + 0.01, my2 - 0.06, mz - 0.09));
    for (const [x, y] of st.handles) b.addSym(box(0.2, 0.022, 0.02), { c: 0x9da2a7, r: 0.3, m: 0.8 }, T(x, y, sh.S.skin(x, y)[2] + 0.008));
    if (st.roofRails) for (const e of [-1, 1]) b.add(tube([[0.15, d.railY(0.15) + 0.04, e * (d.railZ(0) - 0.02)], [-0.6, d.railY(-0.6) + 0.07, e * (d.railZ(-0.6) - 0.02)], [-1.6, d.railY(-1.6) + 0.03, e * (d.railZ(-1.6) - 0.02)]], 0.014, 4), { c: 0x8f949a, r: 0.35, m: 0.9 });
  } else b.addSym(box(0.1, 0.12, 0.18), skin, T(mx, my2, mz + 0.03));
  b.add(box(d.L - 1, 0.02, d.plan(0) * 2 - 0.3), ST.under, T(0, d.low(0) + 0.03, 0));
  for (const [x, y] of [[sh.S.skin(sh.S.sAt(0), st.plateF)[0] + 0.012, st.plateF], [sh.S.skin(sh.S.sAt(0, true), st.plateR)[0] - 0.012, st.plateR]] as V2[]) b.add(box(0.012, 0.118, 0.53), { c: 0x101113, r: 0.5 }, T(x, y, 0));
  return { b, glass, S: sh.S, plates: [sh.S.skin(sh.S.sAt(0), st.plateF)[0] + 0.0195, st.plateF, sh.S.skin(sh.S.sAt(0, true), st.plateR)[0] - 0.0195, st.plateR] };
}
function carWheels(b: Buf, d: BodySpec, w: WheelStyle, lv: Level, at: V2[]) {
  const one = new Buf();
  if (lv === 0) buildWheel(one, d.wheelR, d.tyreW, w, false, 7);
  else if (lv === 1) { const R = d.wheelR, h = d.tyreW / 2; one.add(latheZ([[R, -h], [R, h], [w.rim, h]], 10, 50), { c: 0x0e0e0f, r: 0.9, p: 7 }); one.add(latheZ([[w.rim, h], [0, h * 0.75]], 10, 50), { c: w.dark ? 0x3a3d41 : 0x84898e, r: 0.4, m: 0.6, p: 7 }); }
  else { const R = d.wheelR, p: number[] = [], n: number[] = [], i: number[] = []; for (let k = 0; k < 5; k++) { const a = (k - 0.25) / 5 * Math.PI * 2; p.push(Math.cos(a) * R, Math.sin(a) * R, 0); n.push(0, 0, 1); if (k > 1) i.push(0, k - 1, k); } one.add({ p, n, i }, { c: 0x1b1c1e, r: 0.8, p: 7 }); }
  for (const [x, y] of at) for (const s of [1, -1]) { const z = lv === 2 ? d.plan(x) + 0.05 : d.zWheel; b.append(one, s > 0 ? T(x, y, z) : T(x, y, -z).multiply(FLIP)); }
}
/** Under 250 triangles: the same outline at a handful of stations. */
function carFar(d: BodySpec, st: Style, paint: Sty, roof?: Sty): Buf {
  const b = new Buf(), S = new Surface(d), g = d.L / 2, rt = st.rearTop ?? d.cR + 0.1, ss = [g, mix(g, d.cF, 0.18), mix(g, d.cF, 0.5), d.cF, d.sCowl, st.wsTop, rt, ...(d.deck ? [d.sDeck] : [mix(d.cR, -g, 0.5)]), mix(d.cR, -g, 0.82), -g].filter((q, i, l) => i === 0 || q < l[i - 1] - 0.02), rows = [0.1, 0.45, 0.72, 1.02, 1.6, 2], fast = !d.deck && d.roofY(rt) - d.roofY(d.cR) > 0.15;
  const grid = ss.map(s => rows.map(v => { const q = S.point(s, v); return [q.x, q.y, q.z] as V3; }));
  for (let i = 0; i + 1 < ss.length; i++) for (let j = 0; j + 1 < rows.length; j++) {
    const m = (ss[i] + ss[i + 1]) / 2, A = grid[i], B = grid[i + 1]; let sty = paint;
    const cab = m < d.sCowl && m > (d.deck ? d.sDeck : d.cR - 0.2); if (cab && j === 3) sty = GLASS; if (j === 4 && ((m < d.sCowl && m > st.wsTop) || (d.deck && m < rt && m > d.sDeck) || (fast && m < rt && m > d.cR - 0.3))) sty = GLASS; if (cab && j === 4 && sty !== GLASS && roof) sty = roof;
    const q = quad(A[j], B[j], B[j + 1], A[j + 1]); b.addSym(outward(q, [clamp(m, -g + 1, g - 1), 0.6, 0]), sty);
  }
  const lamp = (L: Style['head'], rear: boolean) => { const as = L.poly.map(q => q[0]), ys = L.poly.map(q => q[1]), a0 = Math.min(...as), a1 = Math.max(...as), y0 = Math.min(...ys) + 0.02, y1 = Math.max(...ys) - 0.02, am = mix(a0, a1, 0.72); for (const [p, r, sty] of [[a0, am, rear ? TAIL : HEAD], [am, a1, IR]] as [number, number, Sty][]) { const at = (a: number, y: number): V3 => { const q = S.vat(a, y, rear); return [q.x + q.nx * 0.05, q.y, q.z + q.nz * 0.05]; }; const f = outward(quad(at(p, y0), at(r, y0), at(r, y1), at(p, y1)), [0, 0.6, 0]); b.add(f, sty); b.add(f, sty === IR ? IL : sty, FLIP); } };
  lamp(st.head, false); lamp(st.tail, true);
  // rear window of a car without a boot
  if (!d.deck && !fast) { const lo = d.shl(d.cR) + 0.04, hi = Math.max(d.roofY(rt) - 0.24, lo + 0.18), at = (a: number, y: number): V3 => { const q = S.vat(a, y, true); return [q.x - 0.13, y, q.z]; }; b.addSym(outward(quad(at(0, lo), at(0.6, lo), at(0.52, hi), at(0, hi)), [0, 0.6, 0]), GLASS); }
  const face = st.grilles.map(q => q.poly).sort((p, q) => Math.max(...q.map(e => e[1])) - Math.max(...p.map(e => e[1])))[0]; if (face) { const w = Math.max(...face.map(q => q[0])), ys = face.map(q => q[1]), lo = Math.min(...ys), hi = Math.max(...ys), at = (a: number, y: number): V3 => { const q = S.vat(a, y); return [q.x + 0.06, y, q.z]; }; if (hi - lo > 0.05) b.addSym(outward(quad(at(0, lo), at(w * 0.9, lo), at(w * 0.95, hi), at(0, hi)), [0, 0.6, 0]), BLK); }
  return b;
}

// ---- one car ------------------------------------------------------------------------------------------
export interface CarLods { near: THREE.BufferGeometry; glass: THREE.BufferGeometry; mid: THREE.BufferGeometry; far: THREE.BufferGeometry }
/** aHub holds the wheel centre for the spin; part 7 marks the wheels. */
export function lodGeometry(b: Buf, hubs: V2[]): THREE.BufferGeometry {
  const g = b.geo({ rm: true, part: true }), n = b.verts, hub = new Float32Array(n * 2); for (let i = 0; i < n; i++) if (b.part[i] === 7) { const x = b.p[i * 3], h = hubs.reduce((a, c) => Math.abs(c[0] - x) < Math.abs(a[0] - x) ? c : a); hub[i * 2] = h[0]; hub[i * 2 + 1] = h[1]; }
  g.setAttribute('aHub', new THREE.BufferAttribute(hub, 2)); return g;
}
/** Number plates: part 9 with the place on the picture in aHub, plus one so that other lit faces stay as they are. */
export function addPlates(g: THREE.BufferGeometry, [xf, yf, xr, yr]: number[], h = 0.11): THREE.BufferGeometry {
  const n = g.attributes.position.count, get = (k: string, l: number[]) => { const a = g.attributes[k] as THREE.BufferAttribute, o = new Float32Array(a.count * a.itemSize + l.length); o.set(a.array as Float32Array); o.set(l, a.count * a.itemSize); g.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize)); };
  const p: number[] = [], nn: number[] = [], uv: number[] = [], ix = [...g.index!.array as Uint32Array]; for (const [x, y, s] of [[xf, yf, 1], [xr, yr, -1]]) { const o = n + p.length / 3; for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y + e * h / 2, -a * s * 0.26); nn.push(s, 0, 0); uv.push(1 + (a + 1) / 2, 1 + (e + 1) / 2); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const c = (g.attributes.color as THREE.BufferAttribute).itemSize; get('position', p); get('normal', nn); get('color', Array.from({ length: 8 * c }, () => 1)); get('aORM', Array.from({ length: 24 }, (_, i) => [1, 0.42, 0][i % 3])); get('aPart', Array(8).fill(9)); get('aHub', uv); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'aORM', 'aPart', 'aHub'].includes(k)) { const a = g.attributes[k] as THREE.BufferAttribute; get(k, Array(8 * a.itemSize).fill(0)); }
  g.setIndex(ix); return g;
}
export function carLods(def: Pick<CarDef, 'body' | 'style' | 'cabin'>): CarLods {
  const { body: d, style: st } = def, hubs: V2[] = [[d.xF, d.wheelR], [d.xR, d.wheelR]], on = (b: Buf, lv: Level) => { carWheels(b, d, st.wheel, lv, hubs); return lodGeometry(b, hubs); }, n = carBody(d, st, 0, def.cabin);
  const m = carBody(d, st, 1); return { near: addPlates(on(n.b, 0), n.plates), glass: lodGeometry(n.glass, hubs), mid: addPlates(on(m.b, 1), m.plates), far: on(carFar(d, st, st.paintSty ?? PAINT), 2) };
}
