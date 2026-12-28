import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BONES, PEOPLE } from '../src/render/models/peds';
import { FINE, REACH } from '../src/render/models/pedsFine';

const D = 'public/assets/models/walkers/', size = (f: string) => statSync(D + f).size;
describe('files of the street people on high and ultra', () => {
  const tris = new Map<string, number>(), low = new Map<string, number>();
  const raw = readFileSync(D + 'fine.glb'), J = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12)).toString()) as { nodes: { name: string; mesh?: number }[]; meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[]; accessors: { count: number; min: number[]; componentType: number; normalized?: boolean }[] };
  for (const n of J.nodes) { if (n.mesh === undefined) continue; const p = J.meshes[n.mesh].primitives[0], P = J.accessors[p.attributes.POSITION]; tris.set(n.name, J.accessors[p.indices].count / 3); if (P.componentType === 5126) low.set(n.name, P.min[1]); }
  it('hold every figure in four levels, each lighter than the one before', () => { expect(REACH.length).toBe(3); const most = [9500, 4600, 2300, 700]; for (let i = 0; i < PEOPLE.length; i++) for (let l = 0; l < 4; l++) { const t = tris.get(`walker${i}_${l}`)!; expect(t, `${i} ${l}`).toBeGreaterThan(200); expect(t, `${i} ${l}`).toBeLessThan(most[l]); if (l) expect(t).toBeLessThan(tris.get(`walker${i}_${l - 1}`)!); if (low.size) expect(low.get(`walker${i}_${l}`)!, `feet of ${i}`).toBeGreaterThan(-.04); } });
  it('have a row for each clip, and stay small enough for the download', () => { expect(size('fine.bin')).toBe(FINE.rows * BONES.length * 3 * 4 * 2); expect(size('fine.glb') + size('fine.bin') + size('fine_c.ktx2') + size('fine_n.ktx2')).toBeLessThan(19e6); for (const f of ['fine_c.ktx2', 'fine_n.ktx2']) expect(readFileSync(D + f).readUInt32LE(32), f + ': one picture for each figure').toBe(PEOPLE.length); });
});
