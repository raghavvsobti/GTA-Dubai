import * as THREE from 'three';
import { BAY_L, BAY_W, GARAGES, garageBays, garageCeiling, garageColumns, garageWalls, LIMIT, PARAPET, plane, sill, SLAB, type GarageSpec } from '../core/garage';
import type { Scene3 } from './scene';
import { BIG_SHADOW } from './sun';

/** Draws the car parks of core/garage.ts. Inside the lamps light everything, so those colours carry their light and take no sun. Only the outer shell is lit by the sky. */
type C3 = [number, number, number];
const FONT = '"Readex Pro Variable", "Noto Sans Arabic", Arial, sans-serif', FAR = 1500, NEAR = 420, W = 1024, H = 1024;
const WHITE: C3 = [.82, .82, .78], DARK: C3 = [.05, .055, .06], WALL: C3 = [.55, .55, .52], ROOF: C3 = [.34, .35, .35], YELLOW: C3 = [.95, .62, .04], LAMP: C3 = [2.4, 2.5, 2.5], SHELL: C3 = [.60, .57, .51], FIN: C3 = [.42, .43, .43];
const mul = (c: C3, k: number): C3 => [c[0] * k, c[1] * k, c[2] * k], mix = (a: C3, b: C3, k: number): C3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
type Cell = [x: number, y: number, w: number, h: number];
const CELL: Record<string, Cell> = { gate: [0, 0, 1024, 190], exit: [0, 196, 508, 120], lifts: [516, 196, 508, 120], high: [0, 322, 190, 190], up: [196, 322, 250, 120], down: [452, 322, 250, 120], entry: [708, 322, 316, 120], paid: [0, 786, 1024, 150] };
/** The sign with the letter of a zone and its part. */ const zoneCell = (k: number, n: number): Cell => [n % 8 * 128, 520 + k * 130, 126, 126];

function sheet(g: GarageSpec) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { alpha: false })!; c.fillStyle = '#14181b'; c.fillRect(0, 0, W, H); c.textBaseline = 'middle'; c.textAlign = 'center';
  const put = (s: string, x: number, y: number, px: number, wide: number, weight = 600) => { c.font = `${weight} ${px}px ${FONT}`; const w = c.measureText(s).width; if (w > wide) c.font = `${weight} ${px * wide / w}px ${FONT}`; c.direction = /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr'; c.fillText(s, x, y); };
  const arrow = (x: number, y: number, r: number, a: number) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -r); c.lineTo(r * .8, 0); c.lineTo(r * .3, 0); c.lineTo(r * .3, r); c.lineTo(-r * .3, r); c.lineTo(-r * .3, 0); c.lineTo(-r * .8, 0); c.closePath(); c.fill(); c.restore(); };
  c.fillStyle = '#10406b'; c.fillRect(0, 0, 1024, 190); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(28, 28, 134, 134, 18); c.fill(); c.fillStyle = '#10406b'; put('P', 95, 100, 120, 120, 700); c.fillStyle = '#fff'; put(g.name[1], 595, 58, 74, 800, 700); put(g.name[0], 595, 138, 64, 800);
  const two = (k: string, back: string, ar: string, en: string, a: number | null) => { const [x, y, w, h] = CELL[k]; c.fillStyle = back; c.fillRect(x, y, w, h); c.fillStyle = '#fff'; const m = a === null ? x + w / 2 : x + w / 2 + h * .32, r = a === null ? w - 24 : w - h * .9; put(ar, m, y + h * .29, h * .42, r); put(en, m, y + h * .74, h * .38, r); if (a !== null) arrow(x + h * .42, y + h / 2, h * .3, a); };
  two('exit', '#14683c', 'مخرج', 'Exit', 0); two('lifts', '#10406b', 'المصاعد إلى المول', 'Lifts to the mall', null); two('up', '#2b3136', 'صعود', 'Up', 0); two('down', '#2b3136', 'نزول', 'Down', Math.PI); two('entry', '#2b3136', 'الدخول', 'Entry', Math.PI);
  c.fillStyle = '#fff'; c.beginPath(); c.arc(95, 417, 92, 0, 7); c.fill(); c.lineWidth = 18; c.strokeStyle = '#c4161c'; c.beginPath(); c.arc(95, 417, 82, 0, 7); c.stroke(); c.fillStyle = '#111'; put(`${LIMIT} m`, 95, 420, 54, 128, 700); for (const s of [1, -1]) { c.beginPath(); c.moveTo(77, 417 - s * 62); c.lineTo(113, 417 - s * 62); c.lineTo(95, 417 - s * 38); c.fill(); }
  if (g.paid) { const [x, y, w, h] = CELL.paid; c.fillStyle = '#7a1f2b'; c.fillRect(x, y, w, h); c.fillStyle = '#fff'; put('مواقف مدفوعة، الدفع عبر سالك', w / 2, y + 44, 56, 960, 700); put('Paid parking, charged through Salik', w / 2, y + 110, 48, 960); }
  g.zones.forEach((z, k) => { for (let n = 0; n < 8; n++) { const [x, y, w, h] = zoneCell(k, n); c.fillStyle = `rgb(${z.rgb.map(v => Math.round(255 * Math.pow(v, 1 / 2.2)))})`; c.fillRect(x, y, w, h); c.fillStyle = '#fff'; put(`${z.letter}${n + 1}`, x + w / 2, y + h / 2 + 4, 74, 116, 700); } });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Collects quads. Heights are over the plane of the ground floor. */
class Build {
  private p: number[] = []; private c: number[] = []; private t: number[] = [];
  constructor(private g: GarageSpec) {}
  quad(q: readonly (readonly [number, number, number])[], c: C3 | C3[], cell?: Cell) {
    const uv = cell && [[cell[0], cell[1] + cell[3]], [cell[0] + cell[2], cell[1] + cell[3]], [cell[0] + cell[2], cell[1]], [cell[0], cell[1]]]; for (const i of [0, 1, 2, 0, 2, 3]) { const [u, v, z] = q[i], k = (Array.isArray(c[0]) ? c[i] : c) as C3; this.p.push(u, plane(this.g, u, v) + z, -v); this.c.push(...k); if (uv) this.t.push(uv[i][0] / W, 1 - uv[i][1] / H); }
  }
  flat(u0: number, v0: number, u1: number, v1: number, z: number, c: C3 | C3[]) { this.quad([[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]], c); }
  /** A box. The sides get a little darker near the floor and between each other, so edges can be seen. */
  box(u0: number, v0: number, z0: number, u1: number, v1: number, z1: number, c: C3, low = .8) {
    const a = mul(c, low), s = (p: number[], q: number[], k: number) => this.quad([[p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], [p[0], p[1], z1]], [mul(a, k), mul(a, k), mul(c, k), mul(c, k)]); s([u0, v0], [u1, v0], 1); s([u1, v0], [u1, v1], .86); s([u1, v1], [u0, v1], 1); s([u0, v1], [u0, v0], .86); this.flat(u0, v0, u1, v1, z1, mul(c, 1.05)); this.quad([[u0, v1, z0], [u1, v1, z0], [u1, v0, z0], [u0, v0, z0]], mul(c, .6));
  }
  /** A picture that hangs across the way. look: 1 it is read by those who drive along u, -1 by those who come the other way. */
  sign(u: number, v: number, z: number, w: number, h: number, cell: Cell, look: 1 | -1) { const s = w / 2 * look; this.quad([[u, v + s, z], [u, v - s, z], [u, v - s, z + h], [u, v + s, z + h]], [1, 1, 1], cell); }
  /** The same for those who drive along v. */
  side(u: number, v: number, z: number, w: number, h: number, cell: Cell, look: 1 | -1) { const s = w / 2 * look; this.quad([[u - s, v, z], [u + s, v, z], [u + s, v, z + h], [u - s, v, z + h]], [1, 1, 1], cell); }
  done() { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (this.t.length) b.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); b.computeVertexNormals(); b.computeBoundingSphere(); return b; }
}
/** Light on the floor and the ceiling: brighter along the aisles, where the lamps hang. */
const glow = (g: GarageSpec, u: number, v: number) => { let k = .5; for (const a of g.aisles) if (u > a.u0 && u < a.u1) k += .52 * Math.exp(-(((v - a.v) / 3.4) ** 2)) * (.88 + .12 * Math.cos(u * Math.PI * 2 / 6.5)); return Math.min(1.08, k); };
const cuts = (a: number, b: number, step: number, at: number[]) => { const l = [a, b, ...at.filter(q => q > a && q < b)].sort((p, q) => p - q), o: number[] = []; for (let i = 1; i < l.length; i++) { const n = Math.max(1, Math.round((l[i] - l[i - 1]) / step)); for (let k = 0; k < n; k++) o.push(l[i - 1] + (l[i] - l[i - 1]) * k / n); } o.push(b); return o; };

/** The shapes of a car park: inside, paint on the floor, signs, outer shell. */
export function garageShapes(g: GarageSpec) {
  const I = new Build(g), P = new Build(g), S = new Build(g), O = new Build(g), R = g.ramp, C = g.core, H = g.rise, mid = (R.v0 + R.v1) / 2;
  const street = g.doors.filter(d => d.side === 'north' && !d.floor), us = cuts(0, g.l, 3.25, [R.u0, R.u1, 2.8, 4.4, ...(g.notch ? [g.notch.u] : []), ...street.flatMap(d => [d.a - .41, d.a - .39, d.b + .39, d.b + .41])]), vs = cuts(0, g.w, 1.9, [R.v0, R.v1, 2.8, 4.4, 26.99, 27.01, ...(g.notch ? [g.notch.v] : [])]);
  for (let k = 0; k <= g.floors; k++) {
    // Floor k and the ceiling under it. Over the ramps both are open.
    for (let i = 1; i < us.length; i++) for (let j = 1; j < vs.length; j++) {
      if (g.notch && us[i] <= g.notch.u + .01 && vs[j - 1] >= g.notch.v - .01) continue; const a = us[i - 1], b = us[i], c = vs[j - 1], d = vs[j], hole = a >= R.u0 - .01 && b <= R.u1 + .01 && c >= R.v0 - .01 && d <= R.v1 + .01, lit = [glow(g, a, c), glow(g, b, c), glow(g, b, d), glow(g, a, d)], aisle = g.aisles.some(q => (c + d) / 2 > q.v - q.w / 2 && (c + d) / 2 < q.v + q.w / 2) || g.cross.some(q => (a + b) / 2 > q[0] && (a + b) / 2 < q[1]);
      if (k < g.floors && !hole) { const base: C3 = aisle ? [.20, .205, .21] : [.30, .30, .29]; const up = (u: number, v: number) => k * H + (k ? 0 : sill(g, u, v)); I.quad([[a, c, up(a, c)], [b, c, up(b, c)], [b, d, up(b, d)], [a, d, up(a, d)]], lit.map(q => mul(base, q))); }
      if (k > 0 && !(hole && k < g.floors)) I.quad([[a, d, k * H - SLAB], [b, d, k * H - SLAB], [b, c, k * H - SLAB], [a, c, k * H - SLAB]], [lit[3], lit[2], lit[1], lit[0]].map(q => mul(ROOF, .35 + q * .6)));
    }
    if (k === g.floors) break; const z = k * H, zone = g.zones[k % g.zones.length].rgb, top = z + H - SLAB;
    // Ramp to the next floor: its paving with cross lines, its underside, its sides.
    if (k < g.floors - 1) { const n = 13; for (let i = 0; i < n; i++) { const a = R.u0 + (R.u1 - R.u0) * i / n, b = R.u0 + (R.u1 - R.u0) * (i + 1) / n, p = z + H * i / n, q = z + H * (i + 1) / n, c = mul([.27, .27, .26], i % 2 ? .95 : 1.05); I.quad([[a, R.v0, p], [b, R.v0, q], [b, R.v1, q], [a, R.v1, p]], c); I.quad([[a, R.v1, p - SLAB], [b, R.v1, q - SLAB], [b, R.v0, q - SLAB], [a, R.v0, p - SLAB]], mul(ROOF, .6));
        for (const [v, h] of [[R.v0, .9], [mid, .35], [R.v1, .9]] as const) for (const o of [-.1, .1]) I.quad([[a, v + o, v === mid ? p : z], [b, v + o, v === mid ? q : z], [b, v + o, q + h], [a, v + o, p + h]], v === mid ? YELLOW : i % 2 ? WALL : mul(WALL, .94)); for (const [v, h] of [[R.v0, .9], [mid, .35], [R.v1, .9]] as const) I.quad([[a, v - .1, p + h], [b, v - .1, q + h], [b, v + .1, q + h], [a, v + .1, p + h]], mix(WALL, zone, .7)); }
      if (!k) I.box(R.u1 - .2, R.v0, z, R.u1, R.v1, z + H - SLAB, WALL); }
    else { I.box(R.u0 - .2, R.v0, z, R.u0, R.v1, z + PARAPET, mix(WALL, zone, .6)); for (const v of [R.v0, R.v1]) I.box(R.u0, v - .1, z, R.u1, v + .1, z + PARAPET, mix(WALL, zone, .6)); }
    // Outer walls inside: a parapet with a band in the colour of the zone, fins above it, daylight between them.
    for (const q of garageWalls(g)) { if (q.floor !== k) continue; const at = q.side === 'east' ? 0 : q.side === 'north' ? 0 : g.w, box = (B: Build, a: number, b: number, d0: number, d1: number, z0: number, z1: number, c: C3) => { const s = q.side === 'south' ? -1 : 1, x = at + s * d0, y = at + s * d1; if (q.side === 'east') B.box(Math.min(x, y), a, z0, Math.max(x, y), b, z1, c); else B.box(a, Math.min(x, y), z0, b, Math.max(x, y), z1, c); };
      if (q.b - q.a < .1) continue; if (g.inner) { box(I, q.a, q.b, .05, .3, z, top, WALL); box(I, q.a, q.b, .3, .33, z + .9, z + 1.3, zone); continue; } box(I, q.a, q.b, .05, .3, z, z + PARAPET, WALL); box(I, q.a, q.b, .3, .33, z + .62, z + .86, zone); box(O, q.a, q.b, -.04, .05, z - .35, z + PARAPET, SHELL); for (let a = q.a + .1; a < q.b; a += 1.3) box(O, a - .04, a + .04, -.02, .22, z + PARAPET, top, FIN); }
    for (const [a, b] of [[0, g.w]] as const) { I.box(g.l, a, z, g.l + .2, b, top, WALL); I.box(g.l - .03, a, z + .9, g.l, b, z + 1.3, zone); }
    if (g.notch) { const N = g.notch; I.box(N.u, N.v, z, N.u + .3, g.w, top, WALL); I.box(N.u + .3, N.v, z + .9, N.u + .33, g.w, z + 1.3, zone); I.box(0, N.v - .3, z, N.u + .3, N.v, top, WALL); I.box(0, N.v - .33, z + .9, N.u + .33, N.v - .3, z + 1.3, zone); if (!k) { I.flat(-7, .3, 0, N.v - 1, 0, [.2, .205, .21]); /* the ground between the wall of the mall and the doors */ } }
    // Lifts: a closed core with a lit glass front.
    I.box(C.u0, C.v0, z, C.u1, C.v1, top, mix(WALL, zone, .35)); I.box(C.door - 3, C.v0 - .08, z, C.door + 3, C.v0, z + 2.45, DARK); I.quad([[C.door - 2.8, C.v0 - .1, z + .05], [C.door + 2.8, C.v0 - .1, z + .05], [C.door + 2.8, C.v0 - .1, z + 2.3], [C.door - 2.8, C.v0 - .1, z + 2.3]], [[1.0, .93, .78], [1.0, .93, .78], [1.25, 1.18, 1.02], [1.25, 1.18, 1.02]]); for (const u of [-2.8, -1.4, 0, 1.4, 2.8]) I.box(C.door + u - .04, C.v0 - .16, z, C.door + u + .04, C.v0 - .08, z + 2.35, DARK);
    S.side(C.door, C.v0 - .2, z + 2.4, 1.7, .4, CELL.lifts, 1); for (let u = C.door - 3; u < C.door + 3; u += 1.2) P.flat(u, C.v0 - 5.4, u + .6, C.v0 - .5, z, WHITE);
    // Beams, lamps and a red water pipe under the ceiling.
    for (let i = 1; i * BAY_W * 3 + .4 < g.l - 1; i++) { const u = i * BAY_W * 3 + .4, over = u > R.u0 - .3 && u < R.u1 + 5; for (const [a, b] of over ? [[.3, R.v0 - .1], [R.v1 + .1, g.w - .3]] : [[.3, g.notch && u < g.notch.u + .2 ? g.notch.v : g.w - .3]]) I.box(u - .18, a, top - .22, u + .18, b, top, mul(ROOF, .8), .9); }
    for (const a of g.aisles) { for (let u = a.u0 + 3; u < a.u1 - 1; u += 6.5) { I.box(u - .75, a.v - .09, top - .3, u + .75, a.v + .09, top - .22, LAMP, 1); } I.box(a.u0, a.v + a.w / 2 - .5, top - .36, a.u1, a.v + a.w / 2 - .42, top - .28, [.42, .05, .04]); }
    // Columns: zone colour at the height of the eyes, black and yellow at the foot.
    for (const [u, v] of garageColumns(g)) { const n = Math.min(7, Math.floor(u / g.l * 8)), k8 = .7 + .3 * glow(g, u, v); I.box(u - .25, v - .25, z, u + .25, v + .25, top, mul(WALL, k8)); I.box(u - .27, v - .27, z + .12, u + .27, v + .27, z + .42, YELLOW, 1); I.box(u - .26, v - .26, z + 1.05, u + .26, v + .26, z + 1.75, zone, 1); S.sign(u - .275, v, z + 1.15, .5, .5, zoneCell(k, n), 1); S.sign(u + .275, v, z + 1.15, .5, .5, zoneCell(k, n), -1); }
    // Paint: bays, stops for the wheels, arrows along the aisles.
    const L = BAY_L / 2; for (const b of garageBays(g)) { if (b.floor !== k) continue; for (const s of [-1, 1]) P.flat(b.u + s * BAY_W / 2 - .05, b.v - L, b.u + s * BAY_W / 2 + .05, b.v + L, z, WHITE); const nose = b.v + b.dir * L; P.flat(b.u - BAY_W / 2, Math.min(nose, nose - b.dir * .1), b.u + BAY_W / 2, Math.max(nose, nose - b.dir * .1), z, WHITE); const tail = b.v - b.dir * L; P.flat(b.u - BAY_W / 2 + .05, Math.min(tail, tail + b.dir * .45), b.u + BAY_W / 2 - .05, Math.max(tail, tail + b.dir * .45), z, mul(zone, .8)); I.box(b.u - .8, nose - b.dir * .75 - .08, z, b.u + .8, nose - b.dir * .75 + .08, z + .1, YELLOW); }
    const arrow = (u: number, v: number, du: number, dv: number, s: number, e: number) => { const q = (f: number, l: number): [number, number, number] => [u + du * f - dv * l, v + dv * f + du * l, z + (u > R.u0 && u < R.u1 && v > R.v0 && v < R.v1 ? H * ((u + du * f - dv * l - R.u0) / (R.u1 - R.u0)) : 0) + e]; P.quad([q(-1.5 * s, -.13), q(.4 * s, -.13), q(.4 * s, .13), q(-1.5 * s, .13)], WHITE); P.quad([q(.4 * s, -.5), q(1.5 * s, 0), q(1.5 * s, 0), q(.4 * s, .5)], WHITE); };
    for (const a of g.aisles) for (let u = a.u0 + 20; u < a.u1 - 6; u += 24) arrow(u, a.v, a.dir, 0, 1, 0); if (k < g.floors - 1) { arrow(R.u0 + 5, (R.v0 + mid) / 2, 1, 0, 1, 0); arrow(R.u1 - 5, (R.v1 + mid) / 2, -1, 0, 1, 0); }
    // Signs over the ways: the ramps, the way out.
    const hang = (u: number, v: number, cell: string, look: 1 | -1, w = 1.5) => { S.sign(u, v, top - .62, w, w * CELL[cell][3] / CELL[cell][2], CELL[cell], look); I.box(u + look * .02, v - w / 2, top - .64, u + look * .07, v + w / 2, top - .2, DARK); };
    if (k < g.floors - 1) hang(R.u0 - 3, (R.v0 + mid) / 2, 'up', 1); if (k) hang(R.u1 + 3, (R.v1 + mid) / 2, 'down', -1); const A = g.aisles; hang(38, A[1].v, 'exit', -1, 1.8); hang(100, A[1].v, 'exit', -1, 1.8); hang(g.l * .84, A[3].v, 'exit', -1, 1.8);
  }
  // Entrances: a bar at the height limit, the round sign with the number, the name of the place.
  for (const d of g.doors) { const z = d.floor * H, w = d.b - d.a, m = (d.a + d.b) / 2, s = d.side === 'south' ? 1 : -1, at = d.side === 'south' ? g.w : 0, lay = (o: number) => at + s * o, stripes = (z0: number, z1: number) => { const n = Math.round(w / .5); for (let i = 0; i < n; i++) { const a = d.a + w * i / n, b = d.a + w * (i + 1) / n, c = i % 2 ? YELLOW : DARK, p = lay(.35), q = lay(.55); if (d.side === 'east') O.box(Math.min(p, q), a, z0, Math.max(p, q), b, z1, c, 1); else O.box(a, Math.min(p, q), z0, b, Math.max(p, q), z1, c, 1); } };
    stripes(z + LIMIT + .06, z + LIMIT + .22); for (const e of [d.a, d.b]) d.side === 'east' ? O.box(-.6, e - .12, z - .1, .3, e + .12, z + H - SLAB, YELLOW) : O.box(e - .12, Math.min(lay(-.3), lay(.6)), z - .1, e + .12, Math.max(lay(-.3), lay(.6)), z + H - SLAB, YELLOW);
    const wide = Math.min(w, 7), tall = wide * CELL.gate[3] / CELL.gate[2]; if (d.way === 'in') { if (d.side === 'east') { if (g.inner) { S.sign(-.62, (d.a + d.b) / 2, z + LIMIT + .75, 4.6, .86, CELL.gate, 1); O.box(-.6, d.a - .4, z + H - SLAB - .02, -.05, d.b + .4, z + LIMIT + 1.4, SHELL); if (g.paid) S.sign(6, (d.a + d.b) / 2, H - SLAB - .7, 4.2, .62, CELL.paid, 1); } else S.sign(-.62, 5.6, z + H + .1, 10, 1.86, CELL.gate, 1); S.sign(-.6, d.a + .6, z + LIMIT + .26, .55, .55, CELL.high, 1); } else { S.side(m, lay(.62), z + H + .05, wide * 1.2, tall * 1.2, CELL.gate, s === 1 ? -1 : 1); S.side(d.a + .6, lay(.6), z + LIMIT + .26, .55, .55, CELL.high, s === 1 ? -1 : 1); } } else if (d.side === 'east') S.sign(.4, m, z + LIMIT + .02, 1.8, .42, CELL.exit, -1); }
  // The floors above are closed: bands of panels up to the roof. A wall in the ground keeps the light out below.
  const z0 = g.floors * H - SLAB, n = g.inner ? 0 : 4; for (let i = 0; i < n; i++) { const a = z0 + (g.top - z0) * i / n, b = z0 + (g.top - z0) * (i + 1) / n, c = mul(SHELL, i % 2 ? .93 : 1); O.box(-.05, -.05, a + .12, g.l, g.w + .05, b, c, 1); O.box(.1, .1, a, g.l, g.w - .1, a + .12, [.16, .16, .16], 1); }
  return { inside: I.done(), paint: P.done(), signs: S.done(), shell: O.done() };
}

export class GarageLook {
  private all: { g: GarageSpec; o: THREE.Group; near: THREE.Object3D[] }[] = []; private signs: THREE.MeshBasicMaterial[] = []; private mats: { in: THREE.MeshBasicMaterial; paint: THREE.MeshBasicMaterial; } | null = null; private k = 0;
  constructor(private s: Scene3) { s.onRebase.push(() => { for (const q of this.all) this.put(q.g, q.o); }); }
  private put(g: GarageSpec, o: THREE.Object3D) { this.s.p(g.x, g.y, 0, o.position); o.rotation.y = g.h; o.updateMatrixWorld(true); }
  private make(g: GarageSpec) {
    const o = new THREE.Group(), q = garageShapes(g), D = THREE.DoubleSide; o.name = `garage-${g.id}`; const m = this.mats ??= { in: new THREE.MeshBasicMaterial({ vertexColors: true, side: D }), paint: new THREE.MeshBasicMaterial({ vertexColors: true, side: D, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }) }; const board = new THREE.MeshBasicMaterial({ vertexColors: true, map: sheet(g) }); this.signs.push(board);
    const add = (b: THREE.BufferGeometry, t: THREE.Material, z = 0) => { const e = new THREE.Mesh(b, t); e.position.y = z; o.add(e); return e; }, near = [add(q.inside, m.in), add(q.paint, m.paint, .006), add(q.signs, board)], shell = add(q.shell, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: D })); shell.castShadow = shell.receiveShadow = true; shell.layers.enable(BIG_SHADOW); this.put(g, o); this.s.scene.add(o); this.all.push({ g, o, near }); this.s.sun.soon();
  }
  /** The camera has moved. The first time somebody comes near, the shapes are built. */
  update(x: number, y: number, dt: number) {
    for (const g of GARAGES) { const q = this.all.find(q => q.g === g), d = Math.hypot(g.x - x, g.y - y); if (!q) { if (d < FAR * .8 && this.s.world.tiles.has(g.tile) && !this.s.world.tiles.get(g.tile)!.plain) this.make(g); continue; } q.o.visible = d < FAR && this.s.world.tiles.has(g.tile); for (const e of q.near) e.visible = d < NEAR; }
    if (!this.mats) { this.s.indoors = 0; return; } /* lamps are as bright by day as by night. The eye gets used to them inside, from outside by day the floors look dim */ const c = this.s.camera.position, inside = garageCeiling(this.s.world, x, y, c.y) !== null, e = this.s.renderer.toneMappingExposure, want = inside ? .95 / e : .8 / e * (e < 1 ? .55 : 1); this.k += (want - this.k) * (this.k ? 1 - Math.exp(-dt * 3) : 1); this.s.indoors = inside && e > 1.2 ? 2 / e : 0; for (const m of [this.mats.in, this.mats.paint, ...this.signs]) m.color.setScalar(this.k);
  }
}
