import { describe, expect, it } from 'vitest';
import { guarded, openSea, rails, Shore, shoreLines, walks, WATERSIDE, waterAt } from '../src/core/shore';
import { halfAt } from '../src/core/tapers';
import { EF } from '../src/core/types';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { decodeTile } from '../src/core/tile';
import { loadTile, loadWorld } from './util';

/** The map alone, each tile read once: shores need no streets, cars or houses. */ const read = new Map<string, ReturnType<typeof shoreLines> & { ox: number; oy: number }>(), shoresOf = (key: string) => { let q = read.get(key); if (!q) { const t = decodeTile(JSON.parse(gunzipSync(readFileSync(new URL(`../public/world/t/${key}.json.gz`, import.meta.url))).toString())); read.set(key, q = { ...shoreLines(t, 512), ox: t.ox, oy: t.oy }); } return q; };

/** Points with the shore they have in reality: name, x, y, kind, metres to look for a shore line. */
const KNOWN: readonly [string, number, number, number, number][] = [
  ['Business Bay, Al A\'amal Street', -3700, -6900, Shore.QUAY, 150], ['Business Bay lake, south', -2900, -7100, Shore.QUAY, 400], ['Dubai Water Canal at Al Wasl Road', -6000, -5000, Shore.QUAY, 700],
  ['Dubai Marina, mall', -16115, -18647, Shore.QUAY, 300], ['Dubai Marina, north end', -15300, -17700, Shore.QUAY, 500], ['Burj Khalifa lake', -2600, -5450, Shore.QUAY, 400],
  ['Creek, Deira dhow quay', 500, 1500, Shore.QUAY, 700], ['Creek, Al Seef', 1000, 600, Shore.QUAY, 700], ['Festival City', 5000, -2700, Shore.QUAY, 700],
  ['Ras Al Khor', 3700, -5700, Shore.BANK, 900], ['Kite Beach', -9224, -8866, Shore.BEACH, 400], ['Jumeirah public beach, La Mer', -4461, -2042, Shore.BEACH, 500], ['JBR beach', -16850, -17800, Shore.BEACH, 500],
];
describe('shores', () => {
  it('have the kind that the place has', async () => {
    const out: string[] = []; for (const [name, x, y, kind, far] of KNOWN) { let len = 0, all = 0; const seen: number[] = []; for (let i = Math.floor((x - far) / 1000); i <= Math.floor((x + far) / 1000); i++) for (let j = Math.floor((y - far) / 1000); j <= Math.floor((y + far) / 1000); j++) { const t = shoresOf(`${i}_${j}`); for (const q of t.lines) { if (Math.hypot(t.ox + q.x0 - x, t.oy + q.y0 - y) > far) continue; const l = Math.hypot(q.x1 - q.x0, q.y1 - q.y0); all += l; seen[Math.round(q.kind * 2)] = (seen[Math.round(q.kind * 2)] ?? 0) + l; if (q.kind === kind) len += l; } } out.push(`${name}: ${Math.round(len)} of ${Math.round(all)} m`); expect.soft(all, name).toBeGreaterThan(40); expect.soft(len / all, `${name} ${seen.map(Math.round)}`).toBeGreaterThan(kind === Shore.QUAY ? .97 : kind === Shore.BANK ? .6 : .3); }
    if (process.env.SHORE_OUT) (await import('node:fs')).writeFileSync(process.env.SHORE_OUT, out.join('\n'));
  });
  it('are never a sea beach away from the sea', () => { for (const [, x, y, kind] of KNOWN.slice(0, 10)) if (kind !== Shore.BEACH) expect(openSea(x, y)).toBe(false); expect(openSea(-9500, -8300)).toBe(true); });
  it('have a walk with a hand rail on the canal, clear of roads, houses and water', async () => {
    for (const k of ['-4_-7', '-17_-19']) { const t = await loadTile(k), w = walks(t), r = rails(t); let len = 0; for (let i = 0; i < r.length; i += 5) len += r[i + 4]; expect(len, k).toBeGreaterThan(400); expect(r.length / 5, k).toBeLessThan(6000);
      const world = await loadWorld([k]); let wet = 0, road = 0; for (let i = 0; i < r.length; i += 5) { const x = t.ox + r[i], y = t.oy + r[i + 1]; if (waterAt(world.tiles, x, y)) wet++; for (const e of world.edgesNear(x, y)) { const p = world.project(e, x, y); if (p.over < .1 && Math.abs(p.o) < 1.5 && Math.abs(p.lat) < halfAt(e, p.s, p.lat)) road++; } } expect(wet / (r.length / 5), k).toBeLessThan(.02); expect(road, k).toBe(0); expect(w.every(q => q.p.every(p => p[4] >= 1.5))).toBe(true); }
  }, 60000);
});

describe('roads beside water', () => {
  it('have a barrier wherever the water is close', async () => {
    const open: string[] = []; let n = 0;
    for (const k of ['-4_-7', '-3_-7', '-3_-8', '-17_-19', '-16_-19', '1_1', '0_1', '4_-2', '-6_-5']) { const w = await loadWorld([k]), t = [...w.tiles.values()][0], bar: number[][] = []; for (const e of t.edges) for (const { p } of w.side.of(e).rows) for (let i = 3; i < p.length; i += 3) for (let u = 0; u <= 1; u += .25) bar.push([p[i - 3] + (p[i] - p[i - 3]) * u, p[i - 2] + (p[i + 1] - p[i - 2]) * u, p[i - 1]]); const r = t.street?.rail ?? rails(t); for (let i = 0; i < r.length; i += 5) for (const u of [-1, 0, 1]) bar.push([t.ox + r[i] + Math.cos(r[i + 3]) * u, t.oy + r[i + 1] + Math.sin(r[i + 3]) * u, r[i + 2]]);
      for (const e of t.edges) { if (!guarded(e) || e.flags & EF.TUNNEL) continue; for (let s = 3; s < e.len - 3; s += 5) for (const side of [1, -1]) { const c = w.at(e, 1, s, 0); if (c.o < -.3 || c.x < t.ox + 9 || c.y < t.oy + 9 || c.x > t.ox + 991 || c.y > t.oy + 991) continue; const W = halfAt(e, s, side); let d = 0; for (const o of [1, 2, 3, 4, 5, WATERSIDE - .2]) { const p = w.at(e, 1, s, side * (W + o)); if (waterAt(w.tiles, p.x, p.y)) { d = o; break; } } if (!d) continue; const q = w.at(e, 1, s, side * (W + d)); /* the water below another road is that road's */ let other = false; for (let o = .5; o <= d; o += .5) { const p = w.at(e, 1, s, side * (W + o)); if (w.edgesNear(p.x, p.y).some(f => { if (f === e) return false; const z = w.project(f, p.x, p.y); return z.over < .5 && Math.abs(z.o - c.o) < 3 && Math.abs(z.lat) < halfAt(f, z.s, z.lat) + .3; })) other = true; } if (other) continue; n++;
        /* does something cross the way from the edge of the road to the water */ const a = w.at(e, 1, s, side * (W - .1)), dx = q.x - a.x, dy = q.y - a.y, l = Math.hypot(dx, dy) || 1; if (!bar.some(b => { const v = ((b[0] - a.x) * dx + (b[1] - a.y) * dy) / l, h = Math.abs((b[0] - a.x) * dy - (b[1] - a.y) * dx) / l; return v > -.6 && v < l + .8 && h < 1.6 && Math.abs(b[2] - c.z) < 3; })) open.push(`${k} ${e.id} class ${e.cls} at ${c.x.toFixed(0)},${c.y.toFixed(0)} o ${c.o.toFixed(1)} s ${s} of ${e.len.toFixed(0)}`); } } }
    if (process.env.SHORE_OUT) (await import('node:fs')).writeFileSync(process.env.SHORE_OUT + '.open', `${n}\n` + open.join('\n')); expect(n).toBeGreaterThan(60); expect(open).toEqual([]);
  }, 120000);
});
