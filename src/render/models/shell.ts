/** Turns a parametric body and a style sheet into painted panels, glass, lamps, trim and wheels. */
import { exporting, Buf, Curve, curve, Prim, Sty, V2, V3, T, along, box, clamp, crease, cyl, extrude, latheZ, loft, mix, outline, rbox, sdPoly, sphere, sstep, surf, tube, xf } from './geo';
import { archD, BodySpec, Fn, Parts, Skin, ST, Surface, VROW, Vert, join, newParts, prim, refine, rim, rollEdges, smax, split, weld } from './carbody';

export type Poly = (V2 | V3)[];
/** Region inside a lamp as a list of half spaces (all negative = inside). a = distance round the body, y = height, f = distance to the lamp outline. */
export type LampFn = (a: number, y: number, f: number) => number[];
export interface LampStyle { poly: Poly; drl: LampFn; proj?: V3[]; ind?: LampFn; brake?: LampFn; rev?: LampFn; depth?: number; ribs?: number; /** many small lights: cut them on a finer grid */ dense?: boolean }
export const slot = (a0: number, a1: number, y: number, h: number, slope = 0): LampFn => (a, q) => { const d = q - y - slope * (a - a0); return [d - h, -d - h, a0 - a, a - a1]; };
export interface WheelStyle { spokes: number; pair: number; width: number; tip: number; dish: number; twist?: number; rim: number; dark?: boolean; closed?: boolean }
export interface Style {
  dlo: Poly; pillars: [number, number, number][]; dloTrim?: boolean;
  wsTop: number; wsSide: number; rearTop?: number; rearBot?: number; rearSide?: number; rearWin?: Poly;
  hoodFront: Curve; hoodSide: Curve; hoodCrease?: Curve; doors: Poly[]; tgZ?: number; tgBottom: number; fuel?: V2;
  head: LampStyle; tail: LampStyle; /** Thin full width light bar: half length, bottom, top. */ bar?: V3;
  grilles: { poly: Poly; rows: number; wave?: number; style?: Sty; frame?: Sty; solid?: boolean; vert?: number }[];
  blacks: { poly: Poly; rear?: boolean; sty?: Sty; proud?: number }[];
  handles: V3[]; handleFlush?: boolean; sillBlack: number; cladding?: number;
  plateF: number; plateR: number; mirror: V3; roofRails?: boolean; spoiler?: number; exhaust?: V2; wheel: WheelStyle; fin?: number; panoramic?: boolean; caliper?: number; fast?: boolean; seamF?: V2; dloV?: number; frontBar?: V3; /** Fixed colour areas cut out of the paint (liveries, taxi roof). */ bands?: { f: Fn; sty: Sty }[]; paintSty?: Sty; /** Open load bed: front x, rear x, half width, floor height. */ bed?: [number, number, number, number];
  /** Raised strips along a line on the skin: chrome, mouldings, grille frames. `one` keeps it from being mirrored. */ bars?: Bar[]; /** Parts of their own: side steps, spare wheel, winglets. */ extra?: (b: Kit) => void; noStep?: boolean;
}
export interface Bar { on: 'side' | 'front' | 'rear'; pts: V2[]; w: number | V2; h: number; sty?: Sty; paint?: boolean; /** only on the full model */ fine?: boolean; round?: number }
export interface Kit { paint: Buf; trim: Buf; glass: Buf; /** Parts for the whole car. The other buffers get a mirror image. */ once: Buf; S: Surface; d: BodySpec; hi: boolean; /** full export detail */ ex: boolean; /** middle level of the traffic: as few parts as possible */ mid: boolean }
/** Lofts a bevelled strip along a line drawn in side, front or rear view. */
export function strip(S: Surface, B: Bar, hi: boolean): Prim {
  const pts = B.round && hi ? outline2(B.pts, B.round) : B.pts, path: V2[] = [], step = hi ? 0.05 : 0.3; for (let i = 0; i + 1 < pts.length; i++) { const [p, q] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)); for (let j = 0; j < n; j++) path.push([mix(p[0], q[0], j / n), mix(p[1], q[1], j / n)]); } path.push(pts[pts.length - 1]);
  const [w0, w1] = Array.isArray(B.w) ? B.w : [B.w, B.w], rows = path.map((p, i) => { const a = path[Math.max(0, i - 1)], c = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l, ny = (c[0] - a[0]) / l, w = mix(w0, w1, i / (path.length - 1)) / 2, e = Math.min(0.006, w * 0.35, B.h);
    return (hi ? [[-w, -0.012], [-w, B.h - e], [-w + e, B.h], [w - e, B.h], [w, B.h - e], [w, -0.012]] : [[-w, B.h], [w, B.h]]).map(([t, o]) => { const q = S.on(B.on, p[0] + nx * t, p[1] + ny * t); return [q.x + q.nx * o, q.y + q.ny * o, q.z + q.nz * o] as V3; }); });
  return facing(hi ? crease(surf(rows), 30) : surf(rows), S, B);
}
const outline2 = (p: V2[], r: number): V2[] => { const o: V2[] = [p[0]]; for (let i = 1; i + 1 < p.length; i++) { const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, la / 2, lc / 2), A: V2 = [mix(b[0], a[0], k / la), mix(b[1], a[1], k / la)], C: V2 = [mix(b[0], c[0], k / lc), mix(b[1], c[1], k / lc)]; for (let t = 0; t <= 4; t++) { const u = t / 4, v = 1 - u; o.push([v * v * A[0] + 2 * u * v * b[0] + u * u * C[0], v * v * A[1] + 2 * u * v * b[1] + u * u * C[1]]); } } o.push(p[p.length - 1]); return o; };
/** Turn a strip so that its top looks away from the car. */
function facing(g: Prim, S: Surface, B: Bar): Prim {
  let s = 0; const q = S.on(B.on, B.pts[0][0], B.pts[0][1]), n = [q.nx, q.ny, q.nz]; for (let t = 0; t < g.i.length; t += 3) { const [a, b, c] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3], p = g.p, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; s += (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2]; }
  if (s < 0) { for (let t = 0; t < g.i.length; t += 3) { const k = g.i[t + 1]; g.i[t + 1] = g.i[t + 2]; g.i[t + 2] = k; } g.n = g.n.map(v => -v); } return g;
}
export interface Lod { hi: boolean; /** Low detail parts, but openings are still cut on a grid refined to this edge length. */ fine?: number; stations: number[]; rows: number[]; cut: number; seg: number }

/** Station list, dense at the corners and creases. */
export function stations(d: BodySpec, side: number, corner: number, extra: number[] = []): number[] {
  const sF = d.L / 2, o = new Set<number>(); const push = (x: number) => o.add(Math.round(x * 1e5) / 1e5);
  for (let i = 0; i <= corner; i++) { const t = i / corner; push(mix(sF, d.cF, t)); push(mix(-sF, d.cR, t)); }
  const n = Math.round((d.cF - d.cR) / side); for (let i = 1; i < n; i++) push(mix(d.cR, d.cF, i / n)); let l = [...o].sort((a, b) => a - b);
  for (const e of extra) { l = l.filter(q => Math.abs(q - e) > side * 0.3 || Math.abs(q) > sF - 1e-3); l.push(e); }
  return l.sort((a, b) => a - b);
}
export function lodFor(d: BodySpec, hi: boolean): Lod {
  const { V_SILL: a, V_CRS: b, V_CHR: c, V_B: B, V_R: R } = VROW;
  if (hi && exporting.on) {
    const rows: number[] = [], key = [0, a - 0.012, a + 0.012, b - 0.012, b + 0.012, c - 0.008, c + 0.008, 0.97, 1.0, 1.03, 1.13, 1.16, 1.56, 1.6, 1.64, 2], n = [3, 1, 3, 1, 5, 1, 5, 1, 1, 2, 1, 7, 2, 2, 6]; key.slice(1).forEach((q, i) => { for (let j = 0; j < n[i]; j++) rows.push(mix(key[i], q, j / n[i])); }); rows.push(2);
    return { hi, stations: stations(d, d.L > 5.6 ? 0.1 : 0.07, d.L > 5.6 ? 13 : 16, [d.sCowl, d.sCowl + 0.012, d.sCowl - 0.012, d.sDeck, d.sDeck - 0.016, d.sDeck + 0.016]), rows, cut: d.L > 5.6 ? 0.08 : 0.055, seg: 40 };
  }
  if (hi) {
    const rows = [0, 0.08, a - 0.012, a + 0.012, 0.25, b - 0.012, b + 0.012, 0.44, 0.54, 0.62, c - 0.008, c + 0.008, 0.76, 0.85, 0.93, 0.975, 1.0, 1.04, 1.09, 1.13, 1.16, 1.25, 1.38, 1.51, 1.56, 1.59, 1.62, 1.66, 1.74, 1.84, 2];
    return { hi, stations: stations(d, 0.095, 12, [d.sCowl, d.sCowl + 0.014, d.sCowl - 0.014, d.sDeck, d.sDeck - 0.022, d.sDeck + 0.022]), rows, cut: 0.085, seg: 36 };
  }
  return { hi, stations: stations(d, 0.26, 5, [d.sCowl, d.sDeck]), rows: [0, a, 0.5 * (a + c), c, 0.88, 1, 1.13, 1.37, 1.57, 1.66, 2], cut: 9, seg: 10 };
  void B;
}

const inv = (f: Fn): Fn => q => -f(q);
const WHITE: Sty = { c: 0xf4f8ff, r: 0.3, p: 3 }, REDL: Sty = { c: 0xff1a12, r: 0.3, p: 4 }, AMB: Sty = { c: 0xff8a10, r: 0.3 }, REV: Sty = { c: 0xf4f6ff, r: 0.3 };

export interface Shell { parts: Parts; S: Surface; openings: Fn[] }

/** Outlines drawn from the centreline (a = 0) are extended past it so the mirrored halves meet cleanly. */
const centred = (p: Poly): Poly => p.map(q => q[0] === 0 ? [-0.4, q[1], 0] : q);

/** Sort whole triangles by the sign of a mask at their centre; nothing is cut. */
function partition(k: Skin, f: Fn): [Skin, Skin] {
  const a: number[] = [], b: number[] = []; for (let i = 0; i < k.t.length; i += 3) { const [p, q, r] = [k.v[k.t[i]], k.v[k.t[i + 1]], k.v[k.t[i + 2]]], m = (e: keyof Vert) => (p[e] + q[e] + r[e]) / 3; (f({ x: m('x'), y: m('y'), z: m('z'), nx: 0, ny: 1, nz: 0, s: m('s'), v: m('v'), af: m('af'), ar: m('ar') }) < 0 ? a : b).push(k.t[i], k.t[i + 1], k.t[i + 2]); }
  return [{ v: k.v, t: a }, { v: k.v, t: b }];
}

export function buildShell(d: BodySpec, st: Style, lod: Lod): Shell {
  const S = new Surface(d), P = newParts(), hi = lod.hi;
  // a livery colour (no part 1) must not take the colour of the vehicle, so it goes to the trim
  const on = (q: Sty) => q.p === 1 ? P.paint : P.trim, skin = st.paintSty ?? ST.paint;
  let k = S.grid(lod.stations, lod.rows);
  const ref = (f: Fn, len = lod.cut, passes = 2) => { if (hi || lod.fine) k = refine(S, k, f, lod.fine ? Math.max(len === lod.cut ? 0 : len, lod.fine) : len, passes); };
  const cutOut = (f: Fn, len?: number): Skin => { ref(f, len); const [i, o] = split(k, f); k = o; return i; };
  const groove = (f: Fn, w0 = 0.005, mask?: Fn) => {
    if (!hi) return; const w = exporting.on ? w0 + 0.0022 : w0; let rest: Skin | null = null; if (mask) { const [a, b] = partition(k, mask); k = a; rest = b; }
    const [i, o] = split(k, q => f(q) - w / 2), [core, band] = split(i, q => f(q) + w / 2); P.trim.add(prim(band, exporting.on ? -0.011 : -0.003), ST.gap); k = join(core, o); if (rest) k = weld(join(k, rest));
  };
  if (hi) { const n = 1;
    for (const b of d.bumps ?? []) { const A = (q: Vert) => b.on === 'side' ? q.x : b.on === 'front' ? q.af : q.ar;
      if (b.poly) { const sd = sdPoly(outline(b.on === 'side' ? b.poly : centred(b.poly))); for (const e of b.soft > 0.08 ? [0, 0.5, 1] : [0.5]) k = refine(S, k, q => q.v > 1 ? 1 : sd(A(q), q.y) + b.soft * e, Math.max(0.025, b.soft * 0.5), n); }
      else { const l = curve(b.line!), [x0, x1] = b.x ?? [-9, 9], u = b.soft * (b.up ?? 0.25); for (const [e, w] of [[0, Math.min(u, b.soft)], [u * 1.2, u], [-b.soft * 1.2, b.soft]]) k = refine(S, k, q => q.v > 1 || A(q) < x0 || A(q) > x1 ? 1 : q.y - l(A(q)) - e, Math.max(0.028, w * 0.7), u < 0.03 ? 2 : n);
        const f: Fn = q => q.v > 1 || A(q) < x0 || A(q) > x1 ? 1 : q.y - l(A(q)), [i, o] = split(k, f), snap = (k: Skin): Skin => ({ t: k.t, v: k.v.map(q => Math.abs(f(q)) < 1e-4 ? S.point(q.s, q.v) : q) }); k = weld(join(snap(i), snap(o))); } }
    if (d.flareW) for (const xa of [d.xF, d.xR]) for (const e of [0.15, 0.6, 1]) k = refine(S, k, q => q.y < d.wheelR * 0.5 || q.v > 1 ? 1 : archD(d, q.x, q.y, xa) - d.flareW! - (d.flareS ?? 0.11) * e, 0.05, n);
  }
  // --- wheel arches
  const arch: Skin[] = [];
  for (const xa of [d.xF, d.xR]) {
    const f: Fn = q => Math.max(archD(d, q.x, q.y, xa), (0.35 - q.z) * 3); if (hi) k = refine(S, k, f, exporting.on ? 0.045 : 0.075, 2);
    const lipW = hi ? 0.02 : 0; if (st.cladding && true) { const g: Fn = q => Math.max(archD(d, q.x, q.y, xa) - st.cladding!, (0.35 - q.z) * 3); const [c0, o] = split(k, g); const [, band] = split(c0, f); k = o; arch.push(band); P.trim.add(prim(band, hi ? 0.006 : 0), ST.black); if (hi) P.trim.add(rim(band, 0.006, -0.004, true), ST.black); continue; }
    const [, o] = split(k, f); k = o; if (lipW) { const [lip, rest] = split(k, q => f(q) - lipW); arch.push(lip); void rest; } else arch.push(k);
  }
  const nearArch = (q: Vert) => Math.min(Math.abs(archD(d, q.x, q.y, d.xF)), Math.abs(archD(d, q.x, q.y, d.xR))) < 0.004;
  for (const a of arch) (st.cladding || !hi ? P.trim : on(skin)).add(rim(a, 0, 1, true, () => [0, 0, hi ? -0.022 : -0.06], (a1, b1) => nearArch(a1) && nearArch(b1) && (st.cladding ? true : a1.y > d.sill(a1.s))), st.cladding || !hi ? ST.black : skin);
  for (const xa of [d.xF, d.xR]) {
    const zo = S.wall(xa, d.wheelR + d.archR)[2] - 0.02, zi = d.zWheel - d.tyreW * 0.5 - 0.1, r = d.archR * ((d.archP ?? 2) > 2 ? 1.1 : 1) + 0.012;
    P.trim.add(latheZ([[r, zo], [r, zi], [0.05, zi]], hi ? 24 : 8, 40, -0.3, Math.PI + 0.3), ST.liner, T(xa, d.wheelR, 0));
  }
  // --- glasshouse
  const G = { side: { c: 0x07090a, r: 0.04, a: hi ? 0.66 : 1, p: 2 } as Sty, front: { c: 0x0c1412, r: 0.04, a: hi ? 0.16 : 1, p: 2 } as Sty, rear: { c: 0x06080a, r: 0.04, a: hi ? 0.7 : 1, p: 2 } as Sty };
  const dl = sdPoly(outline(st.dlo, 0.03)), dF: Fn = q => Math.max(dl(q.x, q.y), (q.v - 1.72) * 0.5, ((st.dloV ?? 0.96) - q.v) * 0.5);
  let side = cutOut(dF);
  if (hi) { // bright or gloss surround, sunk seal, then the panes
    const [pane, sur] = split(side, q => dF(q) + 0.014); P.trim.add(prim(sur, 0.0015), st.dloTrim ? ST.chrome : ST.gloss); side = pane;
  }
  for (const [xt, xb, w] of st.pillars) {
    const yb = 0.95, yt = d.H - 0.12, f: Fn = q => Math.abs(q.x - mix(xb, xt, (q.y - yb) / (yt - yb))) - w / 2, g = (e: number): Fn => q => (q.x - mix(xb, xt, (q.y - yb) / (yt - yb))) * e - w / 2; void f;
    const [a, right] = split(side, g(1)), [p2, left] = split(a, g(-1)); side = join(left, right); P.trim.add(prim(p2, hi ? 0.001 : 0), hi ? ST.gloss : { ...ST.gloss, p: 0 });
    if (hi) P.trim.add(prim(p2, -0.05, true), { c: 0x2b2a28, r: 0.9 });
  }
  if (hi) { P.trim.add(rim(side, 0, -0.03), ST.seal); }
  P.glass.add(prim(side, hi ? -0.004 : 0), G.side);
  const Rz = (s: number) => S.knots(s)[2][2];
  const rzT = new Map<number, number>(); const rz = (s: number) => { const kq = Math.round(s * 200); let v = rzT.get(kq); if (v === undefined) { v = Rz(kq / 200); rzT.set(kq, v); } return v; };
  const wsF: Fn = q => q.v < 1.3 ? 1 : smax(smax(q.s - (d.sCowl - 0.03), st.wsTop - q.s, 0.05), q.z - (rz(q.s) - st.wsSide), 0.05);
  const ws = cutOut(wsF);
  { const [clear, frit] = hi ? split(ws, q => wsF(q) + (q.s < st.wsTop + 0.2 ? 0.05 : 0.03)) : [ws, { v: [], t: [] }]; P.glass.add(prim(clear, 0), G.front); P.trim.add(prim(frit, -0.001), ST.gloss); if (hi) P.trim.add(rim(ws, 0.001, -0.02), ST.seal); }
  const openings: Fn[] = [dF, wsF];
  // cowl
  { const sc = d.sCowl, zl = Rz(sc - 0.06) - 0.03, f: Fn = q => smax(Math.max(sc - 0.036 - q.s, (1.12 - q.v) * 0.5), smax(q.s - sc - 0.05, q.z - zl, 0.06), 0.02); const [c, o] = split(refine(S, k, f, exporting.on ? 0.05 : 0.09, 2), f); k = o; for (const q of c.v) { q.nx = 0.15; q.ny = 0.989; q.nz = 0; } P.trim.add(prim(c, hi ? -0.008 : 0), ST.black); if (hi) P.trim.add(rim(c, 0, -0.01), ST.gap); }
  let rearGlass: Skin | null = null, rearF: Fn = () => 1;
  if (st.rearWin) { const rp = sdPoly(outline(centred(st.rearWin), 0.05)); const rw: Fn = q => q.s > d.cR + 0.3 ? 1 : rp(q.ar, q.y); rearF = rw; rearGlass = cutOut(rw); openings.push(rw); }
  else if (st.rearTop !== undefined) { const rf: Fn = q => q.v < 1.3 ? 1 : smax(smax((st.rearBot ?? d.sDeck - 0.02) - q.s, q.s - st.rearTop!, 0.05), q.z - (rz(q.s) - (st.rearSide ?? 0.05)), 0.06); rearF = rf; rearGlass = cutOut(rf); openings.push(rf); }
  // the pane meets the deck in a sharp valley: shade it as one sheet instead of with the normals of the valley floor
  if (rearGlass && !st.rearWin) { const s1 = d.sDeck + 0.16; rearGlass = { t: rearGlass.t, v: rearGlass.v.map(q => { if (q.s >= s1 || q.v < 1.2) return q; const n = S.point(s1, q.v); return { ...q, nx: n.nx, ny: n.ny, nz: n.nz }; }) }; }
  if (rearGlass) { let clear: Skin = rearGlass; if (hi) { const [c, fr] = split(rearGlass, q => rearF(q) + (st.rearWin ? 0.03 : q.s < d.sDeck + 0.2 ? 0.05 : 0.03)); clear = c; P.trim.add(prim(fr, 0), ST.gloss); P.trim.add(rim(rearGlass, 0.001, -0.02), ST.seal); } P.glass.add(prim(clear, 0), G.rear); }
  if (st.panoramic && hi) { const pf: Fn = q => q.v < 1.62 ? 1 : smax(smax(q.s - (st.wsTop - 0.12), (st.wsTop - 1.15) - q.s, 0.05), q.z - 0.42, 0.05); const pr = cutOut(pf); P.trim.add(prim(pr, 0.0005), ST.gloss); }

  // --- lamps
  const addLamp = (L: LampStyle, rear: boolean) => {
    const sd = sdPoly(outline(centred(L.poly), 0.012)), A = (q: Vert) => rear ? q.ar : q.af, f: Fn = q => q.v > 1.12 ? 1 : sd(A(q), q.y); const c = cutOut(f, exporting.on ? 0.035 : 0.055); if (!c.t.length) return;
    const dep = L.depth ?? 0.05, em = rear ? P.tail : P.head, es = rear ? REDL : WHITE;
    if (!hi) {
      let rest = c; if (L.ind) { const as = L.poly.map(q => q[0]), ys = L.poly.map(q => q[1]), am = Math.max(...as), mid = rear ? am * 0.78 : am * 0.76, y0 = Math.min(...ys), yi = mix(y0, Math.max(...ys), 0.7); /* an upright strip at the corner has its indicator on top */ const [o, i] = split(rest, mid < Math.min(...as) ? q => q.y - yi : q => A(q) - mid); rest = o; P.ind.add(prim(i), { ...AMB, c: rear ? 0xd8400c : 0xe8e2d2, p: 6 }); }
      if (lod.fine) { // bright outline around a dark housing with projector lenses
        const [core, ringS] = split(rest, q => f(q) + 0.017); em.add(prim(ringS), rear ? { ...REDL, c: 0xd01410 } : { ...WHITE, c: 0xe4eaf0 }); em.add(prim(core), rear ? { ...REDL, c: 0x5e0807 } : { ...WHITE, c: 0x23272b, r: 0.12 });
        for (const [a, y, r] of L.proj ?? []) { const q = S.vat(a, y, rear), m = along([q.x, q.y, q.z], [q.x + q.nx, q.y + q.ny, q.z + q.nz]); em.add(sphere(r, 6, 2, 0, 1.3), { ...WHITE, c: 0xf4f8ff, r: 0.08 }, m.multiply(T(0, -r * 0.15, 0, 0, 0, 0, 1, 0.4, 1))); } return;
      }
      em.add(prim(rest), rear ? { ...REDL, c: 0xa00c0a } : { ...WHITE, c: 0xd2d9e0 }); return;
    }
    P.trim.add(rim(c, 0, -dep), rear ? { c: 0x1c0204, r: 0.3 } : ST.gloss);
    P.trim.add(prim(c, -dep), rear ? { c: 0x240406, r: 0.35 } : { c: 0x15171a, r: 0.3, m: 0.7 });
    P.lens.add(prim(c, 0.0005), rear ? { c: 0x8c0608, r: 0.04, a: 0.55 } : { c: 0xffffff, r: 0.03, a: 0.04 });
    const el = (g: LampFn, b: Buf, sty: Sty, off: number) => { const n = g(0, 0, 0).length; let i = c; if (L.dense && g === L.drl) i = refine(S, c, () => 0, exporting.on ? 0.014 : 0.024, 4); for (let e = 0; e < n; e++) i = split(i, q => g(A(q), q.y, f(q))[e])[0]; if (!i.t.length) return; b.add(prim(i, off), sty); };
    el(L.drl, em, es, -0.012); if (L.ind) el(L.ind, P.ind, AMB, -0.02); if (L.brake) el(L.brake, P.brake, REDL, -0.018); if (L.rev) el(L.rev, P.rev, REV, -0.022);
    for (const [a, y, r] of L.proj ?? []) {
      const q = S.vat(a, y, rear), o: V3 = [q.x - q.nx * 0.03, q.y - q.ny * 0.03, q.z - q.nz * 0.03], fw: V3 = [o[0] + 1, o[1], o[2] + q.nz * 0.25], m = along(o, fw);
      P.trim.add(latheRing(r * 1.18, r * 0.96, 0.02), ST.chrome, m); P.trim.add(sphere(r * 0.95, exporting.on ? 24 : 12, exporting.on ? 7 : 4, 0, Math.PI / 2), { c: 0x30383f, r: 0.05, m: 0.2 }, m.clone().multiply(T(0, -0.01, 0, 0, 0, 0, 1, 0.55, 1)));
      em.add(sphere(r * 0.5, 10, 3, 0, Math.PI / 2), es, m.clone().multiply(T(0, 0.012, 0, 0, 0, 0, 1, 0.5, 1)));
    }
    if (L.ribs) { const as = L.poly.map(q => q[0]), a0 = Math.min(...as), a1 = Math.max(...as); for (let i = 1; i < L.ribs; i++) { const a = mix(a0, a1, i / L.ribs), w = 0.0022, [r1] = split(c, q => A(q) - a - w), [, r2] = split(r1, q => A(q) - a + w); P.trim.add(prim(r2, -0.03), ST.satin); } }
  };
  addLamp(st.head, false); addLamp(st.tail, true);
  const lightBar = (B: V3, rear: boolean) => {
    const [a1, y0, y1] = B, A = (q: Vert) => rear ? q.ar : q.af, slab = (src: Skin, e: number): [Skin, Skin] => { let i = src, o: Skin = { v: [], t: [] }; for (const g of [(q: Vert) => q.v - 1.1, (q: Vert) => rear ? q.s - d.cR - 0.2 : d.cF - 0.2 - q.s, (q: Vert) => y0 + e - q.y, (q: Vert) => q.y - y1 + e, (q: Vert) => A(q) - a1 + e] as Fn[]) { const [p, r] = split(i, g); i = p; o = join(o, r); } return [i, o]; };
    const [c, o] = slab(k, 0), em = rear ? P.tail : P.head, es = rear ? REDL : WHITE; k = weld(o);
    if (hi) { P.trim.add(rim(c, 0, -0.02), ST.gloss); P.trim.add(prim(c, -0.02), ST.gloss); em.add(prim(slab(c, 0.005)[0], -0.01), es); P.lens.add(prim(c, 0), rear ? { c: 0x500406, r: 0.04, a: 0.45 } : { c: 0xffffff, r: 0.03, a: 0.04 }); } else em.add(prim(c), rear ? { ...REDL, c: 0x8c0a08 } : { ...WHITE, c: 0xb9c0c6 });
  };
  if (st.bar) lightBar(st.bar, true); if (st.frontBar) lightBar(st.frontBar, false);
  // --- load bed
  if (st.bed) {
    const [x0, x1, bw, fy] = st.bed, f: Fn = q => q.v < 1.01 ? 1 : smax(smax(q.x - x0, x1 - q.x, 0.04), q.z - bw, 0.04), c = cutOut(f, 0.12), wall: Sty = { c: 0x141516, r: 0.8 };
    let top = 0; for (const q of c.v) top = Math.max(top, q.y); P.trim.add(rim(c, 0.004, -(top - fy), false, () => [0, 1, 0]), wall);
    P.trim.add({ p: [x0, fy, 0, x0, fy, bw, x1, fy, bw, x1, fy, 0], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], i: [0, 2, 1, 0, 3, 2] }, wall);
    if (hi) for (let i = 0; i < 8; i++) P.trim.add(box(x0 - x1 - 0.1, 0.02, 0.035), wall, T((x0 + x1) / 2, fy + 0.01, 0.05 + i * 0.085));
  }

  // --- grilles and intakes
  for (const g of st.grilles) {
    const pl = outline(centred(g.poly), 0.025), sd = sdPoly(pl), f: Fn = q => q.v > 1.1 || q.s < 0 ? 1 : sd(q.af, q.y), thin = Math.max(...pl.map(q => q[1])) - Math.min(...pl.map(q => q[1])) < 0.06; if (lod.fine && thin) k = refine(S, k, f, 0.03, 3); const c = cutOut(f, exporting.on ? 0.035 : 0.055); if (!c.t.length) continue;
    if (!hi) { P.trim.add(prim(c), { ...ST.black, c: 0x050506 }); continue; }
    const D = g.solid ? 0.012 : 0.055; P.trim.add(rim(c, 0.0, -D), ST.gloss); P.trim.add(prim(c, -D), g.solid ? ST.gloss : ST.gap);
    if (g.frame) { const [core, band] = split(c, q => f(q) + 0.011); void core; P.trim.add(prim(band, 0.004), g.frame); P.trim.add(rim(band, 0.004, -0.02, true), g.frame); }
    const ys = pl.map(q => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), amax = Math.max(...pl.map(q => q[0])), amin = Math.max(0, Math.min(...pl.map(q => q[0])));
    for (let r = 0; r < g.rows; r++) {
      const yb = mix(y0, y1, (r + 0.5) / g.rows); let run: V3[] = []; const N = exporting.on ? 26 : 13; const flush = () => { if (run.length > 1) P.trim.add(tube(run, 0.0065, exporting.on ? 6 : 4, false, true, 0.7), g.style ?? ST.gloss); run = []; };
      for (let i = 0; i <= N; i++) { const a = i / N * amax, aa = Math.abs(a), y = yb + (g.wave ?? 0) * Math.cos(a * 26 + r * Math.PI); if (aa < amin || sd(aa, y) > -0.002) { flush(); continue; } const q = S.at(Math.max(aa, 0.001), y, -0.02); run.push([q[0], q[1], a < 0 ? -q[2] : q[2]]); }
      flush();
    }
    for (let i = 0; i < (g.vert ?? 0); i++) { const a = mix(amin, amax, (i + 0.5) / g.vert!); const pts: V3[] = []; for (let j = 0; j <= 6; j++) { const y = mix(y0, y1, j / 6); if (sd(a, y) < 0) pts.push(S.at(a, y, -0.022)); } if (pts.length > 1) P.trim.addSym(tube(pts, 0.005, 4), g.style ?? ST.gloss); }
  }
  for (const b of st.blacks) { const sd = sdPoly(outline(centred(b.poly), 0.02)), f: Fn = q => q.v > 1.1 ? 1 : sd(b.rear ? q.ar : q.af, q.y), thin = b.sty && exporting.on; if (thin) ref(f, 0.012, 4); const c = cutOut(f, thin ? 0.012 : 0.035); const o = hi ? b.proud ?? -0.006 : 0; P.trim.add(prim(c, o), b.sty ?? ST.black); if (hi) P.trim.add(o < 0 ? rim(c, 0, o) : rim(c, o, -0.004, true), b.sty ?? ST.black); }
  // --- sills
  { const f: Fn = q => q.v > 0.5 ? 1 : q.y - (d.low(q.s) + st.sillBlack); const [c, o] = split(k, f); k = o; P.trim.add(prim(c), ST.black); }

  // --- shut lines
  const xt = d.deck ? d.sDeck + 0.0 : -9, tz = st.tgZ ?? 0.6;
  const doorF = st.doors.map(p => { const sd = sdPoly(outline(p, 0.05)); return (q: Vert) => q.v > 1.72 ? 1 : sd(q.x, q.y); });
  for (const f of doorF) { if (hi) k = refine(S, k, f, exporting.on ? 0.045 : 0.07, 1); groove(f, 0.005); }
  if (st.bed) { groove(q => q.x - (d.sDeck - 0.03), 0.012, q => q.y < d.low(q.s) + 0.1 ? 1 : Math.abs(q.x - d.sDeck) - 0.12); groove(q => q.ar - 0.735, 0.008, q => q.s > d.cR || q.v > 1 ? 1 : st.tgBottom - q.y); }
  groove(q => smax(q.x - st.hoodFront(q.z), q.z - st.hoodSide(q.x), 0.06), 0.006, q => q.v > 0.78 ? d.sCowl + 0.03 - q.s : 1);
  if (st.bed) { /* the tailgate is cut above */ } else if (d.deck) groove(q => q.s > d.sDeck + 0.3 ? 1 : smax(q.z - tz, q.v > 1 ? q.x - xt : st.tgBottom - q.y, 0.04), 0.006, q => q.s - (d.sDeck - 0.012));
  else groove(q => smax(q.ar - tz, st.tgBottom - q.y, 0.06), 0.006, q => Math.max(q.s - d.cR - 0.35, q.v - 0.985));
  // bumper to wing seams
  const headTip = st.head.poly.reduce((a, b) => a[0] > b[0] ? a : b), tailTip = st.tail.poly.reduce((a, b) => a[0] > b[0] ? a : b);
  { const [a0, y0] = st.seamF ?? [headTip[0] - 0.16, headTip[1] - 0.09], x0 = S.wall(S.sAt(a0), y0)[0], x1 = d.xF + d.archR * 0.8, y1 = d.wheelR + d.archR * 0.6; groove(q => q.y - mix(y0, y1, (x0 - q.x) / (x0 - x1)), 0.005, q => q.v > 1 ? 1 : Math.max(q.x - x0, x1 - 0.05 - q.x)); }
  { const s0 = S.sAt(tailTip[0] - 0.03, true), y0 = Math.min(tailTip[1] - 0.04, st.tgBottom), x0 = S.wall(s0, y0)[0], x1 = d.xR - d.archR * 0.72, y1 = d.wheelR + d.archR * 0.7; groove(q => q.y - mix(y0, y1, (q.x - x0) / (x1 - x0)), 0.005, q => q.v > 1 ? 1 : Math.max(x0 - q.x, q.x - x1 - 0.05)); }
  for (const b of st.bands ?? []) { const [c, o] = split(k, b.f); k = o; on(b.sty).add(prim(c), b.sty); }
  on(skin).add(prim(k), skin);
  if (hi && exporting.on) { const [ro, fl] = rollEdges(k, 0.0013, 0.012, (p, q) => (!d.plainEnds || Math.abs(p.x) < d.L / 2 - d.plainEnds || p.y > 1.05) && p.y > d.sill(p.s) * 0.9 && q.y > d.sill(q.s) * 0.9 && !(nearArch(p) && nearArch(q))); on(skin).add(ro, { ...skin, e: 0.3 }).add(fl, { ...skin, e: 1 }); }

  for (const B of st.bars ?? []) if (hi || !B.fine) (B.paint ? on(skin) : P.trim).add(strip(S, B, hi), B.paint ? skin : B.sty ?? ST.chrome);
  st.extra?.({ paint: P.paint, trim: P.trim, glass: P.glass, once: P.once, S, d, hi, ex: exporting.on, mid: !hi && (lod.fine ?? 0) > 0.1 });
  // --- underbody
  { const x0 = -d.L / 2 + 0.3, x1 = d.L / 2 - 0.25, y = d.low(0) + 0.03, seg = (a: number, b: number, w: number) => { P.trim.add(box(b - a, 0.05, w * 2), ST.under, T((a + b) / 2, y, 0)); };
    const r = d.archR + 0.03; seg(x0, x1, d.zWheel - d.tyreW * 0.5 - 0.12); seg(d.xR + r, d.xF - r, d.plan(0) - 0.09); seg(x0 + 0.08, d.xR - r, 0.7); seg(d.xF + r, x1 - 0.1, 0.68);
    // blank off the engine bay and boot so nothing shows through the arches
  }
  return { parts: P, S, openings };
}

function latheRing(r0: number, r1: number, h: number): Prim { // ring about +y
  return xf(latheZ([[r0, -h], [r0, 0], [r0 * 0.97, 0.004], [r1, 0], [r1 * 0.96, -h]], exporting.on ? 24 : 12), T(0, 0, 0, -Math.PI / 2, 0, 0));
}

/** Bright bits bolted on to the shell: handles, mirrors, antenna, exhausts, spoiler, roof rails, plate frames. */
export function addDetails(sh: Shell, d: BodySpec, st: Style): { mirrorAt: V3; mirrorSize: V2; plateF: { pos: V3; tilt: number }; plateR: { pos: V3; tilt: number } } {
  const { parts: P, S } = sh, skin = st.paintSty ?? ST.paint, coat = skin.p === 1 ? P.paint : P.trim;
  for (const [x, y] of st.handles) {
    const z = S.skin(x, y)[2], zf = S.skin(x + 0.1, y)[2], zr = S.skin(x - 0.1, y)[2], yaw = Math.atan2(zr - zf, 0.2), slope = Math.atan2(S.skin(x, y - 0.02)[2] - S.skin(x, y + 0.02)[2], 0.04), m = T(x, y, z, 0, 0, 0).multiply(T(0, 0, 0, -slope, -yaw * -1, 0));
    P.trim.addSym(xf(sphere(1, 10, 5), T(0.03, -0.004, -0.004, 0, 0, 0, 0.062, 0.027, 0.006)), ST.gap, m);
    if (st.handleFlush) coat.addSym(rbox(0.2, 0.024, 0.012, 0.006, 1), skin, m.clone().multiply(T(0, 0, 0.004)));
    else coat.addSym(loft([[-0.115, 0.006, 0.0], [-0.1, 0.011, 0.016], [-0.05, 0.013, 0.026], [0.04, 0.013, 0.027], [0.09, 0.0125, 0.02], [0.112, 0.008, 0.002]].map(([a, h, o]) => ring(8).map(([c, s]) => [a, c * h, o + s * 0.007] as V3)), { flip: true }), skin, m);
  }
  // door mirrors
  const [mx, my, mz] = st.mirror;
  { const prof: [number, number, number, number, number][] = [[0, 0.03, 0.035, 0.02, 0], [0.025, 0.062, 0.058, 0.008, 0.002], [0.07, 0.078, 0.07, 0, 0.004], [0.13, 0.074, 0.069, -0.008, 0.005], [0.175, 0.056, 0.058, -0.022, 0.004], [0.2, 0.026, 0.034, -0.038, 0.002]];
    // painted cap over the top and front, gloss black below and around the glass; both follow the same rings
    // the back is a dish behind the glass with a thin lip around it; the slope is the mean toe-in of the aimed glasses
    const back = (x: number, z: number, sx: number, sy: number, end: boolean) => { if (sx >= 0) return x; const pl = -0.036 - 0.155 * (z - 0.098), e = Math.abs(sy); return end || (e >= 0.86 && e < 0.975) ? pl - 0.004 : e < 0.86 ? pl + 0.014 : x; };
    const arc = (a0: number, a1: number, n: number) => prof.map(([z, a, h, dx, dy], ri) => Array.from({ length: n + 1 }, (_, i) => { const t = mix(a0, a1, i / n) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), sx = Math.sign(c) * Math.pow(Math.abs(c), 0.75), sy = Math.sign(s) * Math.pow(Math.abs(s), 0.75); return [back((sx > 0 ? sx * a * 1.15 : sx * a * 0.42) + dx, z, sx, sy, ri === 0 || ri === prof.length - 1), sy * h + dy, z] as V3; }));
    const q = exporting.on ? 2 : 1, m = T(mx, my, mz), up = arc(-22, 140, 9 * q), dn = arc(140, 338, 9 * q), tip = (r: V3[][], e: number): Prim => { const l = r[e], g: Prim = { p: [], n: [], i: [] }, k = e ? 1 : -1, c = l.reduce((o, v) => [o[0] + v[0] / l.length, o[1] + v[1] / l.length, v[2]] as V3, [0, 0, 0] as V3); for (const v of [[prof[e][3], c[1] * 0 + prof[e][4], l[0][2]] as V3, ...l]) { g.p.push(...v); g.n.push(0, 0, k); } for (let i = 1; i < l.length; i++) if (e) g.i.push(0, i, i + 1); else g.i.push(0, i + 1, i); return g; };
    for (const [r, b, sty] of [[up, coat, skin], [dn, P.trim, ST.gloss]] as [V3[][], Buf, Sty][]) { b.addSym(surf(r, { flip: true }), sty, m); b.addSym(tip(r, r.length - 1), sty, m); b.addSym(tip(r, 0), sty, m); }
    // foot
    const zb = S.skin(mx + 0.03, d.shl(mx) - 0.01)[2]; P.trim.addSym(loft([[zb - 0.05, my - 0.055, 0.075, 0.016], [zb + 0.01, my - 0.052, 0.062, 0.014], [mz + 0.05, my - 0.04, 0.046, 0.014], [mz + 0.09, my - 0.03, 0.03, 0.012]].map(([z, y, a, h]) => ring(8).map(([c, s]) => [mx + 0.02 + c * a, y + s * h, z] as V3)), { flip: true }), ST.gloss);
    P.ind.add(rbox(0.016, 0.008, 0.1, 0.003), AMB, T(mx + 0.078, my - 0.006, mz + 0.1, 0, 0.12, 0));
  }
  if (st.fin) { const x = st.fin, y = S.knots(x)[3][1]; coat.add(loft([[0.09, 0.004, 0.03], [0.04, 0.02, 0.028], [-0.02, 0.045, 0.02], [-0.06, 0.055, 0.012], [-0.085, 0.03, 0.006]].map(([a, h, w]) => [[x + a, y - 0.012, -w], [x + a, y + h * 0.6, -w * 0.6], [x + a, y + h, 0], [x + a, y + h * 0.6, w * 0.6], [x + a, y - 0.012, w]] as V3[]), { deg: 50 }), skin); }
  if (st.roofRails) { const pts: V3[] = []; for (let i = 0; i <= 14; i++) { const s = mix(st.wsTop - 0.18, d.cR + 0.3, i / 14), K = S.knots(s)[2], e = Math.min(i, 14 - i); pts.push([K[0], K[1] + (e === 0 ? -0.005 : e === 1 ? 0.028 : 0.042), K[2] - 0.035]); } P.trim.addSym(tube(pts, 0.013, 8, false, true, 1.3), ST.satin); }
  if (st.exhaust) { const [z, y] = st.exhaust, x = S.at(z - 0.05, y, 0, true)[0] - 0.004; P.trim.addSym(xf(latheZ([[0.04, -0.12], [0.043, 0], [0.04, 0.006], [0.036, 0.002], [0.034, -0.1], [0.0, -0.1]], exporting.on ? 32 : 18), T(0, 0, 0, 0, -Math.PI / 2, 0, 1, 1, 1)), ST.chrome, T(x, y, z, 0, 0, 0, 1, 0.7, 1.35)); }
  const pf = (y: number, rear: boolean) => { const q = S.vat(0.001, y, rear), a = S.at(0.001, y - 0.05, 0, rear), b = S.at(0.001, y + 0.05, 0, rear), z = S.at(0.25, y, 0, rear); const x = (rear ? Math.max : Math.max)(rear ? -Math.min(a[0], b[0], q.x) : Math.max(a[0], b[0], q.x)); void z; return { pos: [rear ? -x - 0.012 : x + 0.012, y, 0] as V3, tilt: Math.atan2(b[0] - a[0], 0.1) }; };
  const F = pf(st.plateF, false), R = pf(st.plateR, true);
  for (const [q, s] of [[F, 1], [R, -1]] as const) P.trim.add(rbox(0.022, 0.125, 0.535, 0.006), ST.black, T(q.pos[0] - 0.011 * s, q.pos[1], 0, 0, 0, -q.tilt));
  return { mirrorAt: [mx - 0.036, my + 0.004, mz + 0.098], mirrorSize: [0.165, 0.112], plateF: F, plateR: R };
}
export function ring(n: number): V2[] { return Array.from({ length: n }, (_, i) => [Math.cos(i / n * 2 * Math.PI), Math.sin(i / n * 2 * Math.PI)] as V2); }

/** Wheel about local z, outer face to +z. */
export function buildWheel(b: Buf, R: number, W: number, w: WheelStyle, hi: boolean, part = 0) {
  const seg = hi ? exporting.on ? 44 : 28 : 12, h = W / 2, r = w.rim, rub: Sty = { c: 0x0d0d0e, r: 0.92, p: part }, al: Sty = w.dark ? { c: 0x25282c, r: 0.32, m: 0.9, p: part } : { c: 0xb9bdc2, r: 0.26, m: 0.95, p: part }, dk: Sty = { c: 0x17191b, r: 0.55, m: 0.5, p: part };
  if (!hi) {
    b.add(latheZ([[R * 0.96, -h], [R, -h * 0.75], [R, h * 0.75], [R * 0.95, h], [r, h * 0.96]], seg, 50), rub); b.add(latheZ([[r, h * 0.93], [r * 0.9, h * 0.72], [0, h * 0.6]], seg), { ...dk, c: 0x0b0c0d });
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), P = (q: number, o: number, z: number): V3 => [c * q - s * o, s * q + c * o, z]; b.add({ p: [...P(0.02, -0.035, h * 0.86), ...P(r * 0.95, -0.03, h * 0.93), ...P(r * 0.95, 0.03, h * 0.93), ...P(0.02, 0.035, h * 0.86)], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], i: [0, 1, 2, 0, 2, 3] }, al); } return;
  }
  // tyre with two circumferential grooves and a rim protector
  b.add(latheZ([[r - 0.004, -h * 0.82], [R - 0.045, -h], [R - 0.012, -h * 0.9], [R, -h * 0.62], [R, -h * 0.3], [R - 0.007, -h * 0.28], [R - 0.007, -h * 0.2], [R, -h * 0.18], [R, h * 0.18], [R - 0.007, h * 0.2], [R - 0.007, h * 0.28], [R, h * 0.3], [R, h * 0.62], [R - 0.004, h * 0.8], [R - 0.016, h * 0.94], [R - 0.045, h], [r + 0.02, h * 0.965], [r + 0.012, h * 0.93], [r - 0.002, h * 0.86]], seg, 45), rub);
  if (exporting.on) { // tread: slanted sipes across the shoulders and centre ribs
    for (let i = 0; i < 36; i++) for (const [z, sl] of [[0.79, -0.3], [0.45, 0.35]]) { const a = (i + (z > 0 ? 0 : 0.5)) / 36 * Math.PI * 2; b.add(box(0.003, 0.005, h * 0.27), { c: 0x030303, r: 1, p: part }, T(0, 0, 0, 0, 0, a).multiply(T(R - (Math.abs(z) > 0.6 ? 0.0028 : 0.0008), 0, h * z, sl, Math.abs(z) > 0.6 ? -0.13 * Math.sign(z) : 0, 0))); }
    for (const q of [0.35, 0.7]) b.add(latheZ([[mix(r + 0.02, R - 0.045, q) - 0.002, h * 0.985], [mix(r + 0.02, R - 0.045, q), h * 0.997], [mix(r + 0.02, R - 0.045, q) + 0.002, h * 0.985]].reverse() as V2[], seg), rub);
  }
  // rim: outer lip, barrel
  b.add(latheZ([[r + 0.004, h * 0.84], [r + 0.006, h * 0.89], [r - 0.002, h * 0.905], [r - 0.014, h * 0.85], [r - 0.032, h * 0.2], [r - 0.03, -h * 0.8]], seg, 50), al);
  // spokes
  const zf = (q: number) => h * 0.86 - w.dish * Math.pow(1 - clamp((q - 0.05) / (r - 0.07), 0, 1), 1.6), n = w.spokes, M = exporting.on ? 6 : 4;
  for (let i = 0; i < n; i++) for (let j = 0; j < w.pair; j++) {
    const a0 = i / n * Math.PI * 2 + Math.PI / 2, off = w.pair === 1 ? 0 : (j - 0.5) * 2; const rings: V3[][] = [];
    for (let m = 0; m <= M; m++) {
      const q = mix(0.045, r - 0.008, m / M), wd = mix(w.width, w.tip, Math.pow(m / M, 0.8)) * (m === M ? 1.25 : 1), an = a0 + off * mix(0.05, 0.19, m / M) + (w.twist ?? 0) * m / M, z = zf(q), c = Math.cos(an), s = Math.sin(an), dp = mix(0.045, 0.03, m / M);
      rings.push(([[-0.5, -dp], [-0.5, -0.008], [-0.3, 0], [0.3, 0], [0.5, -0.008], [0.5, -dp]] as V2[]).map(([t, dz]) => [c * q - s * t * wd, s * q + c * t * wd, z + dz] as V3));
    }
    b.add(loft(rings, { caps: false, deg: 30 }), { ...al, f: 0.0022 });
  }
  if (w.closed) b.add(latheZ([[r - 0.012, h * 0.74], [0.05, h * 0.62]], seg), { ...dk, c: 0x101214 });
  b.add(latheZ([[0.062, zf(0.06) - 0.05], [0.062, zf(0.05) - 0.004], [0.056, zf(0.05) + 0.002], [0.034, zf(0.05) + 0.002], [0.032, zf(0.05) - 0.004], [0.03, zf(0.05) + 0.004], [0.0, zf(0.05) + 0.008]], 24, 30), al);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; b.add(xf(cyl(0.0075, 0.007, 0.01, 5), T(0, 0, 0, Math.PI / 2, 0, 0)), dk, T(Math.cos(a) * 0.047, Math.sin(a) * 0.047, zf(0.05) - 0.002)); }
  // brake disc and hub
  const zd = h * 0.05; b.add(latheZ([[0.07, zd - 0.03], [r * 0.74, zd - 0.03], [r * 0.74, zd], [r * 0.4, zd], [r * 0.38, zd + 0.02], [0, zd + 0.02]], 24, 30), { c: 0x8d9094, r: 0.4, m: 0.9, p: part });
  b.add(latheZ([[r - 0.03, -h * 0.8], [0, -h * 0.75]].reverse() as V2[], 16), { ...dk, c: 0x050506 });
}
export function buildCaliper(b: Buf, x: number, y: number, z: number, r: number, c: number) {
  const g = extrude(outline([[-0.02, -0.075], [0.035, -0.085], [0.045, 0], [0.035, 0.085], [-0.02, 0.075], [-0.012, 0]], 0.012), 0.05, 30); b.addSym(g, { c, r: 0.4 }, T(x - r, y, z));
}
export { crease, surf, clamp, sstep };
