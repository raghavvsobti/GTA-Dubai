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
