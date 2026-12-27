import { expect, it } from 'vitest';
import { buildTile, lampKind } from '../src/render/mesh';
import { loadTile } from './util';

/** A tile is 1 km. Downtown, Sheikh Zayed Road at the Trade Centre, and the Marina. */
for (const key of ['-3_-6', '-2_-3', '-17_-19']) it(`lamp light has no step at a joint of two road pieces, tile ${key}`, async () => {
  const t = await loadTile(key), a = buildTile(t, 2).road!.attrs, R = a.aRoad.data, M = a.aMisc.data, L = a.aLane.data, byId = new Map<string, number>();
  for (let i = 0; i < M.length / 4; i++) if (M[i * 4 + 2] >= 0) byId.set(`${R[i * 4 + 2].toFixed(2)} ${M[i * 4 + 3]} ${L[i * 4 + 3]}`, M[i * 4 + 2]);
  const ends = new Map<number, Set<number>>(); let joints = 0;
  for (const e of t.edges) { if (lampKind(e) > 1) continue; const f = [...byId].find(([k]) => { const [len, id] = k.split(' ').map(Number); return id === e.id % 97 && Math.abs(len - e.len) < .02; }); expect(f, `edge ${e.id}`).toBeTruthy(); const v = f![1]; expect(v % 32).toBe(e.id * 7 % 20 + 6);
    for (const [n, k] of [[e.a, Math.floor(v / 32) % 4], [e.b, Math.floor(v / 128)]]) (ends.get(n) ?? ends.set(n, new Set()).get(n)!).add(k); }
  for (const s of ends.values()) { expect(s.size).toBe(1); joints++; } expect(joints).toBeGreaterThan(50);
});
