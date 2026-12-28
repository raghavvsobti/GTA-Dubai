/** The helicopter, the barrier and the cone of the police, built from simple shapes: x ahead, y up, z to the right, metres. No emblem, only the plain word.
 *  Only the art pipeline uses this file, the game reads police_kit.glb. */
import type * as THREE from 'three';
import letters from './lettering.json';
import { along, box, Buf, cyl, loft as raw, rbox, sphere, T, tube, type Prim, type Sty, type V3 } from './geo';
import { FAN, HUB, LAMP, ROTOR } from '../police/places';

const WHITE: Sty = { c: 0xeceeed, r: .32 }, GREEN: Sty = { c: 0x0a6b3c, r: .34 }, LIME: Sty = { c: 0x7fb23a, r: .34 }, DARK: Sty = { c: 0x16181b, r: .6 }, GLASS: Sty = { c: 0x0b1115, r: .06 }, STEEL: Sty = { c: 0x8d9296, r: .35, m: .8 };
/** Parts that move or shine: 1 main rotor, 2 tail rotor, 3 red and 4 blue flashing lamp, 5 left and 6 right position lamp, 7 white flash, 8 search lamp. */
const MAIN = 1, TAIL = 2;

/** The hull at x: height of its middle, half height and half width. */
const RINGS: [number, number, number, number][] = [[4.12, 1.32, .05, .05], [4.04, 1.33, .22, .24], [3.85, 1.36, .38, .42], [3.45, 1.44, .60, .66], [2.9, 1.58, .81, .86], [2.3, 1.74, .99, .99], [1.6, 1.86, 1.10, 1.05], [.8, 1.90, 1.13, 1.06], [0, 1.92, 1.12, 1.06], [-.8, 1.95, 1.08, 1.02], [-1.6, 2.04, .97, .92], [-2.3, 2.20, .77, .74], [-2.9, 2.38, .55, .52], [-3.5, 2.52, .37, .34], [-4.3, 2.62, .27, .24], [-5.5, 2.72, .22, .19], [-6.6, 2.80, .19, .16], [-7.0, 2.82, .17, .14]];
const at = (x: number) => { let i = 0; while (i < RINGS.length - 2 && RINGS[i + 1][0] > x) i++; const a = RINGS[i], b = RINGS[i + 1], u = Math.max(0, Math.min(1, (a[0] - x) / (a[0] - b[0]))), k = u; return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k] as const; };
/** A closed shape whose faces look out, whatever way its rings run. */
function loft(rings: V3[][], o: { caps?: boolean; deg?: number } = {}): Prim {
  const g = raw(rings, o), p = g.p; let v = 0; for (let t = 0; t < g.i.length; t += 3) { const [a, b, c] = [g.i[t] * 3, g.i[t + 1] * 3, g.i[t + 2] * 3]; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); }
  if (v < 0) { for (let t = 0; t < g.i.length; t += 3) { const q = g.i[t + 1]; g.i[t + 1] = g.i[t + 2]; g.i[t + 2] = q; } g.n = g.n.map(q => -q); } return g;
}
/** Side of the hull at a height, as half width. */
const side = (x: number, y: number) => { const [m, h, w] = at(x), t = Math.min(1, Math.abs(y - m) / h); return w * Math.pow(1 - Math.pow(t, 2.6), 1 / 2.6); };
/** Cuts every triangle along f = 0, so that a colour ends on a clean line. */
function split(g: Prim, f: (x: number, y: number, z: number) => number): Prim {
  const o: Prim = { p: [...g.p], n: [...g.n], i: [] }, v = Array.from({ length: g.p.length / 3 }, (_, i) => { const q = f(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]); return Math.abs(q) < 1e-4 ? 0 : q; }), mid = new Map<string, number>();
  const cut = (a: number, b: number) => { const k = a < b ? `${a}/${b}` : `${b}/${a}`; let q = mid.get(k); if (q === undefined) { const t = v[a] / (v[a] - v[b]); q = o.p.length / 3; mid.set(k, q); for (let c = 0; c < 3; c++) o.p.push(g.p[a * 3 + c] + (g.p[b * 3 + c] - g.p[a * 3 + c]) * t); const n = [0, 1, 2].map(c => g.n[a * 3 + c] + (g.n[b * 3 + c] - g.n[a * 3 + c]) * t), l = Math.hypot(...n) || 1; o.n.push(...n.map(w => w / l)); } return q; };
  for (let t = 0; t < g.i.length; t += 3) { const T3 = [g.i[t], g.i[t + 1], g.i[t + 2]], s = T3.map(i => Math.sign(v[i])); if (!(s.includes(1) && s.includes(-1))) { o.i.push(...T3); continue; } const parts: number[][] = [[], []]; for (let k = 0; k < 3; k++) { const a = T3[k], b = T3[(k + 1) % 3]; if (v[a] >= 0) parts[0].push(a); if (v[a] <= 0) parts[1].push(a); if (v[a] * v[b] < 0) { const q = cut(a, b); parts[0].push(q); parts[1].push(q); } } for (const q of parts) for (let k = 1; k + 1 < q.length; k++) o.i.push(q[0], q[k], q[k + 1]); }
  return o;
}
/** The hull with its windows and its band as colours, cut along their edges. */
function hull(b: Buf) {
  const N = 40, X: number[] = []; for (let i = 0; i + 1 < RINGS.length; i++) { const a = RINGS[i][0], e = RINGS[i + 1][0], n = Math.max(1, Math.round((a - e) / .4)); for (let k = 0; k < n; k++) X.push(a + (e - a) * k / n); } X.push(RINGS[RINGS.length - 1][0]);
  const rows = X.map(x => { const [m, h, w] = at(x); return Array.from({ length: N }, (_, k) => { const a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / 2.6); return [x, m + q(s) * h, q(c) * w] as V3; }); });
  const band = (x: number, y: number) => y - (1.26 + .16 * Math.max(0, 1.2 - x) + (x < -1.6 ? .02 * (x + 1.6) : 0)), wide = (x: number) => .16 - .008 * Math.max(0, -x), sill = (x: number, y: number) => y - (at(x)[0] - .06 - Math.max(0, x - 1.7) * .13), top = (x: number, y: number) => at(x)[0] + .74 - y, D0 = [[1.40, .20], [.06, -.86], [-.98, -1.34]];
  let g = loft(rows, { deg: 60 }); for (const x of [1.72, -6.5, ...D0.flat()]) g = split(g, q => q - x);
  g = split(g, (x, y) => x > 1.7 ? sill(x, y) : 1); for (const e of [-1, 1]) g = split(g, (x, y, z) => x > 1.7 ? z * e - .035 : 1); g = split(g, (x, y) => x < 1.5 && x > -1.4 ? y - at(x)[0] - .02 : 1); g = split(g, (x, y) => x < 1.5 && x > -1.4 ? top(x, y) : 1);
  g = split(g, (x, y) => band(x, y) + wide(x)); g = split(g, (x, y) => band(x, y) - wide(x)); g = split(g, (x, y) => band(x, y) - wide(x) - .035); g = split(g, (x, y) => band(x, y) - wide(x) - .095);
  const kind = (x: number, y: number, z: number): number => {
    const q = band(x, y), w = wide(x); if (x > 1.72 && sill(x, y) > 0 && !(Math.abs(z) < .035)) return 2; if (y > at(x)[0] + .02 && top(x, y) > 0 && D0.some(d => x < d[0] && x > d[1])) return 2;
    return x < -6.5 ? 0 : Math.abs(q) < w ? 1 : q > w + .035 && q < w + .095 ? 3 : 0;
  };
  const sets: Prim[] = [0, 1, 2, 3].map(() => ({ p: [], n: [], i: [] })); for (let t = 0; t < g.i.length; t += 3) { const v = [g.i[t], g.i[t + 1], g.i[t + 2]], c = [0, 1, 2].map(k => (g.p[v[0] * 3 + k] + g.p[v[1] * 3 + k] + g.p[v[2] * 3 + k]) / 3), o = sets[kind(c[0], c[1], c[2])]; for (const i of v) { o.i.push(o.p.length / 3); o.p.push(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]); o.n.push(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]); } }
  [WHITE, GREEN, GLASS, LIME].forEach((s, i) => b.add(weld(sets[i]), s));
}
/** Corners at the same place with the same normal become one. */
function weld(g: Prim): Prim { const key = new Map<string, number>(), o: Prim = { p: [], n: [], i: [] }; for (const i of g.i) { const k = [0, 1, 2].map(c => `${Math.round(g.p[i * 3 + c] * 2e3)},${Math.round(g.n[i * 3 + c] * 50)}`).join(); let q = key.get(k); if (q === undefined) { key.set(k, q = o.p.length / 3); for (let c = 0; c < 3; c++) { o.p.push(g.p[i * 3 + c]); o.n.push(g.n[i * 3 + c]); } } o.i.push(q); } return o; }
/** A word on both sides, its middle at x and y. on(x, y) gives how far out the skin is. */
function word(b: Buf, w: 'POLICE' | 'شرطة', h: number, x: number, y: number, s: Sty, on: (x: number, y: number) => number) {
  const l = letters[w].lo; for (const e of [1, -1]) { let o: Prim = { p: [], n: [], i: [...l.i] }; for (let i = 0; i < l.p.length; i += 2) { o.p.push(x + e * l.p[i] * h, y + l.p[i + 1] * h, 0); o.n.push(0, 0, e); } /* narrow stripes, so that the letters lie on the round skin */ for (let k = -5; k < 9; k++) o = split(o, (_, Y) => Y - y - k * h / 8); for (let i = 0; i < o.p.length; i += 3) o.p[i + 2] = e * (on(o.p[i], o.p[i + 1]) + .018); b.add(o, s); }
}

export function helicopter(): THREE.BufferGeometry {
  const b = new Buf(); hull(b);
  // engine cowling, mast, exhausts
  b.add(rbox(2.5, .5, 1.12, .2, 3), WHITE, T(-.5, 2.98, 0)); b.add(rbox(.5, .3, .8, .08, 2), DARK, T(.78, 2.94, 0)); b.add(cyl(.17, .11, .42, 12), STEEL, T(HUB[0], 2.98, 0)); for (const z of [-.3, .3]) b.add(tube([[-1.5, 2.98, z], [-1.95, 3.04, z * 1.25], [-2.1, 3.12, z * 1.5]], .12, 10), DARK);
  // tail: fin, ring of the fan, small wings
  const fin = (y0: number, y1: number, x0: number, x1: number, l0: number, l1: number, w: number) => loft([[y0, x0, l0], [y1, x1, l1]].map(([y, x, l]) => [[x, y, 0], [x - l * .3, y, w], [x - l, y, .01], [x - l * .3, y, -w]] as V3[]), { deg: 60 });
  b.add(fin(3.25, 4.35, -7.15, -7.95, 1.05, .72, .07), GREEN); b.add(fin(4.35, 4.42, -7.95, -7.98, .72, .7, .07), LIME); b.add(fin(2.2, 1.78, -7.35, -7.7, .8, .4, .06), WHITE);
  { const n = 28, rows: V3[][] = []; for (const [r, z] of [[.66, -.13], [.8, -.15], [.84, 0], [.8, .15], [.66, .13], [.62, 0]]) rows.push(Array.from({ length: n }, (_, k) => { const a = k / n * Math.PI * 2; return [FAN[0] + Math.cos(a) * r, FAN[1] + Math.sin(a) * r, z] as V3; })); rows.push(rows[0]); const ring = loft(rows, { caps: false, deg: 50 }); b.add(ring, WHITE); }
  b.add(rbox(.06, 1.5, .1, .02), WHITE, T(FAN[0] + .02, FAN[1], .1)); b.addSym(rbox(.6, .05, 1.0, .02), WHITE, T(-5.6, 2.76, .62)); b.addSym(rbox(.75, .42, .04, .015), GREEN, T(-5.65, 2.8, 1.12));
  // skids
  for (const z of [-1.02, 1.02]) b.add(tube([[2.55, .28, z], [2.3, .1, z], [1.9, .05, z], [-1.6, .05, z], [-1.75, .06, z]], .045, 8), DARK); for (const x of [1.35, -.95]) b.add(tube([[x, .06, -1.02], [x, .5, -.82], [x, .84, -.4], [x, .84, .4], [x, .5, .82], [x, .06, 1.02]], .042, 7), DARK);
  // door lines and handles
  for (const x of [1.46, .1, -1.38]) b.addSym({ ...line(x) }, { c: 0x5a5f62, r: .6 }); b.addSym(box(.16, .03, .02), DARK, T(.32, 1.5, side(.32, 1.5) + .012)); b.addSym(box(.16, .03, .02), DARK, T(-1.1, 1.56, side(-1.1, 1.56) + .012));
  word(b, 'POLICE', .27, -3.75, 2.55, GREEN, side); word(b, 'شرطة', .25, .55, 1.36, WHITE, side);
  // search lamp under the nose, cameras, lamps
  b.add(cyl(.1, .1, .18, 10), DARK, T(LAMP[0], LAMP[1] + .1, 0)); b.add(rbox(.1, .3, .5, .03), DARK, T(LAMP[0], LAMP[1] + .06, 0)); b.add(cyl(.2, .17, .34, 18), DARK, along([LAMP[0] - .1, LAMP[1] + .06, 0], [LAMP[0] + .2, LAMP[1] - .12, 0])); b.add(cyl(.165, .165, .02, 18), { c: 0xf4f7ff, r: .15, p: 8 }, along([LAMP[0] + .2, LAMP[1] - .12, 0], [LAMP[0] + .217, LAMP[1] - .13, 0]));
  b.add(sphere(.16, 12, 9), DARK, T(3.3, .82, .3)); b.add(rbox(.2, .09, .16, .03), { c: 0xff1a14, r: .2, p: 3 }, T(-.3, .8, -.2)); b.add(rbox(.2, .09, .16, .03), { c: 0x2448ff, r: .2, p: 4 }, T(-.3, .8, .2)); b.add(sphere(.05, 8, 6), { c: 0xff2018, r: .2, p: 5 }, T(-5.65, 2.8, -1.16)); b.add(sphere(.05, 8, 6), { c: 0x18ff50, r: .2, p: 6 }, T(-5.65, 2.8, 1.16)); b.add(sphere(.06, 8, 6), { c: 0xffffff, r: .2, p: 7 }, T(-8.35, 4.4, 0));
  // rotors, last: part 1 and 2 turn in the shader
  b.add(cyl(.24, .2, .16, 14), { ...STEEL, p: MAIN }, T(HUB[0], HUB[1], 0)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, M = T(HUB[0], HUB[1] + .1, 0, 0, a, 0); b.add(box(.9, .07, .1), { ...DARK, p: MAIN }, M.clone().multiply(T(.55, 0, 0))); b.add(rbox(ROTOR - .8, .035, .3, .012), { ...DARK, p: MAIN }, M.clone().multiply(T(.8 + (ROTOR - .8) / 2, .02, 0, .1, 0, .025))); b.add(box(.34, .037, .304), { c: 0xe8c21d, r: .5, p: MAIN }, M.clone().multiply(T(.8 + (ROTOR - .8) / 2, .02, 0, .1, 0, .025)).multiply(T((ROTOR - .8) / 2 - .19, 0, 0))); }
  b.add(cyl(.1, .1, .16, 10), { ...STEEL, p: TAIL }, along([FAN[0], FAN[1], -.08], [FAN[0], FAN[1], .08])); for (let i = 0; i < 8; i++) b.add(box(.54, .09, .02), { ...DARK, p: TAIL }, T(FAN[0], FAN[1], 0, 0, 0, i * Math.PI / 4).multiply(T(.33, 0, 0, .5, 0, 0)));
  return b.geo({ rm: true, part: true });
}
/** A thin upright line on the hull. */
function line(x: number): Prim { const rows: V3[][] = []; const [m, h] = at(x); for (let i = 0; i <= 10; i++) { const y = m - h * .72 + h * 1.46 * i / 10, z = side(x, y) + .008; rows.push([[x - .014, y, z], [x + .014, y, z]]); } const o: Prim = { p: [], n: [], i: [] }; rows.forEach((r, i) => { for (const q of r) { o.p.push(...q); o.n.push(0, .1, 1); } if (i) { const a = i * 2 - 2; o.i.push(a, a + 1, a + 3, a, a + 3, a + 2); } }); return o; }

/** Barrier of red and white plastic, 2.05 m across the road (z), with a reflecting stripe on both faces. The lamp on top is a point of the glow. */
export function barrier(): THREE.BufferGeometry {
  const b = new Buf(), RED: Sty = { c: 0xc2261d, r: .48 }, PALE: Sty = { c: 0xf0efea, r: .48 }, prof: [number, number][] = [[-.3, 0], [-.3, .16], [-.17, .38], [-.11, .92], [-.07, .98], [.07, .98], [.11, .92], [.17, .38], [.3, .16], [.3, 0]];
  const cut = [-1.02, -.99, -.51, 0, .51, .99, 1.02]; for (let i = 0; i + 1 < cut.length; i++) { const s = (z: number, k: number) => prof.map(([x, y]) => [x * k, y * (k < 1 ? .985 : 1), z] as V3); const a = i === 0 ? .92 : 1, e = i === cut.length - 2 ? .92 : 1; b.add(loft([s(cut[i], a), s(cut[i + 1], e)], { deg: 28 }), i === 0 || i === 1 || i === 3 ? RED : PALE); }
  b.add(rbox(.36, .05, .3, .02), DARK, T(0, .03, .55)); b.add(rbox(.36, .05, .3, .02), DARK, T(0, .03, -.55)); b.add(cyl(.05, .05, .1, 10), DARK, T(0, .97, 0)); b.add(rbox(.1, .16, .2, .035, 2), { c: 0xffa21a, r: .25 }, T(0, 1.15, 0));
  return b.geo({ rm: true });
}
export function cone(): THREE.BufferGeometry {
  const b = new Buf(), OR: Sty = { c: 0xe8571a, r: .55 }; b.add(rbox(.42, .045, .42, .015, 2), DARK, T(0, .023, 0)); b.add(cyl(.155, .04, .70, 20), OR, T(0, .04, 0)); for (const [y, h] of [[.26, .15], [.5, .1]]) { const r = (q: number) => .155 - (.115) * (q - .04) / .70 + .004; b.add(cyl(r(y), r(y + h), h, 20, false), { c: 0xf6f6f1, r: .22 }, T(0, y, 0)); }
  return b.geo({ rm: true });
}
