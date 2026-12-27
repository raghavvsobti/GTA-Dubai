/** Moves the columns of the metro that would stand in a lane. Run after pipeline/13_rail.py: node tools/piers.mjs
 *  The track is mapped, so it stays. A column goes to the nearest free place within 3 m along or across, in a median or a verge. Where there is none it is left out and the deck spans the road. */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { decodeTile } from '../src/core/tile';
import { World } from '../src/core/world';
import { halfAt } from '../src/core/tapers';
import { EF } from '../src/core/types';

const base = `${process.cwd()}/public/world/`, file = `${base}rail.json.gz`, rail = JSON.parse(gunzipSync(readFileSync(file)).toString()) as { note: string; piers: number[][] }, w = new World();
const load = (x: number, y: number) => { const i = Math.floor(x / 1000), j = Math.floor(y / 1000), near = new Set<string>(); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) near.add(`${i + a}_${j + b}`); for (const k of [...w.tiles.keys()]) if (!near.has(k)) w.remove(k); for (const k of near) if (!w.tiles.has(k)) try { w.add(decodeTile(JSON.parse(gunzipSync(readFileSync(`${base}t/${k}.json.gz`)).toString()))); } catch { /* no such tile */ } };
/** Metres from a column of radius r to the paving of the nearest road below the deck. Below zero it stands on it. */
const room = (x: number, y: number, r: number, g: number, top: number) => { let m = 9; for (const e of w.edgesNear(x, y)) { if (e.cls >= 9 && !(e.flags & EF.RACEWAY)) continue; const p = w.project(e, x, y), z = w.centreZ(e, p.i, p.t); if (z > top - 1 || z < g - 3) continue; m = Math.min(m, p.d - (e.lf + e.lb) * e.lw / 2 - (halfAt(e, p.s, p.lat) - e.hw) - r); } return m; };
const RAD: Record<number, number> = { 1: .98, 2: .85, 3: .95, 4: 1.15 }, round = (v: number, n = 100) => Math.round(v * n) / n, out: number[][] = [], gone: number[][] = []; let moved = 0;
for (const p of rail.piers) {
  const [x, y, z, h, k, a, b] = p, r = RAD[k], ux = Math.cos(h), uy = Math.sin(h); load(x, y); const at = (s: number, o: number) => [x + ux * s - uy * o, y + uy * s + ux * o] as const, low = z - 2;
  const ok = (s: number, o: number, pad: number) => { const q = at(s, o); return room(q[0], q[1], r, p[7], low) >= pad; };
  if (k === 3 ? ok(0, a, 0) && ok(0, -b, 0) : ok(0, b, 0)) { out.push(p); continue; }
  let best: number[] | null = null, cost = 1e9; for (let s = -3; s <= 3.01; s += .25) for (const pad of [.3, .05]) {
    if (k === 3) { const side = (v: number, g: number) => { for (let d = 0; d <= 3.01; d += .25) for (const q of [v + d, v - d]) if (q > 2 && ok(s, g * q, pad)) return q; return null; }, A = side(a, 1), B = side(b, -1); if (A !== null && B !== null) { const c = Math.abs(s) + Math.abs(A - a) + Math.abs(B - b) + (pad < .1 ? 1 : 0); if (c < cost) { cost = c; const q = at(s, 0); best = [round(q[0], 10), round(q[1], 10), z, h, k, round(A, 10), round(B, 10), p[7]]; } } }
    else for (let o = -4.2; o <= 4.21; o += .2) { const c = Math.hypot(s, o - b) + (pad < .1 ? 1 : 0); if (Math.hypot(s, o - b) > 3 || c >= cost || !ok(s, o, pad)) continue; cost = c; const q = at(s, 0); best = [round(q[0], 10), round(q[1], 10), z, h, k, a, round(o, 10), p[7]]; } }
  if (best) { moved++; out.push(best); } else gone.push([x, y, k]);
}
rail.piers = out; const text = ' Columns were moved off the lanes or left out by tools/piers.ts.'; if (!rail.note.includes('tools/piers.ts')) rail.note += text; writeFileSync(file, gzipSync(JSON.stringify(rail), { level: 9 }));
console.log(`${out.length} columns, ${moved} moved, ${gone.length} left out:`, gone.map(q => `${Math.round(q[0])},${Math.round(q[1])}`).join(' '));
