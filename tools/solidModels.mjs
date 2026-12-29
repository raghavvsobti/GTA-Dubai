// What of the landmark models stands in the way of a car: outlines for src/core/marks.ts.
// usage: node tools/solidModels.mjs [ids...]   reads public/assets/models/landmarks_*.glb, writes public/world/marks.json.gz
// Run tools/landmarkCuts.mjs first: the openings for roads are cut out before the outline is taken, so picture and list match.
// Each model is cut into two layers above its ground: 0.35 to 2 m (cars) and 2 to 6.5 m (camera). Whatever a car of 1.4 m cannot reach from outside is solid. Slopes that a car can climb and flat tops do not count, their walls do.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3d';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { cutModel } from '../src/core/cuts.ts';
import { loungers, SAND } from '../src/core/loungers.ts';

const LAYERS = [[.35, 2], [2, 6.5]], WAY = .7, FIT = .16, OUT = 'public/world/marks.json.gz', DIR = 'public/assets/models/';
/** Islands out at sea and boats: no car comes near. */ const SEA = /^(world_|yacht)/;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });

/** Triangles of the near model in metres: x forward, y up, z right. */
function triangles(doc) {
  const node = doc.getRoot().listNodes().find(n => n.getName() === 'near'), M = node.getWorldMatrix(), out = [];
  for (const p of node.getMesh().listPrimitives()) { const a = p.getAttribute('POSITION'), v = [0, 0, 0], q = new Float32Array(a.getCount() * 3), I = p.getIndices(); for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let k = 0; k < 3; k++) q[i * 3 + k] = M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k]; } const n = I ? I.getCount() : a.getCount(), t = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = I ? I.getScalar(i) : i; t.set(q.subarray(j * 3, j * 3 + 3), i * 3); } out.push(t); }
  return out;
}
/** Sutherland and Hodgman against one height. */
const clip = (p, h, up) => { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], A = up ? a[1] - h : h - a[1], B = up ? b[1] - h : h - b[1]; if (A >= 0) o.push(a); if (A > 0 !== B > 0 && A !== B) { const u = A / (A - B); o.push([a[0] + (b[0] - a[0]) * u, h, a[2] + (b[2] - a[2]) * u]); } } return o; };

function layer(tris, lo, hi) {
  const polys = []; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const t of tris) for (let i = 0; i < t.length; i += 9) {
    const y = [t[i + 1], t[i + 4], t[i + 7]]; if (Math.max(...y) <= lo || Math.min(...y) >= hi) continue; let p = [[t[i], y[0], t[i + 2]], [t[i + 3], y[1], t[i + 5]], [t[i + 6], y[2], t[i + 8]]]; { const u = [t[i + 3] - t[i], t[i + 4] - t[i + 1], t[i + 5] - t[i + 2]], v = [t[i + 6] - t[i], t[i + 7] - t[i + 1], t[i + 8] - t[i + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (Math.abs(n[1]) > .8 * Math.hypot(...n)) continue; }
    p = clip(clip(p, lo, true), hi, false); if (p.length < 2) continue; polys.push(p);
    for (const q of p) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); }
  }
  if (!polys.length) return []; const big = Math.max(x1 - x0, z1 - z0), C = big < 200 ? .125 : .25, pad = 1.5; x0 -= pad; z0 -= pad; const W = Math.ceil((x1 - x0 + pad) / C), H = Math.ceil((z1 - z0 + pad) / C), g = new Uint8Array(W * H);
  const dot = (x, z) => { g[Math.floor((z - z0) / C) * W + Math.floor((x - x0) / C)] = 1; };
  for (const p of polys) {
    let a = 1e9, b = -1e9; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(r[0] - q[0], r[2] - q[2]) / C * 2)); for (let k = 0; k < n; k++) dot(q[0] + (r[0] - q[0]) * k / n, q[2] + (r[2] - q[2]) * k / n); a = Math.min(a, q[2]); b = Math.max(b, q[2]); }
    for (let j = Math.floor((a - z0) / C); j <= (b - z0) / C; j++) { const z = z0 + (j + .5) * C, xs = []; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; if (q[2] > z !== r[2] > z) xs.push(q[0] + (r[0] - q[0]) * (z - q[2]) / (r[2] - q[2])); } if (xs.length < 2) continue; for (let i = Math.ceil((Math.min(...xs) - x0) / C - .5); i <= (Math.max(...xs) - x0) / C - .5; i++) g[j * W + i] = 1; }
  }
  // Free is where a disc of the width of a small car can come from outside.
  const R = WAY / C, r = Math.ceil(R), disc = []; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= R * R) disc.push([i, j]);
  const rim = (m, v, i, j) => m[j * W + i] === v && (i === 0 || j === 0 || i === W - 1 || j === H - 1 || m[j * W + i - 1] !== v || m[j * W + i + 1] !== v || m[(j - 1) * W + i] !== v || m[(j + 1) * W + i] !== v);
  const grow = (m, v, to, w) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (rim(m, v, i, j)) for (const [a, b] of disc) { const X = i + a, Y = j + b; if (X >= 0 && Y >= 0 && X < W && Y < H) to[Y * W + X] = w; } };
  const near = g.slice(); grow(g, 1, near, 1); const far = new Uint8Array(W * H), st = [0]; if (near[0]) throw new Error('no room at the corner'); far[0] = 1; while (st.length) { const k = st.pop(), i = k % W; for (const n of [i ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (n >= 0 && n < W * H && !far[n] && !near[n]) { far[n] = 1; st.push(n); } }
  const open = far.slice(); grow(far, 1, open, 1); const S = new Uint8Array(W * H); for (let k = 0; k < S.length; k++) S[k] = open[k] ? 0 : 1;
  // Outlines along the cell edges, solid on the left, then as few corners as the fit allows.
  const at = (i, j) => i >= 0 && j >= 0 && i < W && j < H && S[j * W + i], next = new Map(), key = (i, j) => j * (W + 1) + i, add = (a, b) => { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (at(i, j)) { if (!at(i, j - 1)) add(key(i, j), key(i + 1, j)); if (!at(i + 1, j)) add(key(i + 1, j), key(i + 1, j + 1)); if (!at(i, j + 1)) add(key(i + 1, j + 1), key(i, j + 1)); if (!at(i - 1, j)) add(key(i, j + 1), key(i, j)); }
  const rings = []; for (const a of [...next.keys()]) while (next.get(a)?.length) { const l = []; let k = a; do { l.push([k % (W + 1), Math.floor(k / (W + 1))]); const n = next.get(k); k = n.pop(); } while (k !== a && next.get(k)?.length); const q = thin(l, FIT / C); if (q.length < 3) continue; let X = 0, Z = 0; rings.push(q.flatMap(([i, j]) => { const a = Math.round((x0 + i * C) * 20), b = Math.round((z0 + j * C) * 20), o = [a - X, b - Z]; X = a; Z = b; return o; })); }
  return rings;
}
function thin(l, tol) {
  // Middles of the steps first, that makes a slanted wall straight.
  const p = l.map((a, i) => { const b = l[(i + 1) % l.length]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }); let far = 0, d = -1; p.forEach((q, i) => { const e = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (e > d) { d = e; far = i; } });
  const run = (a, b) => { const o = [], st = [[a, b]]; while (st.length) { const [i, j] = st.pop(), A = p[i], B = p[j % p.length], dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy) || 1; let m = 0, k = -1; for (let q = i + 1; q < j; q++) { const e = Math.abs((p[q][0] - A[0]) * dy - (p[q][1] - A[1]) * dx) / L; if (e > m) { m = e; k = q; } } if (m > tol + .5) { st.push([k, j], [i, k]); } else o.push(A); } return o; };
  return [...run(0, far), ...run(far, p.length)];
}

const only = process.argv.slice(2), old = only.length && existsSync(OUT) ? JSON.parse(gunzipSync(readFileSync(OUT))).models : {};
const ids = readdirSync(DIR).filter(f => /^landmarks_.*\.glb$/.test(f)).map(f => f.slice(10, -4)).filter(id => !SEA.test(id) && (!only.length || only.includes(id)));
const world = f => { const b = readFileSync(`public/world/${f}`); return JSON.parse((f.endsWith('gz') ? gunzipSync(b) : b).toString()); }, rows = world('landmarks.json').landmarks, cuts = world('cuts.json.gz').cuts;
const outline = (name, tris) => { const t0 = Date.now(); old[name] = LAYERS.map(([a, b]) => layer(tris, a, b)); console.log(name.padEnd(30), old[name].map(l => `${l.length} rings ${l.reduce((a, r) => a + r.length / 2, 0)} corners`).join(', '), `${Date.now() - t0} ms`); };
/** Umbrellas and loungers that the game adds to a beach by itself: src/render/models/sights/coast.ts and palm.ts. Their heights count from the sand they stand on. */
const json = f => JSON.parse(readFileSync(`src/render/models/sights/${f}.json`, 'utf8')), coast = json('coast'), beds = id => loungers(id === 'the_beach' ? json('jbr_seats') : coast[id]?.seats ?? [], 0);
/** Models whose loungers were set down on the drawn sand: their heights count from there too, or a low lounger stops nobody. */ const DOWN = { palm_west_beach: SAND };
for (const id of ids) {
  const more = beds(id), flat = new Float32Array(triangles(await io.read(`${DIR}landmarks_${id}.glb`)).flatMap(t => [...t]).map((v, i) => i % 3 === 1 ? v + (DOWN[id] ?? 0) : v)), own = rows.filter(r => (r.model ?? r.id) === id && cuts[r.id]);
  if (!own.some(r => r.id === id)) outline(id, [flat, more]);
  for (const r of own) outline(r.id, [/* for the outline also what lies flat just under the road: it is no wall */ cutModel(flat, cuts[r.id], -.5), /* no opening is cut out of these */ more]);
}
const models = Object.fromEntries(Object.entries(old).sort(([a], [b]) => a < b ? -1 : 1)), gz = gzipSync(JSON.stringify({ note: 'Outlines of the landmark models, made by tools/solidModels.mjs. Units: 5 cm, x forward and z right, each corner as the way from the one before, per layer.', layers: LAYERS, models }), { level: 9 }); writeFileSync(OUT, gz); console.log(`${ids.length} models, ${(gz.length / 1024).toFixed(0)} KiB`);
