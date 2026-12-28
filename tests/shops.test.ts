import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, test } from 'vitest';
import brands from '../data/roadside/fuel_brands.json';
import chains from '../data/shop_chains.json';
import { decodeFronts, Fronts, SHOP, type Front, type FrontRow } from '../src/core/fronts';
import { CANOPIES } from '../src/core/fuel';
import { MODELS } from '../src/core/models';
import { inHouse } from '../src/core/passages';
import type { Tile } from '../src/core/types';
import type { PlacePoint } from '../src/game/api';
import { gapOf, Shops, type ShopList } from '../src/game/shops';
import { ATLAS_W, type Boards } from '../src/render/boardPlan';
import { halves } from '../src/render/boards';
import { ROOMS } from '../src/render/facade';
import { shopUnits, wallsOf } from '../src/render/grammar';
import { forecourts } from '../src/render/forecourt';
import { baseOf, buildTile } from '../src/render/mesh';
import { cover, layoutStreet, M, Mask } from '../src/render/streetLayout';
import { loadTile } from './util';

const DIR = 'public/world/shops/', read = <T>(p: string): T => JSON.parse(gunzipSync(readFileSync(p)).toString()), rows = (k: string) => read<FrontRow[]>(`${DIR}${k}.json.gz`), list = read<ShopList>('public/world/shops.json.gz'), tiles: string[] = JSON.parse(readFileSync(DIR + 'tiles.json', 'utf8'));

describe('the list of real shops', () => {
  test('stays small: 6 MB for the whole map', () => { let n = statSync('public/world/shops.json.gz').size; for (const f of readdirSync(DIR)) n += statSync(DIR + f).size; expect(n).toBeLessThan(6e6); expect(tiles.length).toBeGreaterThan(500); for (const k of tiles) expect(existsSync(`${DIR}${k}.json.gz`), k).toBe(true); });
  test('has whole rows', () => { for (const k of tiles.filter((_, i) => i % 9 === 0)) for (const r of rows(k)) { const [en, ar, x, y, , span, kind, room, chain] = r, at = `${k} ${en} ${ar}`; expect(en || ar, at).toBeTruthy(); expect(en.length <= 44 && ar.length <= 44, at).toBe(true); expect(/[\u0600-\u06ff]/.test(en), at).toBe(false); if (ar) expect(/[\u0600-\u06ff]/.test(ar), at).toBe(true); expect(x > -2000 && x < 12000 && y > -2000 && y < 12000, at).toBe(true); expect(span, at).toBeGreaterThan(0); expect(kind >= 0 && kind < 6 && room >= 0 && room < ROOMS.length && chain < chains.length, at).toBe(true); } });
  test('chains have a plain field and letters that can be read on it', () => { const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2); return .2126 * r + .7152 * g + .0722 * b; }; for (const c of chains) { const a = lum(c.ground), b = lum(c.ink); expect((Math.max(a, b) + .05) / (Math.min(a, b) + .05), c.name).toBeGreaterThan(2.2); } });
});

/** Rows that carry the name West Zone and hang on no wall within 25 m, and why. */
const WITHOUT: [x: number, y: number, why: string][] = [[-9962, -14721, 'the houses within 45 m have no free wall there'], [-4874, -11357, 'the next houses are a mosque and a tower across a street'], [6909, 4960, 'the next houses stand across a street'], [422, 2576, 'the point lies in a car park house'], [3958, -10282, 'no house within 45 m in the map'], [-13082, -18775, 'only houses across the street']];

describe('boards on the walls', () => {
  const built = new Map<string, { t: Tile; b: Boards; F: Front[] }>();
  const get = async (k: string) => { let q = built.get(k); if (!q) { const t = await loadTile(k), F = decodeFronts(rows(k)); t.fronts = new Fronts(F); built.set(k, q = { t, b: buildTile(t, 1).boards!, F }); } return q; };
  test('every West Zone of the map has its board within 25 m of the point, or a reason', async () => {
    const wz = list.rows.filter(r => r[0] === 'West Zone'), found: string[] = []; let models = 0; expect(wz.length).toBeGreaterThan(45);
    const boards: [number, number][] = [], keys = tiles.filter(k => rows(k).some(r => r[8] === 0)); for (const k of keys) { const { t, b } = await get(k); for (const f of t.fronts!.list) if (f.chain === 0) { let d = 99; for (let i = 0; i < b.n; i++) if ([0, 4].includes(b.field[i * 4 + 3])) d = Math.min(d, Math.hypot(b.at[i * 4] - f.x, -b.at[i * 4 + 2] - f.y)); if (d < 14) boards.push([t.ox + f.x, t.oy + f.y]); else /* a house with a model of its own has no wall of ours */ if (t.buildings.some(q => q.flags & 4 && f.x > q.minx - 1 && f.x < q.maxx + 1 && f.y > q.miny - 1 && f.y < q.maxy + 1)) { models++; boards.push([t.ox + f.x, t.oy + f.y]); } else found.push(`${k} ${f.x} ${f.y}`); } built.delete(k); }
    expect(found, 'on a wall in the data, but the game hangs no board').toEqual([]); expect(models).toBeLessThan(3); const lost = wz.filter(r => r[5] !== 0); for (const r of lost) expect(WITHOUT.some(q => Math.hypot(q[0] - r[2], q[1] - r[3]) < 60), `${r}`).toBe(true); expect(boards.length).toBe(keys.reduce((n, k) => n + rows(k).filter(r => r[8] === 0).length, 0));
    for (const r of wz.filter(r => r[5] === 0)) expect(Math.min(...boards.map(b => Math.hypot(b[0] - r[2], b[1] - r[3]))), `${r}`).toBeLessThan(14);
  }, 300000);
  test('hang on one wall of one house, in front of it and not in a passage', async () => {
    for (const k of ['0_0', '-10_-15', '-17_-20', '-15_-25']) {
      const { t, b } = await get(k), walls = [...t.buildings.filter(q => q.kind !== 9 && !(q.flags & 4)).map(q => ({ r: q.rings[0], z: baseOf(q, t), top: q.h })), ...t.parts.map(q => ({ r: q.rings[0], z: 0, top: 999 }))].flatMap(q => wallsOf(q.r, area(q.r) > 0).map(w => ({ w, z: q.z, top: q.z + q.top }))), bad: string[] = [];
      for (let i = 0; i < b.n; i++) { const [x, z, Z, a] = b.at.subarray(i * 4), y = -Z, wide = b.dim[i * 3], tall = b.dim[i * 3 + 1], d = b.dim[i * 3 + 2], kind = b.field[i * 4 + 3], dx = Math.cos(a), dy = Math.sin(a), at = `${k} ${i} ${x.toFixed(1)} ${y.toFixed(1)}`;
        // The back edge lies on a wall that is at least as long, on both ends. The highest letters may hang on a smaller top storey.
        if (CANOPIES.some(c => Math.hypot(c[0] - t.ox - x, c[1] - t.oy - y) < 40) && Math.abs(d - .06) < .001) continue; /* on the canopy of a petrol station */
        /* A sign that stands out from the wall touches it with one end. */ if (kind === 3) { if (![1, -1].some(e => { const X = x + dx * e * wide / 2, Y = y + dy * e * wide / 2; return walls.some(({ w }) => { const u = (X - w.x0) * w.dx + (Y - w.y0) * w.dy; return u > 0 && u < w.L && Math.abs((X - w.x0) * w.dy - (Y - w.y0) * w.dx) < .1; }); })) bad.push(at + ' a sign away from the wall'); continue; }
        if (kind !== 1 && !walls.some(({ w, z: g, top }) => { const u = (x - w.x0) * w.dx + (y - w.y0) * w.dy; return w.dx * dx + w.dy * dy > .98 && Math.abs((x - w.x0) * w.dy - (y - w.y0) * w.dx) < .06 && u - wide / 2 > -.06 && u + wide / 2 < w.L + .06 && z + tall < top + 1.6 && z > g - .5; })) bad.push(at + ' not on one wall');
        // Nothing covers its face: the points in front of it lie in no house.
        const X = x + dy * (d + .25), Y = y - dx * (d + .25); if ((kind === 0 || kind > 3) && t.buildings.some(q => q.kind !== 9 && !(q.flags & 4) && inHouse(q, X, Y, z + tall / 2 - baseOf(q, t), t.ox, t.oy))) bad.push(at + ' inside a house');
      }
      // No board covers another one.
      const flat = Array.from({ length: b.n }, (_, i) => i).filter(i => [0, 4, 5, 6].includes(b.field[i * 4 + 3])); for (const i of flat) for (const j of flat) { if (i >= j || Math.abs(b.at[i * 4] - b.at[j * 4]) > 12 || Math.abs(b.at[i * 4 + 2] - b.at[j * 4 + 2]) > 12) continue; const a = b.at[i * 4 + 3], u = (b.at[j * 4] - b.at[i * 4]) * Math.cos(a) - (b.at[j * 4 + 2] - b.at[i * 4 + 2]) * Math.sin(a), v = (b.at[j * 4] - b.at[i * 4]) * Math.sin(a) + (b.at[j * 4 + 2] - b.at[i * 4 + 2]) * Math.cos(a); if (Math.cos(a - b.at[j * 4 + 3]) > .98 && Math.abs(v) < .3 && (b.dim[i * 3] + b.dim[j * 3]) / 2 - Math.abs(u) > .1 && Math.min(b.at[i * 4 + 1] + b.dim[i * 3 + 1], b.at[j * 4 + 1] + b.dim[j * 3 + 1]) - Math.max(b.at[i * 4 + 1], b.at[j * 4 + 1]) > .06) bad.push(`${k} ${i} covers ${j} at ${b.at[i * 4].toFixed(1)} ${(-b.at[i * 4 + 2]).toFixed(1)}`); }
      expect(bad.length, bad.slice(0, 5).join('\n')).toBe(0);
    }
  }, 300000);
  test('two shops never share a place on a wall', async () => { const { t, F } = await get('0_0'); for (const q of t.buildings) for (const w of wallsOf(q.rings[0], area(q.rings[0]) > 0)) { const l = new Fronts(F).on(w.x0, w.y0, w.x0 + w.dx * w.L, w.y0 + w.dy * w.L, shopUnits(w.L).n).filter(s => s.f.type === SHOP); for (let i = 1; i < l.length; i++) expect(l[i].a, `${l[i - 1].f.en} / ${l[i].f.en}`).toBeGreaterThan(l[i - 1].b - .01); } });
  test('cost of the fullest tiles: one call, a small atlas', async () => { for (const k of ['0_0', '-1_1', '0_2']) { const { b } = await get(k); expect(b.n, k).toBeLessThan(3600); console.info(k, b.n, b.H, b.names.length); expect(b.H * ATLAS_W).toBeLessThan(9e6); for (const n of b.names) expect(n.x + n.w <= ATLAS_W && n.y + b.px <= b.H, n.en).toBe(true); } });
  test('without the list a tile is built as before', async () => { expect(buildTile(await loadTile('0_0'), 1).boards).toBeNull(); });
});
const area = (r: ArrayLike<number>) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a; };
test('a long name breaks near its middle', () => { expect(halves('Al Ibrahimi Palace Restaurant')).toEqual(['Al Ibrahimi', 'Palace Restaurant']); expect(halves('Carrefour')).toEqual(['Carrefour', '']); });

test('a petrol station with a known brand has it on all four edges and no invented one', () => { const n = brands.reduce((k, b) => k + rows(`${Math.floor(+b[0] / 1000)}_${Math.floor(+b[1] / 1000)}`).filter(r => r[6] === 5 && r[8] === b[2]).length, 0); expect(brands.length).toBeGreaterThan(40); expect(n).toBeGreaterThanOrEqual(brands.length * 4); for (const b of brands) expect(CANOPIES.some(c => c[0] === b[0] && c[1] === b[1])).toBe(true); });

describe('search', () => {
  let s: Shops; beforeAll(() => { s = new Shops(list); }); const karama = { x: 460, y: 330 }, barsha = { x: -9900, y: -14600 }, away = (l: PlacePoint[], p: { x: number; y: number }) => l.map(q => Math.hypot(q.x - p.x, q.y - p.y));
  test('West Zone gives the branches, the nearest first', () => { for (const p of [karama, barsha]) { const l = s.mix('West Zone', [], p, 8); expect(l.length).toBe(8); expect(l.every(q => q.name === 'West Zone' && q.kind === 'shop')).toBe(true); const d = away(l, p); expect(d).toEqual([...d].sort((a, b) => a - b)); expect(d[0]).toBeLessThan(600); expect(gapOf(l[0])).toBeCloseTo(d[0], 3); } expect(s.find('westzone', karama)[0].p.name).toBe('West Zone'); });
  test('the point is in front of the door, so the way ends there', async () => { const p = s.mix('west zone', [], karama, 1)[0], k = `${Math.floor(p.x / 1000)}_${Math.floor(p.y / 1000)}`, t = await loadTile(k); expect(t.buildings.some(b => inHouse(b, p.x - t.ox, p.y - t.oy, 1, t.ox, t.oy))).toBe(false); });
  test('kinds of shops in three languages, a district of that name stays first', () => { for (const q of ['coffee', 'قهوة', 'कैफे']) { const l = s.find(q, karama, 5); expect(l.length, q).toBe(5); expect(away([l[0].p], karama)[0], q).toBeLessThan(300); } const d: PlacePoint = { name: 'Al Karama', x: 400, y: 300, kind: 'district' }; expect(s.mix('Al Karama', [d], karama)[0]).toBe(d); });
  test('an errand finds a real cafe near the player', () => { const [p] = s.nearest(karama.x, karama.y, ['coffee']); expect(p.name).toBeTruthy(); expect(away([p], karama)[0]).toBeLessThan(300); expect(s.nearest(83000, -49300, ['coffee'], 1, 200).length).toBeLessThanOrEqual(1); });
});

describe('the paving in front of shops', () => {
  test('lies between the wall and the road, not in houses, and most shops have it', async () => {
    for (const k of ['0_0', '-10_-15', '-15_-24']) {
      const t = await loadTile(k), before = t.sidewalks.length, bare = cover(t); t.fronts = new Fronts(decodeFronts(rows(k))); const m = forecourts(t), strips = t.sidewalks.slice(before); expect(strips.length, k).toBeGreaterThan(10);
      let on = 0, all = 0; for (const f of t.fronts.list) if (f.type === SHOP) { const x = f.x + f.dy * 1.6, y = f.y - f.dx * 1.6; if (x < 1 || y < 1 || x > 999 || y > 999 || bare.get(x, y) & (M.ROAD | M.HOUSE | M.MEDIAN)) continue; all++; if (m.get(x, y) & M.WALK) on++; } expect(on / all, `${k}: ${on} of ${all}`).toBeGreaterThan(.85);
      let ditch = 0, seen = 0; for (const f of t.fronts.list) if (f.type === SHOP) { const at = (d: number) => { const x = f.x + f.dy * d, y = f.y - f.dx * d; return x > 0 && y > 0 && x < 1000 && y < 1000 ? m.get(x, y) : 0; }; if (!(at(1.2) & M.WALK)) continue; seen++; let d = 1.2; while (d < 8 && at(d) & M.WALK) d += .25; const from = d; while (d < from + 2.2 && !at(d)) d += .25; if (at(d) & M.WALK && d - from >= .5) ditch++; }
      expect(ditch / seen, `${k}: ${ditch} of ${seen} shops have a ditch between two pavings`).toBeLessThan(.04);
      const only = new Mask(); for (const s of strips) only.or(s, 1); let bad = 0, cells = 0; for (let i = 0; i < only.d.length; i++) if (only.d[i]) { cells++; if (bare.d[i] & (M.ROAD | M.WATER | M.MEDIAN)) bad++; } expect(bad / cells, `${k}: ${bad} of ${cells} on a road`).toBeLessThan(.012);
      const s = layoutStreet(t, null, 1, m), shut: string[] = []; for (let i = 0; i < s.cars.n; i++) { const [cx, cy, , h] = s.cars.d.subarray(i * 7), k = MODELS[s.cars.d[i * 7 + 5]], c = Math.cos(h), q = Math.sin(h); for (const f of t.fronts.list) if (f.type === SHOP && Math.hypot(f.x - cx, f.y - cy) < 9) { let near = 9; for (const a of [-.5, -.25, 0, .25, .5]) for (const b of [-.5, .5]) { const x = cx + c * k.len * a - q * k.wid * b - f.x, y = cy + q * k.len * a + c * k.wid * b - f.y, u = x * f.dx + y * f.dy, v = x * f.dy - y * f.dx; if (Math.abs(u) < 2 && v > -.5) near = Math.min(near, v); } if (near < 1.5) shut.push(`${f.en} ${near.toFixed(2)}`); } }
      expect(shut, `${k}: a car before the door`).toEqual([]); let hit = 0; for (let i = 0; i < s.cars.n; i++) { const o = i * 7, x = s.cars.d[o], y = s.cars.d[o + 1]; if (only.get(x, y)) hit++; } expect(hit, `${k}: cars on the paving`).toBeLessThan(s.cars.n * .02 + 1);
    }
  });
});

test('malls and landmarks are named only where they stand', () => {
  const marks = JSON.parse(readFileSync('public/world/landmarks.json', 'utf8')).landmarks as { id: string; x: number; y: number }[], at = (id: string) => marks.find(m => m.id === id)!;
  const KNOWN: [RegExp, { x: number; y: number }][] = [[/\bdubai mall\b(?! of)/i, at('dubai_mall')], [/mall of (the )?emirates/i, at('mall_emirates')], [/\bibn bat+ut+a\b/i, at('ibn_persia')], [/\bwafi mall\b/i, at('wafi_mall')], [/dubai hills mall/i, at('hills_mall')], [/festival city mall/i, at('dfc_mall')], [/burj al arab/i, at('burj_al_arab')]];
  const wrong: string[] = [], check = (en: string, x: number, y: number, where: string) => { for (const [re, m] of KNOWN) if (re.test(en) && Math.hypot(x - m.x, y - m.y) > 2500) wrong.push(`${where}: ${en} ${Math.round(x)}, ${Math.round(y)}`); };
  for (const [en, , x, y] of (JSON.parse(gunzipSync(readFileSync('public/world/shops.json.gz')).toString()) as ShopList).rows) check(en, x, y, 'search');
  for (const n of readdirSync('public/world/shops')) { const m = /^(-?\d+)_(-?\d+)\.json\.gz$/.exec(n); if (m) for (const f of decodeFronts(rows(`${m[1]}_${m[2]}`))) check(f.en, +m[1] * 1000 + f.x, +m[2] * 1000 + f.y, 'house'); }
  expect(wrong).toEqual([]);
});
