import * as THREE from 'three';
import { COLUMN, heightOf, type AdPlace } from '../core/boardsAds';

/** Steel of the billboards. f is the way of the reader, y is up, r is to the right. Everything of one place goes into one list of corners, so all boards around the player are one draw call. */
type V3 = [f: number, y: number, r: number]; type Rgb = readonly [number, number, number];
const STEEL: Rgb = [.30, .32, .34], DARK: Rgb = [.045, .05, .055], GALV: Rgb = [.44, .46, .47], CONC: Rgb = [.40, .38, .34], BACK: Rgb = [.20, .22, .24], ALU: Rgb = [.55, .56, .57], LAMP: Rgb = [1, .95, .84];

export class Steel {
  p: number[] = []; n: number[] = []; c: number[] = []; /** light at night, roughness */ k: number[] = []; private co = 1; private si = 0; private dx = 0; private dy = 0; private dz = 0;
  /** origin of the mesh, metres of the map */ constructor(private ox: number, private oy: number) {}
  at(q: AdPlace) { this.co = Math.cos(q.h); this.si = Math.sin(q.h); this.dx = q.x - this.ox; this.dy = q.y - this.oy; this.dz = 0; }
  map([f, y, r]: V3): V3 { return [this.co * f + this.si * r + this.dx, y + this.dz, -this.si * f + this.co * r - this.dy]; }
  quad(a: V3, b: V3, c: V3, d: V3, col: Rgb, lit = 0, rough = .5) {
    const A = this.map(a), B = this.map(b), C = this.map(c), D = this.map(d), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (const q of [A, B, C, A, C, D]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...col); this.k.push(lit, rough); }
  }
  /** A bar from a to b with a square section. */
  bar(a: V3, b: V3, w: number, h: number, col: Rgb, lit = 0, rough = .5) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, t = d.map(v => v / L), up = Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]], m = Math.hypot(...x) || 1; for (let i = 0; i < 3; i++) x[i] /= m; const y = [x[1] * t[2] - x[2] * t[1], x[2] * t[0] - x[0] * t[2], x[0] * t[1] - x[1] * t[0]];
    const ring = (q: V3) => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => [0, 1, 2].map(k => q[k] + x[k] * i * w / 2 + y[k] * j * h / 2) as V3), P = ring(a), Q = ring(b); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(P[j], P[i], Q[i], Q[j], col, lit, rough); } this.quad(P[0], P[1], P[2], P[3], col, lit, rough); this.quad(Q[3], Q[2], Q[1], Q[0], col, lit, rough);
  }
  /** A box given by its ends. */
  box(f0: number, f1: number, y0: number, y1: number, r0: number, r1: number, col: Rgb, lit = 0, rough = .5) {
    const q = (f: number, y: number, r: number): V3 => [f, y, r]; this.quad(q(f0, y0, r0), q(f0, y0, r1), q(f0, y1, r1), q(f0, y1, r0), col, lit, rough); this.quad(q(f1, y0, r1), q(f1, y0, r0), q(f1, y1, r0), q(f1, y1, r1), col, lit, rough); this.quad(q(f1, y0, r0), q(f0, y0, r0), q(f0, y1, r0), q(f1, y1, r0), col, lit, rough); this.quad(q(f0, y0, r1), q(f1, y0, r1), q(f1, y1, r1), q(f0, y1, r1), col, lit, rough); this.quad(q(f0, y1, r0), q(f0, y1, r1), q(f1, y1, r1), q(f1, y1, r0), col, lit, rough); this.quad(q(f1, y0, r0), q(f1, y0, r1), q(f0, y0, r1), q(f0, y0, r0), col, lit, rough);
  }
  /** Round column, wide at the foot. */
  tube(f: number, r: number, y0: number, y1: number, a: number, b: number, n: number, col: Rgb, rough = .5) {
    const at = (i: number, y: number, R: number): V3 => [f + Math.cos(i / n * Math.PI * 2) * R, y, r + Math.sin(i / n * Math.PI * 2) * R]; for (let i = 0; i < n; i++) { this.quad(at(i + 1, y0, a), at(i, y0, a), at(i, y1, b), at(i + 1, y1, b), col, 0, rough); if (n < 9) continue; /* smooth */ const o = this.n.length - 18; [i + 1, i, i, i + 1, i, i + 1].forEach((k, j) => { const e = k / n * Math.PI * 2, F = Math.cos(e), R = Math.sin(e); this.n[o + j * 3] = this.co * F + this.si * R; this.n[o + j * 3 + 1] = 0; this.n[o + j * 3 + 2] = -this.si * F + this.co * R; }); }
    for (let i = 1; i < n - 1; i++) this.quad(at(0, y1, b), at(i + 1, y1, b), at(i, y1, b), at(0, y1, b), col, 0, rough);
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aSteel', new THREE.Float32BufferAttribute(this.k, 2)); g.computeBoundingSphere(); return g; }
}

/** Where a picture lies in front of its box, metres towards the reader. */
export const FRONT: Record<AdPlace['k'], number> = { pole: -.42, gantry: -.42, screen: -.62, city: -.1, wall: -.07 };
/** Everything of a place but its picture. fine: bolts, ladder, grating and lamps with arms. */
export function build(s: Steel, q: AdPlace, fine: boolean) {
  s.at(q); const w = q.w, h = heightOf(q), u = q.u, W = w / 2;
  if (q.k === 'city') {
    const z = q.z, t = u + h; if (fine) { s.box(-.26, .26, z - .1, z + .06, -.8, .8, CONC, 0, .9); for (const r of [-.7, .7]) for (const f of [-.18, .18]) s.box(f - .025, f + .025, z + .06, z + .09, r - .025, r + .025, GALV); }
    s.box(-.07, .07, z, u - .1, -W - .02, -W + .16, ALU, 0, .35); s.box(-.07, .07, z, u - .1, W - .16, W + .02, ALU, 0, .35); s.box(-.092, .092, u - .13, t + .13, -W - .1, W + .1, ALU, 0, .3); s.box(-.12, .12, t + .13, t + .2, -W - .13, W + .13, DARK, 0, .4);
    for (const f of [-1, 1]) { const e = f * .094; s.box(Math.min(e, e + f * .012), Math.max(e, e + f * .012), u - .03, u, -W, W, DARK); s.box(Math.min(e, e + f * .012), Math.max(e, e + f * .012), t, t + .03, -W, W, DARK); } return;
  }
  if (q.k === 'wall') {
    for (const [a, b] of [[u - .14, u], [u + h, u + h + .14]]) s.box(-.09, .06, a, b, -W - .14, W + .14, STEEL); for (const [a, b] of [[-W - .14, -W], [W, W + .14]]) s.box(-.09, .06, u, u + h, a, b, STEEL); s.box(-.03, .03, u, u + h, -W, W, DARK, 0, .8);
    for (const y of [u + .5, u + h / 2, u + h - .5]) for (const r of [-W + .4, 0, W - .4]) s.bar([.03, y, r], [.5, y, r], .1, .1, GALV); for (const r of fine ? [-W * .75, -W * .25, W * .25, W * .75] : [-W * .5, W * .5]) lamp(s, [0, u + h + .1, r], [-1.3, u + h + .75, r], -1, fine); return;
  }
  const lcd = q.k === 'screen', d = lcd ? .55 : .36, b = lcd ? .28 : .16, y0 = u - b, y1 = u + h + b;
  // The box: a dark frame, a grey back with ribs and two beams.
  s.box(-d - .04, d, y0, y1, -W - b, W + b, lcd ? DARK : STEEL, 0, lcd ? .7 : .45); s.box(d, d + .02, y0 + .12, y1 - .12, -W - b + .12, W + b - .12, BACK, 0, .75); if (fine) for (let r = -W + .5; r < W; r += 1) s.box(d + .02, d + .09, y0 + .16, y1 - .16, r - .05, r + .05, BACK, 0, .7); if (lcd) for (let i = 0; i < 4; i++) s.box(d + .02, d + .1, y0 + .7 + i * .5, y0 + .9 + i * .5, W * .35, W * .8, DARK, 0, .9);
  if (!lcd) { // Catwalk below the picture with a rail, and lamps on arms.
    s.box(-1.25, -.42, u - .34, u - .28, -W - .1, W + .1, GALV, 0, .8); if (fine) { const n = Math.ceil(w / 1.75); for (let i = 0; i <= n; i++) { const r = -W + w * i / n; s.bar([-1.22, u - .3, r], [-1.22, u + .16, r], .045, .045, GALV); s.bar([-.42, u - .34, r], [-1.2, u - .34, r], .08, .06, STEEL); } for (const y of [u - .06, u + .16]) s.bar([-1.22, y, -W - .05], [-1.22, y, W + .05], .04, .04, GALV); }
    for (let i = 0, n = fine ? 5 : 3; i < n; i++) { const r = -W + w * (i + .5) / n; lamp(s, [-1.2, u - .3, r], [-1.62, u - .16, r], 1, fine); }
  }
  if (q.legs) {
    const [L, R] = [q.legs[0][0], q.legs[q.legs.length - 1][0]]; for (const [r, z] of q.legs) { s.bar([d + .5, z - .4, r], [d + .5, y1 - .3, r], .42, .42, GALV, 0, .4); s.box(d + .1, d + .9, z - .3, z + .12, r - .42, r + .42, CONC, 0, .9); if (fine) for (const a of [-.3, .3]) for (const c of [-.3, .3]) s.box(d + .5 + a - .04, d + .5 + a + .04, z + .12, z + .2, r + c - .04, r + c + .04, GALV); }
    for (const y of [u + .7, y1 - .7]) for (const f of [d + .28, d + .72]) s.bar([f, y, L], [f, y, R], .16, .16, GALV, 0, .4); const n = Math.max(4, Math.round((R - L) / 2.4)), H = y1 - u - 1.4; for (let i = 0; i < n; i++) { const a = L + (R - L) * i / n, c = L + (R - L) * (i + 1) / n; s.bar([d + .72, u + .7 + (i % 2 ? H : 0), a], [d + .72, u + .7 + (i % 2 ? 0 : H), c], .09, .09, GALV, 0, .4); if (fine) s.bar([d + .28, u + .7, a], [d + .72, u + .7, c], .06, .06, GALV, 0, .4); } return;
  }
  const f = d + COLUMN + .12, g = q.z, n = fine ? 18 : 8; s.tube(f, 0, g - .6, y0 + (y1 - y0) * .72, COLUMN, COLUMN * .84, n, lcd ? DARK : GALV, .42); s.tube(f, 0, g - .6, g + .35, 1.05, .98, n, CONC, .9);
  if (fine) { s.tube(f, 0, g + .35, g + .42, .86, .86, n, STEEL); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, F = f + Math.cos(a) * .72, R = Math.sin(a) * .72; s.box(F - .045, F + .045, g + .42, g + .53, R - .045, R + .045, GALV); s.bar([F, g + .42, R], [f + Math.cos(a) * .52, g + 1, Math.sin(a) * .52], .02, .16, STEEL); } }
  for (const y of [y0 + h * .28, y0 + h * .68]) { s.box(d + .02, d + .3, y - .14, y + .14, -W + .3, W - .3, STEEL); s.box(d + .02, f, y - .2, y + .2, -.75, .75, STEEL); } if (fine) for (const r of [-1, 1]) for (const y of [y0 + h * .28, y0 + h * .68]) s.bar([f, y0 - .9, 0], [d + .2, y, r * W * .62], .14, .14, STEEL);
  if (fine) { const F = f + COLUMN + .22; for (const r of [-.22, .22]) s.bar([F, g + 2.6, r], [F, y0 + h * .7, r], .05, .05, GALV); for (let y = g + 2.8; y < y0 + h * .7; y += .36) s.bar([F, y, -.22], [F, y, .22], .03, .03, GALV); for (let y = g + 3; y < y0; y += 2.4) s.bar([f + COLUMN * .8, y, 0], [F, y, 0], .05, .05, GALV); s.box(f - COLUMN - .16, f - COLUMN + .05, g + 1.3, g + 2, -.24, .24, BACK, 0, .6); }
}
/** Flood light on an arm. up 1: it stands below the picture and looks up. */
function lamp(s: Steel, a: V3, b: V3, up: 1 | -1, fine: boolean) { s.bar(a, b, .06, .06, STEEL); const [f, y, r] = b; s.box(f - .14, f + .14, y - .07, y + .07, r - .24, r + .24, DARK, 0, .5); s.box(f - .08, f + .16, y + (up > 0 ? .07 : -.085), y + (up > 0 ? .085 : -.07), r - .2, r + .2, LAMP, 3); if (fine) s.bar([f + .02, y, r], [f + .02, y - up * .16, r], .12, .3, DARK); }

/** The faces with a picture: four corners each, with the picture coordinates of a cell [x, y from below, width, height]. aLook: light from lamps (0) or from behind (1), height on the face. */
export function faces(s: Steel, l: readonly { q: AdPlace; back?: boolean; cell: readonly number[] }[]): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], t: number[] = [], k: number[] = [], ix: number[] = []; for (const { q, back, cell: [x, y, w, h] } of l) {
    s.at(q); const W = q.w / 2, H = heightOf(q), f = FRONT[q.k] * (back ? -1 : 1), g = back ? -1 : 1, o = p.length / 3, lit = q.k === 'city' || q.k === 'screen' ? 1 : 0, a = Math.cos(q.h), b = Math.sin(q.h); // packed pictures begin at the top
    for (const [r, v] of [[-W, 0], [W, 0], [W, 1], [-W, 1]]) { p.push(...s.map([f, q.u + v * H, r * g])); n.push(-a * g, 0, b * g); t.push(x + (r > 0 ? w : 0), 1 - y - v * h); k.push(lit, v); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); G.setAttribute('aLook', new THREE.Float32BufferAttribute(k, 2)); G.setIndex(ix); G.computeBoundingSphere(); return G;
}
export const FULL = [0, 0, 1, 1] as const;
