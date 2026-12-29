// Step 2 without Blender, for vehicles: subdivides the seats, bakes ambient occlusion into the vertices with rays and writes plain GLBs for compress.mjs.
// usage: node art/bake.mjs <rawDir> <outDir> [--samples 32] ids...
import { Document, NodeIO } from '@gltf-transform/core';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { calm } from './calm.mjs';
import { MS, reduce } from './reduce.mjs';

const a = process.argv.slice(2), si = a.indexOf('--samples'), samples = si >= 0 ? +a.splice(si, 2)[1] : 32, [src, out, ...ids] = a;
const SKIP = new Set(['glass', 'screens', 'plates', 'mirrorLeft', 'mirrorRight', 'mirrorCentre', 'head', 'tail', 'brake', 'left', 'right', 'reverse']);

/** One level of Loop subdivision for the triangles marked with -1 (seats). Points at the same place inside one part count as one. */
function subdivide(m) {
  const fin = m.attrs.aFin?.data, isl = m.attrs.aIsl?.data; if (!fin) return m; const soft = [], hard = []; for (let t = 0; t < m.index.length; t += 3) (fin[m.index[t]] < 0 ? soft : hard).push(m.index[t], m.index[t + 1], m.index[t + 2]); if (!soft.length) return m;
  const P = m.attrs.position.data, keys = Object.keys(m.attrs), id = new Map(), rep = [], w = new Map(), weld = v => { let q = w.get(v); if (q === undefined) { const k = `${isl[v]},${Math.round(P[v * 3] * 2e4)},${Math.round(P[v * 3 + 1] * 2e4)},${Math.round(P[v * 3 + 2] * 2e4)}`; q = id.get(k); if (q === undefined) { q = rep.length; id.set(k, q); rep.push(v); } w.set(v, q); } return q; };
  const T = []; for (let t = 0; t < soft.length; t += 3) { const q = [weld(soft[t]), weld(soft[t + 1]), weld(soft[t + 2])]; if (q[0] !== q[1] && q[1] !== q[2] && q[0] !== q[2]) T.push(q); }
  const n0 = rep.length, at = v => [P[rep[v] * 3], P[rep[v] * 3 + 1], P[rep[v] * 3 + 2]], E = new Map(), ek = (x, y) => x < y ? x * 1e6 + y : y * 1e6 + x; for (const [x, y, z] of T) for (const [p, q, o] of [[x, y, z], [y, z, x], [z, x, y]]) { const k = ek(p, q), e = E.get(k); if (e) e.o.push(o); else E.set(k, { p, q, o: [o], v: -1 }); }
  const nb = Array.from({ length: n0 }, () => new Set()), rim = Array.from({ length: n0 }, () => []); for (const e of E.values()) { nb[e.p].add(e.q); nb[e.q].add(e.p); if (e.o.length === 1) { rim[e.p].push(e.q); rim[e.q].push(e.p); } }
  const V = [], from = []; for (let v = 0; v < n0; v++) { const p = at(v), l = rim[v].length === 2 ? rim[v] : [...nb[v]], n = l.length, b = rim[v].length === 2 ? 1 / 8 : rim[v].length ? 0 : n === 3 ? 3 / 16 : 3 / 8 / n, o = p.map(q => q * (1 - (rim[v].length ? 2 : n) * b)); if (b) for (const q of l) at(q).forEach((c, i) => { o[i] += c * b; }); V.push(o); from.push([rep[v], rep[v]]); }
  for (const e of E.values()) { const p = at(e.p), q = at(e.q); e.v = V.length; V.push(e.o.length === 2 ? p.map((c, i) => (c + q[i]) * 3 / 8 + (at(e.o[0])[i] + at(e.o[1])[i]) / 8) : p.map((c, i) => (c + q[i]) / 2)); from.push([rep[e.p], rep[e.q]]); }
  const F = []; for (const [x, y, z] of T) { const p = E.get(ek(x, y)).v, q = E.get(ek(y, z)).v, r = E.get(ek(z, x)).v; F.push(x, p, r, p, y, q, r, q, z, p, q, r); }
  const N = V.map(() => [0, 0, 0]); for (let t = 0; t < F.length; t += 3) { const [p, q, r] = [V[F[t]], V[F[t + 1]], V[F[t + 2]]], u = q.map((c, i) => c - p[i]), v = r.map((c, i) => c - p[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) N[F[t + k]][i] += n[i]; } for (const n of N) { const l = Math.hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l; }
  const c0 = P.length / 3, attrs = {}; for (const k of keys) { const s = m.attrs[k].size, d = m.attrs[k].data, o = new Float32Array(d.length + V.length * s); o.set(d); V.forEach((p, v) => { for (let i = 0; i < s; i++) o[(c0 + v) * s + i] = k === 'position' ? p[i] : k === 'normal' ? N[v][i] : (d[from[v][0] * s + i] + d[from[v][1] * s + i]) / 2; }); attrs[k] = { size: s, data: o }; }
  return { attrs, index: Uint32Array.from([...hard, ...F.map(i => i + c0)]) };
}
/** Drops points that no triangle uses. */
function tidy(m) { const n = m.attrs.position.data.length / 3, re = new Int32Array(n).fill(-1); let k = 0; const index = m.index.map(i => re[i] < 0 ? (re[i] = k++) : re[i]), attrs = {}; for (const [q, { size: s, data }] of Object.entries(m.attrs)) { const o = new Float32Array(k * s); for (let i = 0; i < n; i++) if (re[i] >= 0) for (let c = 0; c < s; c++) o[re[i] * s + c] = data[i * s + c]; attrs[q] = { size: s, data: o }; } return { attrs, index }; }

/** Ray tree over triangles [ax ay az e1 e2]. */
class Tree {
  constructor(tris) {
    const n = tris.length / 9; this.t = tris; const id = this.id = new Uint32Array(n), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { id[i] = i; for (let k = 0; k < 3; k++) c[i * 3 + k] = (tris[i * 9 + k] + tris[i * 9 + 3 + k] + tris[i * 9 + 6 + k]) / 3; }
    this.box = []; this.kid = []; const make = (a, b) => { const q = this.kid.length / 2; this.kid.push(0, 0); const B = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], C = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = a; i < b; i++) { for (let v = 0; v < 9; v++) { const x = tris[id[i] * 9 + v], k = v % 3; if (x < B[k]) B[k] = x; if (x > B[k + 3]) B[k + 3] = x; } for (let k = 0; k < 3; k++) { const x = c[id[i] * 3 + k]; if (x < C[k]) C[k] = x; if (x > C[k + 3]) C[k + 3] = x; } } this.box.push(...B);
      if (b - a <= 6) { this.kid[q * 2] = -(a + 1); this.kid[q * 2 + 1] = b - a; return q; } const d = [0, 1, 2].map(k => C[k + 3] - C[k]), k = d.indexOf(Math.max(...d)), s = id.subarray(a, b).slice().sort((x, y) => c[x * 3 + k] - c[y * 3 + k]); id.set(s, a); const m = (a + b) >> 1, l = make(a, m), r = make(m, b); this.kid[q * 2] = l; this.kid[q * 2 + 1] = r; return q; };
    make(0, n); this.box = Float32Array.from(this.box); this.kid = Int32Array.from(this.kid); this.st = new Int32Array(128);
  }
  hit(ox, oy, oz, dx, dy, dz, far) {
    const { box: B, kid: K, st, id, t } = this, ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); let n = 0; st[n++] = 0;
    while (n) { const q = st[--n], o = q * 6; let a = (B[o] - ox) * ix, b = (B[o + 3] - ox) * ix, lo = Math.min(a, b), hi = Math.max(a, b); a = (B[o + 1] - oy) * iy; b = (B[o + 4] - oy) * iy; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); a = (B[o + 2] - oz) * iz; b = (B[o + 5] - oz) * iz; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); if (hi < Math.max(lo, 0) || lo > far) continue;
      const l = K[q * 2]; if (l >= 0 && !(l === 0)) { st[n++] = l; st[n++] = K[q * 2 + 1]; continue; } if (l >= 0) continue;
      for (let i = -l - 1, e = i + K[q * 2 + 1]; i < e; i++) { const g = id[i] * 9, e1x = t[g + 3] - t[g], e1y = t[g + 4] - t[g + 1], e1z = t[g + 5] - t[g + 2], e2x = t[g + 6] - t[g], e2y = t[g + 7] - t[g + 1], e2z = t[g + 8] - t[g + 2], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-14) continue; const inv = 1 / det, sx = ox - t[g], sy = oy - t[g + 1], sz = oz - t[g + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue; const d = (e2x * qx + e2y * qy + e2z * qz) * inv; if (d > 5e-4 && d < far) return true; } }
    return false;
  }
}
// cosine weighted directions, turned by a different angle at every point
const DIR = Array.from({ length: samples }, (_, i) => { const r = Math.sqrt((i + 0.5) / samples), p = i * 2.399963; return [r * Math.cos(p), r * Math.sin(p), Math.sqrt(1 - r * r)]; });
function occlusion(tree, P, N, dist, ground) {
  const n = P.length / 3, o = new Float32Array(n), seen = new Map(); for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2], key = `${Math.round(x * 2e4)},${Math.round(y * 2e4)},${Math.round(z * 2e4)},${Math.round(nx * 20)},${Math.round(ny * 20)},${Math.round(nz * 20)}`, old = seen.get(key); if (old !== undefined) { o[i] = old; continue; }
    const s = nz >= 0 ? 1 : -1, q = -1 / (s + nz), b = nx * ny * q, tx = 1 + s * nx * nx * q, ty = s * b, tz = -s * nx, bx = b, by = s + ny * ny * q, bz = -ny, h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453, an = (h - Math.floor(h)) * 6.2832, ca = Math.cos(an), sa = Math.sin(an), ox = x + nx * 1.5e-3, oy = y + ny * 1.5e-3, oz = z + nz * 1.5e-3; let c = 0;
    for (const [p0, q0, w] of DIR) { const p = p0 * ca - q0 * sa, r = p0 * sa + q0 * ca, dx = tx * p + bx * r + nx * w, dy = ty * p + by * r + ny * w, dz = tz * p + bz * r + nz * w; if ((ground && dy < 0 && oy / -dy < dist) || tree.hit(ox, oy, oz, dx, dy, dz, dist)) c++; }
    seen.set(key, o[i] = 1 - c / samples); }
  return o;
}
function smooth(o, index, P) { const id = new Map(), n = o.length, at = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`; let q = id.get(k); if (q === undefined) id.set(k, q = i); at[i] = i; void q; } const s = Float32Array.from(o, v => v * 2), w = new Float32Array(n).fill(2); for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = index[t + a], q = index[t + b]; s[p] += o[q]; s[q] += o[p]; w[p]++; w[q]++; } return s.map((v, i) => v / w[i]); }

/** Points with another part right in front of them, such as the wing below the lip of a wheel arch. */
const covered = (tree, P, N) => Uint8Array.from({ length: P.length / 3 }, (_, i) => +tree.hit(P[i * 3] + N[i * 3] * 1.5e-3, P[i * 3 + 1] + N[i * 3 + 1] * 1.5e-3, P[i * 3 + 2] + N[i * 3 + 2] * 1.5e-3, N[i * 3], N[i * 3 + 1], N[i * 3 + 2], .06));
/** Points that lie hidden under another part take the light of their neighbours, or their shadow runs across the whole panel. */
function fill(o, index, part, under, dark = 0.45) {
  const known = Uint8Array.from(o, (v, i) => +((v >= dark && !under[i]) || (part && part[i] !== 1))); let a = o.slice();
  for (let r = 0; r < 12; r++) { const s = new Float32Array(o.length), w = new Uint16Array(o.length); for (let t = 0; t < index.length; t += 3) for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) { const p = index[t + i], q = index[t + j]; if (known[q]) { s[p] += a[q]; w[p]++; } if (known[p]) { s[q] += a[p]; w[q]++; } } let n = 0; const k = known.slice(); for (let i = 0; i < o.length; i++) if (!k[i] && w[i]) { a[i] = s[i] / w[i]; known[i] = 1; n++; } if (!n) break; }
  return a;
}

/** Cars of the player stay below their limit: what is too much goes from the parts that show it least. */
const LIMIT = 119_000, WHEELS = ['wheelFL', 'wheelFR', 'wheelRL', 'wheelRR'];
/** The skin of the car and everything written on it is never reduced, or lights show dents and words lose letters. */
function fit(nodes, W) {
  // The dashboard is right before the eyes in the view from the seat. Only what lies behind the steering wheel gives triangles, but not the mirror and the visors.
  const at = k => W[nodes.findIndex(n => n.name === k)]?.[12], wheel = at('steeringWheel') === undefined ? undefined : at('steeringWheel') - at('cabin'), at1 = W[nodes.findIndex(n => n.name === 'mirrorCentre')], top = at1 && at1[13] - W[nodes.findIndex(n => n.name === 'cabin')][13] - .14, front = m => wheel === undefined ? null : Uint8Array.from({ length: m.attrs.position.data.length / 3 }, (_, i) => { const x = m.attrs.position.data[i * 3], y = m.attrs.position.data[i * 3 + 1]; return +(x > wheel + .06 || top !== undefined && y > top && x > wheel - .30); });
  const size = n => n.m.index.length / 3, body = nodes.find(n => n.name === 'paint'), livery = !body?.m || size(body) < 15_000, give = [...WHEELS.map(k => [k, .45, .0035]), ['cabin', .45, .003], ...livery ? [] : [['trim', .15, .0008]]];
  for (const strong of [1, 1.5, 2.2, 3, 4, 6, 9]) { const L = give.map(([k, s, e]) => [nodes.find(n => n.name === k), s, e]).filter(q => q[0]?.m), over = nodes.reduce((s, n) => s + (n.m ? size(n) : 0), 0) - LIMIT; if (over <= 0) return; const all = L.reduce((s, [n, k]) => s + size(n) * k, 0); for (const [n, k, e] of L) { reduce(n.m, Math.floor(size(n) * (1 - k * Math.min(1, over * 1.04 / all))), e * strong, .25, n.name === 'cabin' && strong < 4 ? front(n.m) : null); n.m = tidy(n.m); } }
}

mkdirSync(out, { recursive: true }); await MS.ready;
for (const id of ids) {
  const t0 = Date.now(), A = JSON.parse(readFileSync(join(src, id + '.json'), 'utf8')), raw = readFileSync(join(src, id + '.bin')), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength), car = A.kind === 'car', doc = new Document(), bin = doc.createBuffer(), scene = doc.createScene('scene'), nodes = [], W = []; let tris = 0;
  const mul = (p, q) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += p[k * 4 + r] * q[c * 4 + k]; return o; }, UP = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const n of A.nodes) { W.push(mul(n.parent >= 0 ? W[n.parent] : UP, n.matrix)); if (!n.mesh) continue; const m = { attrs: {}, index: new Uint32Array(buf, n.mesh.index.offset, n.mesh.index.count) }; for (const [k, q] of Object.entries(n.mesh.attrs)) m.attrs[k] = { size: q.size, data: new Float32Array(buf, q.offset, q.count) }; n.m = tidy(subdivide(m)); }
  if (car && !A.exact) for (const n of A.nodes) if (n.m && n.name === 'paint') calm(n.m, 4, 0.72); else if (n.m && n.name === 'trim') calm(n.m, 6, 0.86); // bodies sampled on a grid
  if (car) fit(A.nodes, W); for (const n of A.nodes) if (n.m) tris += n.m.index.length / 3;
  const place = (n, M) => { const P = n.m.attrs.position.data, N = n.m.attrs.normal.data, p = new Float32Array(P.length), q = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) for (let r = 0; r < 3; r++) { p[i + r] = M[r] * P[i] + M[4 + r] * P[i + 1] + M[8 + r] * P[i + 2] + M[12 + r]; q[i + r] = M[r] * N[i] + M[4 + r] * N[i + 1] + M[8 + r] * N[i + 2]; } return [p, q]; }, soup = l => { const t = new Float32Array(l.reduce((s, [, m]) => s + m.index.length * 3, 0)); let o = 0; for (const [p, m] of l) for (const i of m.index) { t[o++] = p[i * 3]; t[o++] = p[i * 3 + 1]; t[o++] = p[i * 3 + 2]; } return t; };
  const dist = A.aoDistance ?? 0.7, world = A.nodes.map((n, i) => n.m ? place(n, W[i]) : null), whole = car ? new Tree(soup(A.nodes.map((n, i) => n.m && !SKIP.has(n.name) ? [world[i][0], n.m] : null).filter(Boolean))) : null;
  A.nodes.forEach((n, i) => {
    const node = doc.createNode(n.name).setMatrix(n.matrix); if (n.extras) node.setExtras(n.extras); nodes.push(node); if (n.parent >= 0) nodes[n.parent].addChild(node); else scene.addChild(node); if (!n.m) return;
    const { attrs: at, index } = n.m, [P, N] = world[i], count = P.length / 3; let ao = new Float32Array(count).fill(1); if (!(car && SKIP.has(n.name))) { const tree = whole ?? new Tree(soup([[P, n.m]])), skin = (A.exact && n.name === 'paint') || n.exact; ao = occlusion(tree, P, N, dist, A.ground ?? true); if (skin) ao = fill(ao, index, at.aPart?.data, covered(tree, P, N)); ao = smooth(ao, index, P); if (car && (n.name === 'cabin' || n.name === 'steeringWheel')) ao = ao.map(v => 0.42 + 0.58 * v); }
    const prim = doc.createPrimitive().setIndices(doc.createAccessor().setType('SCALAR').setArray(index).setBuffer(bin)).setMaterial(doc.createMaterial(n.name)), put = (k, type, d) => prim.setAttribute(k, doc.createAccessor().setType(type).setArray(d).setBuffer(bin)); put('POSITION', 'VEC3', at.position.data); put('NORMAL', 'VEC3', at.normal.data); if (at.uv) put('TEXCOORD_0', 'VEC2', at.uv.data);
    if (at.color) { const s = at.color.size, d = new Float32Array(count * 4).fill(1); for (let v = 0; v < count; v++) for (let k = 0; k < s; k++) d[v * 4 + k] = at.color.data[v * s + k] * (k < 3 && !at.aORM && !(car && SKIP.has(n.name)) ? 0.25 + 0.75 * ao[v] : 1); put('_COL', 'VEC4', d); }
    if (at.aORM) { const d = at.aORM.data.slice(); for (let v = 0; v < count; v++) d[v * 3] = Math.min(ao[v], d[v * 3]); put('_ORM', 'VEC3', d); }
    for (const [k, q] of Object.entries(at)) if (!['position', 'normal', 'uv', 'color', 'aORM', 'aFin', 'aIsl'].includes(k)) put('_' + k.slice(1).toUpperCase(), ['SCALAR', 'VEC2', 'VEC3', 'VEC4'][q.size - 1], q.data);
    node.setMesh(doc.createMesh(n.name).addPrimitive(prim));
  });
  await new NodeIO().write(join(out, id + '.glb'), doc); console.log(`[bake] ${id}: ${tris} triangles, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
