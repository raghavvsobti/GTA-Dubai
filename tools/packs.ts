import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { blockOf, FILE_PACKS, lookFiles, pack, packFile, reachOf, STAGE_AT } from '../src/core/packs.ts';

/** Metres. By day the air takes the rest: see SEEN in src/render/sights.ts and `fog` in src/render/sky.ts. */

const REACH = 9000;
/** Models of the landmarks that stand in the menu picture at every start, the nearest first: towers from 100 m show from anywhere, the rest near by, as in src/render/sights.ts. What the haze hides is not in it. */
export function towers(dir: string): string[] {
  const rows = (JSON.parse(readFileSync(`${dir}/world/landmarks.json`, 'utf8')) as { landmarks: { id: string; model?: string; x: number; y: number; height?: number; size?: number[] }[] }).landmarks;
  return [...new Set(rows.map(r => ({ r, d: Math.hypot(r.x - STAGE_AT.x, r.y - STAGE_AT.y), reach: reachOf(r) })).filter(q => q.d <= Math.min(q.reach, REACH)).sort((a, b) => a.d - b.d).map(q => `assets/models/landmarks_${q.r.model ?? q.r.id}.glb`))].filter(f => existsSync(`${dir}/${f}`));
}

/** The packs of a build: small files that are needed together, see src/core/packs.ts. `dir` is the folder public. */
export function makePacks(dir: string): { files: { name: string; data: Uint8Array }[]; id: string; towers: string[] } {
  const read = (f: string) => new Uint8Array(readFileSync(`${dir}/${f}`)), files: { name: string; data: Uint8Array }[] = [], sum = createHash('sha256'), far = towers(dir);
  for (const [id, l] of Object.entries({ ...FILE_PACKS, towers: far })) files.push({ name: packFile(id), data: pack(l.map(f => [f, read(f)])) });
  const tiles = readdirSync(`${dir}/world/t`).map(f => /^(-?\d+_-?\d+)\.json\.gz$/.exec(f)?.[1]).filter(k => !!k).sort() as string[], blocks = new Map<string, string[]>(); for (const k of tiles) { const b = blockOf(k); (blocks.get(b) ?? blocks.set(b, []).get(b)!).push(k); }
  for (const [b, keys] of blocks) files.push({ name: `world/looks/${b}.bin`, data: pack(lookFiles(keys).filter(f => existsSync(`${dir}/world/${f}`)).map(f => [f, read('world/' + f)])) });
  // The name covers the tiles and the lists of the map as well: they are read under it, so that several readers share one copy.
  for (const k of tiles) sum.update(k).update(read(`world/t/${k}.json.gz`)); for (const f of readdirSync(`${dir}/world`, { withFileTypes: true })) if (f.isFile() && f.name !== 'manifest.json') sum.update(f.name).update(read('world/' + f.name)); for (const f of files) sum.update(f.name).update(f.data);
  return { files, id: sum.digest('hex').slice(0, 10), towers: far };
}
