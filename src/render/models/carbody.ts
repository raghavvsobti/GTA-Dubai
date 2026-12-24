/**
 * Shared car body builder. A body is one continuous parametric skin P(s, v):
 *   s runs around the car in plan, from the front centre (+L/2) round the corner, along the flank and round to the rear centre;
 *   v runs up the section: 0..1 sill to shoulder, 1..2 shoulder over the glasshouse, bonnet or boot to the centreline.
 * Arches, windows, lamps, grilles and shut lines are then cut out of that skin with signed distance functions,
 * so every part follows the curvature of the body and keeps its smooth normals.
 */
import { Buf, Curve, Prim, Sty, V2, V3, clamp, curve, latheZ, mix, outline, rbox, sdPoly, sphere, sstep, tube, box, T, along, xf, surf, lin } from './geo';

export interface Vert { x: number; y: number; z: number; nx: number; ny: number; nz: number; s: number; v: number; af: number; ar: number }
export interface Skin { v: Vert[]; t: number[] }
export type Fn = (q: Vert) => number;

export interface BodySpec {
  L: number; H: number; xF: number; xR: number; wheelR: number; archR: number; zWheel: number; tyreW: number;
  /** Start of the front and rear plan corners and their superellipse exponents. */
  cF: number; cR: number; nF: number; nR: number;
  plan: Curve;
  /** Feature line heights keyed by s. */
  low: Curve; sill: Curve; crs: Curve; chr: Curve; shl: Curve;
  /** Inset from the plan line at each feature line, and section slopes. */
  insLow: Curve; insSill: Curve; insCrs: Curve; insShl: Curve; slShl: Curve; scoop: number; edge: number; flare: number;
  nose: Curve; tail: Curve;
  /** Station of the cowl and of the base of the rear screen (sedans) or the end of the roof. */
  sCowl: number; sDeck: number;
  bow: Curve; hood: Curve; deck?: Curve;
  beltIn: number; beltUp: number;
  railY: Curve; railZ: Curve; roofY: Curve;
  glassBulge: number; roofBulge: number; hoodP: number; deckP: number; z2F: number; z2R: number;
}

const V_LOW = 0, V_SILL = 0.16, V_CRS = 0.34, V_CHR = 0.68, V_B = 1.14, V_R = 1.6;

export class Surface {
  sF: number; sR: number; private afT: Float64Array; private arT: Float64Array; private sN = 400; Ltot: number;
  constructor(public d: BodySpec) {
    this.sF = d.L / 2; this.sR = -d.L / 2; const N = this.sN; const a = new Float64Array(N + 1); let prev = this.wall(this.sF, 0.6);
    for (let i = 1; i <= N; i++) { const q = this.wall(mix(this.sF, this.sR, i / N), 0.6); a[i] = a[i - 1] + Math.hypot(q[0] - prev[0], q[2] - prev[2]); prev = q; }
    this.afT = a; this.Ltot = a[N]; this.arT = a.map(q => a[N] - q);
  }
  af(s: number) { const u = clamp((this.sF - s) / (this.sF - this.sR), 0, 1) * this.sN, i = Math.min(this.sN - 1, Math.floor(u)); return mix(this.afT[i], this.afT[i + 1], u - i); }
  /** Station at arc distance a from the front (positive) or rear (rear = true) centre. */
  sAt(a: number, rear = false) { let lo = 0, hi = this.sN; const t = rear ? this.arT : this.afT; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2, i = Math.min(this.sN - 1, Math.floor(m)), q = mix(t[i], t[i + 1], m - i); if ((q < a) !== rear) lo = m; else hi = m; } return mix(this.sF, this.sR, lo / this.sN); }
  width(s: number, x: number, y: number): number {
    const d = this.d, yl = d.low(s), y1 = d.sill(s), y2 = d.crs(s), y3 = d.chr(s), y4 = d.shl(s);
    const i0 = d.insLow(s), i1 = d.insSill(s), i2 = d.insCrs(s), i4 = d.insShl(s), sc = d.scoop, e = d.edge, s4 = d.slShl(s);
    const H = (a: number, b: number, ia: number, ib: number, ma: number, mb: number) => { const h = b - a, t = clamp((y - a) / h, 0, 1), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ia + (t3 - 2 * t2 + t) * h * ma + (-2 * t3 + 3 * t2) * ib + (t3 - t2) * h * mb; };
    let ins: number;
    if (y < y1) ins = H(yl, y1, i0, i1, (i1 - i0) / (y1 - yl) * 1.5, (i1 - i0) / (y1 - yl) * 0.6);
    else if (y < y2) ins = H(y1, y2, i1, i2, -0.05, (i2 - i1) / (y2 - y1) * 1.6);
    else if (y < y3) ins = H(y2, y3, i2, 0, sc, -e);
    else ins = H(y3, y4, 0, i4, 0.1, s4);
    let w = d.plan(x) - ins;
    for (const xa of [d.xF, d.xR]) { const r = Math.hypot(x - xa, (y - d.wheelR) * 1.0), q = (r - d.archR) / 0.11; if (q < 3 && y > d.wheelR * 0.7) w += d.flare * Math.exp(-q * q); }
    return w;
  }
  wall(s: number, y: number): V3 {
    const d = this.d;
    if (s > d.cF) { const p = (1 - (s - d.cF) / (this.sF - d.cF)) * Math.PI / 2, c = Math.cos(p), q = Math.sin(p), r = Math.pow(Math.pow(c, d.nF) + Math.pow(q, d.nF), -1 / d.nF), x = d.cF + (d.nose(y) - d.cF) * r * c; return [x, y, this.width(s, x, y) * r * q]; }
    if (s < d.cR) { const p = (1 - (d.cR - s) / (d.cR - this.sR)) * Math.PI / 2, c = Math.cos(p), q = Math.sin(p), r = Math.pow(Math.pow(c, d.nR) + Math.pow(q, d.nR), -1 / d.nR), x = d.cR + (d.tail(y) - d.cR) * r * c; return [x, y, this.width(s, x, y) * r * q]; }
    return [s, y, this.width(s, s, y)];
  }
  rowY(s: number, v: number) { const d = this.d; const f = (a: number, b: number, va: number, vb: number) => mix(a, b, (v - va) / (vb - va)); return v < V_SILL ? f(d.low(s), d.sill(s), V_LOW, V_SILL) : v < V_CRS ? f(d.sill(s), d.crs(s), V_SILL, V_CRS) : v < V_CHR ? f(d.crs(s), d.chr(s), V_CRS, V_CHR) : f(d.chr(s), d.shl(s), V_CHR, 1); }
  knots(s: number): [V3, V3, V3, V3] {
    const d = this.d, S = this.wall(s, d.shl(s)), bow = d.bow(s), xc = S[0] + bow, se = (z: number, p: number) => Math.pow(1 - Math.pow(z, p), 1 / p);
    const hoodLike = (yc: number, p: number, z1: number, z2: number): [V3, V3, V3] => { const h = yc - S[1]; return [[S[0], S[1] + h * se(z1, p), S[2] * z1], [S[0], S[1] + h * se(z2, p), S[2] * z2], [xc, yc, 0]]; };
    const B: V3 = [S[0], S[1] + d.beltUp, S[2] - d.beltIn], R: V3 = [S[0], d.railY(s), d.railZ(s)], C: V3 = [xc, d.roofY(s), 0];
    if (s > d.sCowl - 0.12) { const h = hoodLike(d.hood(xc), d.hoodP, 0.95, d.z2F); if (s >= d.sCowl) return [S, ...h]; const t = sstep(d.sCowl, d.sCowl - 0.12, s); return [S, lerp3(h[0], B, t), [R[0], R[1], mix(h[1][2], R[2], t)], C]; }
    if (d.deck && s < d.sDeck + 0.2) { const h = hoodLike(d.deck(xc), d.deckP, 0.95, d.z2R); if (s <= d.sDeck) return [S, ...h]; const t = sstep(d.sDeck, d.sDeck + 0.2, s); return [S, lerp3(h[0], B, t), [R[0], R[1], mix(h[1][2], R[2], t)], C]; }
    if (!d.deck) { // glasshouse closes onto the rising shoulder ring at the tail
      const k = clamp(S[2] / 0.35, 0, 1), room = Math.max(0, S[2]);
      B[2] = Math.min(B[2], mix(room * 0.93, S[2] - d.beltIn, k)); R[2] = Math.min(R[2], room * 0.8); B[1] = Math.min(B[1], mix(S[1], R[1], 0.4)); if (B[1] < S[1]) B[1] = S[1]; if (R[1] < B[1]) R[1] = B[1]; if (C[1] < R[1]) C[1] = R[1];
    }
    return [S, B, R, C];
  }
  upper(s: number, v: number, K = this.knots(s)): V3 {
    const d = this.d, inH = s > d.sCowl || (!!d.deck && s < d.sDeck), r1 = inH ? 0.05 : 0.018, r2 = inH ? 0.16 : 0.05;
    const seg = (a: V3, b: V3, t: number, bul: number): V3 => { const q = lerp3(a, b, t); if (bul) { const w = 16 * t * t * (1 - t) * (1 - t) * bul, dy = b[1] - a[1], dz = b[2] - a[2], dx = b[0] - a[0], l = Math.hypot(dx, dy, dz) || 1; const n: V3 = [0, -dz / l, dy / l]; if (Math.abs(dy) > Math.abs(dz) && dy > 0) { q[2] += w * n[2]; q[1] += w * n[1]; } else { const e = Math.hypot(n[1], n[2]) || 1; q[1] += w * n[1] / e; q[2] += w * n[2] / e; } } return q; };
    const lens = [dist(K[0], K[1]), dist(K[1], K[2]), dist(K[2], K[3])], vs = [1, V_B, V_R, 2], bul = [0, inH ? 0 : d.glassBulge * clamp(lens[1] / 0.35, 0, 1), inH ? 0 : d.roofBulge * clamp(lens[2] / 0.4, 0, 1)];
    for (const c of [1, 2] as const) {
      const r = c === 1 ? r1 : r2, a = Math.min(r / (lens[c - 1] || 1), 0.48), b = Math.min(r / (lens[c] || 1), 0.48), va = vs[c] - a * (vs[c] - vs[c - 1]), vb = vs[c] + b * (vs[c + 1] - vs[c]);
      if (v > va && v < vb) { const t = v < vs[c] ? 0.5 * (v - va) / (vs[c] - va) : 0.5 + 0.5 * (v - vs[c]) / (vb - vs[c]); const p = seg(K[c - 1], K[c], 1 - a, bul[c - 1]), q = seg(K[c], K[c + 1], b, bul[c]), u = 1 - t; return [0, 1, 2].map(k => u * u * p[k] + 2 * u * t * K[c][k] + t * t * q[k]) as V3; }
    }
    const c = v < V_B ? 0 : v < V_R ? 1 : 2, t = (v - vs[c]) / (vs[c + 1] - vs[c]);
    const q = seg(K[c], K[c + 1], t, bul[c]);
    if (c === 2 || c === 1) { /* centre is bowed forward: keep a parabola in plan */ if (c === 2) { const bow = K[3][0] - K[2][0]; q[0] = K[2][0] + bow * (1 - (1 - t) * (1 - t)); if (inH || true) { const l = K[3][1] - K[2][1]; q[1] += l * (t * (1 - t)); } } }
    return q;
  }
  raw(s: number, v: number): V3 {
    let m = 1; if (v > 2) { v = 4 - v; m = -m; } if (s > this.sF) { s = 2 * this.sF - s; m = -m; } if (s < this.sR) { s = 2 * this.sR - s; m = -m; }
    const p = v <= 1 ? this.wall(s, this.rowY(s, v)) : this.upper(s, v); if (m < 0) p[2] = -p[2]; return p;
  }
  point(s: number, v: number): Vert {
    const p = this.raw(s, v); let sn = s, vn = v; const lim = v > 1 ? 0.03 : 0; sn = clamp(sn, this.sR + lim, this.sF - lim); vn = Math.max(v, 0.012);
    const es = 0.012, ev = v > 1 ? 0.01 : 0.012; let a = this.raw(sn - es, vn), b = this.raw(sn + es, vn), c = this.raw(sn, vn - ev), e = this.raw(sn, vn + ev);
    const crs = (): V3 => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = e[0] - c[0], wy = e[1] - c[1], wz = e[2] - c[2]; return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]; };
    let n = crs(), l = Math.hypot(...n);
    // Facing: s increases forward, v increases upward. On the right hand flank (+z) cross(ds, dv) = x cross y = +z, outward.
    if (l < 1e-9) { a = this.raw(sn - es * 3, vn); b = this.raw(sn + es * 3, vn); c = this.raw(sn, vn - ev * 3); e = this.raw(sn, vn + ev * 3); n = crs(); l = Math.hypot(...n) || 1; }
    const q: Vert = { x: p[0], y: p[1], z: Math.max(0, p[2]), nx: n[0] / l, ny: n[1] / l, nz: n[2] / l, s, v, af: 0, ar: 0 };
    if (v >= 2 || s >= this.sF || s <= this.sR) { q.z = 0; q.nz = 0; const h = Math.hypot(q.nx, q.ny) || 1; q.nx /= h; q.ny /= h; }
    q.af = this.af(s); q.ar = this.Ltot - q.af; return q;
  }
  /** Wall point in unrolled coordinates: arc distance from the nose (or tail) and height, pushed out by `off`. */
  at(a: number, y: number, off = 0, rear = false): V3 { const q = this.vat(a, y, rear); return [q.x + q.nx * off, q.y + q.ny * off, q.z + q.nz * off]; }
  vat(a: number, y: number, rear = false): Vert {
    const s = this.sAt(a, rear), d = this.d, ys = [d.low(s), d.sill(s), d.crs(s), d.chr(s), d.shl(s)], vs = [V_LOW, V_SILL, V_CRS, V_CHR, 1]; let v = 1;
    for (let i = 0; i < 4; i++) if (y <= ys[i + 1]) { v = mix(vs[i], vs[i + 1], clamp((y - ys[i]) / (ys[i + 1] - ys[i]), 0, 1)); break; }
    return this.point(s, v);
  }
  grid(st: number[], vs: number[]): Skin {
    const o: Skin = { v: [], t: [] }, J = vs.length; for (const s of st) for (const v of vs) o.v.push(this.point(s, v));
    // stations run rear to front
    for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < J - 1; j++) {
      const a = i * J + j, b = a + 1, c = a + J, e = c + 1, dg = (p: number, q: number) => Math.hypot(o.v[p].x - o.v[q].x, o.v[p].y - o.v[q].y, o.v[p].z - o.v[q].z);
      const tri = (p: number, q: number, r: number) => { if (dg(p, q) > 1e-5 && dg(q, r) > 1e-5 && dg(p, r) > 1e-5) o.t.push(p, q, r); };
      if (dg(a, e) <= dg(b, c)) { tri(a, c, e); tri(a, e, b); } else { tri(a, c, b); tri(b, c, e); }
    }
    return o;
  }
}
function lerp3(a: V3, b: V3, t: number): V3 { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
function dist(a: V3, b: V3) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }

// ---- skin operations ---------------------------------------------------------------------------
function lerpV(a: Vert, b: Vert, t: number): Vert {
  const m = (k: keyof Vert) => a[k] + (b[k] - a[k]) * t; let nx = m('nx'), ny = m('ny'), nz = m('nz'); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  return { x: m('x'), y: m('y'), z: m('z'), nx, ny, nz, s: m('s'), v: m('v'), af: m('af'), ar: m('ar') };
}
/** Split edges longer than `len` that touch the zero contour of f, conforming across neighbours. */
export function refine(S: Surface, k: Skin, f: Fn, len: number, passes = 2): Skin {
  let cur = k;
  for (let p = 0; p < passes; p++) {
    const fv = cur.v.map(f), out: Skin = { v: cur.v.slice(), t: [] }, mid = new Map<number, number>(), N = cur.v.length;
    const m = (a: number, b: number): number => {
      const key = a < b ? a * N + b : b * N + a, hit = mid.get(key); if (hit !== undefined) return hit;
      const A = cur.v[a], B = cur.v[b], l = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z); let id = -1;
      if (l > len && Math.min(Math.abs(fv[a]), Math.abs(fv[b])) < l * 0.6) { id = out.v.length; const g = lerpV(A, B, 0.5); const q = S.point(g.s, g.v); out.v.push(Math.hypot(q.x - g.x, q.y - g.y, q.z - g.z) < l * 0.2 ? q : g); }
      mid.set(key, id); return id;
    };
    for (let t = 0; t < cur.t.length; t += 3) {
      const a = cur.t[t], b = cur.t[t + 1], c = cur.t[t + 2], ab = m(a, b), bc = m(b, c), ca = m(c, a), n = +(ab >= 0) + +(bc >= 0) + +(ca >= 0);
      if (!n) out.t.push(a, b, c);
      else if (n === 3) out.t.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
      else { // fan variants
        const r = (x: number, y: number, z: number, xy: number, yz: number, zx: number) => {
          if (xy >= 0 && yz < 0 && zx < 0) out.t.push(x, xy, z, xy, y, z);
          else if (xy >= 0 && yz >= 0 && zx < 0) out.t.push(xy, y, yz, x, xy, yz, x, yz, z);
          else return false; return true;
        };
        r(a, b, c, ab, bc, ca) || r(b, c, a, bc, ca, ab) || r(c, a, b, ca, ab, bc);
      }
    }
    cur = out;
  }
  return cur;
}
/** Cut along f = 0. Returns [inside (f < 0), outside]. */
export function split(k: Skin, f: Fn): [Skin, Skin] {
  const N = k.v.length, fv = new Float64Array(N); let any = false; for (let i = 0; i < N; i++) { fv[i] = f(k.v[i]); if (Math.abs(fv[i]) < 1e-6) fv[i] = 1e-6; if (fv[i] < 0) any = true; }
  if (!any) return [{ v: [], t: [] }, k];
  const v = k.v.slice(), cut = new Map<number, number>();
  const x = (a: number, b: number) => {
    const key = a < b ? a * N + b : b * N + a, h = cut.get(key); if (h !== undefined) return h;
    let t0 = 0, t1 = 1, f0 = fv[a], f1 = fv[b], q = k.v[a]; for (let i = 0; i < 4; i++) { const t = t0 + (t1 - t0) * f0 / (f0 - f1); q = lerpV(k.v[a], k.v[b], t); const g = f(q); if (Math.abs(g) < 1e-5) break; if (g < 0 === f0 < 0) { t0 = t; f0 = g; } else { t1 = t; f1 = g; } }
    const id = v.length; v.push(q); cut.set(key, id); return id;
  };
  const I: number[] = [], O: number[] = [];
  for (let t = 0; t < k.t.length; t += 3) {
    const q = [k.t[t], k.t[t + 1], k.t[t + 2]], neg = q.map(i => fv[i] < 0), n = +neg[0] + +neg[1] + +neg[2];
    if (n === 3) I.push(...q); else if (n === 0) O.push(...q);
    else {
      const lone = n === 1 ? neg.indexOf(true) : neg.indexOf(false), a = q[lone], b = q[(lone + 1) % 3], c = q[(lone + 2) % 3], ab = x(a, b), ac = x(a, c);
      const [L, R] = n === 1 ? [I, O] : [O, I]; L.push(a, ab, ac); R.push(ab, b, c, ab, c, ac);
    }
  }
  return [compact({ v, t: I }), compact({ v, t: O })];
}
function compact(k: Skin): Skin {
  const m = new Int32Array(k.v.length).fill(-1), v: Vert[] = [], t: number[] = [];
  for (let i = 0; i < k.t.length; i += 3) {
    const [a, b, c] = [k.v[k.t[i]], k.v[k.t[i + 1]], k.v[k.t[i + 2]]];
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, wx = c.x - a.x, wy = c.y - a.y, wz = c.z - a.z; if (Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) < 1e-9) continue;
    for (let q = 0; q < 3; q++) { const o = k.t[i + q]; if (m[o] < 0) { m[o] = v.length; v.push(k.v[o]); } t.push(m[o]); }
  }
  return { v, t };
}
export function join(a: Skin, b: Skin): Skin { const n = a.v.length; return { v: a.v.concat(b.v), t: a.t.concat(b.t.map(q => q + n)) }; }
export function prim(k: Skin, off = 0, flip = false): Prim {
  const g: Prim = { p: [], n: [], i: [] }, s = flip ? -1 : 1; for (const q of k.v) { g.p.push(q.x + q.nx * off, q.y + q.ny * off, q.z + (q.z === 0 ? 0 : q.nz * off)); g.n.push(q.nx * s, q.ny * s, q.nz * s); }
  if (flip) for (let i = 0; i < k.t.length; i += 3) g.i.push(k.t[i], k.t[i + 2], k.t[i + 1]); else g.i = k.t.slice(); return g;
}
/** Side walls on every open edge from offset d0 to d1. Faces the inside of the region, or outward when `out`. */
export function rim(k: Skin, d0: number, d1: number, out = false, dir?: (q: Vert) => V3, keep?: (a: Vert, b: Vert) => boolean): Prim {
  const N = k.v.length, e = new Map<number, [number, number] | null>();
  for (let t = 0; t < k.t.length; t += 3) for (let q = 0; q < 3; q++) { const a = k.t[t + q], b = k.t[t + (q + 1) % 3], r = e.get(b * N + a); if (r) e.set(b * N + a, null); else e.set(a * N + b, [a, b]); }
  const g: Prim = { p: [], n: [], i: [] };
  for (const h of e.values()) {
    if (!h) continue; let A = k.v[h[0]], B = k.v[h[1]]; if (Math.abs(A.z) < 1e-6 && Math.abs(B.z) < 1e-6) continue; if (keep && !keep(A, B)) continue; if (out) [A, B] = [B, A];
    const P = (q: Vert, d: number): V3 => { const n = dir ? dir(q) : [q.nx, q.ny, q.nz]; return [q.x + n[0] * d, q.y + n[1] * d, q.z + n[2] * d]; };
    const a = P(A, d0), b = P(B, d0), c = P(B, d1), f = P(A, d1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [f[0] - a[0], f[1] - a[1], f[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l < 1e-12) continue; const base = g.p.length / 3;
    g.p.push(...a, ...b, ...c, ...f); for (let q = 0; q < 4; q++) g.n.push(n[0] / l, n[1] / l, n[2] / l); g.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return g;
}
export const smax = (a: number, b: number, k: number) => { const h = clamp(0.5 + 0.5 * (a - b) / k, 0, 1); return mix(b, a, h) + k * h * (1 - h); };

// ---- styles --------------------------------------------------------------------------------------
export const ST = {
  paint: { c: 0xffffff, r: 0.3, m: 0, p: 1 } as Sty,
  black: { c: 0x0b0c0d, r: 0.62 } as Sty, gloss: { c: 0x060708, r: 0.12 } as Sty, seal: { c: 0x08090a, r: 0.75 } as Sty, gap: { c: 0x020203, r: 0.95 } as Sty,
  chrome: { c: 0xd8dbde, r: 0.16, m: 1 } as Sty, satin: { c: 0x9ea3a8, r: 0.34, m: 1 } as Sty, dark: { c: 0x1a1c1f, r: 0.5, m: 0.6 } as Sty, under: { c: 0x0a0a0b, r: 0.95 } as Sty,
  liner: { c: 0x050506, r: 1 } as Sty,
};
export interface Parts {
  paint: Buf; trim: Buf; glass: Buf; lens: Buf; inner: Buf;
  head: Buf; tail: Buf; brake: Buf; ind: Buf; rev: Buf; // ind holds the right hand side only (+z)
}
export const newParts = (): Parts => ({ paint: new Buf(), trim: new Buf(), glass: new Buf(), lens: new Buf(), inner: new Buf(), head: new Buf(), tail: new Buf(), brake: new Buf(), ind: new Buf(), rev: new Buf() });
export { curve, outline, sdPoly, rbox, sphere, tube, box, T, along, xf, latheZ, surf, lin };
export const VROW = { V_LOW, V_SILL, V_CRS, V_CHR, V_B, V_R };
export type { V2 };
