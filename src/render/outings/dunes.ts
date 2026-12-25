/** Dunes south of Al Lahbab: the height of the sand, and the way of the safari cars over it. Pure numbers, no three.js, so tests can read them.
 *  The map knows the desert in steps of 25 m. That is too coarse for dunes, so this field lays its own dunes over the real hills and ends at zero at its edge. */

/** Middle of the field in map metres. No road, track or building lies closer than 900 m. */
export const DUNES = { x: 29000, y: -26800, half: 512 } as const;
/** Flat places: the stop at the edge of the dunes, the shoulder below the crest, the camp. Metres from the middle, radius, height above the hills there (0 = as high as the dune). */
export const FLATS = { edge: { x: -330, y: 330, r: 17, up: 1.2 }, crest: { x: 123, y: -151, r: 8, up: 0 }, camp: { x: 268, y: -318, r: 44, up: 1.4 } } as const;

const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v, mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (i: number, j: number) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** Smooth noise from 0 to 1. */
export function noise(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v; }

/** One dune seen from the side: a long rise with the wind, a sharp crest, a steep slip face. */
const CREST = .74;
export function profile(s: number) { if (s < CREST) { const a = s / CREST; return a * a * (3 - 2 * a) * .62 + a * .38; } const b = 1 - (s - CREST) / (1 - CREST); return b * (.55 + .45 * b); }
/** 1 inside the field, 0 at its edge. */
export const inside = (x: number, y: number) => step(0, 130, DUNES.half - 6 - Math.max(Math.abs(x), Math.abs(y)) - 26 * noise(x * .02 + 5, y * .02)) ;
/** Height of the dunes over the hills, metres from the middle of the field. The wind comes from the north-west. */
export function dune(x: number, y: number) {
  const u = x * .766 - y * .643, v = x * .643 + y * .766; // u runs with the wind, v along the crests
  const w = (noise(v * .0085 + 3, u * .004) - .5) * 1.5 + (noise(v * .026 + 11, u * .012) - .5) * .42, big = noise(x * .0062 + 40, y * .0062 + 9), a = 1.6 + 8.4 * step(.22, .78, big), p = u / 84 + w, h = profile(p - Math.floor(p)) * a;
  const w2 = (noise(v * .03 + 70, u * .02) - .5) * 1.9, q = u / 23 + w2, small = profile(q - Math.floor(q)) * .85 * step(.35, .75, noise(x * .021 + 8, y * .021)) * (1 - step(4, 9, h));
  return h + small + (noise(x * .035, y * .035) - .5) * .9 + .9;
}

/** The finished ground: real hills, dunes, flat places. Reads the terrain of the map once and keeps a square grid. */
export class Field {
  readonly n: number; readonly h: Float32Array; readonly max: number;
  constructor(terrain: (x: number, y: number) => number, readonly cell = 1) {
    const n = this.n = Math.round(DUNES.half * 2 / cell) + 1, H = this.h = new Float32Array(n * n), G = 25, m = Math.ceil(DUNES.half * 2 / G) + 5, z = new Float32Array(m * m), g0 = -DUNES.half - 2 * G; let max = -1e9;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) z[j * m + i] = terrain(DUNES.x + g0 + i * G, DUNES.y + g0 + j * G);
    // A cubic spline takes the corners out of the 25 m steps.
    const B = (t: number) => { const s = 1 - t; return [s * s * s / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (3 * s * s * s - 6 * s * s + 4) / 6, t * t * t / 6]; }, W: { i: number; b: number[] }[] = []; for (let i = 0; i < n; i++) { const q = (i * cell - DUNES.half - g0) / G, k = Math.floor(q); W.push({ i: k - 1, b: B(q - k) }); }
    const hills = (ix: number, iy: number) => { const a = W[ix], b = W[iy]; let s = 0; for (let r = 0; r < 4; r++) { const o = (b.i + r) * m + a.i; s += b.b[r] * (a.b[0] * z[o] + a.b[1] * z[o + 1] + a.b[2] * z[o + 2] + a.b[3] * z[o + 3]); } return s; };
    const flats = Object.values(FLATS).map(f => ({ ...f, z: hills(Math.round((f.x + DUNES.half) / cell), Math.round((f.y + DUNES.half) / cell)) + (f.up || dune(f.x, f.y)) }));
    for (let j = 0; j < n; j++) { const y = j * cell - DUNES.half; for (let i = 0; i < n; i++) {
      const x = i * cell - DUNES.half, k = inside(x, y), t = terrain(DUNES.x + x, DUNES.y + y); let h = t;
      if (k > 0) { h = hills(i, j) + dune(x, y); for (const f of flats) { const d = Math.hypot(x - f.x, y - f.y); if (d < f.r * 2.6) h = mix(f.z, h, step(f.r, f.r * 2.6, d)); } h = mix(t, Math.max(h, t + .25), k); }
      H[j * n + i] = h; if (h > max) max = h;
    } } this.max = max; this.rest();
  }
  /** Sand never lies steeper than about 33 degrees. What is steeper slides down a little at a time. */
  private rest() {
    const { n, h, cell } = this, lim = .66 * cell; for (let k = 0; k < 14; k++) { let moved = 0; for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const o = j * n + i; for (const q of [o + 1, o + n]) { const d = h[o] - h[q]; if (d > lim) { const m = (d - lim) * .45; h[o] -= m; h[q] += m; moved++; } else if (d < -lim) { const m = (-d - lim) * .45; h[o] += m; h[q] -= m; moved++; } } } if (!moved) break; }
  }
  /** Height at metres from the middle. The same two triangles as the picture would need are close enough: the cells are small. */
  at(x: number, y: number) { const n = this.n, u = clamp((x + DUNES.half) / this.cell, 0, n - 1.001), v = clamp((y + DUNES.half) / this.cell, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * n + i, H = this.h; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + n] * (1 - a) + H[o + n + 1] * a) * b; }
  slope(x: number, y: number, e = 1.5): [number, number] { return [(this.at(x + e, y) - this.at(x - e, y)) / (2 * e), (this.at(x, y + e) - this.at(x, y - e)) / (2 * e)]; }
}

/** Corner points of the way in metres from the middle: from the edge over the crest to the camp. Found with a search that keeps pitch, roll and curves in the range a safari car takes. */
export const WAY: readonly (readonly [number, number])[] = [[-330, 330], [-322, 300], [-307, 264], [-297, 235], [-286, 213], [-240, 115], [-223, 77], [-166, 39], [-40, 39], [-24, 18], [-3, -34], [-48, -75], [-56, -93], [-40, -131], [-15, -133], [40, -57], [102, -73], [127, -123], [123, -151], [119, -247], [126, -261], [153, -279], [206, -293], [240, -290]];
/** Index of the photo stop in WAY. */
export const STOP = 18;
export interface At { x: number; y: number; /** heading, counter-clockwise from east */ h: number; /** curve, 1 / radius, left is positive */ k: number }
/** A smooth line through the corner points, one sample for each metre. */
export class Way {
  readonly p: Float64Array; readonly n: number; readonly len: number; /** metres from the start to the photo stop */ readonly stop: number;
  constructor(pts: readonly (readonly [number, number])[] = WAY, stop = STOP) {
    const q: number[] = [], at = (i: number) => pts[clamp(i, 0, pts.length - 1)]; let sx = 0; const raw: [number, number, number][] = [[pts[0][0], pts[0][1], 0]];
    for (let i = 0; i < pts.length - 1; i++) {
      let a = at(i - 1), d = at(i + 2); const b = at(i), c = at(i + 1); if (i === 0) a = [2 * b[0] - c[0], 2 * b[1] - c[1]]; if (i === pts.length - 2) d = [2 * c[0] - b[0], 2 * c[1] - b[1]];
      const T = (m: readonly number[], n: readonly number[]) => Math.sqrt(Math.hypot(m[0] - n[0], m[1] - n[1])), t1 = T(a, b), t2 = t1 + T(b, c), t3 = t2 + T(c, d);
      for (let k = 1; k <= 60; k++) { const t = t1 + (t2 - t1) * k / 60, e = [0, 1].map(j => { const A1 = (t1 - t) / t1 * a[j] + t / t1 * b[j], A2 = (t2 - t) / (t2 - t1) * b[j] + (t - t1) / (t2 - t1) * c[j], A3 = (t3 - t) / (t3 - t2) * c[j] + (t - t2) / (t3 - t2) * d[j], B1 = (t2 - t) / t2 * A1 + t / t2 * A2, B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; return (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2; }); const l = raw[raw.length - 1]; raw.push([e[0], e[1], l[2] + Math.hypot(e[0] - l[0], e[1] - l[1])]); }
      if (i + 1 === stop) sx = raw[raw.length - 1][2];
    }
    const L = raw[raw.length - 1][2]; let j = 0; for (let s = 0; s <= L; s++) { while (raw[j + 1][2] < s) j++; const a = raw[j], b = raw[j + 1], t = (s - a[2]) / Math.max(1e-9, b[2] - a[2]); q.push(mix(a[0], b[0], t), mix(a[1], b[1], t)); }
    this.p = Float64Array.from(q); this.n = q.length / 2; this.len = this.n - 1; this.stop = sx;
  }
  at(s: number): At {
    const { p, n } = this, g = (v: number, o: number) => { v = clamp(v, 0, n - 1.0001); const i = v | 0; return mix(p[i * 2 + o], p[i * 2 + 2 + o], v - i); }, c = clamp(s, 0, n - 1), e = 3, a = [g(c - e, 0), g(c - e, 1)], b = [g(c + e, 0), g(c + e, 1)], h = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const H = (v: number) => { const x = clamp(v, 1, n - 2); return Math.atan2(g(x + 1, 1) - g(x - 1, 1), g(x + 1, 0) - g(x - 1, 0)); }; let d = H(c + e) - H(c - e); d = Math.atan2(Math.sin(d), Math.cos(d)); return { x: g(c, 0), y: g(c, 1), h, k: d / (2 * e) };
  }
}
