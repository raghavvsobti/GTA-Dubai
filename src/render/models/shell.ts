/** Turns a parametric body and a style sheet into painted panels, glass, lamps, trim and wheels. */
import { Buf, Curve, Prim, Sty, V2, V3, T, along, box, clamp, crease, cyl, extrude, latheZ, loft, mix, outline, rbox, sdPoly, sphere, sstep, surf, tube, xf } from './geo';
import { BodySpec, Fn, Parts, Skin, ST, Surface, VROW, Vert, join, newParts, prim, refine, rim, smax, split } from './carbody';

export type Poly = (V2 | V3)[];
export interface LampStyle { poly: Poly; drl: (a: number, y: number, f: number) => number; proj?: V3[]; ind?: (a: number, y: number, f: number) => number; brake?: (a: number, y: number, f: number) => number; rev?: (a: number, y: number, f: number) => number; depth?: number; ribs?: number }
export interface WheelStyle { spokes: number; pair: number; width: number; tip: number; dish: number; twist?: number; rim: number; dark?: boolean; closed?: boolean }
export interface Style {
  dlo: Poly; pillars: [number, number, number][]; dloTrim?: boolean;
  wsTop: number; wsSide: number; rearTop?: number; rearSide?: number; rearWin?: Poly;
  hoodFront: Curve; hoodSide: Curve; hoodCrease?: Curve; doors: Poly[]; tgZ?: number; tgBottom: number; fuel?: V2;
  head: LampStyle; tail: LampStyle; bar?: Poly;
  grilles: { poly: Poly; rows: number; wave?: number; style?: Sty; frame?: Sty; solid?: boolean; vert?: number }[];
  blacks: { poly: Poly; rear?: boolean; sty?: Sty; proud?: number }[];
  handles: V3[]; handleFlush?: boolean; sillBlack: number; cladding?: number;
  plateF: number; plateR: number; mirror: V3; roofRails?: boolean; spoiler?: number; exhaust?: V2; wheel: WheelStyle; fin?: number; panoramic?: boolean; bed?: [number, number];
}
export interface Lod { hi: boolean; stations: number[]; rows: number[]; cut: number; seg: number }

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
  if (hi) {
    const rows = [0, 0.08, a - 0.012, a + 0.012, 0.25, b - 0.012, b + 0.012, 0.44, 0.54, 0.62, c - 0.008, c + 0.008, 0.76, 0.85, 0.93, 0.975, 1.0, 1.04, 1.09, 1.13, 1.16, 1.25, 1.38, 1.51, 1.56, 1.59, 1.62, 1.66, 1.74, 1.84, 2];
    return { hi, stations: stations(d, 0.085, 13, [d.sCowl, d.sCowl + 0.012, d.sCowl - 0.012, d.sDeck, d.sDeck - 0.014, d.sDeck + 0.014]), rows, cut: 0.062, seg: 36 };
  }
  return { hi, stations: stations(d, 0.26, 5, [d.sCowl, d.sDeck]), rows: [0, a, 0.5 * (a + c), c, 0.88, 1, 1.13, 1.37, 1.57, 1.66, 2], cut: 9, seg: 10 };
  void B;
}

const inv = (f: Fn): Fn => q => -f(q);
const WHITE: Sty = { c: 0xf4f8ff, r: 0.3, p: 3 }, REDL: Sty = { c: 0xff1a12, r: 0.3, p: 4 }, AMB: Sty = { c: 0xff8a10, r: 0.3 }, REV: Sty = { c: 0xf4f6ff, r: 0.3 };

export interface Shell { parts: Parts; S: Surface; roofSkin: Skin; doorSkin: Skin }

/** Outlines drawn from the centreline (a = 0) are extended past it so the mirrored halves meet cleanly. */
const centred = (p: Poly): Poly => p.map(q => q[0] === 0 ? [-0.4, q[1], 0] : q);

export function buildShell(d: BodySpec, st: Style, lod: Lod): Shell {
  const S = new Surface(d), P = newParts(), hi = lod.hi;
  let k = S.grid(lod.stations, lod.rows);
  const ref = (f: Fn, len = lod.cut, passes = 2) => { if (hi) k = refine(S, k, f, len, passes); };
  const cutOut = (f: Fn, len?: number): Skin => { ref(f, len); const [i, o] = split(k, f); k = o; return i; };
  const groove = (f: Fn, w = 0.005, mask?: Fn) => {
    if (!hi) return; let rest: Skin | null = null; if (mask) { const [a, b] = split(k, mask); k = a; rest = b; }
    const [i, o] = split(k, q => f(q) - w / 2), [core, band] = split(i, q => f(q) + w / 2); P.trim.add(prim(band, -0.003), ST.gap); k = join(core, o); if (rest) k = join(k, rest);
  };
  // --- wheel arches
  const arch: Skin[] = [];
  for (const xa of [d.xF, d.xR]) {
    const f: Fn = q => Math.max(Math.hypot(q.x - xa, q.y - d.wheelR) - d.archR, (0.35 - q.z) * 3); if (hi) k = refine(S, k, f, 0.06, 2);
    const lipW = hi ? 0.02 : 0; if (st.cladding && true) { const g: Fn = q => Math.max(Math.hypot(q.x - xa, q.y - d.wheelR) - d.archR - st.cladding!, (0.35 - q.z) * 3); const [c0, o] = split(k, g); const [, band] = split(c0, f); k = o; arch.push(band); P.trim.add(prim(band, hi ? 0.006 : 0), ST.black); if (hi) P.trim.add(rim(band, 0.006, -0.004, true), ST.black); continue; }
    const [, o] = split(k, f); k = o; if (lipW) { const [lip, rest] = split(k, q => f(q) - lipW); arch.push(lip); void rest; } else arch.push(k);
  }
  const nearArch = (q: Vert) => Math.min(Math.abs(Math.hypot(q.x - d.xF, q.y - d.wheelR) - d.archR), Math.abs(Math.hypot(q.x - d.xR, q.y - d.wheelR) - d.archR)) < 0.004;
  for (const a of arch) P[st.cladding ? 'trim' : 'paint'].add(rim(a, 0, 1, true, () => [0, 0, hi ? -0.035 : -0.06], (a1, b1) => nearArch(a1) && nearArch(b1)), st.cladding ? ST.black : ST.paint);
  for (const xa of [d.xF, d.xR]) {
    const zo = S.wall(xa, d.wheelR + d.archR)[2] - 0.02, zi = d.zWheel - d.tyreW * 0.5 - 0.1, r = d.archR + 0.012;
    P.trim.add(latheZ([[r, zo], [r, zi], [0.05, zi]], hi ? 24 : 8, 40, -0.3, Math.PI + 0.3), ST.liner, T(xa, d.wheelR, 0));
  }
  // --- glasshouse
  const G = { side: { c: 0x07090a, r: 0.04, a: hi ? 0.66 : 1, p: 2 } as Sty, front: { c: 0x0c1412, r: 0.04, a: hi ? 0.16 : 1, p: 2 } as Sty, rear: { c: 0x06080a, r: 0.04, a: hi ? 0.7 : 1, p: 2 } as Sty };
  const dl = sdPoly(outline(st.dlo, 0.03)), dF: Fn = q => Math.max(dl(q.x, q.y), (q.v - 1.72) * 0.5, (0.96 - q.v) * 0.5);
  let side = cutOut(dF);
  if (hi) { // bright or gloss surround, sunk seal, then the panes
    const [pane, sur] = split(side, q => dF(q) + 0.014); P.trim.add(prim(sur, 0.0035), st.dloTrim ? ST.chrome : ST.gloss); P.trim.add(rim(sur, 0.0035, -0.012, true), st.dloTrim ? ST.chrome : ST.gloss); side = pane;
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
  const wsF: Fn = q => q.v < 1.3 ? 1 : smax(smax(q.s - (d.sCowl - 0.004), st.wsTop - q.s, 0.05), q.z - (rz(q.s) - st.wsSide), 0.05);
  const ws = cutOut(wsF);
  { const [clear, frit] = hi ? split(ws, q => wsF(q) + (q.s < st.wsTop + 0.2 ? 0.05 : 0.03)) : [ws, { v: [], t: [] }]; P.glass.add(prim(clear, 0), G.front); P.trim.add(prim(frit, -0.001), ST.gloss); if (hi) P.trim.add(rim(ws, 0.001, -0.02), ST.seal); }
  // cowl
  { const sc = d.sCowl, f: Fn = q => q.v < 1.02 ? 1 : Math.max(sc - 0.01 - q.s, q.s - sc - 0.07, q.z - st.hoodSide(q.x)); const [c, o] = split(k, f); k = o; P.trim.add(prim(c, hi ? -0.012 : 0), ST.black); if (hi) P.trim.add(rim(c, 0, -0.012), ST.gap); }
  let rearGlass: Skin | null = null;
  if (st.rearWin) { const rp = sdPoly(outline(centred(st.rearWin), 0.05)); rearGlass = cutOut(q => q.s > d.cR + 0.3 ? 1 : rp(q.ar, q.y)); }
  else if (st.rearTop !== undefined) { const rf: Fn = q => q.v < 1.3 ? 1 : smax(smax(d.sDeck + 0.004 - q.s, q.s - st.rearTop!, 0.05), q.z - (rz(q.s) - (st.rearSide ?? 0.05)), 0.06); rearGlass = cutOut(rf); }
  if (rearGlass) { P.glass.add(prim(rearGlass, -0.001), G.rear); if (hi) { P.trim.add(rim(rearGlass, 0.001, -0.02), ST.seal); } }
  if (st.panoramic && hi) { const pf: Fn = q => q.v < 1.62 ? 1 : smax(smax(q.s - (st.wsTop - 0.12), (st.wsTop - 1.15) - q.s, 0.05), q.z - 0.42, 0.05); const pr = cutOut(pf); P.trim.add(prim(pr, 0.0005), ST.gloss); }

  // --- lamps
  const addLamp = (L: LampStyle, rear: boolean) => {
    const sd = sdPoly(outline(centred(L.poly), 0.012)), A = (q: Vert) => rear ? q.ar : q.af, f: Fn = q => q.v > 1.12 ? 1 : sd(A(q), q.y); const c = cutOut(f, 0.045); if (!c.t.length) return;
    const dep = L.depth ?? 0.05, em = rear ? P.tail : P.head, es = rear ? REDL : WHITE;
    if (!hi) {
      let rest = c; const take = (g?: (a: number, y: number, f: number) => number) => { if (!g) return null; const [i, o] = split(rest, q => g(A(q), q.y, f(q))); rest = o; return i; };
      const ind = take(L.ind); if (ind) P.ind.add(prim(ind), { ...AMB, c: rear ? 0xd8400c : 0xe8e2d2, p: 6 });
      em.add(prim(rest), rear ? { ...REDL, c: 0xa00c0a } : { ...WHITE, c: 0xd2d9e0 }); return;
    }
    P.trim.add(rim(c, 0, -dep), rear ? { c: 0x1c0204, r: 0.3 } : ST.gloss);
    P.trim.add(prim(c, -dep), rear ? { c: 0x240406, r: 0.35 } : { c: 0x15171a, r: 0.3, m: 0.7 });
    P.lens.add(prim(c, 0.0005), rear ? { c: 0x8c0608, r: 0.04, a: 0.55 } : { c: 0xffffff, r: 0.03, a: 0.04 });
    const el = (g: (a: number, y: number, f: number) => number, b: Buf, sty: Sty, off: number) => { const gf: Fn = q => g(A(q), q.y, f(q)), [i] = split(refine(S, c, gf, 0.026, 2), gf); if (!i.t.length) return; b.add(prim(i, off), sty); };
    el(L.drl, em, es, -0.012); if (L.ind) el(L.ind, P.ind, AMB, -0.02); if (L.brake) el(L.brake, P.brake, REDL, -0.018); if (L.rev) el(L.rev, P.rev, REV, -0.022);
    for (const [a, y, r] of L.proj ?? []) {
      const q = S.vat(a, y, rear), o: V3 = [q.x - q.nx * 0.03, q.y - q.ny * 0.03, q.z - q.nz * 0.03], fw: V3 = [o[0] + 1, o[1], o[2] + q.nz * 0.25], m = along(o, fw);
      P.trim.add(latheRing(r * 1.18, r * 0.96, 0.02), ST.chrome, m); P.trim.add(sphere(r * 0.95, 16, 5, 0, Math.PI / 2), { c: 0x30383f, r: 0.05, m: 0.2 }, m.clone().multiply(T(0, -0.01, 0, 0, 0, 0, 1, 0.55, 1)));
      em.add(sphere(r * 0.5, 10, 3, 0, Math.PI / 2), es, m.clone().multiply(T(0, 0.012, 0, 0, 0, 0, 1, 0.5, 1)));
    }
    if (L.ribs) { const as = L.poly.map(q => q[0]), a0 = Math.min(...as), a1 = Math.max(...as); for (let i = 1; i < L.ribs; i++) { const a = mix(a0, a1, i / L.ribs), w = 0.0022, [r1] = split(c, q => A(q) - a - w), [, r2] = split(r1, q => A(q) - a + w); P.trim.add(prim(r2, -0.03), ST.satin); } }
  };
  addLamp(st.head, false); addLamp(st.tail, true);
  if (st.bar) { const sd = sdPoly(outline(centred(st.bar), 0.006)), f: Fn = q => q.v > 1.1 ? 1 : sd(q.ar, q.y), c = cutOut(f, 0.045); if (hi) { P.trim.add(rim(c, 0, -0.02), ST.gloss); P.trim.add(prim(c, -0.02), ST.gloss); const bf: Fn = q => f(q) + 0.007, [i] = split(refine(S, c, bf, 0.03, 1), bf); P.tail.add(prim(i, -0.01), REDL); P.lens.add(prim(c, 0), { c: 0x500406, r: 0.04, a: 0.45 }); } else P.tail.add(prim(c), { ...REDL, c: 0x8c0a08 }); }

  // --- grilles and intakes
  for (const g of st.grilles) {
    const pl = outline(centred(g.poly), 0.025), sd = sdPoly(pl), f: Fn = q => q.v > 1.1 || q.s < 0 ? 1 : sd(q.af, q.y), c = cutOut(f, 0.045); if (!c.t.length) continue;
    if (!hi) { P.trim.add(prim(c), { ...ST.black, c: 0x050506 }); continue; }
    const D = g.solid ? 0.012 : 0.055; P.trim.add(rim(c, 0.0, -D), ST.gloss); P.trim.add(prim(c, -D), g.solid ? ST.gloss : ST.gap);
    if (g.frame) { const [core, band] = split(c, q => f(q) + 0.011); void core; P.trim.add(prim(band, 0.004), g.frame); P.trim.add(rim(band, 0.004, -0.02, true), g.frame); }
    const ys = pl.map(q => q[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), amax = Math.max(...pl.map(q => q[0])), amin = Math.max(0, Math.min(...pl.map(q => q[0])));
    for (let r = 0; r < g.rows; r++) {
      const yb = mix(y0, y1, (r + 0.5) / g.rows); let run: V3[] = []; const N = 22; const flush = () => { if (run.length > 1) P.trim.add(tube(run, 0.0065, 4, false, true, 0.7), g.style ?? ST.gloss); run = []; };
      for (let i = 0; i <= N; i++) { const a = i / N * amax, aa = Math.abs(a), y = yb + (g.wave ?? 0) * Math.cos(a * 26 + r * Math.PI); if (aa < amin || sd(aa, y) > -0.002) { flush(); continue; } const q = S.at(Math.max(aa, 0.001), y, -0.02); run.push([q[0], q[1], a < 0 ? -q[2] : q[2]]); }
      flush();
    }
    for (let i = 0; i < (g.vert ?? 0); i++) { const a = mix(amin, amax, (i + 0.5) / g.vert!); const pts: V3[] = []; for (let j = 0; j <= 6; j++) { const y = mix(y0, y1, j / 6); if (sd(a, y) < 0) pts.push(S.at(a, y, -0.022)); } if (pts.length > 1) P.trim.addSym(tube(pts, 0.005, 4), g.style ?? ST.gloss); }
  }
  for (const b of st.blacks) { const sd = sdPoly(outline(centred(b.poly), 0.02)), f: Fn = q => q.v > 1.1 ? 1 : sd(b.rear ? q.ar : q.af, q.y), c = cutOut(f, 0.035); const o = hi ? b.proud ?? -0.006 : 0; P.trim.add(prim(c, o), b.sty ?? ST.black); if (hi) P.trim.add(o < 0 ? rim(c, 0, o) : rim(c, o, -0.004, true), b.sty ?? ST.black); }
  // --- sills
  { const f: Fn = q => q.v > 0.5 ? 1 : q.y - (d.low(q.s) + st.sillBlack); const [c, o] = split(k, f); k = o; P.trim.add(prim(c), ST.black); }

  // --- shut lines
  const xt = d.deck ? d.sDeck + 0.0 : -9, tz = st.tgZ ?? 0.6;
  const doorF = st.doors.map(p => { const sd = sdPoly(outline(p, 0.05)); return (q: Vert) => q.v > 1.72 ? 1 : sd(q.x, q.y); });
  for (const f of doorF) groove(f, 0.005);
  groove(q => smax(q.x - st.hoodFront(q.z), q.z - st.hoodSide(q.x), 0.06), 0.006, q => q.v > 0.78 ? d.sCowl + 0.03 - q.s : 1);
  if (d.deck) groove(q => q.s > d.sDeck + 0.3 ? 1 : smax(q.z - tz, q.v > 1 ? q.x - xt : st.tgBottom - q.y, 0.04), 0.006, q => q.s - (d.sDeck - 0.012));
  else groove(q => q.s > d.cR + 0.4 ? 1 : q.v > 1.05 ? 1 : smax(q.ar - tz, st.tgBottom - q.y, 0.06), 0.006, q => q.s - d.cR - 0.35);
  // bumper to wing seams
  const headTip = st.head.poly.reduce((a, b) => a[0] > b[0] ? a : b), tailTip = st.tail.poly.reduce((a, b) => a[0] > b[0] ? a : b);
  { const s0 = S.sAt(headTip[0] - 0.03), y0 = headTip[1] - 0.03, x0 = S.wall(s0, y0)[0], x1 = d.xF + d.archR * 0.72, y1 = d.wheelR + d.archR * 0.7; groove(q => q.y - mix(y0, y1, (x0 - q.x) / (x0 - x1)), 0.005, q => q.v > 1 ? 1 : Math.max(q.x - x0, x1 - 0.05 - q.x)); }
  { const s0 = S.sAt(tailTip[0] - 0.03, true), y0 = Math.min(tailTip[1] - 0.04, st.tgBottom), x0 = S.wall(s0, y0)[0], x1 = d.xR - d.archR * 0.72, y1 = d.wheelR + d.archR * 0.7; groove(q => q.y - mix(y0, y1, (q.x - x0) / (x1 - x0)), 0.005, q => q.v > 1 ? 1 : Math.max(x0 - q.x, q.x - x1 - 0.05)); }
  P.paint.add(prim(k), ST.paint);
  // inner faces
  const isUp: Fn = q => 1.0 - q.v; const [upS] = split(k, isUp); const roofSkin = split(upS, q => Math.max(q.s - d.sCowl - 0.02, d.sDeck - 0.02 - q.s))[0];
  const doorSkin = split(split(k, q => q.v - 1.0)[0], q => Math.max(q.x - (d.xF - d.archR - 0.02), (d.deck ? d.xR + d.archR : d.xR + d.archR * 0.6) - q.x, d.low(q.s) + 0.08 - q.y))[0];

  // --- underbody
  { const x0 = -d.L / 2 + 0.3, x1 = d.L / 2 - 0.25, y = 0.235, seg = (a: number, b: number, w: number) => { P.trim.add(box(b - a, 0.05, w * 2), ST.under, T((a + b) / 2, y, 0)); };
    const r = d.archR + 0.03; seg(x0, x1, d.zWheel - d.tyreW * 0.5 - 0.12); seg(d.xR + r, d.xF - r, d.plan(0) - 0.09); seg(x0 + 0.08, d.xR - r, 0.7); seg(d.xF + r, x1 - 0.1, 0.68);
    // blank off the engine bay and boot so nothing shows through the arches
  }
  return { parts: P, S, roofSkin, doorSkin };
}

function latheRing(r0: number, r1: number, h: number): Prim { // ring about +y
  return xf(latheZ([[r0, -h], [r0, 0], [r0 * 0.97, 0.004], [r1, 0], [r1 * 0.96, -h]], 18), T(0, 0, 0, -Math.PI / 2, 0, 0));
}

/** Bright bits bolted on to the shell: handles, mirrors, antenna, exhausts, spoiler, roof rails, plate frames. */
export function addDetails(sh: Shell, d: BodySpec, st: Style): { mirrorAt: V3; mirrorSize: V2; plateF: { pos: V3; tilt: number }; plateR: { pos: V3; tilt: number } } {
  const { parts: P, S } = sh;
  for (const [x, y] of st.handles) {
    const z = S.wall(x, y)[2], zf = S.wall(x + 0.1, y)[2], zr = S.wall(x - 0.1, y)[2], yaw = Math.atan2(zr - zf, 0.2), slope = Math.atan2(S.wall(x, y - 0.02)[2] - S.wall(x, y + 0.02)[2], 0.04), m = T(x, y, z, 0, 0, 0).multiply(T(0, 0, 0, -slope, -yaw * -1, 0));
    P.trim.addSym(xf(sphere(1, 10, 5), T(0.03, -0.004, -0.004, 0, 0, 0, 0.062, 0.027, 0.006)), ST.gap, m);
    if (st.handleFlush) P.paint.addSym(rbox(0.2, 0.024, 0.012, 0.006, 1), ST.paint, m.clone().multiply(T(0, 0, 0.004)));
    else P.paint.addSym(loft([[-0.115, 0.006, 0.0], [-0.1, 0.011, 0.016], [-0.05, 0.013, 0.026], [0.04, 0.013, 0.027], [0.09, 0.0125, 0.02], [0.112, 0.008, 0.002]].map(([a, h, o]) => ring(8).map(([c, s]) => [a, c * h, o + s * 0.007] as V3)), { flip: true }), ST.paint, m);
  }
  // door mirrors
  const [mx, my, mz] = st.mirror, sc = 1;
  { const rows: V3[][] = []; const prof: [number, number, number, number, number][] = [[0, 0.03, 0.035, 0.02, 0], [0.025, 0.062, 0.058, 0.008, 0.002], [0.07, 0.078, 0.07, 0, 0.004], [0.13, 0.074, 0.069, -0.008, 0.005], [0.175, 0.056, 0.058, -0.022, 0.004], [0.2, 0.026, 0.034, -0.038, 0.002]];
    for (const [z, a, h, dx, dy] of prof) rows.push(ring(18).map(([c, s]) => { const sx = Math.sign(c) * Math.pow(Math.abs(c), 0.75), sy = Math.sign(s) * Math.pow(Math.abs(s), 0.75); return [(sx > 0 ? sx * a * 1.15 : sx * a * 0.42) + dx, sy * h + dy, z] as V3; }));
    const body = loft(rows, { deg: 50, flip: true }); const up: Prim = { p: body.p, n: body.n, i: [] }, dn: Prim = { p: body.p, n: body.n, i: [] };
    for (let i = 0; i < body.i.length; i += 3) { const y = (body.p[body.i[i] * 3 + 1] + body.p[body.i[i + 1] * 3 + 1] + body.p[body.i[i + 2] * 3 + 1]) / 3, x = Math.max(body.p[body.i[i] * 3], body.p[body.i[i + 1] * 3], body.p[body.i[i + 2] * 3]); (y > -0.022 && x > -0.024 ? up : dn).i.push(body.i[i], body.i[i + 1], body.i[i + 2]); }
    const m = T(mx, my, mz, 0, 0, 0, sc); P.paint.addSym(up, ST.paint, m); P.trim.addSym(dn, ST.gloss, m);
    // foot
    const zb = S.wall(mx + 0.03, d.shl(mx) - 0.01)[2]; P.trim.addSym(loft([[zb - 0.05, my - 0.055, 0.075, 0.016], [zb + 0.01, my - 0.052, 0.062, 0.014], [mz + 0.05, my - 0.04, 0.046, 0.014], [mz + 0.09, my - 0.03, 0.03, 0.012]].map(([z, y, a, h]) => ring(8).map(([c, s]) => [mx + 0.02 + c * a, y + s * h, z] as V3)), { flip: true }), ST.gloss);
    P.ind.add(rbox(0.016, 0.008, 0.1, 0.003), AMB, T(mx + 0.078, my - 0.006, mz + 0.1, 0, 0.12, 0));
  }
  if (st.fin) { const x = st.fin, y = S.knots(x)[3][1]; P.paint.add(loft([[0.09, 0.004, 0.03], [0.04, 0.02, 0.028], [-0.02, 0.045, 0.02], [-0.06, 0.055, 0.012], [-0.085, 0.03, 0.006]].map(([a, h, w]) => [[x + a, y - 0.012, -w], [x + a, y + h * 0.6, -w * 0.6], [x + a, y + h, 0], [x + a, y + h * 0.6, w * 0.6], [x + a, y - 0.012, w]] as V3[]), { deg: 50 }), ST.paint); }
  if (st.roofRails) { const pts: V3[] = []; for (let i = 0; i <= 14; i++) { const s = mix(st.wsTop - 0.18, d.cR + 0.3, i / 14), K = S.knots(s)[2], e = Math.min(i, 14 - i); pts.push([K[0], K[1] + (e === 0 ? -0.005 : e === 1 ? 0.028 : 0.042), K[2] - 0.035]); } P.trim.addSym(tube(pts, 0.013, 8, false, true, 1.3), ST.satin); }
  if (st.exhaust) { const [z, y] = st.exhaust, x = d.tail(y) + 0.03; P.trim.addSym(xf(latheZ([[0.04, -0.12], [0.043, 0], [0.04, 0.006], [0.036, 0.002], [0.034, -0.1], [0.0, -0.1]], 18), T(0, 0, 0, 0, -Math.PI / 2, 0, 1, 1, 1)), ST.chrome, T(x, y, z, 0, 0, 0, 1, 0.8, 1.5)); }
  const pf = (y: number, rear: boolean) => { const q = S.vat(0.001, y, rear), a = S.at(0.001, y - 0.05, 0, rear), b = S.at(0.001, y + 0.05, 0, rear), z = S.at(0.25, y, 0, rear); const x = (rear ? Math.max : Math.max)(rear ? -Math.min(a[0], b[0], q.x) : Math.max(a[0], b[0], q.x)); void z; return { pos: [rear ? -x - 0.012 : x + 0.012, y, 0] as V3, tilt: Math.atan2(b[0] - a[0], 0.1) }; };
  const F = pf(st.plateF, false), R = pf(st.plateR, true);
  for (const [q, s] of [[F, 1], [R, -1]] as const) P.trim.add(rbox(0.022, 0.125, 0.535, 0.006), ST.black, T(q.pos[0] - 0.011 * s, q.pos[1], 0, 0, 0, -q.tilt));
  return { mirrorAt: [mx - 0.036, my + 0.004, mz + 0.098], mirrorSize: [0.165, 0.112], plateF: F, plateR: R };
}
export function ring(n: number): V2[] { return Array.from({ length: n }, (_, i) => [Math.cos(i / n * 2 * Math.PI), Math.sin(i / n * 2 * Math.PI)] as V2); }

/** Wheel about local z, outer face to +z. */
export function buildWheel(b: Buf, R: number, W: number, w: WheelStyle, hi: boolean, part = 0) {
  const seg = hi ? 36 : 12, h = W / 2, r = w.rim, rub: Sty = { c: 0x0d0d0e, r: 0.92, p: part }, al: Sty = w.dark ? { c: 0x25282c, r: 0.32, m: 0.9, p: part } : { c: 0xb9bdc2, r: 0.26, m: 0.95, p: part }, dk: Sty = { c: 0x17191b, r: 0.55, m: 0.5, p: part };
  if (!hi) {
    b.add(latheZ([[R * 0.96, -h], [R, -h * 0.75], [R, h * 0.75], [R * 0.95, h], [r, h * 0.96]], seg, 50), rub); b.add(latheZ([[r, h * 0.93], [r * 0.9, h * 0.72], [0, h * 0.6]], seg), { ...dk, c: 0x0b0c0d });
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), P = (q: number, o: number, z: number): V3 => [c * q - s * o, s * q + c * o, z]; b.add({ p: [...P(0.02, -0.035, h * 0.86), ...P(r * 0.95, -0.03, h * 0.93), ...P(r * 0.95, 0.03, h * 0.93), ...P(0.02, 0.035, h * 0.86)], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], i: [0, 1, 2, 0, 2, 3] }, al); } return;
  }
  // tyre with two circumferential grooves and a rim protector
  b.add(latheZ([[r - 0.004, -h * 0.82], [r + 0.012, -h * 0.94], [R - 0.045, -h], [R - 0.016, -h * 0.94], [R - 0.004, -h * 0.8], [R, -h * 0.62], [R, -h * 0.3], [R - 0.007, -h * 0.28], [R - 0.007, -h * 0.2], [R, -h * 0.18], [R, h * 0.18], [R - 0.007, h * 0.2], [R - 0.007, h * 0.28], [R, h * 0.3], [R, h * 0.62], [R - 0.004, h * 0.8], [R - 0.016, h * 0.94], [R - 0.045, h], [r + 0.02, h * 0.965], [r + 0.012, h * 0.93], [r - 0.002, h * 0.86]], seg, 45), rub);
  // rim: outer lip, barrel
  b.add(latheZ([[r + 0.004, h * 0.84], [r + 0.006, h * 0.89], [r - 0.002, h * 0.905], [r - 0.012, h * 0.87], [r - 0.022, h * 0.7], [r - 0.035, h * 0.2], [r - 0.03, -h * 0.8]], seg, 50), al);
  // spokes
  const zf = (q: number) => h * 0.86 - w.dish * Math.pow(1 - clamp((q - 0.05) / (r - 0.07), 0, 1), 1.6), n = w.spokes, M = 4;
  for (let i = 0; i < n; i++) for (let j = 0; j < w.pair; j++) {
    const a0 = i / n * Math.PI * 2 + Math.PI / 2, off = w.pair === 1 ? 0 : (j - 0.5) * 2; const rings: V3[][] = [];
    for (let m = 0; m <= M; m++) {
      const q = mix(0.045, r - 0.008, m / M), wd = mix(w.width, w.tip, Math.pow(m / M, 0.8)) * (m === M ? 1.25 : 1), an = a0 + off * mix(0.05, 0.19, m / M) + (w.twist ?? 0) * m / M, z = zf(q), c = Math.cos(an), s = Math.sin(an), dp = mix(0.045, 0.03, m / M);
      rings.push(([[-0.5, -dp], [-0.5, -0.008], [-0.3, 0], [0.3, 0], [0.5, -0.008], [0.5, -dp]] as V2[]).map(([t, dz]) => [c * q - s * t * wd, s * q + c * t * wd, z + dz] as V3));
    }
    b.add(loft(rings, { caps: false, deg: 30 }), al);
  }
  if (w.closed) b.add(latheZ([[r - 0.012, h * 0.74], [0.05, h * 0.62]], seg), { ...dk, c: 0x101214 });
  b.add(latheZ([[0.062, zf(0.06) - 0.05], [0.062, zf(0.05) - 0.004], [0.056, zf(0.05) + 0.002], [0.034, zf(0.05) + 0.002], [0.032, zf(0.05) - 0.004], [0.03, zf(0.05) + 0.004], [0.0, zf(0.05) + 0.008]], 24, 30), al);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; b.add(xf(cyl(0.0075, 0.007, 0.01, 6), T(0, 0, 0, Math.PI / 2, 0, 0)), dk, T(Math.cos(a) * 0.047, Math.sin(a) * 0.047, zf(0.05) - 0.002)); }
  // brake disc and hub
  const zd = h * 0.05; b.add(latheZ([[0.07, zd - 0.03], [r * 0.74, zd - 0.03], [r * 0.74, zd], [r * 0.4, zd], [r * 0.38, zd + 0.02], [0, zd + 0.02]], 32, 30), { c: 0x8d9094, r: 0.4, m: 0.9, p: part });
  b.add(latheZ([[r - 0.03, -h * 0.8], [0, -h * 0.75]].reverse() as V2[], 16), { ...dk, c: 0x050506 });
}
export function buildCaliper(b: Buf, x: number, y: number, z: number, r: number, c: number) {
  const g = extrude(outline([[-0.02, -0.075], [0.035, -0.085], [0.045, 0], [0.035, 0.085], [-0.02, 0.075], [-0.012, 0]], 0.012), 0.05, 30); b.addSym(g, { c, r: 0.4 }, T(x - r, y, z));
}
export { crease, surf, clamp, sstep };
