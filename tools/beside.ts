/** Finds houses, open roofs and pavements that a road of the next tile crosses, and writes src/core/beside.ts. Run after new tiles: node tools/beside.mjs */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { roadAt } from '../src/core/passages';
import { RoadGraph } from '../src/core/graph';
import { taperTile, tapers } from '../src/core/tapers';
import { decodeTile, reaching } from '../src/core/tile';
import type { Edge, Tile } from '../src/core/types';

const D = `${process.cwd()}/public/world/t/`, have = new Set(readdirSync(D).filter(f => f.endsWith('.json.gz')).map(f => f.slice(0, -8))), kept = new Map<string, Tile>(), out: Record<string, string[]> = {};
const joints = tapers(await RoadGraph.load(async p => { const b = readFileSync(`${process.cwd()}/public/world/${p}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; }));
const load = (k: string) => { let t = kept.get(k); if (!t) kept.set(k, t = taperTile(decodeTile(JSON.parse(gunzipSync(readFileSync(`${D}${k}.json.gz`)).toString())), joints)); return t; };
const list = [...have].map(k => k.split('_').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
for (const [x, y] of list) {
  for (const [k, t] of kept) if (Math.abs(t.tx - x) > 1) kept.delete(k); const key = `${x}_${y}`, t = load(key), houses = [...t.buildings, ...t.parts].map(b => b.rings[0]), rings = houses.concat(t.sidewalks.map(r => r[0]), t.medians.map(r => r[0])); if (!rings.length) continue;
  for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if ((i || j) && have.has(`${x + i}_${y + j}`)) {
    // Points of the roads next door inside of this tile, then the outlines near them.
    const roads: Edge[] = reaching(t, load(`${x + i}_${y + j}`)).filter(e => e.cls < 10 && e.x.some((a, n) => n && Math.max(a, e.x[n - 1]) > t.ox - 80 && Math.min(a, e.x[n - 1]) < t.ox + 1080 && Math.max(e.y[n], e.y[n - 1]) > t.oy - 80 && Math.min(e.y[n], e.y[n - 1]) < t.oy + 1080)); if (!roads.length) continue;
    const box = roads.map(e => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let n = 0; n < e.x.length; n++) { a = Math.min(a, e.x[n]); c = Math.max(c, e.x[n]); b = Math.min(b, e.y[n]); d = Math.max(d, e.y[n]); } const h = e.hw + 2; return [a - h - t.ox, b - h - t.oy, c + h - t.ox, d + h - t.oy]; });
    const meets = rings.some((r, z0) => { for (let n = 0, m = r.length - 2; n < r.length; m = n, n += 2) { const l = Math.hypot(r[n] - r[m], r[n + 1] - r[m + 1]), q = roads.filter((_, z) => Math.max(r[n], r[m]) > box[z][0] && Math.min(r[n], r[m]) < box[z][2] && Math.max(r[n + 1], r[m + 1]) > box[z][1] && Math.min(r[n + 1], r[m + 1]) < box[z][3]); if (q.length) for (let k = 0, c = Math.ceil(l / .5); k < c; k++) if (roadAt(q, r[m] + (r[n] - r[m]) * k / c + t.ox, r[m + 1] + (r[n + 1] - r[m + 1]) * k / c + t.oy, z0 < houses.length ? .35 : -.55)) return true; } return false; });
    if (meets) (out[key] ??= []).push(`${x + i}_${y + j}`);
  }
}
const n = Object.values(out).reduce((a, l) => a + l.length, 0);
writeFileSync(`${process.cwd()}/src/core/beside.ts`, `/** Tiles with a house, a roof or a pavement that a road of a tile beside it crosses. Written by tools/beside.mjs, the test tests/intact.test.ts fails when one is missing. */\nexport const BESIDE: Record<string, string[]> = Object.fromEntries('${Object.entries(out).map(([k, l]) => `${k}:${l.join(',')}`).join(' ')}'.split(' ').filter(Boolean).map(q => { const [k, l] = q.split(':'); return [k, l.split(',')]; }));\n`);
console.log(`${Object.keys(out).length} tiles need ${n} tiles beside them`);
