// Where the open sea is: water that a disc of 170 m radius reaches from the edge of the map without touching land.
// Canals, lakes, the Creek, Dubai Marina and small harbours are not reached. Writes data/sea.json, 50 m cells, row by row from the north,
// each row as run lengths that begin with land. The mask is widened by 190 m, so a shore of the open sea lies inside it.
//   node pipeline/20_sea.mjs [picture.pgm]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const root = new URL('../', import.meta.url), dir = new URL('public/world/t/', root), keys = readdirSync(dir).filter(f => f.endsWith('.json.gz')).map(f => f.slice(0, -8)), P = 25, N = 1000 / P;
const xy = keys.map(k => k.split('_').map(Number)), x0 = Math.min(...xy.map(k => k[0])) - 1, x1 = Math.max(...xy.map(k => k[0])) + 2, y0 = Math.min(...xy.map(k => k[1])) - 1, y1 = Math.max(...xy.map(k => k[1])) + 2, W = (x1 - x0) * N, H = (y1 - y0) * N;
const wet = new Uint8Array(W * H).fill(2);
for (const k of keys) {
  const [tx, ty] = k.split('_').map(Number), ox = (tx - x0) * N, oy = (y1 - ty - 1) * N, t = JSON.parse(gunzipSync(readFileSync(new URL(`${k}.json.gz`, dir))).toString()); for (let j = 0; j < N; j++) wet.fill(0, (oy + j) * W + ox, (oy + j) * W + ox + N);
  for (const w of t.w ?? []) { const rings = w.slice(1).map(r => { const o = []; let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; o.push(x / 10, y / 10); } return o; }); for (let j = 0; j < N; j++) { const y = 1000 - (j + .5) * P, X = []; for (const q of rings) for (let i = 0, l = q.length - 2; i < q.length; l = i, i += 2) if (q[i + 1] > y !== q[l + 1] > y) X.push(q[i] + (y - q[i + 1]) / (q[l + 1] - q[i + 1]) * (q[l] - q[i])); X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) for (let c = Math.max(0, Math.ceil(X[i] / P - .5)); c < Math.min(N, Math.ceil(X[i + 1] / P - .5)); c++) wet[(oy + j) * W + ox + c] = 1; } }
}
// Tiles that are not in the map: sea if they touch water of a tile, desert if not.
const seen = new Uint8Array(W * H), stack = []; for (let i = 0; i < W * H; i++) if (wet[i] === 2) for (const d of [1, -1, W, -W]) if (wet[i + d] === 1) { seen[i] = 1; stack.push(i); break; }
const gone = new Set(), have = new Set(keys); for (const i of stack) gone.add(`${Math.floor(i % W / N) + x0}_${y1 - 1 - Math.floor(i / W / N)}`);
for (let i = 0; i < W * H; i++) if (wet[i] === 2) { const k = `${Math.floor(i % W / N) + x0}_${y1 - 1 - Math.floor(i / W / N)}`; wet[i] = gone.has(k) && !have.has(k) ? 1 : 0; }
/** Distance to the nearest cell of a kind, in cells (chamfer). */
const far = (m, v) => { const d = new Float32Array(W * H).fill(1e6); for (let i = 0; i < W * H; i++) if (m[i] === v) d[i] = 0; const go = (i, x, l) => { for (const [dx, o, c] of l) if (x + dx >= 0 && x + dx < W && i + o >= 0 && i + o < W * H && d[i + o] + c < d[i]) d[i] = d[i + o] + c; };
  for (let i = 0; i < W * H; i++) go(i, i % W, [[-1, -1, 1], [0, -W, 1], [-1, -W - 1, 1.414], [1, -W + 1, 1.414]]); for (let i = W * H - 1; i >= 0; i--) go(i, i % W, [[1, 1, 1], [0, W, 1], [1, W + 1, 1.414], [-1, W - 1, 1.414]]); return d; };
const d = far(wet, 0), core = new Uint8Array(W * H), q = []; let best = 0; for (let i = 0; i < W * H; i++) if (d[i] > d[best]) best = i; q.push(best); core[best] = 1;
while (q.length) { const i = q.pop(); for (const o of [1, -1, W, -W]) if (d[i + o] * P >= 170 && !core[i + o]) { core[i + o] = 1; q.push(i + o); } }
const e = far(core, 1), w2 = W / 2, h2 = H / 2, rows = [], pic = new Uint8Array(w2 * h2); for (let j = 0; j < h2; j++) { const r = []; let run = 0, on = 0; for (let i = 0; i < w2; i++) { const v = e[(j * 2 + 1) * W + i * 2 + 1] * P <= 360 ? 1 : 0; pic[j * w2 + i] = v * 90 + (wet[(j * 2 + 1) * W + i * 2 + 1] ? 90 : 0); if (v !== on) { r.push(run); run = 0; on = v; } run++; } if (on) r.push(run); rows.push(r); }
writeFileSync(new URL('data/sea.json', root), JSON.stringify({ x: x0 * 1000, y: y1 * 1000, cell: 50, rows })); if (process.argv[2]) writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P5 ${w2} ${h2} 255\n`), pic])); console.log(keys.length, 'tiles', w2, h2, 'missing sea tiles', gone.size);
