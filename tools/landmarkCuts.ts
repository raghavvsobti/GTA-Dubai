/** Where a road runs through a landmark model: the openings to cut and the walls that close them. Writes public/world/cuts.json.gz. Run when a landmarks_*.glb, a landmark row or the roads change, then tools/solidModels.mjs:
 *  node tools/landmarkCuts.mjs [ids...]   with ids only these landmarks, the others keep their openings */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { cutModel, cutPoly, LIP, PAVE, planes, type CutFile, type Seg } from '../src/core/cuts';
import { GAP } from '../src/core/passages';
import { grid, pieces, placed, reaches } from '../tests/marksLanes';
import { SPANNED, unsupported } from '../tests/support';

/** Free height over the road where the building goes on above, as under the houses of the map. */ const FREE = 4.7;
/** Distance to the model along a ray, up to `far`, else Infinity. */
function ray(t: Float32Array, g: ReturnType<typeof grid>, o: number[], d: number[], far: number): number {
  let best = Infinity; const e = far * Math.abs(d[0]), f = far * Math.abs(d[2]);
  for (const q of g.near(Math.min(o[0], o[0] + d[0] * e), Math.min(o[2], o[2] + d[2] * f), Math.max(o[0], o[0] + d[0] * e), Math.max(o[2], o[2] + d[2] * f))) {
    const a = [t[q], t[q + 1], t[q + 2]], u = [t[q + 3] - a[0], t[q + 4] - a[1], t[q + 5] - a[2]], v = [t[q + 6] - a[0], t[q + 7] - a[1], t[q + 8] - a[2]], p = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]], det = u[0] * p[0] + u[1] * p[1] + u[2] * p[2]; if (Math.abs(det) < 1e-8) continue;
    const s = [o[0] - a[0], o[1] - a[1], o[2] - a[2]], A = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det; if (A < 0 || A > 1) continue; const r = [s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0]], B = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / det; if (B < 0 || A + B > 1) continue; const h = (v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / det; if (h > 0 && h < best) best = h;
  }
  return best <= far ? best : Infinity;
}
const R = (v: number) => Math.round(v * 50) / 50;

const OUT = `${process.cwd()}/public/world/cuts.json.gz`, only = process.argv.slice(2);
const cuts: CutFile['cuts'] = only.length ? (JSON.parse(gunzipSync(readFileSync(OUT)).toString()) as CutFile).cuts : {}; for (const id of only) delete cuts[id];
for await (const p of placed(only.length ? only : undefined)) {
  const t = p.tris, g = grid(t), segs: Seg[] = [], all: Seg[] = [];
  /* A building goes on above where nearly all of 12 by 12 m around a point is roofed: a beam, an arch or a canopy is none. */
  const covered = (x: number, y: number, z: number) => { let n = 0; for (const i of [-6, -3, 0, 3, 6]) for (const k of [-6, -3, 0, 3, 6]) if (ray(t, g, [x + i, y, z + k], [0, 1, 0], 200) < Infinity) n++; return n >= 21; };
  const across = (s: Seg, b: number) => { const L = Math.hypot(s[3] - s[0], s[4] - s[1]) || 1; return [(s[0] + s[3]) / 2 - (s[4] - s[1]) / L * b, (s[2] + s[5]) / 2 + 1.5, (s[1] + s[4]) / 2 + (s[3] - s[0]) / L * b] as const; };
  for (const e of p.edges) {
    const l = pieces(p, e, GAP + .1), hit = l.map(s => { s[7] = FREE; return reaches(t, g, s, .6, PAVE); }); all.push(...l.map(s => [...s])); if (!hit.includes(true)) continue;
    l.forEach((s, i) => { if (!hit[i]) return; segs.push(s); });
  }
  if (!segs.length) continue;
  // Walls and ceiling where the opening runs inside of the building.
  const q: number[][] = [], closed = (x: number, y: number, z: number) => [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].every(d => ray(t, g, [x, y, z], d, 300) < Infinity);
  /* a wall or ceiling ends where the opening of another piece of road begins */ const put = (c: number[][], own: Seg) => { let l = [c]; for (const o of all) { if (o.every((v, i) => i > 5 || v === own[i])) continue; const P = planes(o, .5, LIP + .05).map((p, i) => i === 2 || i === 3 ? [p[0], p[1], p[2], p[3] - .1] as typeof p : p); l = l.flatMap(a => cutPoly(a, P) ?? [a]); if (!l.length) return; } q.push(...l.map(a => a.flat().map(R))); };
  const inner = segs;
  /* walls over two pieces at least (6 m): one alone would stand as a frame in the open */
  const meet = (a: Seg, b: Seg) => [[0, 1], [3, 4]].some(([i, j]) => [[0, 1], [3, 4]].some(([k, l]) => Math.hypot(a[i] - b[k], a[j] - b[l]) < .1));
  for (const s of inner.filter(s => inner.some(o => o !== s && meet(s, o)))) {
    const L = Math.hypot(s[3] - s[0], s[4] - s[1]) || 1, nx = -(s[4] - s[1]) / L, nz = (s[3] - s[0]) / L;
    for (const side of [1, -1]) {
      const o = across(s, side * (s[6] + .05)); if (!covered(...o) || !closed(...o)) continue;
      const h = Math.min(FREE, ray(t, g, [...o], [0, 1, 0], 200) + 1.5), X = nx * side * s[6], Z = nz * side * s[6], c = [[s[0] + X, s[2] - .1, s[1] + Z], [s[3] + X, s[5] - .1, s[4] + Z], [s[3] + X, s[5] + h, s[4] + Z], [s[0] + X, s[2] + h, s[1] + Z]];
      put(side < 0 ? c : [c[1], c[0], c[3], c[2]], s);
    }
    const m = across(s, 0); if (covered(...m) && ray(t, g, [...m], [0, 1, 0], 200) + 1.5 > FREE) { const X = nx * s[6], Z = nz * s[6]; put([[s[0] - X, s[2] + FREE, s[1] - Z], [s[3] - X, s[5] + FREE, s[4] - Z], [s[3] + X, s[5] + FREE, s[4] + Z], [s[0] + X, s[2] + FREE, s[1] + Z]], s); }
  }
  /* what stood on a wall that is gone goes too */ let s = segs.map(s => s.map(R)), walls = q, boxes = 0; for (let round = 0; round < 20 && !SPANNED.has(p.row.id); round++) { const more = unsupported(t, cutModel(t, { s, q: walls })); if (!more.boxes.length) break; const add = more.boxes.map(b => b.map(v => Math.round(v * 100) / 100)); s = s.concat(add); boxes += add.length;
    /* the walls of the openings lose the same parts */ for (const b of add) walls = walls.flatMap(a => cutPoly(Array.from({ length: a.length / 3 }, (_, i) => a.slice(i * 3, i * 3 + 3)), planes(b))?.map(l => l.flat().map(R)) ?? [a]); }
  cuts[p.row.id] = { s, q: walls };
  console.log(p.row.id.padEnd(30), segs.length, 'pieces', q.length, 'walls', boxes, 'boxes');
}
const gz = gzipSync(JSON.stringify({ note: 'Openings in the landmark models for the roads through them, made by tools/landmarkCuts.ts.', cuts: Object.fromEntries(Object.entries(cuts).sort(([a], [b]) => a < b ? -1 : 1)) } satisfies CutFile), { level: 9 });
writeFileSync(OUT, gz); console.log(Object.keys(cuts).length, 'models', (gz.length / 1024).toFixed(0), 'KiB');
