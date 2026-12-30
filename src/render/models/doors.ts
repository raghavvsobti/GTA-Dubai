/**
 * Doors that open. A car is one closed skin; its front doors are cut out along the lines of data/doors.json the moment somebody reaches for one, and thrown away when they are shut again.
 * So a shut door costs nothing: no triangle, no draw call, no byte in the model files. The moving part keeps the materials of the car, so paint, dirt and dents stay the same on both sides of the cut.
 * Frame of a car: x ahead, y up, z to the right, metres.
 */
import * as THREE from 'three';
import data from '../../../data/doors.json';

/** Height, rear edge, front edge, distance of the skin from the middle of the car at both edges. */
export type Row = [y: number, back: number, front: number, zBack: number, zFront: number];
export interface DoorShape { rows: Row[]; handle: number[]; seat: number[]; /** middle of the mirror glass */ mirror?: number[]; /** only on this side, else on both */ side?: number; /** 2: one half turns forward, the other backward */ leaves?: number }
const SAME: Record<string, string> = { taxi_camry: 'camry', police_camry: 'camry', police_lc: 'lc300', defence_pickup: 'hilux', school_car: 'corolla', police_fast: 'mustang' };
const SHAPES = data as unknown as Record<string, DoorShape>;
export const doorShape = (id: string): DoorShape | null => SHAPES[id] ?? SHAPES[SAME[id]] ?? null;
/** side: 1 = left of the car (z < 0), -1 = right. */
export const hasDoor = (id: string, side: number) => { const s = doorShape(id); return !!s && (s.side === undefined || s.side === side); };

/** One moving part: the upright line it turns about, and which way it opens. */
export interface Leaf { x: number; z: number; /** turn about y at full opening, radians */ turn: number }
/** Radians of a door that is wide open, as WIDE in core/doorParts.ts. */ const WIDE = 1.12;
/** The hinge lies in the outermost line of the edge, so that no point of the skin ever turns into the wing. */
export function leavesOf(s: DoorShape, side: number): Leaf[] {
  const at = (k: 1 | 2) => ({ x: s.rows.reduce((q, r) => k === 2 ? Math.min(q, r[k]) : Math.max(q, r[k]), k === 2 ? 99 : -99) + (k === 2 ? -.002 : .002), z: -side * (Math.max(...s.rows.map(r => r[k + 2])) + .002) }), low = s.rows.filter((_, i) => i < s.rows.length / 2);
  const front = { x: Math.max(...low.map(r => r[2])) - .002, z: at(2).z, turn: -side * WIDE }; return s.leaves === 2 ? [front, { ...at(1), turn: side * WIDE }] : [front];
}

const lerpRow = (rows: Row[], y: number): Row => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0] || 1))); return a.map((v, k) => k ? v + (b[k] - v) * t : y) as Row; };
/** Distance of the skin from the middle of the car at a place of the door. */
const skin = (r: Row, x: number) => r[3] + (r[4] - r[3]) * Math.max(0, Math.min(1, (x - r[1]) / (r[2] - r[1] || 1)));
const beltOf = (s: DoorShape) => { /* the row where the front edge starts to lean back */ for (let i = 1; i < s.rows.length; i++) { const a = s.rows[i - 1], b = s.rows[i]; if (a[0] > .7 && (a[2] - b[2]) > .35 * (b[0] - a[0])) return a[0]; } return s.rows[s.rows.length >> 1][0]; };

/** Plain numbers of a geometry, all its attributes. */
interface Part { name: string; size: number; src: THREE.BufferAttribute | THREE.InterleavedBufferAttribute; out: number[]; norm: boolean; type: Function }
class Pile {
  parts: Part[]; index: number[] = []; private seen = new Map<number, number>(); n = 0;
  constructor(g: THREE.BufferGeometry) { this.parts = Object.entries(g.attributes).map(([name, src]) => ({ name, size: src.itemSize, src: src as THREE.BufferAttribute, out: [], norm: src.normalized, type: (src as THREE.BufferAttribute).array.constructor })); }
  /** A corner that is there already. */
  old(i: number) { let k = this.seen.get(i); if (k === undefined) { k = this.n++; this.seen.set(i, k); for (const p of this.parts) for (let c = 0; c < p.size; c++) p.out.push(p.src.getComponent(i, c)); } this.index.push(k); }
  /** A corner between the three of a triangle. */
  mix(t: [number, number, number], w: ArrayLike<number>) { for (const p of this.parts) for (let c = 0; c < p.size; c++) p.out.push(p.src.getComponent(t[0], c) * w[0] + p.src.getComponent(t[1], c) * w[1] + p.src.getComponent(t[2], c) * w[2]); this.index.push(this.n++); }
  /** A new corner. */
  add(v: Record<string, number[]>) { for (const p of this.parts) { const q = v[p.name]; for (let c = 0; c < p.size; c++) p.out.push(q?.[c] ?? (p.name === 'color' ? 1 : 0)); } return this.n++; }
  build() {
    const g = new THREE.BufferGeometry(); for (const p of this.parts) { const A = p.type as Float32ArrayConstructor, k = p.norm ? (A as unknown) === Uint8Array ? 255 : (A as unknown) === Int8Array ? 127 : (A as unknown) === Int16Array ? 32767 : 65535 : 1, a = new A(p.out.length); for (let i = 0; i < a.length; i++) a[i] = k === 1 ? p.out[i] : Math.round(p.out[i] * k); g.setAttribute(p.name, new THREE.BufferAttribute(a, p.size, p.norm)); }
    g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

/** A corner of a piece: weights of the three corners of its triangle, and its place on the side of the car. */
type Q = [a: number, b: number, c: number, x: number, y: number, z: number];
const cutAt = (p: Q, q: Q, f: number): Q => [0, 1, 2, 3, 4, 5].map(k => p[k] + (q[k] - p[k]) * f) as Q;
/** Splits a convex piece by a line: what lies where d >= 0, and the rest. */
function split(l: Q[], d: (q: Q) => number): [Q[], Q[]] {
  const a: Q[] = [], b: Q[] = []; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length], u = d(p), v = d(q); (u >= 0 ? a : b).push(p); if (u >= 0 !== v >= 0) { const m = cutAt(p, q, u / (u - v)); a.push(m); b.push(m); } } return [a.length > 2 ? a : [], b.length > 2 ? b : []];
}

/** rest: the car without the door, on the same numbers as before, only its list of triangles is new. bits: what the cut left of triangles that crossed the line, and the edges of the opening. */
export interface Cut { rest: THREE.BufferGeometry; bits: THREE.BufferGeometry; leaves: THREE.BufferGeometry[] }
/** How far a door reaches into the car: arm rest below the pane, frame beside it, and less where the dashboard begins. */
const thick = (r: Row, x: number, belt: number) => r[0] > belt + .09 ? .075 : x > r[2] - .2 ? .118 : Math.abs(r[0] - belt) < .1 ? .235 : .185;

/**
 * Cuts the doors of one side out of a geometry. to: from the geometry to the car. null: nothing of it belongs to a door.
 * shell: this geometry also gets the edges of the door and of the opening, its inner sheet, and the seal. What they look like comes from `style`.
 */
export function cutDoor(g: THREE.BufferGeometry, to: THREE.Matrix4 | null, s: DoorShape, side: number, shell?: (kind: 'edge' | 'jamb' | 'inner' | 'seal') => Record<string, number[]>): Cut | null {
  const R = s.rows, P = g.getAttribute('position'), I = g.index, n = I ? I.count : P.count, sg = -side, belt = beltOf(s), y0 = R[0][0], y1 = R[R.length - 1][0], x0 = Math.min(...R.map(r => r[1])), x1 = Math.max(...R.map(r => r[2])), half = s.leaves === 2 ? (x0 + x1) / 2 : -99, k = s.leaves ?? 1, V = new THREE.Vector3();
  const count = P.count, X = new Float32Array(count), Y = new Float32Array(count), Z = new Float32Array(count); const raw = !to && !P.normalized && !(P as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute ? P.array : null; if (raw) for (let i = 0, o = 0; i < count; i++, o += P.itemSize) { X[i] = raw[o]; Y[i] = raw[o + 1]; Z[i] = raw[o + 2] * sg; } else for (let i = 0; i < count; i++) { V.fromBufferAttribute(P, i); if (to) V.applyMatrix4(to); X[i] = V.x; Y[i] = V.y; Z[i] = V.z * sg; }
  const wide = Math.max(...R.map(r => Math.max(r[3], r[4]))), mir = s.mirror, inMirror = (lx: number, hx: number, ly: number, hy: number, z: number) => mir ? lx > mir[0] - .06 && hx < mir[0] + .20 && ly > Math.max(mir[1] - .13, z > wide + .01 ? 0 : belt - .01) && hy < mir[1] + .13 && z > mir[2] - .135 : lx > x1 - .55 && hx < x1 + .3 && ly > belt - .1 && z > wide + .005;
  const kept = new Uint32Array(n); let m = 0; const rest = new Pile(g), leaf = Array.from({ length: k }, () => new Pile(g)), of = (x: number) => k === 2 && x < half ? 1 : 0; let any = false;
  for (let t = 0; t < n; t += 3) {
    { /* most of a car is nowhere near the door */ const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2, f = Z[a] + Z[b] + Z[c]; if (f < .9 || X[a] < x0 && X[b] < x0 && X[c] < x0 || X[a] > x1 + .3 && X[b] > x1 + .3 && X[c] > x1 + .3 || Y[a] < y0 && Y[b] < y0 && Y[c] < y0 || Y[a] > y1 + .3 && Y[b] > y1 + .3 && Y[c] > y1 + .3) { kept[m++] = a; kept[m++] = b; kept[m++] = c; continue; } }
    const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2, tri: [number, number, number] = [a, b, c], keep = () => { kept[m++] = a; kept[m++] = b; kept[m++] = c; };
    const zm = (Z[a] + Z[b] + Z[c]) / 3, lx = Math.min(X[a], X[b], X[c]), hx = Math.max(X[a], X[b], X[c]), ly = Math.min(Y[a], Y[b], Y[c]), hy = Math.max(Y[a], Y[b], Y[c]);
    if (zm < .3 || hx < x0 || lx > x1 + .3 || hy < y0 || ly > y1 + (k === 1 ? .3 : 0)) { keep(); continue; }
    const xm = (X[a] + X[b] + X[c]) / 3, ym = (Y[a] + Y[b] + Y[c]) / 3, r = lerpRow(R, ym), sk = skin(r, xm);
    /* the mirror stands out beyond the skin and goes along whole */ if (k === 1 && inMirror(lx, hx, ly, hy, Math.min(Z[a], Z[b], Z[c]))) { leaf[0].old(a); leaf[0].old(b); leaf[0].old(c); any = true; continue; }
    if (hx < x0 || lx > x1 || zm < sk - thick(r, xm, belt)) { keep(); continue; }
    // the piece inside, band by band; what is left over stays with the car
    let left: Q[] = [[1, 0, 0, X[a], Y[a], Z[a]], [0, 1, 0, X[b], Y[b], Z[b]], [0, 0, 1, X[c], Y[c], Z[c]]]; const inside: Q[][] = [], outside: Q[][] = [];
    { const [u, d] = split(left, q => q[4] - y0); if (d.length) outside.push(d); left = u; } if (left.length) { const [u, d] = split(left, q => y1 - q[4]); if (d.length) outside.push(d); left = u; }
    for (let i = 0; i < R.length - 1 && left.length; i++) {
      const p = R[i], q = R[i + 1]; if (left.every(v => v[4] > q[0])) continue; let [band, up] = split(left, v => q[0] - v[4]); left = up; if (!band.length) continue; const f = (e: 1 | 2) => (v: Q) => p[e] + (q[e] - p[e]) * (v[4] - p[0]) / (q[0] - p[0]);
      const [u, d] = split(band, v => v[3] - f(1)(v)); if (d.length) outside.push(d); if (!u.length) continue; const [w, o] = split(u, v => f(2)(v) - v[3]); if (o.length) outside.push(o); if (!w.length) continue; if (k === 1) inside.push(w); else { const [e, h] = split(w, v => v[3] - half); if (e.length) inside.push(e); if (h.length) inside.push(h); }
    }
    if (left.length) outside.push(left); if (!inside.length) { keep(); continue; } any = true;
    if (!outside.length && k === 1) { leaf[0].old(a); leaf[0].old(b); leaf[0].old(c); continue; }
    const put = (h: Pile, l: Q[]) => { for (let i = 1; i < l.length - 1; i++) { h.mix(tri, l[0]); h.mix(tri, l[i]); h.mix(tri, l[i + 1]); } }; for (const l of inside) put(leaf[of(l.reduce((m, q) => m + q[3], 0) / l.length)], l); for (const l of outside) put(rest, l);
  }
  if (!any && !shell) return null;
  if (shell) edges(rest, leaf, s, side, to, shell, belt, half); const whole = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) whole.setAttribute(k, a); whole.setIndex(new THREE.BufferAttribute(count > 65535 ? kept.slice(0, m) : new Uint16Array(kept.subarray(0, m)), 1)); whole.boundingSphere = g.boundingSphere; whole.boundingBox = g.boundingBox; return { rest: whole, bits: rest.build(), leaves: leaf.map(l => l.build()) };
}

type P3 = [number, number, number];
/** Edges of the door and of the opening, the inner sheet of the door and the rubber round the hole. */
function edges(rest: Pile, leaf: Pile[], s: DoorShape, side: number, to: THREE.Matrix4 | null, look: (kind: 'edge' | 'jamb' | 'inner' | 'seal') => Record<string, number[]>, belt: number, half: number) {
  const back = to ? to.clone().invert() : null, turn = back ? new THREE.Matrix3().getNormalMatrix(back) : null, V = new THREE.Vector3(), sg = -side;
  const quad = (h: Pile, a: P3, b: P3, c: P3, d: P3, kind: Parameters<typeof look>[0], n: P3) => {
    const st = look(kind), N = V.set(n[0], n[1], n[2] * sg).normalize(); if (turn) N.applyMatrix3(turn).normalize(); const nn = [N.x, N.y, N.z], put = (p: P3) => { const q = new THREE.Vector3(p[0], p[1], p[2] * sg); if (back) q.applyMatrix4(back); return h.add({ ...st, position: [q.x, q.y, q.z], normal: nn }); }, i = [put(a), put(b), put(c), put(d)];
    /* the side that is seen is where the normal points */ const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], (b[2] - a[2]) * sg).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], (d[2] - a[2]) * sg)), f = u.x * n[0] + u.y * n[1] + u.z * n[2] * sg > 0; h.index.push(...(f ? [i[0], i[1], i[2], i[0], i[2], i[3]] : [i[0], i[2], i[1], i[0], i[3], i[2]]));
  };
  /* the outline, once round: up the rear edge, down the front edge */ const ring = (rows: Row[], back_: (r: Row) => number, front: (r: Row) => number): P3[] => [...rows.map(r => [back_(r), r[0], skin(r, back_(r))] as P3), ...[...rows].reverse().map(r => [front(r), r[0], skin(r, front(r))] as P3)];
  const inset = (l: P3[], d: number): P3[] => { const cx = l.reduce((m, p) => m + p[0], 0) / l.length, cy = l.reduce((m, p) => m + p[1], 0) / l.length; return l.map((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; let nx = b[1] - a[1], ny = a[0] - b[0]; const m = Math.hypot(nx, ny) || 1; nx /= m; ny /= m; if (nx * (cx - p[0]) + ny * (cy - p[1]) < 0) { nx = -nx; ny = -ny; } return [p[0] + nx * d, p[1] + ny * d, p[2]]; }); };
  const band = (h: Pile, l: P3[], a: (p: P3) => number, b: (p: P3) => number, kind: Parameters<typeof look>[0], inward: number) => { const c = [0, 1].map(k => l.reduce((m, p) => m + p[k], 0) / l.length); l.forEach((p, i) => { const q = l[(i + 1) % l.length]; let nx = q[1] - p[1], ny = p[0] - q[0]; const m = Math.hypot(nx, ny); if (m < 1e-5) return; nx /= m; ny /= m; if ((nx * (c[0] - (p[0] + q[0]) / 2) + ny * (c[1] - (p[1] + q[1]) / 2)) * inward < 0) { nx = -nx; ny = -ny; } quad(h, [p[0], p[1], p[2] - a(p)], [q[0], q[1], q[2] - a(q)], [q[0], q[1], q[2] - b(q)], [p[0], p[1], p[2] - b(p)], kind, [nx, ny, 0]); }); };
  const R = s.rows, up = (y: number) => y > belt + .02, bottom = R[0][0] + .05;
  /* the opening: painted edge, seal, and a sill that reaches to the floor */ { const l = ring(R, r => r[1] - .002, r => r[2] + .002); band(rest, l, () => .004, p => up(p[1]) ? .085 : p[1] < bottom ? .26 : .15, 'jamb', 1); band(rest, inset(l, .010), p => up(p[1]) ? .040 : .058, p => up(p[1]) ? .058 : .078, 'seal', 1); }
  leaf.forEach((h, k) => {
    const a = leaf.length === 2 && k === 0 ? half + .003 : -99, b = leaf.length === 2 && k === 1 ? half - .003 : 99, l = inset(ring(R, r => Math.max(a, r[1]), r => Math.min(b, r[2])), .0035), low = R.filter(r => r[0] < belt - .004), L = [...low, lerpRow(R, belt - .004)];
    band(h, l, () => .006, p => up(p[1]) ? .036 : .066, 'edge', -1);
    /* the sheet inside: closes the door below the pane, seen past the card of the cabin */ for (let i = 0; i < L.length - 1; i++) { const p = L[i], q = L[i + 1], e = (r: Row, x: number): P3 => [x, r[0], skin(r, x) - .066], x = (r: Row, f: number) => f ? Math.min(b, r[2]) - .004 : Math.max(a, r[1]) + .004; quad(h, e(p, x(p, 0)), e(p, x(p, 1)), e(q, x(q, 1)), e(q, x(q, 0)), 'inner', [0, 0, -1]); }
    /* the frame of the pane seen from inside */ const T = [lerpRow(R, belt - .004), ...R.filter(r => r[0] > belt)], w = .032; for (let i = 0; i < T.length - 1; i++) for (const f of [0, 1]) { const p = T[i], q = T[i + 1], x = (r: Row) => f ? Math.min(b, r[2]) - .004 : Math.max(a, r[1]) + .004, e = (r: Row, d: number): P3 => { const X = x(r) + (f ? -d : d); return [X, r[0], skin(r, X) - .036]; }, m = (r: Row) => Math.min(w, Math.max(0, (Math.min(b, r[2]) - Math.max(a, r[1])) / 2 - .005)); quad(h, e(p, 0), e(p, m(p)), e(q, m(q)), e(q, 0), 'edge', [0, 0, -1]); }
  });
}

const M = new THREE.Matrix4(), N = new THREE.Matrix4();
/** The turn of a leaf in the frame of the car. open: 0 shut, 1 wide. */
export const swing = (l: Leaf, open: number, out = new THREE.Matrix4()) => out.makeTranslation(l.x, 0, l.z).multiply(M.makeRotationY(l.turn * open)).multiply(N.makeTranslation(-l.x, 0, -l.z));
