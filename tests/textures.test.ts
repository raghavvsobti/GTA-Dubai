import { existsSync, statSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { BYTES, MEANS, ROOMS, ROOMS_SIZE } from '../src/render/textureMeans';
import { TextureQueue, type Job } from '../src/render/textureQueue';
import { NEAR, SETS, maps, rooms, texturePlan, texturesReady, type TextureTier } from '../src/render/textures';

const DIR = 'public/assets/textures/', TIERS: TextureTier[] = ['low', 'medium', 'high', 'ultra'], quiet = { wait: () => Promise.resolve() };

describe('queue of the textures', () => {
  test('important files first, never more at once than there are lanes', async () => {
    let on = 0, most = 0; const seen: string[] = [], job = (key: string, rank: number): Job => ({ key, rank, run: async () => { seen.push(key); most = Math.max(most, ++on); await new Promise(f => setTimeout(f, 1)); on--; } });
    const q = new TextureQueue({ lanes: r => r < 2 ? 3 : 1, ...quiet }); q.add(job('far', 9), job('road', 0), job('shop', 1), job('wall', 1), job('sign', 1), job('hill', 5)); await q.settled();
    expect(seen.indexOf('hill')).toBeGreaterThan(seen.indexOf('sign')); expect(seen[0]).toBe('road'); expect(seen.at(-1)).toBe('far'); expect(most).toBe(3); expect(q.idle()).toBe(true);
  });
  test('a file that fails is asked for three times, then again when the player comes back', async () => {
    let n = 0, up = false; const pauses: number[] = [], q = new TextureQueue({ lanes: () => 2, wait: async ms => { pauses.push(ms); } }); q.add({ key: 'a', rank: 0, bytes: 10, run: async () => { n++; if (!up) throw new Error('cut'); } }, { key: 'b', rank: 0, bytes: 30, run: async () => {} }); await q.settled();
    expect(n).toBe(3); expect(pauses).toEqual([1000, 3000]); expect([...q.lost.keys()]).toEqual(['a']); expect(q.idle(0)).toBe(true); expect(q.progress()).toEqual({ got: 30, of: 40 });
    up = true; q.again(); await q.settled(); expect(n).toBe(4); expect(q.lost.size).toBe(0); expect(q.progress()).toEqual({ got: 40, of: 40 });
  });
  test('a file that rests between two tries does not hold up the others', async () => {
    let go = () => {}; const seen: string[] = [], q = new TextureQueue({ lanes: () => 1, wait: () => new Promise(f => { go = f; }) }); let first = true;
    q.add({ key: 'bad', rank: 0, run: async () => { if (first) { first = false; throw new Error('cut'); } seen.push('bad'); } }, { key: 'good', rank: 1, run: async () => { seen.push('good'); } }); await new Promise(f => setTimeout(f, 5)); expect(seen).toEqual(['good']); expect(q.idle()).toBe(false); go(); await q.settled(); expect(seen).toEqual(['good', 'bad']);
  });
  test('settled waits for one rank only, stop lets everybody go', async () => {
    const q = new TextureQueue({ lanes: () => 4, ...quiet }); q.add({ key: 'near', rank: 0, run: async () => {} }, { key: 'far', rank: 5, run: () => new Promise(() => {}) }); await q.settled(0); expect(q.idle(5)).toBe(false); const w = q.settled(); q.stop(); await w;
  });
});

describe('plan of the textures', () => {
  test.each(TIERS)('%s: road, then shops and walls, and under 4.5 MB before play', t => {
    const p = texturePlan(t), near = p.filter(q => q.rank <= NEAR), at = (k: string) => p.findIndex(q => q.key === k); expect(p[0].key).toBe('asphalt_albedo'); expect(at('signs')).toBeLessThan(at('plaster_albedo')); expect(at('rooms')).toBeLessThan(at('plaster_albedo')); expect(at('water_nra')).toBeGreaterThan(near.length - 1);
    expect(near.every(q => q.bytes > 0)).toBe(true); const mb = near.reduce((a, q) => a + q.bytes, 0) / 1e6; expect(mb).toBeGreaterThan(1); expect(mb).toBeLessThan(4.5);
    for (const q of p) { const f = q.what === 'signs' ? `shopsigns_${q.size}.webp` : q.what === 'rooms' || q.what === 'parts' ? `${q.size}/facade_${q.what}.ktx2` : `${q.size}/${q.what}_${q.kind}.ktx2`; expect(existsSync(DIR + f), f).toBe(true); }
  });
  test('every tier ends with all sets in its own size', () => { for (const t of TIERS) { const last = new Map(texturePlan(t).map(q => [q.key, q.size])); for (const s of Object.keys(SETS)) expect(last.get(`${s}_nra`), `${t} ${s}`).toBeGreaterThanOrEqual(t === 'low' ? 512 : t === 'medium' ? 1024 : 2048); } });
});

describe('stand-ins', () => {
  test('every texture has its average until it is here, none is black', () => {
    for (const s of Object.keys(SETS) as (keyof typeof SETS)[]) { const wave = s === 'water' || s === 'sea', n = MEANS[`${s}_nra`]; expect(n, s).toBeDefined(); expect([...(maps[`n_${s}`].value.image as { data: Uint8Array }).data]).toEqual([...n]); if (wave) continue; const c = MEANS[`${s}_albedo`]; expect(Math.min(...c), s).toBeGreaterThan(40); expect([...(maps[`t_${s}`].value.image as { data: Uint8Array }).data]).toEqual([...c]); }
  });
  test('the rooms start as a small picture with colour and depth', () => {
    const d = (rooms.value.image as { data: Uint8Array }).data; expect(atob(ROOMS).length).toBe(ROOMS_SIZE * ROOMS_SIZE * 8); expect(d.length).toBe(ROOMS_SIZE * ROOMS_SIZE * 8); let light = 0; for (let i = 0; i < d.length; i += 4) light += d[i] + d[i + 1] + d[i + 2]; expect(light / (d.length / 4 * 3)).toBeGreaterThan(90);
  });
  test('the sizes for the progress bar fit the files', () => { for (const [f, n] of Object.entries(BYTES)) expect(Math.abs(statSync(DIR + f).size / n - 1), f + ' was packed anew: run art/textures/means.py').toBeLessThan(.25); });
  test('nothing is ready before a tier was picked', () => { expect(texturesReady()).toBe(false); });
});
