/**
 * Traffic and people for InstancedMesh. One merged geometry per kind and level of detail, one shared material.
 * aPart: 0 fixed vertex colour, 1 paint (tinted by instanceColor), 2 glass, 3 headlamp, 4 tail lamp,
 * 5 left indicator, 6 right indicator, 7 wheel, 8 beacon. aHub: wheel centre (x, y) for spinning.
 * Per instance: aLamp vec4 = brake, left, right, head (0..1), aSpin float = wheel angle (optional, -distance / radius).
 */
import * as THREE from 'three';
import { Buf, Prim, Sty, V2, V3, T, box, curve, cyl, latheZ, mix, outline, quad, rbox, sphere, surf, tube, clamp } from './geo';
import { coarse, ST, Surface, VROW, type BodySpec } from './carbody';
import { buildShell, buildWheel, lodFor, stations, slot, type Style, type WheelStyle } from './shell';
import { base, CARS } from './specs';
import { patchORM } from './materials';

export type TrafficKind = 'sedan' | 'suv' | 'hatch' | 'pickup' | 'van' | 'taxi' | 'bus' | 'truck' | 'motorcycle' | 'delivery' | 'police' | 'ambulance' | 'cyclist';
export const TRAFFIC_KINDS: TrafficKind[] = ['sedan', 'suv', 'hatch', 'pickup', 'van', 'taxi', 'bus', 'truck', 'motorcycle', 'delivery', 'police', 'ambulance', 'cyclist'];
export interface TrafficDims { length: number; width: number; height: number }
export interface TrafficModel { near: THREE.BufferGeometry; mid: THREE.BufferGeometry; far: THREE.BufferGeometry; dims: TrafficDims }
type Level = 0 | 1 | 2;
interface Built { b: Buf; hubs: V2[]; dims: TrafficDims }

const FLIP = new THREE.Matrix4().makeScale(1, 1, -1);
const GLASS: Sty = { c: 0x0b1013, r: 0.05, p: 2 }, HEAD: Sty = { c: 0xd6dde4, r: 0.12, p: 3 }, TAIL: Sty = { c: 0x9c0b0a, r: 0.15, p: 4 }, IL: Sty = { c: 0xd8791c, r: 0.2, p: 5 }, IR: Sty = { ...IL, p: 6 }, BLK: Sty = { c: 0x0c0d0e, r: 0.6 }, PAINT: Sty = { ...ST.paint, r: 0.24 };
const beacon = (c: number): Sty => ({ c, r: 0.12, p: 8 });

/** Turn a closed or cap-like surface so that it faces away from a point inside it. */
function outward(g: Prim, c: V3 = [0, 1, 0]): Prim {
  let s = 0; for (let t = 0; t < g.i.length; t += 3) { const [a, b, d] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], p = g.p, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2]; s += (uy * vz - uz * vy) * (p[a] - c[0]) + (uz * vx - ux * vz) * (p[a + 1] - c[1]) + (ux * vy - uy * vx) * (p[a + 2] - c[2]); }
  if (s < 0) for (let t = 0; t < g.i.length; t += 3) { const q = g.i[t + 1]; g.i[t + 1] = g.i[t + 2]; g.i[t + 2] = q; }
  let m = 0; for (let t = 0; t < g.i.length; t += 3) { const [a, b, d] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], p = g.p, n = g.n; m += ((p[b + 1] - p[a + 1]) * (p[d + 2] - p[a + 2]) - (p[b + 2] - p[a + 2]) * (p[d + 1] - p[a + 1])) * n[a] + ((p[b + 2] - p[a + 2]) * (p[d] - p[a]) - (p[b] - p[a]) * (p[d + 2] - p[a + 2])) * n[a + 1] + ((p[b] - p[a]) * (p[d + 1] - p[a + 1]) - (p[b + 1] - p[a + 1]) * (p[d] - p[a])) * n[a + 2]; }
  if (m < 0) g.n = g.n.map(q => -q); return g;
}

// ---- cars that share the player car bodies --------------------------------------------------------
/** Dark hairline on the body side following a door polygon. */
function shutLine(b: Buf, S: Surface, poly: Style['doors'][number], w = 0.006) {
  const o = outline(poly, 0.05, 2), P: V3[] = [], N: V3[] = []; const flush = () => { for (let i = 0; i + 1 < P.length; i++) { const a = P[i], c = P[i + 1], n = N[i], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, u: V3 = [-dy / l * w, dx / l * w, 0]; const g = quad([a[0] - u[0], a[1] - u[1], a[2]], [c[0] - u[0], c[1] - u[1], c[2]], [c[0] + u[0], c[1] + u[1], c[2]], [a[0] + u[0], a[1] + u[1], a[2]]); for (let k = 0; k < g.n.length; k += 3) { g.n[k] = n[0]; g.n[k + 1] = n[1]; g.n[k + 2] = n[2]; } const f = outward(g, [a[0], a[1], 0]); f.n = f.n.map((q, k) => n[k % 3]); b.addSym(f, { ...ST.gap }); } P.length = 0; N.length = 0; };
  for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length], m = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.2)); for (let j = 0; j < m; j++) { const x = mix(p[0], q[0], j / m), y = mix(p[1], q[1], j / m); if (y > S.d.shl(x) - 0.03 || y < S.d.low(x) + 0.05) { flush(); continue; } const W = S.wall(x, y); P.push([x, y, W[2] + 0.006]); N.push([0, 0.05, 1]); } }
  flush();
}
function carBody(d: BodySpec, st: Style, lv: 0 | 1): { b: Buf; S: Surface } {
  const { V_SILL: a, V_CRS: q, V_CHR: c } = VROW, lod = lodFor(d, false);
  if (lv === 0) { lod.fine = 0.075; lod.stations = stations(d, 0.32, 5, [d.sCowl, d.sDeck]); lod.rows = [0, a, q, 0.51, c, 0.86, 1, 1.13, 1.37, 1.57, 1.68, 2]; }
  else { lod.fine = 0.13; lod.stations = stations(d, 0.45, 4, [d.sCowl, d.sDeck, st.wsTop, d.xF, d.xR, ...(d.deck ? [] : [d.cR + 0.3])]); lod.rows = [0, a, c, 1, 1.13, 1.57, 2]; }
  const lite: Style = lv === 0 ? { ...st, blacks: st.blacks.filter(q => !q.sty) } : { ...st, blacks: [], grilles: st.grilles.filter(q => { const y = q.poly.map(e => e[1]); return Math.max(...y) - Math.min(...y) > 0.1 && q.poly[0][0] === 0; }), pillars: [] };
  coarse.tol = lv === 0 ? [0.005, 0.965, 0.75] : [0.012, 0.9, 1.5]; const sh = (() => { try { return buildShell(d, lite, lod); } finally { coarse.tol = null; } })(), P = sh.parts, h = new Buf(), left = new Buf();
  for (const g of [P.paint, P.trim, P.glass, P.head, P.tail]) h.append(g); const b = new Buf().append(h).append(h, FLIP);
  left.append(P.ind, FLIP); left.part.fill(5); b.append(P.ind).append(left);
  const [mx, my, mz] = st.mirror, my2 = my + 0.02;
  if (lv === 0) {
    for (const p of st.doors) shutLine(b, sh.S, p);
    b.addSym(rbox(0.12, 0.13, 0.19, 0.04), PAINT, T(mx, my2, mz + 0.03)); b.addSym(quad([mx - 0.062, my2 - 0.05, mz - 0.05], [mx - 0.062, my2 - 0.05, mz + 0.11], [mx - 0.062, my2 + 0.05, mz + 0.11], [mx - 0.062, my2 + 0.05, mz - 0.05]), { c: 0x8d979f, r: 0.05, m: 1 }); b.addSym(box(0.05, 0.03, 0.14), BLK, T(mx + 0.01, my2 - 0.06, mz - 0.09));
    for (const [x, y] of st.handles) b.addSym(box(0.2, 0.022, 0.02), { c: 0x9da2a7, r: 0.3, m: 0.8 }, T(x, y, sh.S.wall(x, y)[2] + 0.008));
    if (st.roofRails) for (const e of [-1, 1]) b.add(tube([[0.15, d.railY(0.15) + 0.04, e * (d.railZ(0) - 0.02)], [-0.6, d.railY(-0.6) + 0.07, e * (d.railZ(-0.6) - 0.02)], [-1.6, d.railY(-1.6) + 0.03, e * (d.railZ(-1.6) - 0.02)]], 0.014, 4), { c: 0x8f949a, r: 0.35, m: 0.9 });
  } else b.addSym(box(0.1, 0.12, 0.18), PAINT, T(mx, my2, mz + 0.03));
  b.add(box(d.L - 1, 0.02, d.plan(0) * 2 - 0.3), ST.under, T(0, d.low(0) + 0.03, 0));
  for (const [x, y] of [[sh.S.wall(sh.S.sAt(0), st.plateF)[0] + 0.012, st.plateF], [sh.S.wall(sh.S.sAt(0, true), st.plateR)[0] - 0.012, st.plateR]] as V2[]) if (lv === 0) b.add(box(0.012, 0.11, 0.52), { c: 0xe9e9e4, r: 0.45 }, T(x, y, 0));
  return { b, S: sh.S };
}
function carWheels(b: Buf, d: BodySpec, w: WheelStyle, lv: Level, at: V2[]) {
  const one = new Buf();
  if (lv === 0) buildWheel(one, d.wheelR, d.tyreW, w, false, 7);
  else if (lv === 1) { const R = d.wheelR, h = d.tyreW / 2; one.add(latheZ([[R, -h], [R, h], [w.rim, h]], 10, 50), { c: 0x0e0e0f, r: 0.9, p: 7 }); one.add(latheZ([[w.rim, h], [0, h * 0.75]], 10, 50), { c: w.dark ? 0x3a3d41 : 0x84898e, r: 0.4, m: 0.6, p: 7 }); }
  else { const R = d.wheelR, p: number[] = [], n: number[] = [], i: number[] = []; for (let k = 0; k < 5; k++) { const a = (k - 0.25) / 5 * Math.PI * 2; p.push(Math.cos(a) * R, Math.sin(a) * R, 0); n.push(0, 0, 1); if (k > 1) i.push(0, k - 1, k); } one.add({ p, n, i }, { c: 0x1b1c1e, r: 0.8, p: 7 }); }
  for (const [x, y] of at) for (const s of [1, -1]) { const z = lv === 2 ? d.plan(x) + 0.004 : d.zWheel; b.append(one, s > 0 ? T(x, y, z) : T(x, y, -z).multiply(FLIP)); }
}
/** Under 150 triangles: the same outline at a handful of stations. */
function carFar(d: BodySpec, st: Style, paint: Sty, roof?: Sty): Buf {
  const b = new Buf(), S = new Surface(d), g = d.L / 2, rt = st.rearTop ?? d.cR + 0.1, ss = [g, d.cF, d.sCowl, st.wsTop, rt, ...(d.deck ? [d.sDeck] : [d.cR - 0.45]), -g].filter((q, i, l) => i === 0 || q < l[i - 1] - 0.05), rows = [0.1, 0.68, 1.02, 1.6, 2];
  const grid = ss.map(s => rows.map(v => { const q = S.point(s, v); return [q.x, q.y, q.z] as V3; }));
  for (let i = 0; i + 1 < ss.length; i++) for (let j = 0; j + 1 < rows.length; j++) {
    const m = (ss[i] + ss[i + 1]) / 2, A = grid[i], B = grid[i + 1]; let sty = paint;
    const cab = m < d.sCowl && m > (d.deck ? d.sDeck : d.cR - 0.2); if (cab && j === 2) sty = GLASS; if (j === 3 && ((m < d.sCowl && m > st.wsTop) || (d.deck && m < rt && m > d.sDeck))) sty = GLASS; if (!d.deck && j === 1 && m < d.cR && m < -g + 0.4) sty = GLASS; if (cab && j === 3 && sty !== GLASS && roof) sty = roof;
    const q = quad(A[j], B[j], B[j + 1], A[j + 1]); b.addSym(outward(q, [clamp(m, -g + 1, g - 1), 0.6, 0]), sty);
  }
  const lamp = (L: Style['head'], rear: boolean) => { const as = L.poly.map(q => q[0]), ys = L.poly.map(q => q[1]), a0 = Math.min(...as), a1 = Math.max(...as), y0 = Math.min(...ys) + 0.02, y1 = Math.max(...ys) - 0.02, am = mix(a0, a1, 0.72); for (const [p, r, sty] of [[a0, am, rear ? TAIL : HEAD], [am, a1, IR]] as [number, number, Sty][]) { const at = (a: number, y: number): V3 => { const q = S.vat(a, y, rear); return [q.x + q.nx * 0.03, q.y, q.z + q.nz * 0.03]; }; const f = outward(quad(at(p, y0), at(r, y0), at(r, y1), at(p, y1)), [0, 0.6, 0]); b.add(f, sty); b.add(f, sty === IR ? IL : sty, FLIP); } };
  lamp(st.head, false); lamp(st.tail, true); return b;
}

// ---- hulls: coaches, lorries, box bodies ------------------------------------------------------------
/** Rounded box whose wall is unrolled: u runs along the perimeter from the front centre over +z to the rear centre. */
class Hull {
  prof: { x: number; z: number; nx: number; nz: number; u: number }[] = []; U: number;
  constructor(public x0: number, public x1: number, public hw: number, public r: number, public inset: (y: number, nx: number) => number = () => 0, n = 5, public rake: (y: number) => number = () => 0) {
    const P = this.prof; let u = 0; const add = (x: number, z: number, nx: number, nz: number) => { const l = P[P.length - 1]; if (l) u += Math.hypot(x - l.x, z - l.z); P.push({ x, z, nx, nz, u }); };
    add(x1, 0, 1, 0); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; add(x1 - r + Math.cos(a) * r, hw - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)); }
    for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + i / n * Math.PI / 2; add(x0 + r + Math.cos(a) * r, hw - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)); } add(x0, 0, -1, 0); this.U = u;
  }
  at(u: number, y: number, off = 0): { p: V3; n: V3 } { const P = this.prof; let i = 0; while (i < P.length - 2 && P[i + 1].u < u) i++; const a = P[i], b = P[i + 1], t = clamp((u - a.u) / (b.u - a.u || 1), 0, 1), nx = mix(a.nx, b.nx, t), nz = mix(a.nz, b.nz, t), l = Math.hypot(nx, nz) || 1, k = off - this.inset(y, nx / l); const x = mix(a.x, b.x, t) + nx / l * k, rk = this.rake(y) * Math.pow(clamp((x - this.x1 + 1.1) / 1.1, 0, 1), 1.5); return { p: [x - rk, y, mix(a.z, b.z, t) + nz / l * k], n: [nx / l, 0, nz / l] }; }
  /** Side coordinate to u: position x on the +z flank. */
  ux(x: number) { return this.hw - this.r + this.r * 1.55 + (this.x1 - this.r - x); }
  panel(b: Buf, u0: number, u1: number, ys: number[], sty: Sty, off = 0, sym = true, left?: Sty) {
    const us = [u0, ...this.prof.map(q => q.u).filter(u => u > u0 + 0.01 && u < u1 - 0.01), u1], g: Prim = { p: [], n: [], i: [] }, w = us.length;
    for (let j = 0; j < ys.length; j++) for (const u of us) { const q = this.at(u, ys[j], off), y0 = ys[Math.max(0, j - 1)], y1 = ys[Math.min(ys.length - 1, j + 1)], a = this.at(u, y0, off).p, c = this.at(u, y1, off).p, sl = ((c[0] - a[0]) * q.n[0] + (c[2] - a[2]) * q.n[2]) / (y1 - y0 || 1), l = Math.hypot(1, sl); g.p.push(...q.p); g.n.push(q.n[0] / l, -sl / l, q.n[2] / l); }
    for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i, c = a + w; g.i.push(a, c, a + 1, a + 1, c, c + 1); }
    b.add(g, sty); if (sym) b.add(g, left ?? sty, FLIP);
  }
  cap(b: Buf, y: number, rise: number, sty: Sty) { const n = this.prof.map(q => this.at(q.u, y).p), m = this.prof.map(q => { const p = this.at(q.u, y, -0.12).p; return [p[0], y + rise, p[2]] as V3; }), c = m.map(p => [p[0], y + rise, 0] as V3); b.addSym(outward(surf([n, m, c]), [0, y - 1, 0]), sty); }
}
const lampPair = (b: Buf, h: Hull, u0: number, u1: number, y0: number, y1: number, sty: Sty, left?: Sty) => h.panel(b, u0, u1, [y0, y1], sty, 0.012, true, left);

function bus(lv: Level): Built {
  const b = new Buf(), L = 12, W = 2.55, H = 3.2, R = 0.48, xF = 3.35, xR = -2.75, n = lv === 0 ? 4 : lv === 1 ? 2 : 1, cr = 0.32;
  const h = new Hull(-L / 2, L / 2, W / 2, cr, (y, nx) => nx < -0.3 ? 0.06 * clamp((y - 1) / 2, 0, 1) : 0.03 * clamp((y - 1.1) / 2, 0, 1), n, y => 0.3 * Math.pow(clamp((y - 1.0) / 2.1, 0, 1), 2) + 0.05 * clamp((0.7 - y) / 0.4, 0, 1));
  const G: Sty = { ...GLASS }, U = h.U, f = h.hw - cr + cr * 0.6, ys = lv === 0 ? [0.32, 0.6, 1.02, 1.6, 2.2, 2.7, 3.0] : lv === 1 ? [0.32, 1.02, 2.1, 3.0] : [0.32, 1.05, 2.6, 3.0];
  if (lv === 2) { h.panel(b, 0, U, [0.32, 1.05], PAINT); h.panel(b, 0, U, [1.05, 2.6], G); h.panel(b, 0, U, [2.6, 3.0], PAINT); h.cap(b, 3.0, 0.16, { c: 0xe8e9ea, r: 0.4 }); }
  else {
    h.panel(b, 0, U, ys, PAINT); h.cap(b, 3.0, 0.16, { c: 0xe8e9ea, r: 0.4 });
    h.panel(b, 0, f, lv === 0 ? [1.0, 1.5, 2.0, 2.5] : [1.0, 1.8, 2.5], G, 0.008); h.panel(b, 0, f - 0.12, [2.56, 2.86], { c: 0x07080a, r: 0.1 }, 0.008); h.panel(b, 0, f - 0.35, [2.62, 2.8], { c: 0xffa326, r: 0.4, p: 3 }, 0.012);
    // continuous window band with panes, doors on the kerb side (+z)
    h.panel(b, h.ux(5.35), h.ux(-5.45), [1.12, 2.55], { c: 0x050607, r: 0.12 }, 0.006); const N = 8;
    for (let i = 0; i < N; i++) h.panel(b, h.ux(mix(5.3, -5.4, i / N) - 0.03), h.ux(mix(5.3, -5.4, (i + 1) / N) + 0.03), [1.18, 2.5], G, 0.012);
    for (const x of [4.55, 0.9]) { const q = new Buf(); h.panel(q, h.ux(x + 0.62), h.ux(x - 0.62), [0.4, 2.55], { c: 0x050607, r: 0.15 }, 0.018, false); for (const e of [-1, 1]) h.panel(q, h.ux(x + e * 0.31 + 0.27), h.ux(x + e * 0.31 - 0.27), [0.5, 2.45], G, 0.024, false); b.append(q); }
    h.panel(b, U - f + 0.1, U, [1.7, 2.5], G, 0.008); if (lv === 0) { for (let i = 0; i < 6; i++) h.panel(b, U - 0.8, U, [0.75 + i * 0.09, 0.79 + i * 0.09], BLK, 0.008); h.panel(b, 0, h.hw - cr, [0.42, 0.62], BLK, 0.008); b.add(rbox(3.2, 0.24, 1.7, 0.08), { c: 0xd5d7d9, r: 0.5 }, T(-1.2, 3.24, 0)); b.add(rbox(1.6, 0.2, 1.5, 0.07), { c: 0xd5d7d9, r: 0.5 }, T(3.2, 3.22, 0)); }
    for (const e of [-1, 1]) { b.add(tube([[5.72, 2.75, e * 1.02], [6.2, 2.7, e * 1.25], [6.28, 2.45, e * 1.32]], 0.025, 4), BLK); b.add(rbox(0.12, 0.42, 0.24, 0.04), BLK, T(6.26, 2.22, e * 1.34)); }
    h.panel(b, 0, U, [0.3, 0.42], BLK, 0.01);
    for (const x of [xF, xR]) { const a = new Buf(); a.add({ p: [0, 0, 0, ...Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * Math.PI) * 0.6, Math.sin(i / 12 * Math.PI) * 0.6, 0]).flat(), -0.6, -0.2, 0, 0.6, -0.2, 0], n: Array.from({ length: 16 }, () => [0, 0, 1]).flat(), i: [...Array.from({ length: 12 }, (_, i) => [0, i + 1, i + 2]).flat(), 0, 13, 14, 0, 14, 15, 0, 15, 1] }, { c: 0x030304, r: 1 }); b.append(a, T(x, R, h.hw + 0.012)); b.append(a, T(x, R, -h.hw - 0.012).multiply(FLIP)); }
  }
  lampPair(b, h, 0.62, 1.02, 0.72, 0.9, HEAD); lampPair(b, h, 1.03, 1.2, 0.72, 0.9, IR, IL); lampPair(b, h, U - 1.12, U - 0.95, 0.78, 1.25, TAIL); lampPair(b, h, U - 1.12, U - 0.95, 1.27, 1.42, IR, IL);
  if (lv < 2) b.add(box(L - 0.8, 0.05, W - 0.5), ST.under, T(0, 0.36, 0));
  const w = { wheelR: R, tyreW: 0.3, zWheel: h.hw - 0.118, plan: () => h.hw + 0.016 } as unknown as BodySpec; carWheels(b, w, { spokes: 8, pair: 1, width: 0.05, tip: 0.04, dish: 0.05, rim: 0.29 }, lv, [[xF, R], [xR, R]]);
  return { b, hubs: [[xF, R], [xR, R]], dims: { length: L, width: W, height: H + 0.16 } };
}
function truck(lv: Level): Built {
  const b = new Buf(), L = 8.6, x1 = L / 2, n = lv === 0 ? 4 : lv === 1 ? 2 : 1, WHITE: Sty = { c: 0xe9eaeb, r: 0.3 }, R = 0.46, xF = 2.75, xR = -2.25;
  const cab = new Hull(2.15, x1, 1.17, 0.24, y => 0.1 * Math.pow(clamp((y - 1.5) / 1.3, 0, 1), 1.4), n, y => 0.42 * Math.pow(clamp((y - 1.55) / 1.25, 0, 1), 1.25) + 0.04 * clamp((0.7 - y) / 0.3, 0, 1)), U = cab.U, f = cab.hw - cab.r + 0.2;
  cab.panel(b, 0, U, lv === 0 ? [0.45, 0.7, 1.1, 1.5, 1.8, 2.15, 2.5, 2.72] : lv === 1 ? [0.45, 1.5, 1.8, 2.15, 2.72] : [0.45, 1.5, 2.72], WHITE); cab.cap(b, 2.72, 0.1, WHITE);
  cab.panel(b, 0, f, lv === 2 ? [1.55, 2.5] : [1.52, 1.8, 2.15, 2.5], GLASS, 0.014); cab.panel(b, cab.ux(3.75), cab.ux(2.75), lv === 2 ? [1.5, 2.4] : [1.48, 1.9, 2.42], GLASS, 0.012);
  const box0 = -L / 2, bx = 1.95, by0 = 1.02, by1 = 3.32, hb = 1.22;
  if (lv < 2) {
    cab.panel(b, 0, f - 0.1, [0.92, 1.36], BLK, 0.008); for (let i = 0; i < (lv ? 0 : 4); i++) cab.panel(b, 0, f - 0.16, [0.98 + i * 0.1, 1.02 + i * 0.1], { c: 0x8f9499, r: 0.35, m: 0.9 }, 0.02);
    cab.panel(b, 0, f + 0.1, [0.42, 0.62], { c: 0x3a3d40, r: 0.7 }, 0.03); b.add(box(0.012, 0.11, 0.52), { c: 0xe9e9e4, r: 0.45 }, T(x1 + 0.03, 0.6, 0));
    b.add(rbox(bx - box0, by1 - by0, hb * 2, 0.025), PAINT, T((bx + box0) / 2, (by0 + by1) / 2, 0));
    for (const y of [by0 + 0.03, by1 - 0.03]) b.add(box(bx - box0 + 0.02, 0.07, hb * 2 + 0.02), { c: 0xa7abb0, r: 0.35, m: 0.9 }, T((bx + box0) / 2, y, 0));
    for (const x of [bx - 0.02, box0 + 0.03]) b.addSym(box(0.07, by1 - by0, 0.03), { c: 0xa7abb0, r: 0.35, m: 0.9 }, T(x, (by0 + by1) / 2, hb));
    if (lv === 0) { for (let i = 1; i < 9; i++) b.addSym(box(0.03, by1 - by0 - 0.15, 0.012), PAINT, T(mix(box0, bx, i / 9), (by0 + by1) / 2, hb + 0.004)); b.add(box(0.012, by1 - by0 - 0.15, 0.02), ST.gap, T(box0 - 0.006, (by0 + by1) / 2, 0)); for (const z of [-0.5, -0.25, 0.25, 0.5]) b.add(tube([[box0 - 0.03, by0 + 0.08, z], [box0 - 0.03, by1 - 0.08, z]], 0.014, 4), { c: 0xb0b4b8, r: 0.35, m: 0.9 }); b.addSym(rbox(0.75, 0.42, 0.42, 0.06), { c: 0x9a9ea2, r: 0.4, m: 0.8 }, T(0.7, 0.68, 0.88)); for (const e of [-1, 1]) { b.add(tube([[3.85, 2.35, e * 1.1], [4.0, 2.36, e * 1.34], [4.0, 1.75, e * 1.36]], 0.018, 4), BLK); b.add(rbox(0.09, 0.44, 0.22, 0.03), BLK, T(4.0, 2.02, e * 1.36)); } for (const y of [0.52, 0.74]) b.addSym(box(1.35, 0.1, 0.03), { c: 0xb0b4b8, r: 0.4, m: 0.8 }, T(-0.72, y, 1.12)); for (const x of [-0.2, -1.25]) b.addSym(box(0.06, 0.5, 0.05), { c: 0x202225, r: 0.7 }, T(x, 0.76, 1.09)); b.addSym(box(0.03, 0.42, 0.4), BLK, T(xR - 0.68, 0.62, 0.92)); }
    b.addSym(box(L - 1.2, 0.2, 0.08), { c: 0x202225, r: 0.7 }, T(-0.3, 0.82, 0.42)); b.add(box(0.1, 0.12, 2.3), { c: 0x9a9ea2, r: 0.5, m: 0.6 }, T(box0 + 0.1, 0.55, 0)); b.addSym(box(0.08, 0.34, 0.08), { c: 0x202225, r: 0.7 }, T(box0 + 0.12, 0.72, 0.42)); for (const x of [xF, xR]) b.add(box(0.14, 0.14, 1.9), { c: 0x1a1b1d, r: 0.8 }, T(x, R, 0));
    b.addSym(box(0.95, 0.05, 0.3), BLK, T(xF, 0.97, 1.0));
  } else { b.add(box(bx - box0, by1 - by0, hb * 2), PAINT, T((bx + box0) / 2, (by0 + by1) / 2, 0)); b.add(box(L - 1, 0.3, 0.9), ST.under, T(-0.3, 0.8, 0)); }
  lampPair(b, cab, 0.62, 0.95, 0.68, 0.86, HEAD); lampPair(b, cab, 0.96, 1.12, 0.68, 0.86, IR, IL);
  if (lv === 2) for (const e of [-1, 1]) for (const [z, w, c] of [[0.88, 0.14, TAIL], [1.09, 0.06, e > 0 ? IR : IL]] as [number, number, Sty][]) b.add(outward(quad([box0 - 0.01, 0.66, e * (z - w)], [box0 - 0.01, 0.66, e * (z + w)], [box0 - 0.01, 0.78, e * (z + w)], [box0 - 0.01, 0.78, e * (z - w)]), [0, 0.7, 0]), c);
  else for (const e of [-1, 1]) { b.add(box(0.04, 0.12, 0.28), TAIL, T(box0 + 0.03, 0.72, e * 0.88)); b.add(box(0.04, 0.12, 0.12), e > 0 ? IR : IL, T(box0 + 0.03, 0.72, e * 1.09)); }
  const st: WheelStyle = { spokes: 8, pair: 1, width: 0.05, tip: 0.04, dish: 0.08, rim: 0.28 }, w = { wheelR: R, tyreW: 0.27, zWheel: 1.02, plan: () => 1.23 } as unknown as BodySpec; carWheels(b, w, st, lv, [[xF, R], [xR, R]]); if (lv === 0) carWheels(b, { ...w, zWheel: 0.72 } as BodySpec, st, 1, [[xR, R]]);
  return { b, hubs: [[xF, R], [xR, R]], dims: { length: L, width: 2.46, height: 3.34 } };
}

// ---- van, from the car body builder ------------------------------------------------------------------
function van(): { d: BodySpec; st: Style; plate: string } {
  const d = base({
    L: 5.4, H: 2.3, W: 0.985, xF: 1.72, xR: -1.62, R: 0.345, arch: 0.385, tyre: 0.215, corner: [1.9, -2.25], n: [2.9, 4.2], ground: 0.2,
    belt: [[2.7, 0.95], [2.4, 1.0], [2.0, 1.09], [1.5, 1.17], [0.8, 1.2], [-1.7, 1.22], [-2.0, 1.3], [-2.2, 1.85], [-2.35, 2.08], [-2.7, 2.12]], chr: [[2.7, 0.76], [1.5, 0.84], [0, 0.87], [-2.7, 0.9]],
    nose: [[0.2, 2.56], [0.3, 2.65], [0.45, 2.69], [0.65, 2.7], [0.82, 2.67], [0.95, 2.6], [1.05, 2.5]], tail: [[0.25, -2.6], [0.4, -2.69], [0.6, -2.7], [1.1, -2.685], [1.6, -2.65], [2.05, -2.6], [2.12, -2.59]],
    cowl: 1.75, deckS: -2.7, bow: [[2.7, 0], [2.2, 0], [1.75, 0.16], [1.0, 0.12], [0.4, 0.02], [-2.7, 0]], hood: [[2.66, 0.92], [2.6, 0.98], [2.45, 1.05], [2.2, 1.14], [1.9, 1.23], [1.6, 1.28]],
    railY: [[1.75, 1.2], [1.4, 1.62], [1.15, 1.9], [0.95, 2.06], [0.6, 2.13], [0, 2.15], [-2.7, 2.12]], railZ: [[1.75, 0.83], [1.2, 0.79], [0.8, 0.77], [-2.0, 0.76], [-2.7, 0.72]],
    roof: [[1.75, 1.27], [1.4, 1.7], [1.15, 1.98], [0.95, 2.14], [0.6, 2.25], [0.1, 2.295], [-1.0, 2.3], [-2.2, 2.27], [-2.7, 2.13]],
    insShl: [[2.7, 0.05], [0, 0.045], [-1.8, 0.05], [-2.1, 0.12], [-2.35, 0.185], [-2.7, 0.2]], slShl: [[2.7, 0.8], [0, 0.8], [-1.8, 0.6], [-2.2, 0.3], [-2.7, 0.3]], over: { hoodP: 3.2 },
  });
  const st: Style = {
    dlo: [[1.5, 1.27, 0.03], [1.02, 1.95, 0.08], [0.7, 2.04, 0.1], [-2.0, 2.04, 0.06], [-2.02, 1.28, 0.06], [0.4, 1.255, 0.2]], pillars: [[0.5, 0.56, 0.1], [-0.75, -0.75, 0.1]], dloV: 0.7, wsTop: 1.05, wsSide: 0.04, rearWin: [[0, 1.28, 0], [0.72, 1.28, 0.06], [0.7, 1.92, 0.06], [0, 1.93, 0]],
    hoodFront: curve([[0, 2.58], [0.5, 2.55], [0.8, 2.4]]), hoodSide: curve([[2.7, 0.8], [2.2, 0.86], [1.6, 0.84]]),
    doors: [[[1.62, 0.32, 0.05], [1.66, 0.7, 0.1], [1.55, 1.17, 0.04], [0.52, 1.19, 0.01], [0.5, 0.32, 0.05]], [[0.49, 0.36, 0.05], [0.5, 1.19, 0.01], [-0.78, 1.2, 0.01], [-0.78, 0.36, 0.05]]], tgZ: 0.86, tgBottom: 0.6,
    head: { poly: [[0.62, 0.66, 0.02], [0.95, 0.65, 0.05], [1.22, 0.76, 0.04], [1.3, 0.93, 0.03], [0.95, 0.88, 0.06], [0.62, 0.8, 0.02]], drl: (_a, _y, f) => [f], ind: slot(0, 1, 0, 0) }, tail: { poly: [[0.83, 0.75, 0.02], [0.98, 0.75, 0.02], [0.98, 1.25, 0.03], [0.83, 1.25, 0.02]], drl: (_a, _y, f) => [f], ind: slot(0, 1, 0, 0) },
    grilles: [{ poly: [[0, 0.68, 0], [0.55, 0.68, 0.03], [0.55, 0.84, 0.03], [0, 0.86, 0]], rows: 3 }, { poly: [[0, 0.32, 0], [0.7, 0.33, 0.04], [0.76, 0.5, 0.04], [0, 0.52, 0]], rows: 3 }], blacks: [{ poly: [[0, 0.1, 0], [1.2, 0.1, 0], [1.2, 0.5, 0.02], [0, 0.5, 0]], rear: true }],
    handles: [[0.66, 1.05, 0], [0.32, 1.05, 0]], sillBlack: 0.1, plateF: 0.6, plateR: 0.72, mirror: [1.42, 1.33, 1.02], wheel: { spokes: 6, pair: 1, width: 0.06, tip: 0.05, dish: 0.03, rim: 0.22 },
  };
  return { d, st, plate: '' };
}

// ---- people --------------------------------------------------------------------------------------------
type Look = { skin: number; hair: number };
const flat = (r: V3[][]) => surf(r, { closeJ: true });
/** Stack of superellipse rings: [y, half depth, half width, x offset, z offset]. */
function lofted(rings: [number, number, number, number, number?][], n = 10, p = 2.3): Prim {
  const rows = rings.map(([y, a, w, x, z]) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [x + a * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), y, (z ?? 0) + w * Math.sign(s) * Math.pow(Math.abs(s), 2 / p)] as V3; }));
  const l = rows[rows.length - 1], c = l.reduce((o, v) => [o[0] + v[0] / n, o[1] + v[1] / n, o[2] + v[2] / n] as V3, [0, 0, 0]); rows.push(l.map(() => c)); return outward(flat(rows), [rings[0][3], rings[0][0], 0]);
}
function head(b: Buf, x: number, y: number, k: Look, tilt = 0, seg = 8) {
  const m = T(x, y, 0, 0, 0, tilt), g = sphere(0.1, seg, 6); for (let i = 0; i < g.p.length; i += 3) { const v = g.p[i + 1] / 0.1; g.p[i] *= v < 0 ? 0.98 : 1.0; g.p[i + 1] *= 1.18; g.p[i + 2] *= v < 0 ? 0.78 + 0.08 * (1 + v) : 0.84; }
  b.add(g, { c: k.skin, r: 0.6 }, m); b.add(box(0.024, 0.036, 0.022), { c: k.skin, r: 0.6 }, m.clone().multiply(T(0.096, -0.008, 0, 0, 0, 0.35)));
}
/** Same ellipsoid as the head, a little larger, cut along a sloping hairline. */
function hairCap(b: Buf, x: number, y: number, c: number) {
  const g = sphere(0.1, 9, 6); for (let i = 0; i < g.p.length; i += 3) { const v = g.p[i + 1] / 0.1; g.p[i] = g.p[i] * 1.07 - 0.004; g.p[i + 1] *= 1.25; g.p[i + 2] *= v < 0 ? 0.88 : 0.9; }
  const q: number[] = []; for (let t = 0; t < g.i.length; t += 3) { const [m, n, o] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], cx = (g.p[m] + g.p[n] + g.p[o]) / 3, cy = (g.p[m + 1] + g.p[n + 1] + g.p[o + 1]) / 3; if (cy > -0.005 + 0.75 * cx) q.push(g.i[t], g.i[t + 1], g.i[t + 2]); }
  b.add({ p: g.p, n: g.n, i: q }, { c, r: 0.8 }, T(x, y, 0));
}
interface Swing { e: number; pv: number }
/** Arm or leg as a tapered tube. */
function limb(b: Buf, pts: V3[], r: number[], sty: Sty, sw: Swing = { e: 0, pv: 0 }, sides = 6) { b.add(tube(pts, t => { const q = t * (r.length - 1), i = Math.min(r.length - 2, Math.floor(q)); return mix(r[i], r[i + 1], q - i); }, sides, false, false), { ...sty, e: sw.e, p: sw.pv }); }

/** 0 kandura, 1 abaya, 2 office wear, 3 site worker in high visibility vest. */
function person(v: 0 | 1 | 2 | 3): Buf {
  const b = new Buf(), LEG = 0.92, ARM = 1.42, robe = v < 2;
  const look: Look[] = [{ skin: 0xb07f5c, hair: 0x17120f }, { skin: 0xc39270, hair: 0x120e0c }, { skin: 0xa8734f, hair: 0x14100d }, { skin: 0x7d5237, hair: 0x100c0a }], k = look[v];
  const cloth: Sty = [{ c: 0xeeece4, r: 0.85 }, { c: 0x111114, r: 0.8 }, { c: 0xa9bfd6, r: 0.85 }, { c: 0x2b466b, r: 0.9 }][v], y0 = v === 1 ? -0.07 : 0, h = 1.635 + y0;
  const shoe: Sty = [{ c: 0x4d3524, r: 0.6 }, { c: 0x16161a, r: 0.5 }, { c: 0x1c1410, r: 0.35 }, { c: 0x5a4024, r: 0.8 }][v];
  for (const s of [-1, 1]) {
    const L: Swing = { e: s * (robe ? 0.62 : 1), pv: LEG }, z = s * 0.092;
    b.add(lofted([[-0.04, 0.125, 0.044, 0], [0.0, 0.12, 0.043, 0], [0.045, 0.06, 0.035, -0.045]], 6), { ...shoe, e: L.e, p: L.pv }, T(0.045, 0.04, z)); if (robe) limb(b, [[0, 0.3, z], [0, 0.07, z]], [0.045, 0.036], { c: v ? 0x111114 : k.skin, r: 0.7 }, L, 4);
    else limb(b, [[0, 0.93, z], [0.012, 0.5, z], [-0.012, 0.075, z]], [0.088, 0.06, 0.052], { c: v === 2 ? 0x20242c : 0x2b466b, r: 0.9 }, L, 6);
    const A: Swing = { e: s * 0.75, pv: -ARM - y0 }, az = s * 0.2, end: V3 = [0.05, 0.88 + y0, s * 0.245];
    limb(b, [[0, 1.43 + y0, az - s * 0.02], [-0.02, 1.14 + y0, s * 0.232], end], robe ? [0.056, 0.055, 0.066] : v === 2 ? [0.055, 0.046, 0.04] : [0.058, 0.05, 0.042], cloth, A, 5); b.add(sphere(0.057, 6, 2, 0, 1.6), { ...cloth, e: A.e, p: A.pv }, T(0, 1.418 + y0, az - s * 0.02, s * 0.3, 0, 0));
    b.add(sphere(0.042, 4, 3), { c: k.skin, r: 0.6, e: A.e, p: A.pv }, T(end[0] + 0.012, end[1] - 0.055, end[2], 0, 0, 0.25, 0.8, 1.5, 0.55));
  }
  // torso, or one long garment whose hem follows the legs
  const top: [number, number, number, number][] = [[1.0, 0.115, 0.155, 0], [1.18, 0.118, 0.158, 0.004], [1.32, 0.122, 0.182, 0.004], [1.42, 0.1, 0.19, -0.004], [1.475, 0.065, 0.12, -0.01], [1.5, 0.052, 0.06, -0.008]].map(q => [q[0] + y0, q[1], q[2], q[3]] as [number, number, number, number]);
  const from = b.verts;
  if (robe) { const w = v === 1 ? 1.16 : 1; b.add(lofted([[0.09, 0.15 * w, 0.205 * w, 0], [0.8, 0.125, 0.175 * w, 0], ...top], 10), cloth); for (let i = from; i < b.verts; i++) { const y = b.p[i * 3 + 1], z = b.p[i * 3 + 2]; b.ex[i] = clamp(z / 0.1, -1, 1) * 0.55 * clamp((LEG - y) / 0.5, 0, 1); b.part[i] = LEG; } }
  else { b.add(lofted(v === 3 ? [[1.38, 0.1, 0.17, -0.004], ...top.slice(4)] : [[0.95, 0.112, 0.152, 0], ...top.slice(1)], 9), cloth); b.add(lofted([[0.84, 0.095, 0.14, 0], [v === 3 ? 1.02 : 0.965, 0.113, 0.153, 0]], 8), { c: v === 2 ? 0x20242c : 0x2b466b, r: 0.9 }); }
  limb(b, [[-0.008, 1.47 + y0, 0], [0.005, 1.56 + y0, 0]], [0.052, 0.048], { c: k.skin, r: 0.6 }); head(b, 0.012, h, k);
  if (v === 0) { // ghutra held by the agal
    const g: Sty = { c: 0xf6f4ee, r: 0.85 }; b.add(outward(surf([0.02, 0.7, 1.3].map(t => Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2, r = Math.sin(t); return [0.005 + 0.115 * r * Math.cos(a), h + 0.012 + 0.128 * Math.cos(t), 0.1 * r * Math.sin(a)] as V3; })), { closeJ: true }), [0, h - 0.1, 0]), g);
    const drape = [[0.03, 0.112, 0.1], [-0.06, 0.108, 0.108], [-0.17, 0.1, 0.13], [-0.3, 0.092, 0.15]].map(([y, a, w]) => Array.from({ length: 7 }, (_, i) => { const t = mix(0.26, 1.74, i / 6) * Math.PI; return [0.005 + a * Math.cos(t) * (y < -0.15 ? 1.12 : 1), h + y - 0.02 * Math.abs(Math.sin(t)), w * Math.sin(t)] as V3; })); const o = outward(surf(drape), [0.1, h - 0.1, 0]); b.add(o, g); b.add({ p: o.p, n: o.n.map(q => -q), i: o.i.map((_, i, l) => l[i - i % 3 + 2 - i % 3]) }, { ...g, c: 0xd9d6cd });
    b.add(tube(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return [0.002 + 0.108 * Math.cos(a), h + 0.062, 0.096 * Math.sin(a)] as V3; }), 0.013, 3, true), { c: 0x0b0b0c, r: 0.7 });
  } else if (v === 1) { // shayla: covers the hair, face open
    const g: Sty = { c: 0x0e0e11, r: 0.75 }; const veil = [[0.125, 0.03, 0.03, -0.02], [0.1, 0.085, 0.07, -0.015], [0.03, 0.118, 0.098, -0.012], [-0.06, 0.112, 0.1, -0.012], [-0.13, 0.1, 0.105, 0], [-0.2, 0.115, 0.155, 0]].map(([y, a, w, x]) => Array.from({ length: 11 }, (_, i) => { const op = y > 0.09 ? 0 : y > -0.09 ? 0.23 : 0.02, t = mix(op, 2 - op, i / 10) * Math.PI; return [x + a * Math.cos(t), h + y, w * Math.sin(t)] as V3; })); const o = outward(surf(veil), [0.02, h - 0.1, 0]); b.add(o, g);
    b.add(box(0.2, 0.15, 0.06), { c: 0x7a4a34, r: 0.5, e: 0.75, p: -ARM - y0 }, T(0.05, 0.63, 0.285));
  } else if (v === 2) { hairCap(b, 0.012, h, k.hair); b.add(quad([0.128, 1.4, -0.012], [0.128, 1.4, 0.012], [0.131, 1.12, 0.012], [0.131, 1.12, -0.012]), { c: 0x1d3a5f, r: 0.7 }); b.add(outward(surf([0.945, 0.985].map(q => Array.from({ length: 9 }, (_, i) => { const t = i / 9 * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); return [0.118 * Math.sign(c) * Math.pow(Math.abs(c), 0.87), q, 0.16 * Math.sign(z) * Math.pow(Math.abs(z), 0.87)] as V3; })), { closeJ: true }), [0, 0.96, 0]), { c: 0x1a1512, r: 0.5 }); b.add(box(0.36, 0.26, 0.07), { c: 0x241a14, r: 0.5, e: 0.75, p: -ARM }, T(0.07, 0.64, 0.275)); }
  else { const vest: Sty = { c: 0xff6a13, r: 0.8 }, ref: Sty = { c: 0xdfe3dc, r: 0.35 }; b.add(lofted([[1.0, 0.13, 0.17, 0], [1.18, 0.132, 0.172, 0.002], [1.33, 0.136, 0.194, 0.002], [1.44, 0.112, 0.19, -0.006], [1.488, 0.072, 0.115, -0.012]], 9), vest); for (const y of [1.06, 1.2]) b.add(outward(surf([y, y + 0.05].map(q => Array.from({ length: 9 }, (_, i) => { const t = i / 9 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [0.001 + 0.138 * Math.sign(c) * Math.pow(Math.abs(c), 0.87), q, (0.178 + Math.max(0, q - 1.18) * 0.16) * Math.sign(s) * Math.pow(Math.abs(s), 0.87)] as V3; })), { closeJ: true }), [0, y, 0]), ref); const c = sphere(0.125, 8, 3, 0, Math.PI / 2); b.add(c, { c: 0xf0c419, r: 0.35 }, T(0.005, h + 0.035, 0, 0, 0, 0, 1, 0.95, 0.88)); b.add(cyl(0.135, 0.14, 0.012, 8), { c: 0xf0c419, r: 0.35 }, T(0.018, h + 0.035, 0, 0, 0, 0, 1.05, 1, 0.88)); }
  return b;
}
/** Rider: hip, shoulder and hand positions, foot positions for both sides. */
function rider(b: Buf, o: { hip: V3; sh: V3; hand: V3; knee: V3; foot: V3; foot2?: V3; knee2?: V3; top: Sty; leg: Sty; helmet: Sty; open?: boolean }, near: boolean) {
  const n = near ? 7 : 4, { hip, sh } = o, ang = Math.atan2(sh[0] - hip[0], sh[1] - hip[1]), len = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]);
  b.add(lofted([[0, 0.12, 0.155, 0], [len * 0.35, 0.118, 0.15, -0.01], [len * 0.75, 0.125, 0.185, -0.01], [len * 0.95, 0.1, 0.185, 0], [len * 1.08, 0.06, 0.09, 0.01]], near ? 10 : 6), o.top, T(hip[0], hip[1], 0, 0, 0, -ang));
  for (const s of [-1, 1]) {
    const kn = s > 0 ? o.knee : o.knee2 ?? o.knee, ft = s > 0 ? o.foot : o.foot2 ?? o.foot;
    limb(b, [[hip[0], hip[1] + 0.02, s * 0.09], [kn[0], kn[1], s * kn[2]], [ft[0], ft[1] + 0.07, s * ft[2]]], [0.09, 0.066, 0.05], o.leg, undefined, n); b.add(near ? rbox(0.26, 0.08, 0.09, 0.025) : box(0.26, 0.08, 0.09), { c: 0x1a1a1c, r: 0.7 }, T(ft[0] + 0.05, ft[1] + 0.02, s * ft[2]));
    const el: V3 = [mix(sh[0], o.hand[0], 0.45) - 0.03, mix(sh[1], o.hand[1], 0.5) - 0.1, s * (o.hand[2] + 0.02)]; limb(b, [[sh[0], sh[1] - 0.03, s * 0.17], el, [o.hand[0], o.hand[1], s * o.hand[2]]], [0.056, 0.046, 0.036], o.top, undefined, n); b.add(sphere(0.062, near ? 7 : 4, near ? 4 : 2), o.top, T(sh[0], sh[1] - 0.035, s * 0.168)); b.add(sphere(0.042, near ? 6 : 4, near ? 4 : 3), { c: 0x1c1c1e, r: 0.8 }, T(o.hand[0], o.hand[1], s * o.hand[2]));
  }
  const hx = sh[0] + Math.sin(ang) * 0.1 + 0.05, hy = sh[1] + 0.2;
  limb(b, [[sh[0], sh[1], 0], [hx, hy - 0.06, 0]], [0.055, 0.05], { c: 0x9a6a4a, r: 0.6 }, undefined, near ? 6 : 4);
  if (o.open) { if (near) head(b, hx, hy, { skin: 0xa8734f, hair: 0 }); else b.add(sphere(0.1, 6, 4), { c: 0xa8734f, r: 0.6 }, T(hx, hy, 0)); const g = sphere(0.125, near ? 10 : 6, near ? 5 : 3, 0, 1.6); b.add(g, o.helmet, T(hx - 0.015, hy + 0.02, 0, 0, 0, 0.12, 1.12, 0.95, 0.84)); }
  else { b.add(sphere(0.14, near ? 12 : 7, near ? 8 : 5), o.helmet, T(hx, hy + 0.01, 0, 0, 0, 0, 1.06, 1.05, 0.9)); const vis = surf([-0.045, 0.045].map(y => Array.from({ length: 7 }, (_, i) => { const a = mix(-1.05, 1.05, i / 6); return [hx + 0.154 * Math.cos(a), hy + 0.015 + y, 0.133 * Math.sin(a)] as V3; }))); b.add(outward(vis, [hx, hy, 0]), GLASS); }
}
function motorcycle(lv: Level, delivery: boolean): Built {
  const b = new Buf(), near = lv === 0, R = 0.3, xF = 0.69, xR = -0.69, n = near ? 6 : 4, MET: Sty = { c: 0x9ea2a6, r: 0.3, m: 1 }, DK: Sty = { c: 0x1a1b1d, r: 0.55, m: 0.3 };
  const dims = { length: 2.05, width: 0.78, height: delivery ? 1.7 : 1.66 }, hubs: V2[] = [[xF, R], [xR, R]];
  const TOP: Sty = delivery ? { c: 0xe0671b, r: 0.8 } : { c: 0x23262b, r: 0.75 }, LEG: Sty = { c: 0x1e232c, r: 0.85 };
  if (lv === 2) {
    for (const x of [xF, xR]) b.add(box(0.5, 0.5, 0.1), { c: 0x121214, r: 0.9, p: 7 }, T(x, R, 0)); b.add(box(1.2, 0.4, 0.26), PAINT, T(0, 0.65, 0)); b.add(box(0.3, 0.58, 0.42), TOP, T(-0.15, 1.12, 0)); b.add(box(0.24, 0.26, 0.24), { c: 0x2a2d32, r: 0.4 }, T(0, 1.54, 0)); if (delivery) b.add(box(0.46, 0.46, 0.5), { c: 0xe0671b, r: 0.6 }, T(-0.68, 1.12, 0));
    b.add(box(0.04, 0.14, 0.18), HEAD, T(0.66, 0.92, 0)); b.add(box(0.04, 0.08, 0.2), TAIL, T(-0.96, 0.74, 0)); return { b, hubs, dims };
  }
  for (const x of [xF, xR]) { const w = new Buf(); w.add(tube(Array.from({ length: near ? 20 : 10 }, (_, i) => { const a = i / (near ? 20 : 10) * Math.PI * 2; return [Math.cos(a) * (R - 0.05), Math.sin(a) * (R - 0.05), 0] as V3; }), 0.055, near ? 6 : 4, true), { c: 0x0e0e0f, r: 0.9, p: 7 }); w.add(latheZ([[0.05, 0.05], [0.06, 0], [0.05, -0.05]], 8), { ...MET, p: 7 }); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; w.add(box(0.19, 0.03, 0.025), { ...MET, c: 0x3a3c40, p: 7 }, T(Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0, 0, 0, a)); } if (near) w.add(latheZ([[0.12, 0.06], [0.07, 0.06]], 14), { ...MET, p: 7 }); b.append(w, T(x, R, 0)); }
  for (const s of [-1, 1]) { b.add(tube([[xF, R, s * 0.09], [0.47, 0.98, s * 0.09]], near ? t => t < 0.5 ? 0.028 : 0.021 : 0.024, n), MET); b.add(tube([[xR, R, s * 0.1], [-0.12, 0.42, s * 0.09]], 0.025, n), DK); b.add(tube([[-0.62, 0.4, s * 0.12], [-0.5, 0.7, s * 0.12]], 0.02, n), MET); b.add(tube([[0.46, 1.02, s * 0.05], [0.4, 1.06, s * 0.22], [0.3, 1.04, s * 0.35]], 0.014, n), DK); if (near) { b.add(tube([[0.4, 1.07, s * 0.24], [0.4, 1.2, s * 0.3]], 0.006, 4), DK); b.add(rbox(0.02, 0.07, 0.12, 0.01), DK, T(0.4, 1.22, s * 0.32)); } b.add(sphere(0.028, near ? 6 : 4, near ? 4 : 3), s > 0 ? IR : IL, T(0.55, 0.88, s * 0.16)); b.add(sphere(0.026, near ? 6 : 4, near ? 4 : 3), s > 0 ? IR : IL, T(-0.93, 0.7, s * 0.14)); }
  const seg = near ? 10 : 6, body = (k: [number, number, number, number][], sty: Sty) => { const g = lofted(k.map(([x, h, w, y]) => [x, h, w, y] as [number, number, number, number]), seg); const q = new Buf().add(g, sty, new THREE.Matrix4().set(0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)); b.append(q); };
  body([[-0.24, 0.03, 0.09, 0.8], [-0.16, 0.09, 0.12, 0.83], [0.02, 0.14, 0.16, 0.86], [0.22, 0.135, 0.17, 0.87], [0.36, 0.08, 0.11, 0.88], [0.42, 0.03, 0.05, 0.89]], PAINT); body([[-1.0, 0.03, 0.06, 0.8], [-0.86, 0.06, 0.1, 0.78], [-0.6, 0.08, 0.12, 0.74], [-0.3, 0.07, 0.12, 0.7], [-0.1, 0.04, 0.09, 0.7]], PAINT); body([[-0.86, 0.02, 0.07, 0.85], [-0.6, 0.05, 0.14, 0.83], [-0.3, 0.05, 0.13, 0.8], [-0.2, 0.02, 0.09, 0.82]], { c: 0x141415, r: 0.75 });
  b.add(rbox(0.42, 0.34, 0.26, 0.05), { c: 0x2d2f33, r: 0.45, m: 0.6 }, T(0.02, 0.45, 0)); if (near) for (let i = 0; i < 5; i++) b.add(box(0.2, 0.012, 0.3), MET, T(0.1, 0.56 + i * 0.032, 0, 0, 0, 0.25)); b.add(tube([[0.18, 0.42, 0.12], [0.1, 0.27, 0.14], [-0.35, 0.28, 0.16], [-0.85, 0.42, 0.18]], t => t > 0.6 ? 0.048 : 0.022, near ? 7 : 5), MET); b.add(tube([[0.42, 0.9, 0], [-0.05, 0.62, 0], [-0.2, 0.35, 0]], 0.03, n), DK);
  b.add(tube(Array.from({ length: near ? 7 : 4 }, (_, i) => { const a = mix(0.35, 2.3, i / (near ? 6 : 3)); return [xF + Math.cos(a) * 0.335, R + Math.sin(a) * 0.335, 0] as V3; }), 0.06, n, false, true, 0.25), PAINT); b.add(tube([[-0.95, 0.72, 0], [-1.02, 0.5, 0]], 0.05, n, false, true, 0.3), DK);
  b.add(sphere(0.095, near ? 10 : 6, near ? 6 : 4), PAINT, T(0.56, 0.95, 0, 0, 0, 0, 0.8, 1, 1.1)); b.add(latheZ([[0.082, 0], [0, 0.02]], near ? 12 : 6), HEAD, T(0.628, 0.95, 0, 0, Math.PI / 2, 0)); b.add(quad([0.6, 1.02, -0.13], [0.6, 1.02, 0.13], [0.47, 1.24, 0.1], [0.47, 1.24, -0.1]), { ...GLASS, c: 0x20262a }); b.add(box(0.03, 0.045, 0.16), TAIL, T(-1.0, 0.79, 0)); b.add(box(0.01, 0.12, 0.2), { c: 0xe9e9e4, r: 0.5 }, T(-1.045, 0.56, 0, 0, 0, -0.2));
  rider(b, { hip: [-0.36, 0.9, 0], sh: [-0.12, 1.36, 0], hand: [0.3, 1.06, 0.33], knee: [0.12, 0.78, 0.2], foot: [-0.16, 0.36, 0.2], top: TOP, leg: LEG, helmet: delivery ? { c: 0xf2f2ee, r: 0.2 } : { c: 0x8c1f22, r: 0.15 } }, near);
  if (delivery) { const O: Sty = { c: 0xe0671b, r: 0.55 }, y = 1.13, x = -0.76; b.add(rbox(0.48, 0.46, 0.5, 0.035), O, T(x, y, 0)); b.add(rbox(0.5, 0.05, 0.52, 0.015), { c: 0x2a2c30, r: 0.6 }, T(x, y + 0.17, 0)); b.add(box(0.44, 0.03, 0.4), DK, T(x, 0.885, 0)); if (near) { b.add(quad([x - 0.2425, y - 0.14, -0.16], [x - 0.2425, y - 0.14, 0.16], [x - 0.2425, y - 0.08, 0.16], [x - 0.2425, y - 0.08, -0.16]), { c: 0xf4f1e8, r: 0.4 }); b.addSym(latheZ([[0.09, 0], [0.055, 0]], 14), { c: 0xf4f1e8, r: 0.5 }, T(x, y - 0.03, 0.2515)); } }
  return { b, hubs, dims };
}
function cyclist(lv: Level): Built {
  const b = new Buf(), near = lv === 0, R = 0.34, xF = 0.5, xR = -0.5, FR: Sty = { ...PAINT }, DK: Sty = { c: 0x17181a, r: 0.5 }, dims = { length: 1.7, width: 0.5, height: 1.72 }, hubs: V2[] = [[xF, R], [xR, R]], JER: Sty = { c: 0x1f8a8a, r: 0.8 }, SH: Sty = { c: 0x15161a, r: 0.8 };
  if (lv === 2) { for (const x of [xF, xR]) b.add(box(0.52, R * 2, 0.03), { c: 0x2a2b2d, r: 0.9, p: 7 }, T(x, R, 0)); b.add(box(0.7, 0.08, 0.05), FR, T(0, 0.72, 0)); b.add(box(0.26, 0.6, 0.38), JER, T(0.06, 1.2, 0, 0, 0, -0.5)); b.add(box(0.2, 0.55, 0.26), SH, T(0, 0.72, 0)); b.add(box(0.22, 0.24, 0.2), { c: 0xece9e0, r: 0.5 }, T(0.34, 1.6, 0)); b.add(box(0.03, 0.05, 0.05), HEAD, T(0.62, 0.98, 0)); b.add(box(0.03, 0.05, 0.05), TAIL, T(-0.3, 0.86, 0)); return { b, hubs, dims }; }
  const n = near ? 6 : 4, N = near ? 24 : 12;
  for (const x of [xF, xR]) { const w = new Buf(); w.add(tube(Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2; return [Math.cos(a) * (R - 0.014), Math.sin(a) * (R - 0.014), 0] as V3; }), 0.015, 4, true), { c: 0x101011, r: 0.9, p: 7 }); w.add(latheZ([[0.02, 0.035], [0.02, -0.035]], 6), { c: 0x9a9da0, r: 0.3, m: 1, p: 7 }); for (let i = 0; i < (near ? 9 : 4); i++) { const a = i / (near ? 9 : 4) * Math.PI; w.add(box(R * 1.9, 0.003, 0.003), { c: 0xb0b3b6, r: 0.3, m: 1, p: 7 }, T(0, 0, 0, 0, 0, a)); } b.append(w, T(x, R, 0)); }
  const bb: V3 = [-0.06, 0.3, 0], seat: V3 = [-0.2, 0.82, 0], hd: V3 = [0.36, 0.86, 0], hd2: V3 = [0.39, 0.72, 0];
  for (const [p, q, r] of [[bb, hd2, 0.02], [bb, seat, 0.017], [[-0.185, 0.77, 0], hd, 0.017], [hd, hd2, 0.02]] as [V3, V3, number][]) b.add(tube([p, q], r, n), FR);
  for (const s of [-1, 1]) { b.add(tube([bb, [xR, R, s * 0.05]], 0.009, 4), FR); b.add(tube([[-0.18, 0.74, 0], [xR, R, s * 0.05]], 0.008, 4), FR); b.add(tube([hd2, [xF - 0.02, 0.5, s * 0.045], [xF, R, s * 0.045]], 0.012, 4), DK); b.add(tube([[0.42, 0.93, 0], [0.44, 0.94, s * 0.19], [0.53, 0.9, s * 0.2]], 0.012, 4), DK); }
  b.add(tube([hd, [0.42, 0.93, 0]], 0.013, 4), DK); b.add(rbox(0.26, 0.04, 0.13, 0.015), DK, T(-0.2, 0.86, 0)); b.add(latheZ([[0.09, 0.045], [0.07, 0.045]], near ? 14 : 8), { c: 0x8a8d90, r: 0.3, m: 1 }, T(bb[0], bb[1], 0)); b.addSym(box(0.17, 0.018, 0.012), DK, T(bb[0], bb[1], 0.06)); b.add(box(0.03, 0.05, 0.05), HEAD, T(0.47, 0.97, 0)); b.add(box(0.02, 0.05, 0.04), TAIL, T(-0.24, 0.74, 0));
  rider(b, { hip: [-0.18, 0.92, 0], sh: [0.18, 1.36, 0], hand: [0.5, 0.94, 0.19], knee: [0.16, 0.78, 0.1], foot: [0.03, 0.2, 0.11], knee2: [0.2, 0.92, 0.1], foot2: [-0.06, 0.46, 0.11], top: JER, leg: SH, helmet: { c: 0xf0eee6, r: 0.35 }, open: true }, near);
  return { b, hubs, dims };
}

// ---- assembly --------------------------------------------------------------------------------------------
const BASE: Partial<Record<TrafficKind, string>> = { sedan: 'sahra', suv: 'wadi', hatch: 'mina', pickup: 'jabal', taxi: 'sahra', police: 'wadi' };
function build(kind: TrafficKind, lv: Level): Built {
  if (kind === 'bus') return bus(lv); if (kind === 'truck') return truck(lv); if (kind === 'motorcycle' || kind === 'delivery') return motorcycle(lv, kind === 'delivery'); if (kind === 'cyclist') return cyclist(lv);
  const def = BASE[kind] ? (q => ({ d: q.body, st: q.style }))(CARS[BASE[kind]!]()) : van(), { d } = def, st: Style = { ...def.st }; let fix: Sty = PAINT, roof: Sty | undefined;
  const flank = (y0: number, y1: number, c: number) => ({ f: (q: { v: number; y: number }) => q.v > 1.05 ? 1 : Math.max(y0 - q.y, q.y - y1), sty: { c, r: 0.26 } as Sty });
  if (kind === 'taxi') { fix = { c: 0xe6dcc0, r: 0.24 }; roof = { c: 0xb3141a, r: 0.24 }; st.bands = [{ f: q => Math.max(1.14 - q.v, q.s - d.sCowl, d.sDeck - q.s), sty: roof }]; }
  if (kind === 'police') { fix = { c: 0xf2f3f4, r: 0.24 }; st.bands = [flank(0.72, 0.93, 0x123a7a)]; }
  if (kind === 'ambulance') { fix = { c: 0xf5f5f2, r: 0.24 }; st.bands = [flank(0.62, 0.8, 0xc8181c), flank(0.84, 0.9, 0x1d4fa0), { f: q => Math.max(q.s - d.cR - 0.05, 0.94 - q.y, q.y - 1.12), sty: { c: 0xe9cf1c, r: 0.4 } }]; st.dlo = [[1.5, 1.27, 0.03], [1.02, 1.95, 0.08], [0.7, 2.02, 0.05], [0.53, 2.02, 0.03], [0.53, 1.255, 0.03]]; st.pillars = []; }
  st.paintSty = fix; let b: Buf;
  if (lv === 2) b = carFar(d, st, fix, roof); else b = carBody(d, st, lv).b;
  if (fix !== PAINT) for (let i = 0; i < b.verts; i++) if (b.part[i] === 1) { b.part[i] = 0; const c = new THREE.Color(fix.c as number); b.c.splice(i * 4, 3, c.r, c.g, c.b); }
  carWheels(b, d, st.wheel, lv, [[d.xF, d.wheelR], [d.xR, d.wheelR]]);
  let H = d.H; const box3 = (w: number, h: number, l: number, sty: Sty, m: THREE.Matrix4) => b.add(lv === 0 ? rbox(w, h, l, 0.02) : box(w, h, l), sty, m);
  if (kind === 'taxi') { box3(0.16, 0.12, 0.5, { c: 0xf6e9a8, r: 0.4 }, T(-0.3, H + 0.055, 0)); H += 0.12; }
  if (kind === 'police' || kind === 'ambulance') { const x = kind === 'police' ? -0.25 : 0.62, y = d.roofY(x) + 0.06, w = kind === 'police' ? 0.58 : 0.66; if (lv < 2) b.add(box(0.2, 0.05, w * 2), BLK, T(x, y - 0.035, 0)); const c2 = kind === 'police' ? 0xd01418 : 0x1748d8; box3(0.24, 0.09, w * 0.92, beacon(0x1748d8), T(x, y + 0.03, w / 2)); box3(0.24, 0.09, w * 0.92, beacon(c2), T(x, y + 0.03, -w / 2)); H = Math.max(H, y + 0.08); if (kind === 'ambulance' && lv < 2) { b.addSym(box(0.12, 0.09, 0.16), beacon(0x1748d8), T(-2.45, d.roofY(-2.45) + 0.03, 0.55)); } }
  return { b, hubs: [[d.xF, d.wheelR], [d.xR, d.wheelR]], dims: { length: d.L, width: d.plan(d.xF) * 2, height: H } };
}
function finish(r: Built): THREE.BufferGeometry {
  const g = r.b.geo({ rm: true, part: true }), n = r.b.verts, hub = new Float32Array(n * 2); for (let i = 0; i < n; i++) if (r.b.part[i] === 7) { const x = r.b.p[i * 3], h = r.hubs.reduce((a, c) => Math.abs(c[0] - x) < Math.abs(a[0] - x) ? c : a); hub[i * 2] = h[0]; hub[i * 2 + 1] = h[1]; }
  g.setAttribute('aHub', new THREE.BufferAttribute(hub, 2)); return g;
}
export function trafficGeometry(kind: TrafficKind): TrafficModel {
  const n = build(kind, 0); return { near: finish(n), mid: finish(build(kind, 1)), far: finish(build(kind, 2)), dims: n.dims };
}
/** Overall sizes without building the meshes. */
export function trafficDims(kind: TrafficKind): TrafficDims { return build(kind, 2).dims; }

/** Shared by all traffic; `uTime` drives the beacons, `uNight` lifts the lamps, both are optional. */
export function trafficMaterial(): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1 }); patchORM(m); const orm = m.onBeforeCompile, u = { uTime: { value: 0 }, uNight: { value: 0 } }; m.userData.uniforms = u;
  m.onBeforeCompile = (s, r) => {
    orm.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute float aPart; attribute vec2 aHub; attribute vec4 aLamp; attribute float aSpin; flat varying float vPart; varying vec4 vLamp;\n' + s.vertexShader
      .replace('#include <color_vertex>', 'vColor = vec4( color.rgb, 1.0 );\n#ifdef USE_INSTANCING_COLOR\n if ( abs( aPart - 1.0 ) < 0.5 ) vColor.rgb *= instanceColor.rgb;\n#endif\n vPart = floor( aPart + 0.5 ); vLamp = aLamp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n float wS = 0.0, wC = 1.0; if ( aPart > 6.5 && aPart < 7.5 ) { wS = sin( aSpin ); wC = cos( aSpin ); objectNormal.xy = vec2( wC * objectNormal.x - wS * objectNormal.y, wS * objectNormal.x + wC * objectNormal.y ); }')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n if ( aPart > 6.5 && aPart < 7.5 ) { vec2 hq = transformed.xy - aHub; transformed.xy = aHub + vec2( wC * hq.x - wS * hq.y, wS * hq.x + wC * hq.y ); }');
    s.fragmentShader = 'flat varying float vPart; varying vec4 vLamp; uniform float uTime; uniform float uNight;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `
      if ( vPart > 2.5 ) {
        vec3 lampC = vColor.rgb; float lampE = 0.0;
        if ( vPart < 3.5 ) { lampE = 0.08 + vLamp.w * 3.5; lampC = vColor.r - vColor.b > 0.3 ? vColor.rgb : vColor.rgb * vec3( 1.0, 0.95, 0.86 ); }
        else if ( vPart < 4.5 ) { lampE = 0.08 + vLamp.w * 0.7 + vLamp.x * 3.2; lampC = vec3( 1.0, 0.05, 0.03 ) * ( 0.25 + vColor.r ); }
        else if ( vPart < 5.5 ) { lampE = vLamp.y * 3.5; lampC = vec3( 1.0, 0.42, 0.03 ); }
        else if ( vPart < 6.5 ) { lampE = vLamp.z * 3.5; lampC = vec3( 1.0, 0.42, 0.03 ); }
        else if ( vPart > 7.5 ) { float ph = uTime * 3.2 + ( vColor.r > vColor.b ? 0.5 : 0.0 ); lampE = 0.35 + 5.0 * step( fract( ph ), 0.45 ) * step( 0.4, fract( ph * 4.0 ) ); lampC = pow( vColor.rgb, vec3( 0.8 ) ); }
        totalEmissiveRadiance += lampC * lampE;
      }`);
  };
  m.customProgramCacheKey = () => 'ddTraffic'; return m;
}

export type PedVariant = 0 | 1 | 2 | 3;
/** aSwing: signed limb weight (-left, +right, 0 body). aPivot: joint height, negative for arms, which swing against the legs. */
export function pedestrianGeometry(variant: PedVariant): THREE.BufferGeometry {
  const b = person(variant), g = b.geo({ part: true, extra: 'aSwing' }), pv = g.attributes.aPart; g.setAttribute('aPivot', pv); g.deleteAttribute('aPart'); const rm = new Float32Array(b.verts * 3); for (let i = 0; i < b.verts; i++) { rm[i * 3] = 1; rm[i * 3 + 1] = b.rm[i * 2]; rm[i * 3 + 2] = b.rm[i * 2 + 1]; } g.setAttribute('aORM', new THREE.BufferAttribute(rm, 3));
  // poles of the lathes leave triangles without area
  const x = g.index!, q = [0, 1, 2].map(() => new THREE.Vector3()), keep: number[] = []; for (let i = 0; i < x.count; i += 3) { q.forEach((v, k) => v.fromBufferAttribute(g.attributes.position, x.getX(i + k))); if (q[1].sub(q[0]).cross(q[2].sub(q[0])).length() > 1e-9) keep.push(x.getX(i), x.getX(i + 1), x.getX(i + 2)); }
  g.setIndex(keep); return g;
}
/** Per instance aPhase (radians): advance by about 4.2 per metre walked; a multiple of pi is standing still. */
export function pedestrianMaterial(): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.FrontSide }); patchORM(m); const orm = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    orm.call(m, s, r);
    s.vertexShader = 'attribute float aSwing; attribute float aPivot; attribute float aPhase;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float arm = step( aPivot, -0.01 ), pivY = abs( aPivot ), sw = sin( aPhase ) * aSwing * mix( 0.5, -0.5, arm );
        float knee = ( 1.0 - arm ) * step( 0.9, abs( aSwing ) ) * smoothstep( 0.55, 0.42, position.y ) * max( 0.0, cos( aPhase ) * aSwing ) * 0.75 * abs( sin( aPhase ) );
        float cs = cos( sw - knee ), ss = sin( sw - knee ); objectNormal.xy = vec2( cs * objectNormal.x - ss * objectNormal.y, ss * objectNormal.x + cs * objectNormal.y );`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if ( aSwing != 0.0 ) { vec2 k = transformed.xy - vec2( 0.0, 0.5 ); float ck = cos( knee ), sk = -sin( knee ); if ( knee > 0.0 ) transformed.xy = vec2( 0.0, 0.5 ) + vec2( ck * k.x - sk * k.y, sk * k.x + ck * k.y );
          vec2 q = transformed.xy - vec2( 0.0, pivY ); float c0 = cos( sw ), s0 = sin( sw ); transformed.xy = vec2( 0.0, pivY ) + vec2( c0 * q.x - s0 * q.y, s0 * q.x + c0 * q.y ); }
        transformed.y -= 0.022 * abs( sin( aPhase ) );`);
  };
  m.customProgramCacheKey = () => 'ddPed'; return m;
}
