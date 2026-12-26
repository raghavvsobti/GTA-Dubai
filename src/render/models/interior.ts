/** Cabin: dashboard, seats, console, door cards, pillars and lining. Driver sits on the left (-z). */
import * as THREE from 'three';
import { exporting, Buf, Prim, Sty, T, V2, V3, along, box, clamp, curve, cyl, latheZ, loft, mix, outline, rbox, sphere, sstep, surf, tube, xf } from './geo';
import { BodySpec, Skin, prim, refine, rim, split } from './carbody';
import type { Shell } from './shell';
import { ring, stations } from './shell';

export interface CabinSpec { eye: V3; dashX: number; dashTop: number; floor: number; rear: 'bench' | 'none' | 'jump'; rearX?: number; trim: number; seat: number; accent: number; sporty?: boolean; bulkhead?: number; tail?: number }
export interface Cabin { fixed: Buf; wheel: Buf; screens: { p: number[]; uv: number[]; n: number[]; i: number[] }; wheelPos: V3; wheelTilt: number; mirrorPos: V3 }

const K = { c: 0x17181a, r: 0.82 } as Sty, KG: Sty = { c: 0x050506, r: 0.18 }, MET: Sty = { c: 0xa8abae, r: 0.36, m: 1 };

function se(n: number, w: number, h: number, p: number): V2[] { return ring(n).map(([c, s]) => [Math.sign(c) * Math.pow(Math.abs(c), 2 / p) * w, Math.sign(s) * Math.pow(Math.abs(s), 2 / p) * h] as V2); }

export function seatGeo(b: Buf, at: V3, col: Sty, ins: Sty, width = 0.5, recline = 0.38, sport = false, rear = false) {
  const [X, Y, Z] = at, N = rear ? 10 : 14, h = width / 2;
  // cushion: sections along x, y raised at the bolsters
  const bol = sport ? 0.05 : 0.026, cush: V3[][] = [];
  for (const [x, w, hh, lift] of [[-0.24, 0.8, 0.05, 0.0], [-0.2, 0.94, 0.075, 0.0], [0, 1, 0.08, 0.004], [0.18, 1, 0.075, 0.016], [0.27, 0.96, 0.06, 0.022], [0.305, 0.86, 0.034, 0.012]] as [number, number, number, number][])
    cush.push(se(N, h * w, hh, 3.2).map(([z, y]) => [X + x, Y + y + lift + (y > 0 ? bol * Math.pow(Math.abs(z) / h, 4) : 0), Z + z] as V3));
  const sub = { ...col, f: -1 }; b.add(loft(cush, { deg: 60 }), sub);
  const inC: V3[][] = []; for (let i = 0; i <= 5; i++) { const x = mix(-0.18, 0.24, i / 5); inC.push([-1, -0.5, 0, 0.5, 1].map(q => [X + x, Y + 0.0855 + (x > 0 ? 0.017 * x / 0.27 : 0) + bol * Math.pow(Math.abs(q) * 0.62, 4) - (Math.abs(q) === 1 ? 0.007 : 0) - (x > 0.2 ? 0.012 : 0), Z + q * h * (0.5 + 0.12 * Math.sin(Math.PI * i / 5))] as V3)); } b.add(surf(inC, { flip: true }), ins);
  // backrest: sections up the recline line
  const H = rear ? 0.5 : 0.62, bk: V3[][] = [], ca = Math.cos(recline), sa = Math.sin(recline);
  const P = (u: number, t: number, z: number): V3 => [X - 0.2 - sa * u + ca * t, Y + 0.03 + ca * u + sa * t, Z + z];
  for (const [u, w, th] of [[0, 0.86, 0.05], [0.08, 0.98, 0.065], [0.25, 1, 0.07], [0.42, 1.0, 0.062], [H - 0.07, 0.9, 0.05], [H - 0.02, 0.76, 0.036], [H, 0.66, 0.02]] as [number, number, number][])
    bk.push(se(N, h * w, th, 3).map(([z, t]) => P(u, t + (t > 0 ? bol * 1.4 * Math.pow(Math.abs(z) / h, 4) : 0), z)));
  b.add(loft(bk, { deg: 60, flip: true }), sub);
  const inB: V3[][] = []; for (let i = 0; i <= 5; i++) { const u = mix(0.09, H - 0.14, i / 5), th = u < 0.25 ? mix(0.066, 0.071, (u - 0.09) / 0.16) : mix(0.071, 0.057, (u - 0.25) / 0.23); inB.push([-1, -0.5, 0, 0.5, 1].map(q => P(u, th + 0.004 + bol * 1.4 * Math.pow(Math.abs(q) * 0.6, 4) - (Math.abs(q) === 1 ? 0.007 : 0), q * h * (0.46 + 0.14 * Math.sin(Math.PI * i / 5))))); } b.add(surf(inB), ins);
  // headrest
  const hr: V3[][] = []; for (const [u, w, th] of [[H + 0.035, 0.1, 0.03], [H + 0.05, 0.125, 0.046], [H + (rear ? 0.08 : 0.12), 0.132, 0.05], [H + (rear ? 0.12 : 0.18), 0.12, 0.042], [H + (rear ? 0.135 : 0.2), 0.09, 0.022]] as [number, number, number][]) hr.push(se(rear ? 8 : 12, w, th, 2.8).map(([z, t]) => P(u, t + 0.012, z)));
  b.add(loft(hr, { deg: 60, flip: true }), sub);
  if (!rear) for (const s of [-1, 1]) b.add(tube([P(H - 0.04, 0, s * 0.055), P(H + 0.06, 0.01, s * 0.055)], 0.006, 5, false, false), MET);
}

/** Row of stitches along a line: flat threads of 5 mm that lie on a face with normal n. */
function stitches(line: V3[], n: V3, len = 0.006): Prim {
  const g: Prim = { p: [], n: [], i: [] }; let carry = 0; const N = Math.hypot(...n), m = n.map(q => q / N) as V3;
  for (let k = 0; k + 1 < line.length; k++) { const [a, b] = [line[k], line[k + 1]], d = b.map((q, i) => q - a[i]) as V3, l = Math.hypot(...d), t = d.map(q => q / l) as V3, s: V3 = [m[1] * t[2] - m[2] * t[1], m[2] * t[0] - m[0] * t[2], m[0] * t[1] - m[1] * t[0]];
    for (; carry < l; carry += len * 1.45) { const o = g.p.length / 3; for (const [u, v] of [[0, -1], [len, -1], [len, 1], [0, 1]]) { g.p.push(...a.map((q, i) => q + t[i] * (carry + u) + s[i] * v * 0.0008)); g.n.push(...m); } g.i.push(o, o + 1, o + 2, o, o + 2, o + 3); const [A, B, C] = [0, 3, 6].map(e => g.p.slice(o * 3 + e, o * 3 + e + 3)), cx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), cy = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), cz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (cx * m[0] + cy * m[1] + cz * m[2] < 0) g.i.splice(-6, 6, o, o + 2, o + 1, o, o + 3, o + 2); } carry -= l; }
  return g;
}
export function buildCabin(sh: Shell, d: BodySpec, c: CabinSpec): Cabin {
  const b = new Buf(), S = sh.S, trim: Sty = { c: c.trim, r: 0.85 }, dark = K, seat: Sty = { c: c.seat, r: 0.62 }, ins: Sty = { c: c.accent, r: 0.7 }, head: Sty = { c: 0xb5afa3, r: 0.95 };
  const [ex, ey, ez] = c.eye, w = d.plan(c.dashX) - 0.085, dt = c.dashTop, dx = c.dashX, fl = c.floor;
  // ---- lining from a coarse copy of the skin with the same window openings
  const st = stations(d, 0.15, 6, [d.sCowl, d.sDeck]).filter(s => s < d.sCowl + 0.02 && s > (c.bulkhead !== undefined ? c.bulkhead - 0.1 : d.deck ? d.sDeck + 0.09 : Math.max(d.cR - 0.45, -d.L / 2 + 0.22)));
  let up = S.grid(st, [0.97, 1.02, 1.13, 1.2, 1.4, 1.55, 1.62, 1.72, 1.85, 2]); for (const f of sh.openings) { up = refine(S, up, f, exporting.on ? 0.05 : 0.12, exporting.on ? 3 : 1); up = split(up, f)[1]; }
  const paintAll = (k: Skin, off: number, s: Sty) => b.addSym(prim(k, off, true), s); const [lowUp, hiUp] = split(up, q => q.v - 1.14); paintAll(hiUp, -0.024, head); paintAll(lowUp, -0.024, dark); b.addSym(rim(up, 0, -0.024, true, undefined, (p, q) => p.v > 1.05 && (p.s > st[0] + 0.01 || q.s > st[0] + 0.01) && Math.abs(p.s - q.s) + Math.abs(p.v - q.v) > 1e-6), { c: 0x0a0a0b, r: 0.8 });
  let dr = S.grid(st.filter(s => s < d.xF - d.archR + 0.1), [0.1, 0.25, 0.45, 0.62, 0.8, 0.93, 1.0]); const rear = c.bulkhead ?? (d.deck ? d.xR + d.archR : d.xR + d.archR * 0.7); dr = split(dr, q => rear - q.x)[0];
  const [dl, du] = split(dr, q => q.y - mix(0.62, 0.68, sstep(0.6, -0.8, q.x))); paintAll(du, -0.07, trim); paintAll(dl, -0.085, dark); b.addSym(rim(du, 0, -0.07, true, undefined, (p, q) => p.v > 0.995 && q.v > 0.995), dark);
  if (!d.deck && c.bulkhead === undefined) { // inside of the tailgate and rear pillars
    let tg = S.grid(stations(d, 0.2, 6, d.cR + d.L / 2 < 0.3 ? [0, 1, 2, 3, 4, 5].map(i => d.cR + 0.02 - i * 0.13 * (d.cR + d.L / 2)) : []).filter(s => s < d.cR + 0.45), [0.55, 0.7, 0.8, 0.9, 1.0]); for (const f of sh.openings) { tg = refine(S, tg, f, 0.12, 1); tg = split(tg, f)[1]; } paintAll(tg, -0.05, dark); }
  // door armrests, pulls, speakers
  for (const [a, z] of [[dx - 0.12, -0.72], ...(c.rear === 'none' ? [] : [[(c.rearX ?? -0.95) + 0.72, 0.05]])] as V2[]) {
    const rows: V3[][] = []; for (let i = 0; i <= 8; i++) { const t = i / 8, x = mix(a, a - (z < 0 ? 0.62 : 0.5), t), zz = S.skin(x, 0.66)[2] - 0.075, e = Math.sin(Math.PI * clamp(t * 0.94 + 0.03, 0, 1)); rows.push(se(8, 0.02 + 0.05 * Math.pow(e, 0.4), 0.012 + 0.022 * Math.pow(e, 0.4), 3).map(([p, q]) => [x, 0.645 + 0.035 * t + q, zz - 0.02 + p] as V3)); }
    b.addSym(loft(rows, { deg: 60 }), dark); const xm = a - 0.2, zz = S.skin(xm, 0.68)[2] - 0.098; b.addSym(rbox(0.16, 0.008, 0.035, 0.003), KG, T(xm, 0.695, zz)); b.addSym(rbox(0.11, 0.022, 0.012, 0.005), MET, T(a - 0.16, 0.785, S.skin(xm, 0.785)[2] - 0.078)); b.addSym(latheZ([[0.085, 0.004], [0.08, 0], [0, 0.003]].reverse() as V2[], 18), { c: 0x2b2d30, r: 0.5, m: 0.6 }, T(a - 0.02, 0.42, S.skin(a, 0.42)[2] - 0.087, 0, Math.PI, 0));
  }
  // ---- floor, footwells, bulkheads
  const rx = c.tail ?? (d.deck ? d.sDeck + 0.1 : d.cR - 0.1); for (const [x0, x1, hw] of [[Math.max(rx, d.xR + d.archR + 0.01), dx + 0.45, w + 0.045], [rx, d.xR + d.archR + 0.01, d.zWheel - d.tyreW / 2 - 0.06]] as V3[]) if (x1 > x0) b.add(box(x1 - x0, 0.02, hw * 2), { c: 0x101011, r: 1 }, T((x0 + x1) / 2, fl, 0)); b.add(box(0.02, 0.52, w * 2 + 0.12), { c: 0x0c0c0d, r: 1 }, T(dx + 0.44, fl + 0.24, 0, 0, 0, -0.25));
  // scuttle panel under the cowl: without it the driver sees the engine bay over the dash
  { const g: Prim = { p: [], n: [], i: [] }; [0.9, 1, 1.15, 1.4, 1.65, 2].forEach((v, k) => { const q = S.point(d.sCowl + 0.045, v); g.p.push(q.x, q.y - 0.012, q.z, q.x, q.y - 0.4, q.z); g.n.push(-1, 0, 0, -1, 0, 0); if (k) g.i.push(k * 2 - 2, k * 2, k * 2 - 1, k * 2, k * 2 + 1, k * 2 - 1); });
    const [i0, i1, i2] = g.i, A = g.p, uy = A[i1 * 3 + 1] - A[i0 * 3 + 1], uz = A[i1 * 3 + 2] - A[i0 * 3 + 2], wy = A[i2 * 3 + 1] - A[i0 * 3 + 1], wz = A[i2 * 3 + 2] - A[i0 * 3 + 2]; if (uy * wz - uz * wy > 0) for (let t = 0; t < g.i.length; t += 3) { const h = g.i[t + 1]; g.i[t + 1] = g.i[t + 2]; g.i[t + 2] = h; }
    b.addSym(g, { c: 0x050506, r: 1 }); }
  // pedals
  for (const [z, h] of [[ez + 0.13, 0.12], [ez - 0.02, 0.07]] as V2[]) b.add(rbox(0.012, h, h > 0.1 ? 0.05 : 0.075, 0.005), { c: 0x3a3c3f, r: 0.4, m: 0.8 }, T(dx + 0.3, fl + 0.13, z, 0, 0, -0.5));
  // ---- dashboard: sections across the car
  const cx = d.sCowl + 0.03, bow = (z: number) => 0.06 * (z / w) * (z / w); const N = exporting.on ? 40 : 20, top: V3[][] = [], band: V3[][] = [], lower: V3[][] = [];
  const roll = (z: number) => 0.014 * Math.exp(-Math.pow((z - ez) / 0.24, 4));
  for (let i = 0; i <= N; i++) {
    const z = mix(-w, w, i / N), e = bow(z), h = dt + roll(z), xe = Math.min(cx, d.sCowl - 0.02 + d.bow(d.sCowl) * (1 - Math.pow(z / d.railZ(d.sCowl), 2)));
    top.push([[xe, Math.min(h, d.roofY(d.sCowl) - 0.035) - 0.012, z], [mix(xe, dx + e, 0.4), h - 0.002, z], [mix(xe, dx + e, 0.75), h + 0.004, z], [dx + e + 0.05, h, z], [dx + e + 0.02, h - 0.012, z], [dx + e + 0.008, h - 0.034, z], [dx + e + 0.012, h - 0.075, z], [dx + e + 0.03, h - 0.082, z]]);
    band.push([[dx + e + 0.026, h - 0.08, z], [dx + e + 0.02, h - 0.1, z], [dx + e + 0.022, h - 0.128, z]]);
    lower.push([[dx + e + 0.03, h - 0.126, z], [dx + e + 0.0, h - 0.132, z], [dx + e - 0.012, h - 0.15, z], [dx + e - 0.004, h - 0.2, z], [dx + e + 0.04, h - 0.29, z], [dx + e + 0.12, h - 0.36, z], [dx + e + 0.3, h - 0.4, z]]);
  }
  b.add(surf(top, { flip: true }), dark); b.add(surf(band, { flip: true }), { c: 0x6f7478, r: 0.32, m: 0.9 }); b.add(surf(lower, { flip: true }), trim);
  // seam with thread along the front edge of the dash and on the lower pad
  if (exporting.on) { const thread: Sty = { c: 0xb9a98c, r: 0.7 }; for (const [ox, oy, n] of [[0.034, 0.0012, [-0.45, 0.89, 0]], [0.0395, 0.0014, [-0.3, 0.95, 0]]] as [number, number, V3][]) for (const [z0, z1] of [[-w + 0.03, ez - 0.185], [ez + 0.185, -0.16], [0.16, w - 0.03]] as V2[]) if (z1 > z0) b.add(stitches(Array.from({ length: 31 }, (_, i) => { const z = mix(z0, z1, i / 30); return [dx + bow(z) + ox, dt + roll(z) + oy - (ox < 0.036 ? 0.0036 : 0), z] as V3; }), n), thread); }
  // thin ambient strip
  b.add(tube(Array.from({ length: 17 }, (_, i) => { const z = mix(0.2, w - 0.02, i / 16); return [dx + bow(z) + 0.02, dt - 0.079, z] as V3; }), 0.0022, 4), { c: 0xd8a860, r: 0.3 });
  // vents
  for (const [z, vw] of [[-w + 0.09, 0.12], [-0.095, 0.13], [0.095, 0.13], [w - 0.09, 0.12]] as V2[]) {
    const x = dx + bow(z) + 0.014, y = dt - 0.103 + (Math.abs(z) < 0.2 ? -0.005 : 0); b.add(rbox(0.02, 0.05, vw, 0.008), KG, T(x, y, z)); b.add(box(0.004, 0.036, vw - 0.016), { c: 0x010101, r: 1 }, T(x - 0.0095, y, z));
    for (let k = -1; k <= 1; k++) b.add(box(0.012, 0.003, vw - 0.016), { c: 0x3b3d40, r: 0.4, m: 0.7 }, T(x - 0.008, y + k * 0.012, z, 0, 0, 0.2)); b.add(box(0.01, 0.034, 0.004), MET, T(x - 0.012, y, z));
  }
  // glovebox seam, climate panel with knobs
  b.add(box(0.004, 0.004, 0.42), KG, T(dx + 0.005, dt - 0.2, 0.42, 0, -0.03, 0)); b.add(rbox(0.02, 0.05, 0.27, 0.006), KG, T(dx - 0.004, dt - 0.18, 0, 0, 0, 0.12));
  for (const z of [-0.105, 0.105]) b.add(xf(latheZ([[0.021, 0], [0.02, 0.016], [0.017, 0.02], [0, 0.02]], 14), T(0, 0, 0, 0, -Math.PI / 2, 0)), MET, T(dx - 0.012, dt - 0.18, z, 0, 0, 0.12)); for (let k = -2; k <= 2; k++) b.add(box(0.006, 0.014, 0.022), { c: 0x2c2e31, r: 0.4 }, T(dx - 0.015, dt - 0.18, k * 0.029, 0, 0, 0.12));
  // binnacle hood
  { const rows: V3[][] = []; for (let i = 0; i <= 12; i++) { const a = mix(-0.12, Math.PI + 0.12, i / 12), cz = -Math.cos(a), sy = Math.sin(a), q = (r: number, x: number): V3 => [x, dt - 0.012 + Math.max(-0.03, Math.pow(Math.max(0, sy), 0.55) * 0.082 * r - (sy < 0 ? 0.02 : 0)), ez + Math.sign(cz) * Math.pow(Math.abs(cz), 0.6) * 0.175 * r]; rows.push([q(1.02, dx + 0.2), q(1.06, dx + 0.06), q(1.05, dx - 0.035), q(1.0, dx - 0.045), q(0.95, dx - 0.035), q(0.93, dx + 0.09)]); } b.add(surf(rows), dark); }
  const screens = { p: [] as number[], uv: [] as number[], n: [] as number[], i: [] as number[] };
  const scr = (x: number, y: number, z: number, sw: number, shh: number, tilt: number, yaw: number, u0: number, u1: number, v0 = 0, v1 = 1) => { const m = T(x, y, z, 0, yaw, 0).multiply(T(0, 0, 0, 0, 0, -tilt)), base = screens.p.length / 3; for (const [a, e, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) { const q = new THREE.Vector3(0, e * shh / 2, a * sw / 2).applyMatrix4(m); screens.p.push(q.x, q.y, q.z); const nn = new THREE.Vector3(-1, 0, 0).transformDirection(m); screens.n.push(nn.x, nn.y, nn.z); screens.uv.push(u, v); } screens.i.push(base, base + 1, base + 2, base, base + 2, base + 3); return m; };
  { const m = scr(dx + 0.055, dt + 0.013, ez, 0.3, 0.112, 0.2, 0, 0, 0.5, 0.1267, 0.8733); b.add(rbox(0.03, 0.15, 0.335, 0.01), KG, m.clone().multiply(T(0.018, -0.004, 0))); }
  { const m = scr(dx - 0.043, dt + 0.012, 0, 0.292, 0.146, 0.14, 0.07, 0.5, 1); b.add(rbox(0.016, 0.164, 0.31, 0.007, 2), KG, m.clone().multiply(T(0.0095, 0, 0))); b.add(rbox(0.07, 0.07, 0.13, 0.01), dark, m.clone().multiply(T(0.045, -0.05, 0))); }
  // ---- steering column and wheel
  const wheelPos: V3 = [clamp(ex + 0.5, dx - 0.19, dx - 0.13), Math.min(dt - 0.13, ey - 0.375), ez], tilt = 0.38;
  b.add(tube([[wheelPos[0] + 0.035, wheelPos[1] - 0.012, ez], [dx + 0.1, wheelPos[1] - 0.09, ez]], t => 0.03 + t * 0.012, 10), dark);
  for (const s of [-1, 1]) b.add(tube([[wheelPos[0] + 0.05, wheelPos[1] + 0.006, ez + s * 0.03], [wheelPos[0] + 0.036, wheelPos[1] + 0.022, ez + s * 0.12], [wheelPos[0] + 0.03, wheelPos[1] + 0.028, ez + s * 0.165]], t => 0.007 + t * 0.003, 6), dark);
  // ---- console
  const con: V3[][] = []; for (const [x, hh, ww] of [[dx + 0.12, 0.3, 0.12], [dx - 0.03, 0.27, 0.12], [dx - 0.16, 0.235, 0.115], [dx - 0.42, 0.235, 0.11], [dx - 0.44, 0.3, 0.105], [dx - 0.52, 0.315, 0.105], [dx - 0.78, 0.315, 0.1], [dx - 0.82, 0.27, 0.095]] as V3[]) con.push([[x, fl, -ww], [x, fl + hh - 0.02, -ww], [x, fl + hh, -ww + 0.02], [x, fl + hh, ww - 0.02], [x, fl + hh - 0.02, ww], [x, fl, ww]]);
  b.add(loft(con, { deg: 35, flip: true }), { ...dark, f: 0.004 }); b.add(rbox(0.32, 0.006, 0.17, 0.002), { c: 0x3a3a3c, r: 0.25, m: 0.4 }, T(dx - 0.28, fl + 0.238, 0)); b.add(rbox(0.31, 0.03, 0.17, 0.013, 2), seat, T(dx - 0.64, fl + 0.325, 0));
  for (const s of [0, 1]) b.add(xf(latheZ([[0.036, 0.004], [0.04, 0.003], [0.041, 0]].reverse() as V2[], 18), T(0, 0, 0, -Math.PI / 2, 0, 0)), MET, T(dx - 0.36 + s * 0.0, fl + 0.241, s ? 0.045 : -0.045)); for (const s of [-1, 1]) b.add(cyl(0.036, 0.036, 0.0015, 18), { c: 0x020202, r: 1 }, T(dx - 0.36, fl + 0.2415, s * 0.045));
  b.add(loft(([[0, 0.022, 0.03], [0.03, 0.014, 0.022], [0.06, 0.016, 0.024], [0.085, 0.018, 0.026], [0.098, 0.011, 0.018]] as V3[]).map(([y, a, z]) => se(12, a, z, 2.6).map(([p, q]) => [dx - 0.2 - y * 0.12 + p, fl + 0.238 + y, q] as V3)), { flip: true, deg: 50 }), { c: 0x101113, r: 0.3 }); b.add(cyl(0.012, 0.012, 0.004, 12), MET, T(dx - 0.212, fl + 0.334, 0));
  // ---- seats
  const sy = ey - (c.sporty ? 0.62 : 0.665), sx = ex + 0.12; for (const s of [ez, -ez]) { seatGeo(b, [sx, sy, s], seat, ins, 0.5, c.sporty ? 0.46 : 0.36, c.sporty); b.add(box(0.44, Math.max(0.02, sy - fl - 0.07), 0.36), dark, T(sx, (sy - 0.07 + fl) / 2, s)); }
  if (c.rear !== 'none') { const rxx = c.rearX ?? -0.95, ry = sy + 0.02, sc = c.rear === 'jump' ? 0.8 : 1; for (const s of [-0.36 * sc, 0.36 * sc]) seatGeo(b, [rxx, ry, s], seat, ins, 0.62 * sc, 0.4, false, true); b.add(rbox(0.46, 0.13, 0.12 * sc, 0.03), seat, T(rxx, ry + 0.0, 0)); b.add(box(0.5, Math.max(0.02, ry - fl - 0.05), w * 1.8), dark, T(rxx, (ry - 0.05 + fl) / 2, 0)); }
  if (d.deck && c.bulkhead === undefined) { const x0 = d.sDeck - 0.05, xx = (c.rearX ?? -0.95) - 0.42; b.add(box(xx - x0, 0.02, 1.24), dark, T((xx + x0) / 2, d.shl(x0) - 0.0, 0)); }
  if (c.bulkhead !== undefined) b.add(box(0.04, 0.75, w * 2), dark, T(c.bulkhead, fl + 0.36, 0));
  // ---- mirror housing, visors, grab handles
  const hs = d.sCowl - 0.62 * 0.9, mk = S.knots(Math.max(hs, 0.26))[3], mirrorPos: V3 = [mk[0] - 0.08, mk[1] - 0.095, 0];
  b.add(xf(loft(([[-0.128, 0.022, 0.01], [-0.122, 0.031, 0.018], [0, 0.036, 0.026], [0.122, 0.031, 0.018], [0.128, 0.022, 0.01]] as V3[]).map(([z, h, t]) => ring(10).map(([p, q]) => [Math.max(0, p) * t, q * h, z] as V3)), { deg: 40, flip: true }), T(0, 0, 0)), KG, T(mirrorPos[0], mirrorPos[1], 0, 0, -0.2, 0)); b.add(tube([[mirrorPos[0] + 0.02, mirrorPos[1] + 0.02, 0], [mk[0] - 0.01, mk[1] - 0.012, 0]], 0.01, 6), KG);
  for (const s of [ez, -ez]) { const R = S.knots(ex + 0.26), y = mix(R[2][1], R[3][1], 0.62) - 0.052; b.add(rbox(0.17, 0.016, 0.32, 0.007), head, T(ex + 0.26, y, s, 0, 0, -0.16)); }
  // ---- steering wheel, modelled about local x (rotate about x to steer)
  const wh = new Buf(), RW = 0.182; const loop: V3[] = []; for (let i = 0; i < (exporting.on ? 72 : 34); i++) { const a = i / (exporting.on ? 72 : 34) * Math.PI * 2, y = Math.sin(a) * RW, z = Math.cos(a) * RW * 1.02; loop.push([0, Math.max(y, -RW * 0.86 + (y + RW) * 0.12), z]); }
  if (exporting.on) wh.add(stitches([...loop, loop[0]].map(([, y, z]) => { const l = Math.hypot(y, z), k = (l - 0.0125) / l; return [-0.0108, y * k, z * k] as V3; }), [-0.75, 0, 0], 0.0052), { c: 0xb9a98c, r: 0.7 });
  wh.add(tube(loop, 0.0155, exporting.on ? 14 : 8, true, false, 1.12), { c: 0x121314, r: 0.55 });
  const spoke = (z0: number, y0: number, z1: number, y1: number, w0: number, w1: number) => wh.add(loft([0, 0.35, 0.7, 1].map(t => { const z = mix(z0, z1, t), y = mix(y0, y1, t), ww = mix(w0, w1, t), x = mix(-0.004, 0.0, t) + 0.018 * Math.sin(Math.PI * (1 - t) * 0.5), l = Math.hypot(z1 - z0, y1 - y0), nz = -(y1 - y0) / l, ny = (z1 - z0) / l; return ([[-1, 0.004], [-0.8, -0.005], [0.8, -0.005], [1, 0.004], [0.8, 0.014], [-0.8, 0.014]] as V2[]).map(([q, e]) => [x + e, y + ny * q * ww, z + nz * q * ww] as V3); }), { deg: 35, caps: false }), { c: 0x3a3d41, r: 0.35, m: 0.7 });
  spoke(-0.05, 0.004, -RW * 0.99, 0.012, 0.026, 0.017); spoke(0.05, 0.004, RW * 0.99, 0.012, 0.026, 0.017); spoke(-0.018, -0.04, -0.045, -RW * 0.86, 0.014, 0.011); spoke(0.018, -0.04, 0.045, -RW * 0.86, 0.014, 0.011);
  wh.add(loft(([[0.03, 0.9], [0.012, 1], [-0.006, 0.97], [-0.016, 0.8], [-0.019, 0.4]] as V2[]).map(([x, s]) => outline([[-0.062, 0.05], [0.062, 0.05], [0.07, 0.0], [0.045, -0.062], [-0.045, -0.062], [-0.07, 0.0]], 0.03, 3).map(([z, y]) => [x, y * s, z * s] as V3)), { deg: 50, flip: true }), { c: 0x17181a, r: 0.6 });
  for (const s of [-1, 1]) { wh.add(rbox(0.006, 0.032, 0.05, 0.003), KG, T(-0.007, 0.006, s * 0.1)); for (const q of [-1, 1]) wh.add(box(0.004, 0.006, 0.012), { c: 0x9a9da0, r: 0.4 }, T(-0.0105, 0.006, s * 0.1 + q * 0.013)); }
  wh.add(xf(latheZ([[0.013, 0], [0.012, 0.002], [0, 0.002]], 4), T(0, 0, 0, 0, -Math.PI / 2, 0)), MET, T(-0.018, 0.004, 0));
  void along; void sphere; void curve;
  return { fixed: b, wheel: wh, screens, wheelPos, wheelTilt: tilt, mirrorPos };
}
