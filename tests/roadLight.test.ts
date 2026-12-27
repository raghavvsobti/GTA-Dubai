import { expect, it } from 'vitest';
import { buildTile, lampKind } from '../src/render/mesh';
import { loadTile } from './util';

/** A tile is 1 km. Downtown, Sheikh Zayed Road at the Trade Centre, and the Marina. */
for (const key of ['-3_-6', '-2_-3', '-17_-19']) it(`lamp light has no step at a joint of two road pieces, tile ${key}`, async () => {
  const t = await loadTile(key), a = buildTile(t, 2).road!.attrs, R = a.aRoad.data, M = a.aMisc.data, L = a.aLane.data, byId = new Map<string, number>();
  for (let i = 0; i < M.length / 4; i++) if (M[i * 4 + 2] >= 0) byId.set(`${R[i * 4 + 2].toFixed(2)} ${M[i * 4 + 3]} ${L[i * 4 + 3]}`, M[i * 4 + 2]);
  const ends = new Map<number, Set<number>>(); let joints = 0;
  for (const e of t.edges) { if (lampKind(e) > 1) continue; const f = [...byId].find(([k]) => { const [len, id] = k.split(' ').map(Number); return id === e.id % 97 && Math.abs(len - e.len) < .02; }); expect(f, `edge ${e.id}`).toBeTruthy(); const v = f![1]; expect(v % 32).toBe(e.id * 7 % 20 + 6);
    for (const [n, k] of [[e.a, Math.floor(v / 32) % 4], [e.b, Math.floor(v / 128) % 4]]) (ends.get(n) ?? ends.set(n, new Set()).get(n)!).add(k); }
  for (const s of ends.values()) { expect(s.size).toBe(1); joints++; } expect(joints).toBeGreaterThan(50);
});

/** The shader draws the light 2 m inside the right edge, from the first lamp on every 38 or 42 m. The arm of a mast ends 1.5 m inside it. */
for (const key of ['-3_-6', '-1_0', '3_0']) it(`light lies on the road under the lamps, tile ${key}`, async () => {
  const t = await loadTile(key), a = buildTile(t, 2).road!.attrs, R = a.aRoad.data, M = a.aMisc.data, of = new Map<string, number>(); for (let i = 0; i < M.length / 4; i++) of.set(`${R[i * 4 + 2].toFixed(1)} ${M[i * 4 + 3]}`, M[i * 4 + 2]);
  let n = 0, under = 0; for (const l of t.lamps) { if (l.k === 2) continue; const x = l.x + t.ox, y = l.y + t.oy; let q = 99; for (const e of t.edges) { if (e.cls > 7 || lampKind(e) !== 0) continue; const v = of.get(`${e.len.toFixed(1)} ${e.id % 97}`); if (v === undefined || v < 0) continue;
    for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], len = Math.hypot(dx, dy) || 1, u = ((x - e.x[i - 1]) * dx + (y - e.y[i - 1]) * dy) / len, r = ((x - e.x[i - 1]) * dy - (y - e.y[i - 1]) * dx) / len - e.hw; if (u < -.5 || u > len + .5 || r < .8 || r > 2.2) continue; const gap = v >= 512 ? 38 : 42; q = Math.min(q, Math.abs(((e.s[i - 1] + u - v % 32 + gap / 2) % gap + gap) % gap - gap / 2)); } }
    if (q < 99) { n++; if (q < 2.5) under++; } } expect(n).toBeGreaterThan(60); expect(under / n).toBeGreaterThan(.95);
}, 60e3);
