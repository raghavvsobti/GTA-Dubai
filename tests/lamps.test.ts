import * as THREE from 'three';
import { expect, test } from 'vitest';
import { LampField } from '../src/render/lamps';
import { terrainAt } from '../src/core/world';
import { loadTile } from './util';

/** The light at a place of the world, read from the picture the way the shader reads it: through the matrix of the spot light. */
function read(f: LampField, x: number, z: number, y: number) {
  const L = f.light, t = L.map as THREE.DataTexture, d = t.image.data as Uint16Array, n = t.image.width, v = new THREE.Vector4(x, y, z, 1).applyMatrix4(L.shadow.matrix);
  const i = Math.min(n - 1, Math.max(0, Math.floor(v.x / v.w * n))), j = Math.min(n - 1, Math.max(0, Math.floor(v.y / v.w * n))), o = (j * n + i) * 4, g = (k: number) => THREE.DataUtils.fromHalfFloat(d[o + k]);
  return { e: Math.hypot(g(0), g(1), g(2)), up: g(1), foot: g(3) };
}

test('the light of the street lamps has a pool under each lamp and about a third of it half way to the next', async () => {
  const t = await loadTile('0_0'), f = new LampField(), cx = t.ox + 500, cy = t.oy + 500; f.update(cx, cy, [t], 0, 0, 1, 1);
  const near = t.lamps.filter(p => Math.abs(t.ox + p.x - cx) < 110 && Math.abs(t.oy + p.y - cy) < 110); expect(near.length).toBeGreaterThan(10); expect(f.count).toBeGreaterThanOrEqual(near.length); expect(f.light.intensity).toBeGreaterThan(1);
  const top = (p: typeof near[0]) => { const arm = p.k < 2 ? 2.5 : 0; return [t.ox + p.x + Math.cos(p.h) * arm, t.oy + p.y + Math.sin(p.h) * arm]; };
  let under = 0, between = 0, pairs = 0;
  for (const p of near) {
    const [x, y] = top(p), z = terrainAt(t, p.x, p.y) + p.o, a = read(f, x, -y, z); under += a.e / near.length;
    expect(a.e, 'under a lamp').toBeGreaterThan(.8); expect(a.up / a.e, 'the light comes from above there').toBeGreaterThan(.8); expect(Math.abs(a.foot - z), 'height of the foot').toBeLessThan(1.5);
    // the next lamp of the same row: half way to it
    let best: number[] | null = null, bd = 1e9; for (const q of near) { if (q === p) continue; const [qx, qy] = top(q), d = Math.hypot(qx - x, qy - y); if (d > 24 && d < 46 && d < bd) { bd = d; best = [qx, qy]; } }
    if (best) { between += read(f, (x + best[0]) / 2, -(y + best[1]) / 2, z).e; pairs++; }
  }
  expect(pairs).toBeGreaterThan(5); const share = between / pairs / under; expect(share, 'half way between two lamps, as a share of the light under one').toBeGreaterThan(.2); expect(share).toBeLessThan(.6);
  // far from every lamp it is dark, and by day the light is off
  let far = 0; for (let i = 0; i < 400; i++) { const x = cx + (i % 20 - 10) * 10, y = cy + (Math.floor(i / 20) - 10) * 10; if (t.lamps.every(p => Math.hypot(t.ox + p.x - x, t.oy + p.y - y) > 45)) far = Math.max(far, read(f, x, -y, 0).e); } expect(far).toBeLessThan(.05);
  f.update(cx, cy, [t], 0, 0, 0, 1); expect(f.light.intensity).toBe(0); f.dispose();
});

test('the masts of Sheikh Zayed Road throw more light than those of a street, and it still reaches the lanes in the middle', async () => {
  const t = await loadTile('-4_-6'), f = new LampField(), szr = t.edges.filter(e => e.cls === 0 && e.lf > 3), m = szr.reduce((a, b) => b.len > a.len ? b : a), k = m.x.length >> 1, cx = m.x[k], cy = m.y[k]; f.update(cx, cy, [t], 0, 0, 1, 1);
  /** metres from a lamp to the edge of the nearest road of these */
  const edge = (p: typeof t.lamps[0], roads: typeof t.edges) => { let d = 1e9; for (const e of roads) for (let i = 1; i < e.x.length; i++) { const dx = e.x[i] - e.x[i - 1], dy = e.y[i] - e.y[i - 1], x = t.ox + p.x - e.x[i - 1], y = t.oy + p.y - e.y[i - 1], u = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(x - dx * u, y - dy * u) - e.hw); } return d; };
  const at = (p: typeof t.lamps[0], out: number) => read(f, t.ox + p.x + Math.cos(p.h) * out, -(t.oy + p.y + Math.sin(p.h) * out), terrainAt(t, p.x, p.y) + p.o).e, mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  const near = t.lamps.filter(p => Math.hypot(t.ox + p.x - cx, t.oy + p.y - cy) < 150), masts = near.filter(p => p.k === 1 && edge(p, szr) < 1.3); expect(masts.length).toBeGreaterThan(3);
  const under = mean(masts.map(p => at(p, 2.5))); expect(under, 'under a mast, and no white spot').toBeGreaterThan(1.4); expect(under).toBeLessThan(2.6); expect(mean(masts.map(p => at(p, 14))) / under, 'on the lanes in the middle').toBeGreaterThan(.4);
  // a lamp of a street away from every motorway keeps its light
  const main = t.edges.filter(e => e.cls < 2), o = t.lamps.find(p => p.k === 0 && edge(p, main) > 70)!; f.update(t.ox + o.x, t.oy + o.y, [t], 0, 0, 1, 1); expect(at(o, 2.5)).toBeGreaterThan(.8); expect(at(o, 2.5)).toBeLessThan(1.35);
  // the game drops a lamp when the next tile comes with a road there: the list is a new one then, and shorter
  t.lamps = t.lamps.filter((_, i) => i % 3 > 0); f.update(cx, cy, [t], 0, 0, 1, 1); expect(f.count).toBeGreaterThan(3); f.dispose();
}, 30e3);
