import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Arriving, blockOf, cutter, look, lookFile, lookPack, pack, packFile, PACKS, FILE_PACKS } from '../src/core/packs';
import { NEAR, texturePlan, type TextureTier } from '../src/render/textures';
import { makePacks } from '../tools/packs';
import { address, again, renew } from '../src/core/again';
import { soon, wanted } from '../src/render/tileOrder';

const bytes = (...n: number[]) => new Uint8Array(n), cut = (b: Uint8Array, step: number) => { const out: Record<string, number[]> = {}, c = cutter((n, d) => { out[n] = [...new Uint8Array(d)]; }); for (let i = 0; i < b.length; i += step) c.add(b.subarray(i, i + step)); return { out, full: c.full }; };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('packs', () => {
  const p = pack([['a', bytes(1, 2, 3)], ['empty', bytes()], ['b/c.webp', bytes(9, 8, 7, 6, 5)], ['last', bytes()]]);
  it('give back every file, however the bytes arrive', () => { for (const step of [1, 2, 5, 7, 1000]) expect(cut(p, step)).toEqual({ out: { a: [1, 2, 3], empty: [], 'b/c.webp': [9, 8, 7, 6, 5], last: [] }, full: true }); });
  it('that were cut off are not taken as whole', () => { const c = cut(p.subarray(0, p.length - 2), 3); expect(c.full).toBe(false); expect(c.out.a).toEqual([1, 2, 3]); expect(c.out['b/c.webp']).toBeUndefined(); });
  it('hand out a file before the pack is whole, and say so when the rest does not come', async () => {
    let give = (_: Uint8Array) => {}, end = () => {}, asked = 0; const got: number[] = [], a = new Arriving('u', new Set(['a', 'b/c.webp']), (_, chunk) => { asked++; give = chunk; return new Promise((_, no) => { end = () => no(new Error('cut')); }); }), one = a.file('a', n => got.push(n)), two = a.file('b/c.webp', n => got.push(n)); vi.spyOn(console, 'debug').mockImplementation(() => {});
    give(p.subarray(0, p.length - 2)); expect([...new Uint8Array((await one)!)]).toEqual([1, 2, 3]); end(); expect(await two).toBeNull(); expect(await a.file('a')).toBeNull(); expect(await a.file('other')).toBeNull(); expect(got).toEqual([3, 3]); expect(asked).toBe(1);
  });
  it('hold exactly the small textures of the first ranks, in the order of the plan', () => {
    const file = (q: ReturnType<typeof texturePlan>[number]) => 'assets/textures/' + name(q), name = (q: ReturnType<typeof texturePlan>[number]) => q.what === 'signs' ? `shopsigns_${q.size}.webp` : q.what === 'rooms' || q.what === 'parts' ? `${q.size}/facade_${q.what}.ktx2` : `${q.size}/${q.what}_${q.kind}.ktx2`;
    for (const t of ['low', 'medium', 'high', 'ultra'] as TextureTier[]) { const plan = texturePlan(t), of = (a: number, b: number) => plan.filter(q => q.rank >= a && q.rank <= b && q.what !== 'parts').map(file); expect(FILE_PACKS.near, t).toEqual(of(0, NEAR)); expect([...FILE_PACKS.rest].sort(), t).toEqual(of(NEAR + 1, NEAR + 1).sort()); }
  });
  it('are written with the files as they are, each tile in one pack', () => {
    const { files, id, towers } = makePacks('public'), at = new Map(files.map(f => [f.name, f.data])), W = 'public/world/'; expect(id).toMatch(/^[0-9a-f]{10}$/);
    for (const [k, l] of Object.entries({ ...FILE_PACKS, towers })) { const { out, full } = cut(at.get(packFile(k))!, 1 << 16); expect(full).toBe(true); expect(Object.keys(out)).toEqual(l); expect(Buffer.from(out[l[1]]).equals(readFileSync('public/' + l[1]))).toBe(true); }
    expect(towers.length).toBeGreaterThan(10); expect(towers).toContain('assets/models/landmarks_burj_khalifa.glb');
    for (const key of ['0_0', '-5_-5', '-1_2']) { const { out } = cut(at.get(lookPack('world/', key))!, 1 << 16); for (const d of ['shops', 'city', 'sat'] as const) { const f = lookFile(d, key), there = existsSync(W + f); expect(f in out).toBe(there); if (there) expect(Buffer.from(out[f]).equals(readFileSync(W + f)), f).toBe(true); } }
    let n = 0; for (const [f, d] of at) if (f.startsWith('world/')) { let head = 0; const c = cutter(name => { head++; expect(`world/looks/${blockOf(/([-\d]+_[-\d]+)\./.exec(name)![1])}.bin`).toBe(f); }); c.add(d); n += head; } expect(n).toBe(['shops', 'city', 'sat'].reduce((a, d) => a + readdirSync(W + d).filter(f => /^-?\d+_-?\d+\./.test(f)).length, 0)); expect(Math.max(...[...at].filter(([f]) => f.startsWith('world/')).map(([, d]) => d.length))).toBeLessThan(2e5);
  }, 60000);
  it('are not asked for while developing: each file comes by itself', async () => { expect(PACKS).toBe(''); const asked: string[] = []; vi.stubGlobal('fetch', async (u: string) => { asked.push(u); return new Response(u.includes('9_9') ? '<html>' : 'x', { headers: { 'content-type': u.includes('9_9') ? 'text/html' : 'image/webp' } }); }); expect((await look('w/', 'city', '0_0'))!.byteLength).toBe(1); expect(await look('w/', 'sat', '9_9')).toBeNull(); expect(asked).toEqual(['w/city/0_0.webp', 'w/sat/9_9.webp']); });
});

describe('service worker', () => {
  it('keeps a map file without the name of the build, so a copy from before and an offline area still fit', async () => {
    const boxes = new Map<string, Map<string, Response>>(), key = (q: string | { url: string }) => typeof q === 'string' ? q : q.url, open = async (n: string) => { const b = boxes.get(n) ?? boxes.set(n, new Map()).get(n)!; return { match: async (q: string) => b.get(key(q))?.clone(), put: async (q: string, r: Response) => { b.set(key(q), r); }, keys: async () => [...b.keys()].map(url => ({ url })), delete: async (q: string) => b.delete(key(q)) }; };
    const ears: Record<string, (e: unknown) => void> = {}, asked: string[] = [], self = { registration: { scope: 'https://h/' }, location: { origin: 'https://h' }, addEventListener: (k: string, f: (e: unknown) => void) => { ears[k] = f; } }; await (await open('dd-meta')).put('map', new Response('m1')); await (await open('dd-world-m1')).put('https://h/world/t/1_1.json.gz', new Response('area'));
    new Function('self', 'caches', 'fetch', readFileSync('tools/sw.js', 'utf8').replace('__VERSION__', 'v').replace('__SHELL__', '[]'))(self, { open }, async (q: { url: string }) => { asked.push(q.url); return new Response('net'); });
    const get = async (url: string) => { let r: Promise<Response>; ears.fetch({ request: { url, method: 'GET', mode: 'cors' }, respondWith: (p: Promise<Response>) => { r = p; } }); const t = await (await r!).text(); await new Promise(f => setTimeout(f)); return t; };
    expect(await get('https://h/world/t/1_1.json.gz?v=a')).toBe('area'); expect(await get('https://h/world/t/2_2.json.gz?v=a')).toBe('net'); expect(await get('https://h/world/t/2_2.json.gz?v=b')).toBe('net'); expect(await get('https://h/world/t/2_2.json.gz')).toBe('net');
    expect(asked).toEqual(['https://h/world/t/2_2.json.gz?v=a']); expect([...boxes.get('dd-seen-m1')!.keys()]).toEqual(['https://h/world/t/2_2.json.gz']);
  });
});

describe('parts of the program', () => {
  const gone = () => new TypeError('Failed to fetch dynamically imported module: x'), o = { sleep: async () => {}, online: async () => {}, home: 'https://h/assets/game-1.js' };
  it('are asked for again after a cut line', async () => { vi.spyOn(console, 'warn').mockImplementation(() => {}); let n = 0; expect(await again(async () => { if (++n < 3) throw gone(); return 'part'; }, o)).toBe('part'); expect(n).toBe(3); });
  it('give the error to the caller after four tries, and a fault inside a part at once', async () => { vi.spyOn(console, 'warn').mockImplementation(() => {}); let n = 0; await expect(again(async () => { n++; throw gone(); }, o)).rejects.toThrow('dynamically'); expect(n).toBe(4); n = 0; await expect(again(async () => { n++; throw new TypeError('x is not a function, load'); }, o)).rejects.toThrow('x is not'); expect(n).toBe(1); });
  it('come from another address when the browser remembers the failure, and only once', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {}); const asked: string[] = [], load = async (u: string) => { asked.push(u); return { t: 'part' }; }, get = Object.assign(async () => { throw gone(); }, { toString: () => '()=>i(()=>import(`./city-AB_c.js`).then(e=>e.t),__vite__mapDeps([0]),import.meta.url)' });
    expect(await Promise.all([again(get, { ...o, load }), again(get, { ...o, load })])).toEqual(['part', 'part']); expect(asked).toEqual(['https://h/assets/city-AB_c.js?again=2']);
  });
  it('are found in compiled code only', () => { expect(address(() => import('../src/core/again'), 'https://h/a.js')).toBeNull(); expect(address({ toString: () => '()=>import("./x-1.js")' } as never, 'https://h/assets/a.js')).toEqual({ url: 'https://h/assets/x-1.js', part: '' }); expect(address({ toString: () => '()=>import("./x-1.js").then(async e=>e.a.b())' } as never, 'https://h/a.js')).toBeNull(); });
});

describe('order of the tiles', () => {
  const have = new Set(Array.from({ length: 400 }, (_, i) => `${i % 20 - 10}_${Math.floor(i / 20) - 10}`));
  it('standing: the nearest first', () => { const l = wanted(have, 480, 470, 0, 0, 1300); expect(l[0]).toBe('0_0'); expect(l.slice(1, 5).sort()).toEqual(['-1_0', '0_-1', '0_1', '1_0']); expect(l).not.toContain('2_2'); });
  it('driving: the tile you reach comes before the one you leave, and the set is the one of the look ahead', () => {
    const v = 28, l = wanted(have, 500, 500, v * 7, 0, 1300); expect(l[0]).toBe('0_0'); expect(l[1]).toBe('1_0'); expect(l.indexOf('2_0')).toBeLessThan(l.indexOf('-1_0'));
    const near = wanted(have, 500, 500, 0, 0, 1300); for (const k of near) expect(l).toContain(k);
  });
  it('files travel ahead at speed only, in driving direction, none that is wanted already', () => {
    expect(soon(have, 500, 500, 5 * 7, 0, 1300)).toEqual([]); const l = soon(have, 500, 500, 33 * 7, 0, 1300), w = wanted(have, 500, 500, 33 * 7, 0, 1300); expect(+l[0].split('_')[0]).toBe(Math.min(...l.map(k => +k.split('_')[0]))); expect(l.every(k => +k.split('_')[0] > 1 && !w.includes(k))).toBe(true); expect(l.length).toBeLessThan(6);
  });
});

describe('an open page after a release', () => {
  const html = (n: string) => `<html><head><script type="module" crossorigin src="./assets/main-${n}.js"></script></head></html>`, site = (entry: string, now: string, kept = new Map<string, string>()) => { const s = { n: 0, kept, page: { entry: `./assets/main-${entry}.js`, index: async () => html(now), kept: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } }, reload: () => { s.n++; } } }; return s; };
  it('starts again once, never in a circle, and not when it is the newest or there is no line', async () => {
    const a = site('old', 'new'); expect(await renew(a.page)).toBe(true); expect(await renew(a.page)).toBe(false); expect(a.n).toBe(1); /* the browser still gave the old page: stays */ const b = site('old', 'new', a.kept); expect(await renew(b.page)).toBe(false); expect(b.n).toBe(0); /* the next release */ const d = site('new', 'newer', a.kept); expect(await renew(d.page)).toBe(true);
    const c = site('new', 'new'); expect(await renew(c.page)).toBe(false); expect(await renew({ ...c.page, index: async () => { throw new TypeError('Failed to fetch'); } })).toBe(false); expect(await renew(null)).toBe(false); expect(c.n).toBe(0);
  });
  it('asks again first', async () => { let n = 0, asked = 0; const get = () => { n++; return Promise.reject(new TypeError('Failed to fetch dynamically imported module: x')); }; void again(get as () => Promise<never>, { sleep: async () => {}, online: async () => {}, renew: async () => { asked = n; return true; } }); await new Promise(f => setTimeout(f, 20)); expect(asked).toBe(2); expect(n).toBe(2); });
});
