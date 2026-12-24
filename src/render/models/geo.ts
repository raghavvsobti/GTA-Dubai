/** Small mesh kit shared by every procedural model. No DOM, no global state. */
import * as THREE from 'three';

export type V3 = [number, number, number];
export type V2 = [number, number];
/** Surface style of a batch of triangles: linear colour, roughness, metalness, part id, alpha, swing. */
export interface Sty { c: number | V3; r?: number; m?: number; p?: number; a?: number; /** Extra float: hand set occlusion on cars, animation weight on people. */ e?: number; /** Blender finishing: > 0 bevel hard edges by this many metres, -1 subdivide. */ f?: number }
/** Switched on by art/export.mjs: geometry then carries `aFin` (finishing hint) and `aIsl` (source part id), and builders use more detail. */
export const exporting = { on: false };
export interface Prim { p: number[]; n: number[]; i: number[]; uv?: number[] }

const tmpColor = new THREE.Color();
export function lin(c: number | V3): V3 {
  if (typeof c !== 'number') return c;
  tmpColor.setHex(c, THREE.SRGBColorSpace);
  return [tmpColor.r, tmpColor.g, tmpColor.b];
}

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Small deterministic random generator. */
export function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Growable merged mesh: one of these becomes one draw call. */
export class Buf {
  p: number[] = []; n: number[] = []; c: number[] = []; rm: number[] = []; part: number[] = []; ex: number[] = []; fin: number[] = []; isl: number[] = []; islN = 0; i: number[] = [];
  get tris() { return this.i.length / 3; }
  get verts() { return this.p.length / 3; }

  add(g: Prim, s: Sty, m?: THREE.Matrix4): this {
    const base = this.p.length / 3, nv = g.p.length / 3, col = lin(s.c);
    const r = s.r ?? 0.6, me = s.m ?? 0, pt = s.p ?? 0, a = s.a ?? 1, e = s.e ?? 0;
    const el = m?.elements; let flip = false; let nm: number[] | null = null;
    if (el && m) { flip = m.determinant() < 0; nm = new THREE.Matrix3().getNormalMatrix(m).elements; }
    for (let k = 0; k < nv; k++) {
      let x = g.p[k * 3], y = g.p[k * 3 + 1], z = g.p[k * 3 + 2], nx = g.n[k * 3], ny = g.n[k * 3 + 1], nz = g.n[k * 3 + 2];
      if (el && nm) {
        const X = el[0] * x + el[4] * y + el[8] * z + el[12], Y = el[1] * x + el[5] * y + el[9] * z + el[13], Z = el[2] * x + el[6] * y + el[10] * z + el[14];
        const NX = nm[0] * nx + nm[3] * ny + nm[6] * nz, NY = nm[1] * nx + nm[4] * ny + nm[7] * nz, NZ = nm[2] * nx + nm[5] * ny + nm[8] * nz;
        const l = Math.hypot(NX, NY, NZ) || 1; x = X; y = Y; z = Z; nx = NX / l; ny = NY / l; nz = NZ / l;
      }
      this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2], a); this.rm.push(r, me); this.part.push(pt); this.ex.push(e); this.fin.push(s.f ?? 0); this.isl.push(this.islN);
    }
    this.islN++;
    for (let k = 0; k < g.i.length; k += 3) {
      if (flip) this.i.push(base + g.i[k], base + g.i[k + 2], base + g.i[k + 1]);
      else this.i.push(base + g.i[k], base + g.i[k + 1], base + g.i[k + 2]);
    }
    return this;
  }
  /** Add the primitive and its mirror image across z = 0. */
  addSym(g: Prim, s: Sty, m?: THREE.Matrix4): this {
    this.add(g, s, m);
    const f = new THREE.Matrix4().makeScale(1, 1, -1); if (m) f.multiply(m);
    return this.add(g, s, f);
  }
  append(b: Buf, m?: THREE.Matrix4): this {
    const from = this.p.length / 3, i0 = this.islN;
    this.add({ p: b.p, n: b.n, i: b.i }, { c: 0 }, m);
    for (let k = 0; k < b.verts; k++) {
      const o = (from + k) * 4; for (let q = 0; q < 4; q++) this.c[o + q] = b.c[k * 4 + q];
      this.rm[(from + k) * 2] = b.rm[k * 2]; this.rm[(from + k) * 2 + 1] = b.rm[k * 2 + 1];
      this.part[from + k] = b.part[k]; this.ex[from + k] = b.ex[k]; this.fin[from + k] = b.fin[k]; this.isl[from + k] = i0 + b.isl[k];
    }
    this.islN = i0 + b.islN;
    return this;
  }
  /** Vertex colour is rgb (or rgba), `aORM` = occlusion/roughness/metalness, `aPart` = part id, plus an optional extra float. */
  geo(o: { alpha?: boolean; rm?: boolean; part?: boolean; extra?: string } = {}): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); const nv = this.verts;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    if (o.alpha) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 4));
    else {
      const c = new Float32Array(nv * 3); for (let k = 0; k < nv; k++) { c[k * 3] = this.c[k * 4]; c[k * 3 + 1] = this.c[k * 4 + 1]; c[k * 3 + 2] = this.c[k * 4 + 2]; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    }
    if (o.rm) { const q = new Float32Array(nv * 3); for (let k = 0; k < nv; k++) { q[k * 3] = 1 - this.ex[k]; q[k * 3 + 1] = this.rm[k * 2]; q[k * 3 + 2] = this.rm[k * 2 + 1]; } g.setAttribute('aORM', new THREE.BufferAttribute(q, 3)); }
    if (exporting.on) { g.setAttribute('aFin', new THREE.BufferAttribute(new Float32Array(this.fin), 1)); g.setAttribute('aIsl', new THREE.BufferAttribute(new Float32Array(this.isl), 1)); }
    if (o.part) g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(this.part), 1));
    if (o.extra) g.setAttribute(o.extra, new THREE.BufferAttribute(new Float32Array(this.ex), 1));
    g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

// ---- transforms -----------------------------------------------------------------------------
export function T(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
}
export function xf(g: Prim, m: THREE.Matrix4): Prim { const b = new Buf().add(g, { c: 0 }, m); return { p: b.p, n: b.n, i: b.i }; }
/** Matrix whose local +y points from a to b, origin at a. */
export function along(a: V3, b: V3): THREE.Matrix4 {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return new THREE.Matrix4().compose(new THREE.Vector3(...a), q, new THREE.Vector3(1, 1, 1));
}

// ---- primitives -----------------------------------------------------------------------------
export function fromGeo(g: THREE.BufferGeometry): Prim {
  const p = Array.from(g.attributes.position.array as Float32Array), n = Array.from(g.attributes.normal.array as Float32Array);
  const i = g.index ? Array.from(g.index.array) : Array.from({ length: p.length / 3 }, (_, k) => k);
  g.dispose(); return { p, n, i };
}
/** Plain 12 triangle box centred on the origin. */
export function box(w: number, h: number, d: number): Prim { return fromGeo(new THREE.BoxGeometry(w, h, d)); }
/** Rounded box, `k` segments on each edge radius. */
export function rbox(w: number, h: number, d: number, r = 0.01, k = 1): Prim {
  const H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0], H[1], H[2]);
  const g: Prim = { p: [], n: [], i: [] }; const N = 2 * k + 2;
  for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) {
    const b = (ax + 1) % 3, c = (ax + 2) % 3, base = g.p.length / 3;
    const line = (half: number) => { const o: V2[] = []; for (let j = 0; j <= k; j++) o.push([-(half - r), Math.tan(-Math.PI / 4 * (1 - j / k))]); for (let j = 0; j <= k; j++) o.push([half - r, Math.tan(Math.PI / 4 * j / k)]); return o; };
    const B = line(H[b]), C = line(H[c]);
    for (const [cb, tb] of B) for (const [cc, tc] of C) {
      const l = Math.hypot(1, tb, tc), v = [0, 0, 0], q = [0, 0, 0];
      q[ax] = sg / l; q[b] = tb / l; q[c] = tc / l; v[ax] = sg * (H[ax] - r) + r * q[ax]; v[b] = cb + r * q[b]; v[c] = cc + r * q[c];
      g.p.push(v[0], v[1], v[2]); g.n.push(q[0], q[1], q[2]);
    }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) {
      const a = base + i * N + j, e = a + 1, f = a + N, h2 = f + 1;
      if (sg > 0) g.i.push(a, f, e, e, f, h2); else g.i.push(a, e, f, e, h2, f);
    }
  }
  return g;
}
export function cyl(r0: number, r1: number, h: number, seg = 12, caps = true): Prim {
  const g = fromGeo(new THREE.CylinderGeometry(r1, r0, h, seg, 1, !caps)); for (let k = 1; k < g.p.length; k += 3) g.p[k] += h / 2; return g;
}
export function sphere(r: number, a = 12, b = 8, t0 = 0, t1 = Math.PI): Prim { return fromGeo(new THREE.SphereGeometry(r, a, b, 0, Math.PI * 2, t0, t1 - t0)); }

/** Grid of points -> smooth surface. rows[i][j]; normals by cross(dRow, dCol); flip reverses facing. */
export function surf(rows: V3[][], o: { closeI?: boolean; closeJ?: boolean; flip?: boolean } = {}): Prim {
  const I = rows.length, J = rows[0].length, g: Prim = { p: [], n: [], i: [] };
  const at = (i: number, j: number): V3 => rows[o.closeI ? (i + I) % I : clamp(i, 0, I - 1)][o.closeJ ? (j + J) % J : clamp(j, 0, J - 1)];
  const sg = o.flip ? -1 : 1;
  for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) {
    const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), q = rows[i][j];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) { nx = 0; ny = 1; nz = 0; } else { nx *= sg / l; ny *= sg / l; nz *= sg / l; }
    g.p.push(...q); g.n.push(nx, ny, nz);
  }
  const Ie = o.closeI ? I : I - 1, Je = o.closeJ ? J : J - 1;
  for (let i = 0; i < Ie; i++) for (let j = 0; j < Je; j++) {
    const a = i * J + j, b = i * J + (j + 1) % J, c = ((i + 1) % I) * J + j, d = ((i + 1) % I) * J + (j + 1) % J;
    if (o.flip) g.i.push(a, b, c, b, d, c); else g.i.push(a, c, b, b, c, d);
  }
  return g;
}
/** Recompute normals with a crease angle (degrees); splits vertices. */
export function crease(g: Prim, deg = 35): Prim {
  const cos = Math.cos(deg * Math.PI / 180), key = (k: number) => `${Math.round(g.p[k * 3] * 2e4)},${Math.round(g.p[k * 3 + 1] * 2e4)},${Math.round(g.p[k * 3 + 2] * 2e4)}`;
  const map = new Map<string, number[]>(), fn: V3[] = [], fa: number[] = [];
  const o: Prim = { p: [], n: [], i: [] };
  const keys: string[] = []; for (let k = 0; k < g.p.length / 3; k++) keys.push(key(k));
  const T3 = g.i.length / 3;
  for (let t = 0; t < T3; t++) {
    const [a, b, c] = [g.i[t * 3] * 3, g.i[t * 3 + 1] * 3, g.i[t * 3 + 2] * 3];
    const ux = g.p[b] - g.p[a], uy = g.p[b + 1] - g.p[a + 1], uz = g.p[b + 2] - g.p[a + 2], vx = g.p[c] - g.p[a], vy = g.p[c + 1] - g.p[a + 1], vz = g.p[c + 2] - g.p[a + 2];
    const n: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1; fa.push(l); fn.push([n[0] / l, n[1] / l, n[2] / l]);
    for (let q = 0; q < 3; q++) { const kk = keys[g.i[t * 3 + q]]; const m = map.get(kk); if (m) m.push(t); else map.set(kk, [t]); }
  }
  const out = new Map<string, number>();
  for (let t = 0; t < T3; t++) {
    if (fa[t] < 1e-11) continue;
    for (let q = 0; q < 3; q++) {
      const v = g.i[t * 3 + q], f = fn[t]; let x = 0, y = 0, z = 0;
      for (const u of map.get(keys[v])!) { const h = fn[u]; if (h[0] * f[0] + h[1] * f[1] + h[2] * f[2] >= cos) { x += h[0] * fa[u]; y += h[1] * fa[u]; z += h[2] * fa[u]; } }
      const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      const kk = `${keys[v]}|${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; let id = out.get(kk);
      if (id === undefined) { id = o.p.length / 3; out.set(kk, id); o.p.push(g.p[v * 3], g.p[v * 3 + 1], g.p[v * 3 + 2]); o.n.push(x, y, z); }
      o.i.push(id);
    }
  }
  return o;
}
/** Lathe about +z. profile = [radius, z][]; corners sharper than `deg` are creased. Faces to the left of travel (+z going, outward). */
export function latheZ(profile: V2[], seg: number, deg = 40, a0 = 0, a1 = Math.PI * 2): Prim {
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6, rows: V3[][] = [];
  const g: Prim = { p: [], n: [], i: [] };
  void rows;
  for (let k = 0; k < profile.length - 1; k++) {
    const [r0, z0] = profile[k], [r1, z1] = profile[k + 1];
    const nrm = (a: V2, b: V2): V2 => { const dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1; return [dz / l, -dr / l]; };
    const me = nrm(profile[k], profile[k + 1]); let n0 = me, n1 = me; const c = Math.cos(deg * Math.PI / 180);
    if (k > 0) { const q = nrm(profile[k - 1], profile[k]); if (q[0] * me[0] + q[1] * me[1] > c) n0 = [q[0] + me[0], q[1] + me[1]]; }
    if (k < profile.length - 2) { const q = nrm(profile[k + 1], profile[k + 2]); if (q[0] * me[0] + q[1] * me[1] > c) n1 = [q[0] + me[0], q[1] + me[1]]; }
    const l0 = Math.hypot(...n0), l1 = Math.hypot(...n1), base = g.p.length / 3;
    for (let s = 0; s <= seg; s++) {
      const a = a0 + (a1 - a0) * (full && s === seg ? 0 : s / seg), ca = Math.cos(a), sa = Math.sin(a);
      g.p.push(r0 * ca, r0 * sa, z0, r1 * ca, r1 * sa, z1);
      g.n.push(n0[0] / l0 * ca, n0[0] / l0 * sa, n0[1] / l0, n1[0] / l1 * ca, n1[0] / l1 * sa, n1[1] / l1);
    }
    for (let s = 0; s < seg; s++) { const a = base + s * 2; if (r0 > 1e-6) g.i.push(a, a + 2, a + 1); if (r1 > 1e-6) g.i.push(a + 1, a + 2, a + 3); }
  }
  return g;
}
/** Tube along a polyline; radius may vary; optional elliptical section scale. */
export function tube(path: V3[], r: number | ((t: number) => number), sides = 6, closed = false, caps = true, squash = 1): Prim {
  const n = path.length, rows: V3[][] = []; let up = new THREE.Vector3(0, 1, 0);
  const tan = (i: number) => { const a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]; return new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); };
  const t0 = tan(0); if (Math.abs(t0.y) > 0.9) up = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) {
    const t = tan(i), side = new THREE.Vector3().crossVectors(t, up).normalize(), u2 = new THREE.Vector3().crossVectors(side, t).normalize(); up = u2;
    const rr = typeof r === 'number' ? r : r(i / (n - 1)), row: V3[] = [];
    for (let k = 0; k < sides; k++) { const a = k / sides * Math.PI * 2, c = Math.cos(a) * rr, s = Math.sin(a) * rr * squash; row.push([path[i][0] + side.x * c + u2.x * s, path[i][1] + side.y * c + u2.y * s, path[i][2] + side.z * c + u2.z * s]); }
    rows.push(row);
  }
  const g = surf(rows, { closeJ: true, closeI: closed });
  if (caps && !closed) for (const e of [0, n - 1]) {
    const base = g.p.length / 3, t = tan(e), s = e ? 1 : -1;
    for (const q of [path[e], ...rows[e]]) { g.p.push(...q); g.n.push(t.x * s, t.y * s, t.z * s); }
    for (let k = 0; k < sides; k++) { const a = base + 1 + k, b = base + 1 + (k + 1) % sides; if (e) g.i.push(base, b, a); else g.i.push(base, a, b); }
  }
  return g;
}
/** Extrude a closed 2D outline (counter clockwise, x/y) along +z from 0 to d, flat shaded edges below `deg`. */
export function extrude(poly: V2[], d: number, deg = 30, holes: V2[][] = []): Prim {
  const sh = new THREE.Shape(poly.map(q => new THREE.Vector2(q[0], q[1]))); for (const h of holes) sh.holes.push(new THREE.Path(h.map(q => new THREE.Vector2(q[0], q[1]))));
  return crease(fromGeo(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, steps: 1 })), deg);
}
/** Flat outline facing +z. */
export function flat(poly: V2[]): Prim { return fromGeo(new THREE.ShapeGeometry(new THREE.Shape(poly.map(q => new THREE.Vector2(q[0], q[1]))))); }
export function quad(a: V3, b: V3, c: V3, d: V3): Prim {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
  const m = n.map(q => q / l); return { p: [...a, ...b, ...c, ...d], n: [...m, ...m, ...m, ...m], i: [0, 1, 2, 0, 2, 3] };
}
/** Loft between closed or open outlines given as 3D rings, with optional end caps (fans about the ring centroid). */
export function loft(rings: V3[][], o: { caps?: boolean; flip?: boolean; deg?: number } = {}): Prim {
  const g = surf(rings, { closeJ: true, flip: o.flip });
  if (o.caps !== false) for (const e of [0, rings.length - 1]) {
    const r = rings[e], base = g.p.length / 3, c: V3 = [0, 0, 0]; for (const q of r) { c[0] += q[0] / r.length; c[1] += q[1] / r.length; c[2] += q[2] / r.length; }
    for (const q of [c, ...r]) { g.p.push(...q); g.n.push(0, 1, 0); }
    for (let k = 0; k < r.length; k++) { const a = base + 1 + k, b = base + 1 + (k + 1) % r.length; if ((e === 0) === !o.flip) g.i.push(base, a, b); else g.i.push(base, b, a); }
  }
  return crease(g, o.deg ?? 40);
}
export function triCount(o: THREE.Object3D): { tris: number; calls: number } {
  let tris = 0, calls = 0; o.traverse(m => { const g = (m as THREE.Mesh).geometry; if (g && (m as THREE.Mesh).isMesh) { calls++; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return { tris, calls };
}

// ---- one dimensional curves -------------------------------------------------------------------
export type Curve = (x: number) => number;
/** Smooth keyed curve. Keys [x, y] or [x, y, 1]; the flag marks a crease. Values are tabulated and lightly blurred so curvature is continuous. */
export function curve(keys: (V2 | V3)[], blur = 0.03): Curve {
  const k = [...keys].sort((a, b) => a[0] - b[0]); const n = k.length;
  if (n === 1) return () => k[0][1];
  const h: number[] = [], d: number[] = []; for (let i = 0; i < n - 1; i++) { h.push(k[i + 1][0] - k[i][0]); d.push((k[i + 1][1] - k[i][1]) / h[i]); }
  const mL: number[] = [], mR: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) { mL.push(d[0]); mR.push(d[0]); continue; } if (i === n - 1) { mL.push(d[n - 2]); mR.push(d[n - 2]); continue; }
    if (k[i][2]) { mL.push(d[i - 1]); mR.push(d[i]); continue; }
    let m = (h[i] * d[i - 1] + h[i - 1] * d[i]) / (h[i] + h[i - 1]);
    if (d[i - 1] * d[i] <= 0) m = 0; else { const lim = 3 * Math.min(Math.abs(d[i - 1]), Math.abs(d[i])); if (Math.abs(m) > lim) m = Math.sign(m) * lim; }
    mL.push(m); mR.push(m);
  }
  const N = 1024, x0 = k[0][0], x1 = k[n - 1][0], st = (x1 - x0) / N; let tab = new Float64Array(N + 1); let s = 0;
  for (let q = 0; q <= N; q++) {
    const x = x0 + q * st; while (s < n - 2 && x > k[s + 1][0]) s++;
    const t = clamp((x - k[s][0]) / h[s], 0, 1), t2 = t * t, t3 = t2 * t;
    tab[q] = (2 * t3 - 3 * t2 + 1) * k[s][1] + (t3 - 2 * t2 + t) * h[s] * mR[s] + (-2 * t3 + 3 * t2) * k[s + 1][1] + (t3 - t2) * h[s] * mL[s + 1];
  }
  const rad = Math.floor(blur / st);
  if (rad > 0) {
    const brk = [0, ...k.filter((q, i) => q[2] && i > 0 && i < n - 1).map(q => Math.round((q[0] - x0) / st)), N];
    for (let pass = 0; pass < 2; pass++) {
      const o = new Float64Array(N + 1);
      for (let b = 0; b < brk.length - 1; b++) for (let q = brk[b]; q <= brk[b + 1]; q++) { const r = Math.min(rad, q - brk[b], brk[b + 1] - q); let a = 0; for (let e = -r; e <= r; e++) a += tab[q + e]; o[q] = a / (2 * r + 1); }
      tab = o;
    }
  }
  return x => { const u = clamp((x - x0) / st, 0, N), i = Math.min(N - 1, Math.floor(u)), f = u - i; return tab[i] * (1 - f) + tab[i + 1] * f; };
}
/** Smooth closed outline through control points with corner rounding radius; returns dense polyline. */
export function outline(pts: (V2 | V3)[], r = 0.02, n = 5): V2[] {
  const o: V2[] = [], N = pts.length;
  for (let i = 0; i < N; i++) {
    const a = pts[(i + N - 1) % N], b = pts[i], c = pts[(i + 1) % N], rr = b[2] ?? r;
    const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), ta = Math.min(rr / la, 0.48), tc = Math.min(rr / lc, 0.48);
    if (rr <= 0) { o.push([b[0], b[1]]); continue; }
    const p: V2 = [mix(b[0], a[0], ta), mix(b[1], a[1], ta)], q: V2 = [mix(b[0], c[0], tc), mix(b[1], c[1], tc)];
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; o.push([u * u * p[0] + 2 * u * t * b[0] + t * t * q[0], u * u * p[1] + 2 * u * t * b[1] + t * t * q[1]]); }
  }
  return o;
}
/** Signed distance to a closed polyline, negative inside. */
export function sdPoly(poly: V2[]): (x: number, y: number) => number {
  const n = poly.length; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const q of poly) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  return (x, y) => {
    const bx = Math.max(x0 - x, x - x1, 0), by = Math.max(y0 - y, y - y1, 0); if (bx > 0.25 || by > 0.25) return Math.hypot(bx, by);
    let d = 1e9, ins = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = poly[j][0], ay = poly[j][1], ex = poly[i][0] - ax, ey = poly[i][1] - ay, wx = x - ax, wy = y - ay, l = ex * ex + ey * ey || 1e-12, t = clamp((wx * ex + wy * ey) / l, 0, 1);
      const qx = wx - ex * t, qy = wy - ey * t; d = Math.min(d, qx * qx + qy * qy);
      if ((poly[i][1] > y) !== (ay > y) && x < (ax - poly[i][0]) * (y - poly[i][1]) / (ay - poly[i][1]) + poly[i][0]) ins = !ins;
    }
    d = Math.sqrt(d); return ins ? -d : d;
  };
}
