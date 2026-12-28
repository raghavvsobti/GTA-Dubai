import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { CORNERS } from '../src/core/bays'; import { shoreLines, waterAt } from '../src/core/shore'; import { decodeTile } from '../src/core/tile';

const area = (r: ArrayLike<number>) => { let a = 0; for (let i = 0, l = r.length - 2; i < r.length; l = i, i += 2) a += r[l] * r[i + 1] - r[i] * r[l + 1]; return Math.abs(a) / 2; };
const read = (x: number, y: number) => decodeTile(JSON.parse(gunzipSync(readFileSync(`public/world/t/${Math.floor(x / 1000)}_${Math.floor(y / 1000)}.json.gz`)).toString()));
const json = (x: number, y: number) => JSON.parse(gunzipSync(readFileSync(`public/world/t/${Math.floor(x / 1000)}_${Math.floor(y / 1000)}.json.gz`)).toString());

describe('corners of the beach that the map draws too sharp', () => {
  test('each corner is dry sand now, and the ground got exactly what the water lost', () => {
    const lost = new Map<string, number>(); for (const [x, y] of CORNERS) {
      const t = read(x, y), key = `${t.tx}_${t.ty}`, map = json(x, y); expect(waterAt(new Map([[key, t]]), x + .01, y + .01), `${x} ${y}`).toBe(false);
      const old = (map.w as any[]).map(w => { let u = 0, v = 0; const r: number[] = []; for (let i = 0; i < w[1].length; i += 2) { u += w[1][i]; v += w[1][i + 1]; r.push(u / 10, v / 10); } return area(r); }).reduce((a, b) => a + b, 0), now = t.water.reduce((a, w) => a + area(w.rings[0]), 0), got = t.patch.slice((map.tp ?? []).length).reduce((a, p) => a + area(p[0]), 0);
      expect(got, key).toBeGreaterThan(10); expect(Math.abs(old - now - got), key).toBeLessThan(2 + got * .01); lost.set(key, got);
    }
    expect(Math.max(...lost.values())).toBeLessThan(6000);
  });
  test('at Kite Beach the shore line bends by less than 25 degrees from piece to piece', () => {
    const [x, y] = [-9237, -8793], t = read(x, y), L = shoreLines(t, 256).lines.filter(l => Math.hypot(t.ox + l.x0 - x, t.oy + l.y0 - y) < 90); expect(L.length).toBeGreaterThan(10);
    for (let i = 1; i < L.length; i++) { const a = Math.atan2(L[i - 1].y1 - L[i - 1].y0, L[i - 1].x1 - L[i - 1].x0), b = Math.atan2(L[i].y1 - L[i].y0, L[i].x1 - L[i].x0); if (L[i].i === L[i - 1].i + 2) expect(Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) * 57.3).toBeLessThan(25); }
  });
});
