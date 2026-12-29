/** node tools/race.mjs <file.json.gz> [ids]: writes the race courses. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { tapers } from '../../src/core/tapers';
import type { RaceFile } from '../../src/core/raceLine';
import { COURSES } from '../../src/game/race/courses';
import { loadGraph, Tiles } from '../../tests/util';
import { arcsOf, bakeRoad, bakeSand, tilesOf, trackArcs } from './bake';

const [out, only] = (process.env.RACE ?? '').split(' '); if (!out) throw new Error('RACE="file [ids]"');
const g = await loadGraph(), tiles = new Tiles(tapers(g)), man = JSON.parse(readFileSync(new URL('../../public/world/manifest.json', import.meta.url), 'utf8')) as { map_version: string; raceways: unknown }; let file: RaceFile = { v: 1, map: man.map_version, courses: {} }; if (only) try { file = JSON.parse(gunzipSync(readFileSync(out)).toString()); } catch { /* a new one */ }
for (const d of COURSES) {
  try {
  if (only && !only.split(',').includes(d.id)) continue; if (d.sand && d.sand.via.length < 3) continue; const t = Date.now(), arcs = d.sand ? [] : d.kind === 'track' ? trackArcs(g, man.raceways) : arcsOf(g, d), pts = d.sand ? d.sand.via.flat() : arcs.flatMap(a => g.poly(a)), keys = tilesOf(pts).filter(k => tiles.have.has(k)), w = tiles.world(keys, true); w.side.graph = g;
  const row = file.courses[d.id] = d.sand ? bakeSand(w, d) : bakeRoad(g, w, d, arcs), n = row.x.length; let l = 0, narrow = 0, sum = 0; const L = row.l.map((v, i) => { l += v; void i; return l; }); let r = 0; row.r.forEach((v, i) => { r += v; sum += r + L[i]; if (Math.min(r, L[i]) < 13) narrow++; });
  console.log(d.id, `${((row.loop ? n : n - 1) * row.step / 1000).toFixed(1)} km, ${n} points, ${arcs.length} roads, ${(sum / n / 10).toFixed(1)} m wide, ${narrow} narrow, ${row.shut.length / 5} closed, from ${row.from}, ${Date.now() - t} ms`);
  } catch (e) { console.log('FAILED', d.id, (e as Error).message); process.exitCode = 1; }
}
mkdirSync(dirname(out), { recursive: true }); const z = gzipSync(JSON.stringify(file), { level: 9 }); writeFileSync(out, z); console.log(`${(z.length / 1024).toFixed(0)} KB`);
