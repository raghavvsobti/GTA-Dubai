// Puts the bodies of pipeline/blender/cars_make.py into the traffic files between export and bake.
// usage: node art/bodies.mjs <rawDir> <ids...>
// Wheels (part 7) and the driver (part 10) stay as the TypeScript builders made them, all the rest is replaced.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MS, reduce } from './reduce.mjs';

const [raw, ...ids] = process.argv.slice(2), read = id => { const J = JSON.parse(readFileSync(join(raw, id + '.json'), 'utf8')), b = readFileSync(join(raw, id + '.bin')), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); for (const n of J.nodes) if (n.mesh) { for (const q of Object.values(n.mesh.attrs)) q.data = new Float32Array(buf, q.offset, q.count); n.mesh.index = new Uint32Array(buf, n.mesh.index.offset, n.mesh.index.count); } return J; };
/** Triangles of the finished mesh. Only the far level may lose some of the body, the others give from wheels and small parts. */
const MOST = { close: 54_000, near: 11_300, glass: 700, pane: 3000, mid: 2980, far: 590 };
const pick = (m, keep) => { const at = m.attrs.aPart.data, map = new Map(), ix = []; for (let t = 0; t < m.index.length; t += 3) if (keep(at[m.index[t]])) for (let k = 0; k < 3; k++) { const i = m.index[t + k]; ix.push(map.get(i) ?? map.set(i, map.size).get(i)); } const o = { attrs: {}, index: Uint32Array.from(ix) }; for (const [k, q] of Object.entries(m.attrs)) { const d = new Float32Array(map.size * q.size); for (const [i, j] of map) for (let c = 0; c < q.size; c++) d[j * q.size + c] = q.data[i * q.size + c]; o.attrs[k] = { size: q.size, data: d }; } return o; };
const join2 = (a, b) => { const n = a.attrs.position.data.length / 3, l = b.attrs.position.data.length / 3, o = { attrs: {}, index: new Uint32Array(a.index.length + b.index.length) }; o.index.set(a.index); o.index.set(b.index.map(i => i + n), a.index.length); for (const [k, q] of Object.entries(b.attrs)) { const d = new Float32Array((n + l) * q.size); if (a.attrs[k]) d.set(a.attrs[k].data); d.set(q.data, n * q.size); o.attrs[k] = { size: q.size, data: d }; } return o; };
await MS.ready; const sets = ['traffic_cars', 'traffic_close', 'police', 'police_close'].filter(id => existsSync(join(raw, id + '.json'))).map(id => [id, read(id)]);
for (const id of ids) for (const n of read(id + '_levels').nodes) for (const [, S] of sets) {
  const old = S.nodes.find(q => q.name === n.name), l = n.name.slice(id.length + 1); if (!old) continue; let m = n.mesh; const rest = pick(old.mesh, p => p === 7 || p === 10), size = q => q.index.length / 3, from = size(m) + size(rest);
  if (l === 'far') for (const e of [.06, .12, .25]) if (size(m) + size(rest) > MOST.far) reduce(m, MOST.far - size(rest), e, .15);
  if (size(m) + size(rest) > MOST[l] && size(rest)) reduce(rest, Math.max(size(rest) * .5, MOST[l] - size(m)), .004, .3);
  if (l === 'mid' && size(m) + size(rest) > MOST.mid) { const skin = pick(m, p => p === 1 || p === 9), more = pick(m, p => p !== 1 && p !== 9); reduce(more, MOST.mid - size(rest) - size(skin), .02, .2); m = join2(more, skin); }
  old.mesh = size(rest) ? join2(rest, m) : m; for (const k of Object.keys(old.mesh.attrs)) if (!(k in old.mesh.attrs)) delete old.mesh.attrs[k]; old.exact = true; delete old.target; console.log(`  ${n.name}: ${size(old.mesh)} triangles, body ${size(m)}`);
}
for (const [id, S] of sets) { const chunks = []; let off = 0; const put = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), r = { offset: off, count: a.length }; chunks.push(b); off += b.length; return r; }; for (const n of S.nodes) if (n.mesh) { for (const [k, q] of Object.entries(n.mesh.attrs)) n.mesh.attrs[k] = { size: q.size, ...put(q.data) }; n.mesh.index = put(n.mesh.index); } writeFileSync(join(raw, id + '.json'), JSON.stringify(S)); writeFileSync(join(raw, id + '.bin'), Buffer.concat(chunks)); }
