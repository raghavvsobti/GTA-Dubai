/** Wheels, tyres and brakes. A wheel turns about local z with its outer face to +z. */
import { exporting, Buf, Prim, Sty, V2, V3, T, cyl, latheZ, mix, clamp, outline, rbox, surf, xf } from './geo';

/** One arm of a spoke from the hub to the rim: [way out 0 to 1, turn as a share of the gap between two spokes, width in metres, metres in front of the dish]. */
export type Arm = [q: number, turn: number, width: number, lift?: number][];
export interface WheelStyle {
  spokes: number; pair: number; width: number; tip: number; dish: number; twist?: number; /** radius of the metal in metres */ rim: number; dark?: boolean; closed?: boolean;
  /** Free spoke design. Without it the spokes follow from pair, width and tip. */ arms?: Arm[];
  /** Bright turned face over dark painted pockets. */ two?: boolean; /** Colour of the metal. */ col?: number; nuts?: 5 | 6; cap?: number; /** share of the rim radius that the brake disc fills */ disc?: number;
}
const TAU = Math.PI * 2;
export const wheelColours = (w: WheelStyle, part = 0): { face: Sty; side: Sty; rim: Sty } => {
  const face: Sty = w.col !== undefined ? { c: w.col, r: 0.36, m: 0.6, p: part } : w.dark && !w.two ? { c: 0x3a3e43, r: 0.36, m: 0.5, p: part } : { c: 0xa3a7ac, r: 0.30, m: 0.6, p: part }; // lacquered metal: a bare mirror is black at night
  if (w.col !== undefined && w.col < 0x404040) return { face, side: { c: 0x868c92, r: 0.36, m: 0.55, p: part }, rim: { c: 0x6a7076, r: 0.36, m: 0.55, p: part } }; // black wheel: brighter flanks and lip, so that the spokes read at night
  const side: Sty = w.two || w.dark ? { c: 0x2a2d30, r: 0.42, m: 0.45, p: part } : { c: 0x5c6166, r: 0.42, m: 0.5, p: part }; /* flanks darker than the face, else the spokes read as one flat plate */ return { face, side, rim: w.two || w.dark ? side : face };
};
/** Arms that follow from the short description. */
function plain(w: WheelStyle): Arm[] {
  const gap = TAU / w.spokes, o: Arm[] = []; for (let j = 0; j < w.pair; j++) { const s = w.pair === 1 ? 0 : (j - 0.5) * 2, a: Arm = []; for (let m = 0; m <= 4; m++) { const t = m / 4; a.push([t, (s * mix(0.05, 0.19, t) + (w.twist ?? 0) * t) / gap, mix(w.width, w.tip, Math.pow(t, 0.8)) * (m === 4 ? 1.2 : 1)]); } o.push(a); } return o;
}
/** Tyre section from the inner bead over the tread to the outer bead: [radius, z]. */
function tyreProfile(R: number, h: number, r: number, fine: boolean): V2[] {
  const g = 0.0075, wall = (s: number): V2[] => { const b = R - r, k: V2[] = [[r + 0.001, 0.84], [r + 0.006, 0.9], [r + 0.013, 0.945], [r + 0.02, 0.95], [r + b * 0.42, 1], [r + b * 0.62, 0.995], [R - 0.022, 0.93], [R - 0.009, 0.865], [R - 0.0025, 0.79]]; return (fine ? k : [k[0], k[3], k[4], k[6], k[8]]).map(([q, z]) => [q, z * h * s]); };
  const tread: V2[] = []; if (fine) for (const c of [-0.52, -0.18, 0.18, 0.52]) { const e = 0.028, y = R - 0.0016 * Math.abs(c); tread.push([y, (c - e) * h], [y - g, (c - e * 0.6) * h], [y - g, (c + e * 0.6) * h], [y, (c + e) * h]); } else tread.push([R, 0]);
  return [...wall(-1), ...tread, ...wall(1).reverse()];
}
const ringAt = (q: number, a: number): V2 => [Math.cos(a) * q, Math.sin(a) * q];

/** Full wheel for cars near the eye. */
export function fineWheel(b: Buf, R: number, W: number, w: WheelStyle, part = 0) {
  const ex = exporting.on, seg = ex ? 48 : 28, h = W / 2, r = w.rim, rub: Sty = { c: 0x101011, r: 0.88, p: part }, dk: Sty = { c: 0x0d0e10, r: 0.55, m: 0.5, p: part }, { face, side, rim } = wheelColours(w, part);
  b.add(latheZ(tyreProfile(R, h, r, true), seg, 32), rub);
  // blocks of the shoulder: short cuts that run over the edge of the tread
  if (ex) { const n = 44, g: Prim = { p: [], n: [], i: [] }; for (let i = 0; i < n; i++) for (const s of [1, -1]) { const a = (i + (s > 0 ? 0 : 0.5)) / n * TAU, da = 0.0055 / R * 1.1, z0 = 0.63 * h * s, z1 = 0.86 * h * s, sl = 0.028 * s, P = (q: number, e: number, z: number): V3 => [...ringAt(q, a + e), z] as V3, k = g.p.length / 3, l = [P(R + 0.0004, -da, z0), P(R + 0.0004, da, z0), P(R - 0.0068, sl + da, z1), P(R - 0.0068, sl - da, z1)]; for (const q of l) { g.p.push(...q); g.n.push(...ringAt(1, a), 0); } if (s > 0) g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else g.i.push(k, k + 2, k + 1, k, k + 3, k + 2); } b.add(g, { c: 0x020202, r: 1, p: part });
    for (const q of [0.3, 0.52]) { const m = mix(r + 0.02, R - 0.02, q); b.add(latheZ([[m + 0.0018, h * 0.99], [m, h * 1.004], [m - 0.0018, h * 0.99]] as V2[], seg, 20), rub); } }
  // rim: flange, step and barrel. The lip is turned metal on two tone wheels.
  b.add(latheZ([[r + 0.004, h * 0.86], [r + 0.0075, h * 0.9], [r + 0.006, h * 0.925], [r - 0.001, h * 0.925], [r - 0.006, h * 0.9]], seg, 45), w.two ? face : rim);
  b.add(latheZ([[r - 0.006, h * 0.9], [r - 0.012, h * 0.8], [r - 0.02, h * 0.68], [r - 0.034, h * 0.3], [r - 0.036, -h * 0.82]], seg, 50), rim);
  // spokes
  const n = w.spokes, gap = TAU / n, zf = (q: number) => h * 0.88 - w.dish * Math.pow(1 - clamp((q - 0.05) / (r - 0.07), 0, 1), 1.7), M = ex ? 9 : 5, arms = w.arms ?? plain(w), back = 0.042;
  for (const arm of arms) for (let i = 0; i < n; i++) {
    const a0 = i * gap + Math.PI / 2, at = (t: number) => { let k = 0; while (k < arm.length - 2 && t > arm[k + 1][0]) k++; const [p, q] = [arm[k], arm[k + 1]], u = clamp((t - p[0]) / (q[0] - p[0]), 0, 1), s = u * u * (3 - 2 * u); return [mix(p[1], q[1], s) * gap, mix(p[2], q[2], u), mix(p[3] ?? 0, q[3] ?? 0, s)]; }, t0 = arm[0][0], t1 = arm[arm.length - 1][0];
    const L: V3[][] = [[], [], [], [], []]; for (let m = 0; m <= M; m++) { const t = mix(t0, t1, m / M), [da, wd, up] = at(t), q = mix(0.04, r - 0.004, t), z = zf(q) + up, c = Math.cos(a0 + da), s = Math.sin(a0 + da), P = (o: number, dz: number): V3 => [c * q - s * o, s * q + c * o, z + dz], e = wd / 2, f = Math.min(0.0035, e * 0.3), dr = 0.004;
      L[0].push(P(-e - dr, -back), P(-e, -f)); L[1].push(P(-e, -f), P(-e + f, 0)); L[2].push(P(-e + f, 0), P(0, 0.0012), P(e - f, 0)); L[3].push(P(e - f, 0), P(e, -f)); L[4].push(P(e, -f), P(e + dr, -back)); }
    L.forEach((l, k) => { const c = k === 2 ? 3 : 2, rows: V3[][] = []; for (let m = 0; m <= M; m++) rows.push(l.slice(m * c, m * c + c)); b.add(surf(rows), k === 0 || k === 4 ? side : k === 2 ? face : { ...face, r: 0.26 }); });
  }
  if (w.closed) b.add(latheZ([[r - 0.012, h * 0.76], [r * 0.55, h * 0.7], [0.05, h * 0.62]], seg), { ...dk, c: 0x101214 });
  // hub: disc under the spokes, wheel nuts in their holes and a plain cap
  const hr = w.cap ?? 0.034, zh = zf(0.05), nr = 0.058, N = w.nuts ?? 5; b.add(latheZ([[0.083, zh - 0.036], [0.081, zh - 0.006], [0.077, zh - 0.002], [hr + 0.004, zh - 0.002], [hr + 0.003, zh - 0.006], [hr, zh - 0.006], [hr, zh + 0.003], [hr - 0.003, zh + 0.006], [0, zh + 0.0075]], ex ? 32 : 20, 30), w.two ? side : face); b.add(latheZ([[hr - 0.006, zh + 0.0066], [hr - 0.0075, zh + 0.0074], [0, zh + 0.0084]], 20, 30), { c: 0x0c0d0e, r: 0.18, p: part });
  for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * TAU + Math.PI / 2, [x, y] = ringAt(nr, a); b.add(latheZ([[0.0125, zh - 0.0012], [0, zh - 0.0012]], 12), { c: 0x050506, r: 0.8, p: part }, T(x, y, 0)); b.add(xf(cyl(0.0078, 0.0072, 0.008, 6), T(0, 0, 0, Math.PI / 2, 0, 0)), { c: 0x9da1a5, r: 0.3, m: 1, p: part }, T(x, y, zh - 0.002)); }
  { const [x, y] = ringAt(r - 0.024, 0.32); b.add(xf(cyl(0.0045, 0.0035, 0.024, 6), T(0, 0, 0, Math.PI / 2 - 0.5, 0, 0)), { c: 0x111111, r: 0.7, p: part }, T(x, y, h * 0.72)); }
  // brake disc with a dark bell, slots and the back of the wheel
  const zd = h * 0.1, D = Math.min(r - 0.045, r * (w.disc ?? 0.78)); b.add(latheZ([[D, zd - 0.03], [D, zd], [D * 0.62, zd]], ex ? 40 : 24, 30), { c: 0xb9bcbf, r: 0.36, m: 0.7, p: part }); b.add(latheZ([[D * 0.62, zd], [D * 0.6, zd - 0.004], [D * 0.55, zd - 0.004], [D * 0.52, zd + 0.024], [0, zd + 0.024]], 24, 30), { c: 0x4c4e50, r: 0.55, m: 0.7, p: part });
  if (ex) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, g: Prim = { p: [], n: [], i: [0, 1, 2, 0, 2, 3] }; for (const [q, e] of [[D * 0.66, 0], [D * 0.96, 0.14], [D * 0.96, 0.152], [D * 0.66, 0.018]] as V2[]) { g.p.push(...ringAt(q, a + e), zd + 0.0006); g.n.push(0, 0, 1); } b.add(g, { c: 0x1d1e20, r: 0.7, m: 0.5, p: part }); }
  b.add(latheZ([[D + 0.012, zd - 0.034], [0, zd - 0.034]], 20), { ...dk, c: 0x060607 }); b.add(latheZ([[r - 0.036, -h * 0.8], [0, -h * 0.75]], 16), { ...dk, c: 0x030303 });
}
/** Brake calliper over the front or rear edge of the disc. x points back from the axle, the pads grip at radius r. */
export function buildCaliper(b: Buf, x: number, y: number, z: number, r: number, c: number, side = -1) {
  const a0 = side < 0 ? Math.PI : 0, sp = 0.52, pts: V2[] = [], n = 9, r0 = r * 0.72, r1 = r * 1.14; for (let i = 0; i <= n; i++) pts.push(ringAt(r1, a0 + mix(-sp, sp, i / n))); for (let i = 0; i <= n; i++) pts.push(ringAt(r0, a0 + mix(sp * 1.05, -sp * 1.05, i / n)));
  const slab = (k: number, d: number, sty: Sty, zz: number, open = false) => { const o = outline(pts.map(([p, q]) => [mix(Math.cos(a0) * r * 0.93, p, k), q * k] as V2), 0.012, 3), l = (s: number, dz: number) => o.map(([p, q]) => [mix(Math.cos(a0) * r * 0.93, p, s), q * s, dz] as V3), rows = [l(1, 0), l(1, d - 0.006), l(0.94, d)], g = surf(rows, { closeJ: true }); b.addSym(g, sty, T(x, y, z + zz)); if (!open) { const m = g.p.length / 3, f: Prim = { p: [], n: [], i: [] }; void m; f.p.push(Math.cos(a0) * r * 0.93, 0, d); f.n.push(0, 0, 1); for (const q of rows[2]) { f.p.push(...q); f.n.push(0, 0, 1); } const L = o.length; for (let i = 0; i < L; i++) f.i.push(0, 1 + i, 1 + (i + 1) % L); b.addSym(f, sty, T(x, y, z + zz)); } };
  const body: Sty = { c, r: 0.32 }; slab(1, 0.042, body, 0); slab(0.6, 0.008, { ...body, r: 0.24 }, 0.041);
  for (const q of [-1, 1]) b.addSym(xf(cyl(0.008, 0.007, 0.007, 8), T(0, 0, 0, Math.PI / 2, 0, 0)), { c: 0x8b8f93, r: 0.35, m: 1 }, T(x + Math.cos(a0 + q * 0.4) * r * 0.94, y + Math.sin(a0 + q * 0.4) * r * 0.94, z + 0.041)); void rbox;
}

/** Light wheel for traffic: real tyre edge, dark barrel, the same spokes with few faces. */
export function trafficWheel(b: Buf, R: number, W: number, w: WheelStyle, part = 0) {
  const seg = 24, h = W / 2, r = w.rim, rub: Sty = { c: 0x0e0e0f, r: 0.9, p: part }, { face, side } = wheelColours(w, part), n = w.spokes, gap = TAU / n, arms = w.arms ?? plain(w), zf = (q: number) => h * 0.88 - w.dish * Math.pow(1 - clamp((q - 0.05) / (r - 0.07), 0, 1), 1.7);
  b.add(latheZ([[R * 0.95, -h * 0.98], [R, -h * 0.76], [R, h * 0.76], [R - 0.025, h * 0.95], [r + 0.004, h * 0.95]], seg, 60), rub); b.add(latheZ([[r + 0.004, h * 0.95], [r - 0.004, h * 0.9], [r - 0.03, h * 0.3]], seg, 50), w.two ? face : side); b.add(latheZ([[r - 0.03, h * 0.3], [0, h * 0.26]], seg), { c: 0x0a0b0c, r: 0.7, m: 0.3, p: part });
  b.add(latheZ([[r * 0.76, h * 0.34], [r * 0.4, h * 0.34]], 12), { c: 0x5d6063, r: 0.45, m: 0.9, p: part });
  const g: Prim = { p: [], n: [], i: [] }, total = n * arms.length, thin = Math.max(1, Math.round(total / 20)); let k = 0;
  for (let i = 0; i < n; i++) for (const arm of arms) { if (k++ % thin) continue; const a0 = i * gap + Math.PI / 2, base = g.p.length / 3, keys = total > 12 ? [arm[0], arm[arm.length - 1]] : arm.length > 3 ? [arm[0], arm[Math.floor(arm.length / 2)], arm[arm.length - 1]] : arm; keys.forEach(([t, da, wd, up], j) => { const q = mix(0.03, r - 0.004, t), a = a0 + da * gap, c = Math.cos(a), s = Math.sin(a), z = zf(q) + (up ?? 0); for (const e of [-1, 1]) { g.p.push(c * q - s * e * wd * thin ** 0.5 / 2, s * q + c * e * wd * thin ** 0.5 / 2, z); g.n.push(-s * e * 0.25, c * e * 0.25, 0.97); } if (j) { const m = base + (j - 1) * 2; g.i.push(m, m + 2, m + 1, m + 1, m + 2, m + 3); } }); }
  b.add(g, face); b.add(latheZ([[0.05, zf(0.05) + 0.002], [0, zf(0.05) + 0.004]], 8), side);
}

/** Spoke designs of our own, one family for each kind of car. */
const m2 = (a: Arm): Arm[] => [a, a.map(([q, t, w, u]) => [q, -t, w, u]) as Arm];
const DESIGNS: Record<string, [spokes: number, arms: Arm[], dish: number]> = {
  five: [5, [[[0, 0, 0.07], [0.35, 0, 0.05], [0.75, 0, 0.052], [1, 0, 0.085]]], 0.03],
  y5: [5, [[[0, 0, 0.056], [0.5, 0, 0.044], [1, -0.17, 0.034]], [[0.42, 0, 0.044], [0.5, 0.004, 0.044], [1, 0.17, 0.034]]], 0.03],
  v5: [5, m2([[0, 0.09, 0.036], [0.5, 0.12, 0.034], [1, 0.23, 0.048]]), 0.03],
  twin5: [5, m2([[0, 0.1, 0.03], [0.5, 0.105, 0.026], [1, 0.12, 0.03]]), 0.045],
  ten: [10, [[[0, 0, 0.034], [0.4, 0, 0.022], [1, 0, 0.026]]], 0.035],
  multi: [10, m2([[0, 0.12, 0.022], [0.5, 0.18, 0.016], [1, 0.27, 0.019]]), 0.032],
  six: [6, [[[0, 0, 0.07], [0.4, 0, 0.056], [1, 0, 0.078]]], 0.026],
  six2: [6, m2([[0, 0.12, 0.034], [0.5, 0.14, 0.032], [1, 0.2, 0.042]]), 0.028],
  y7: [7, [[[0, 0, 0.044], [0.55, 0, 0.034], [1, -0.18, 0.026]], [[0.46, 0, 0.034], [0.55, 0.004, 0.034], [1, 0.18, 0.026]]], 0.03],
  turbine: [9, [[[0, 0, 0.034], [0.45, 0.1, 0.03], [1, 0.42, 0.045, -0.004]]], 0.022],
  blade: [5, [[[0, -0.03, 0.075], [0.4, 0, 0.07], [1, 0.16, 0.12]], [[0.3, 0.3, 0.014, -0.012], [1, 0.52, 0.02, -0.004]]], 0.02],
  mesh: [10, [[[0, 0, 0.026], [0.5, 0, 0.018], [1, -0.25, 0.018]], [[0.44, 0, 0.018], [1, 0.25, 0.018]], [[0.62, 0.5, 0.012, -0.006], [1, 0.5, 0.012, -0.006]]], 0.034],
  sport10: [5, m2([[0, 0.06, 0.036], [0.45, 0.17, 0.024], [1, 0.27, 0.028]]), 0.05],
};
export const wheel = (design: keyof typeof DESIGNS & string, rim: number, o: Partial<WheelStyle> = {}): WheelStyle => { const [spokes, arms, dish] = DESIGNS[design]; return { spokes, pair: 1, width: 0.05, tip: 0.05, dish, rim, arms, ...o }; };
