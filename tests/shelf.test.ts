import { existsSync, readFileSync, statSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cutter, FILE_PACKS, pack } from '../src/core/packs';
import { bitOf, DEVICES, hashOf, type Item, minutesLeft, plan, type Shelf, STOCK, wanted, weigh } from '../src/core/shelf';
import type { Back, Ending } from '../src/game/back';
import { Stock, type StockDeps, type StockView } from '../src/game/stock';
import { fileFor } from '../src/render/cast';
import files from '../src/render/castFiles.json';
import { textureUrls } from '../src/render/textures';
import { makePacks } from '../tools/packs';
import { makeShelf } from '../tools/shelf';

const text = (s: string) => new TextEncoder().encode(s), root = 'https://h/';
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('the list of a build', () => {
  let made: ReturnType<typeof makeShelf>; beforeAll(() => { const p = makePacks('public'); made = makeShelf('public', p.files, p.towers); }, 120000);
  const paths = (level: 'low' | 'medium' | 'high' | 'ultra', phone: boolean, lang = 'en') => new Set(wanted(made.list, bitOf(level, phone), lang).flatMap(s => s.files.map(f => f[0])));
  it('holds every texture that the loaders ask for, on each device', () => {
    for (const d of DEVICES) { vi.stubGlobal('document', { baseURI: root }); vi.stubGlobal('matchMedia', () => ({ matches: d.phone })); const have = paths(d.level, d.phone), packed = new Set(Object.values(FILE_PACKS).flat()), ask = textureUrls(d.level).map(u => u.slice(root.length)).filter(u => !u.endsWith('/heritage.ktx2') /* asked for by nobody, and not in the folder */); expect(ask.length).toBeGreaterThan(30); expect(ask.filter(u => !have.has(u) && !packed.has(u)), `${d.level} ${d.phone ? 'phone' : 'computer'}`).toEqual([]); }
  });
  it('holds the picture of each person in the size the device takes', () => {
    for (const d of DEVICES) { const have = paths(d.level, d.phone), tier = d.level === 'ultra' ? 'high' : d.level; for (const n of Object.keys(files.size)) for (const [who, fine] of [['extra', false], ['hero', false], ...(/^[bh]_hero/.test(n) ? [['hero', true]] : [])] as [string, boolean][]) { const s = fileFor(n, tier, who, !d.phone, fine); if (s) expect(have.has(`assets/models/cast/${s}/${n}.ktx2`), `${n} ${s} ${d.level} ${d.phone}`).toBe(true); } }
  });
  it('holds the whole map, one voice, and no second copy of what lies in packs', () => {
    const have = paths('low', true, 'ar'), m = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')) as { tiles: string[] }; expect(m.tiles.filter(k => !have.has(`world/t/${k}.json.gz`))).toEqual([]);
    for (const f of ['world/manifest.json', 'world/graph.bin.gz', 'world/shops/tiles.json', 'assets/packs/near.bin', 'assets/packs/towers.bin', 'assets/models/traffic_close.glb', 'draco/draco_decoder.wasm', 'assets/models/room_dhow.glb']) expect(have.has(f), f).toBe(true);
    const l = [...have]; expect(l.some(f => f.startsWith('assets/voice/ar/'))).toBe(true); expect(l.filter(f => /^assets\/voice\/(en|hi)|^world\/(sat|city)\/|^admin/.test(f))).toEqual([]); for (const f of Object.values(FILE_PACKS).flat()) expect(have.has(f), f).toBe(false);
  });
  it('a stronger device gets more, a phone less than a computer', () => { const mb = (l: 'low' | 'high', p: boolean) => weigh(wanted(made.list, bitOf(l, p), 'en').flatMap(s => s.files)) / 1e6; expect(mb('low', true)).toBeGreaterThan(150); expect(mb('low', true)).toBeLessThan(mb('high', true)); expect(mb('high', true)).toBeLessThan(mb('high', false)); });
  it('the boxes give back the files as they are, and a download needs a few hundred requests', async () => {
    const at = new Map(made.files.map(f => [f.name, f.data])); let n = 0; for (const s of made.list.filter(s => s.box)) { const want = new Map(s.files.map(f => [f[0], f])), c = cutter((name, b) => { expect(want.get(name)?.[1], name).toBe(b.byteLength); want.delete(name); n++; }); c.add(at.get(s.box)!); expect(want.size).toBe(0); } expect(n).toBeGreaterThan(5000);
    const f = made.list.find(s => !s.box)!.files.find(f => existsSync('public/' + f[0]))!; expect(f[1]).toBe(statSync('public/' + f[0]).size); expect(await hashOf(new Uint8Array(readFileSync('public/' + f[0])).buffer)).toBe(f[2]);
    for (const d of DEVICES) expect(plan(wanted(made.list, d.bit, 'en'), new Set()).length).toBeLessThan(300);
  });
  it('needs no rule twice: every need is one of the devices', () => { for (const s of made.list) expect(s.mask & 255).toBe(s.mask); expect(new Set(made.list.flatMap(s => s.files.map(f => f[0]))).size).toBe(made.list.flatMap(s => s.files).length); });
});

describe('what is fetched', () => {
  const f = (p: string, h: string, n = 10): Item => [p, n, h], list: Shelf[] = [{ box: 'b1', mask: 1, lang: '', files: [f('a', '1'), f('b', '2'), f('c', '3'), f('d', '4')] }, { box: '', mask: 3, lang: '', files: [f('e', '5', 100)] }, { box: 'v', mask: 3, lang: 'en', files: [f('x', '6')] }, { box: 'w', mask: 3, lang: 'hi', files: [f('y', '7')] }];
  it('the files of this device and this language', () => { expect(wanted(list, 1, 'en').map(s => s.box)).toEqual(['b1', '', 'v']); expect(wanted(list, 2, 'hi').map(s => s.box)).toEqual(['', 'w']); });
  it('a box when much of it is missing, single files when little is, nothing when all is here', () => {
    expect(plan(list.slice(0, 2), new Set())).toMatchObject([{ url: 'b1', box: true, bytes: 40 }, { url: 'e', box: false, bytes: 100 }]); expect(plan(list.slice(0, 2), new Set(['1', '2', '3', '5']))).toEqual([{ url: 'd', box: false, files: [f('d', '4')], bytes: 10 }]); expect(plan(list, new Set('1234567'))).toEqual([]);
  });
  it('the same content once', () => expect(plan([{ box: '', mask: 1, lang: '', files: [f('a', '1'), f('b', '1')] }], new Set())).toHaveLength(1));
});

describe('the time left', () => {
  const mbit = 5 * 125000;
  it('comes from what is missing and the speed of the line', () => { expect(minutesLeft(295e6, mbit)).toBe(8); expect(minutesLeft(295e6, 2 * 125000)).toBe(20); expect(minutesLeft(30e6, mbit)).toBe(0); expect(minutesLeft(0, mbit)).toBe(0); });
  it('is not shown before the speed is known', () => { expect(minutesLeft(295e6, 0)).toBeNull(); expect(minutesLeft(295e6, NaN, 5)).toBeNull(); });
  it('does not jump between two minutes', () => { expect(minutesLeft(5.2 * 60 * mbit, mbit, 5)).toBe(5); expect(minutesLeft(5.7 * 60 * mbit, mbit, 5)).toBe(6); expect(minutesLeft(3.9 * 60 * mbit, mbit, 5)).toBe(4); expect(minutesLeft(12 * 60 * mbit, mbit, 5)).toBe(12); });
});

/** A store of the browser, in memory. */
function shelves() {
  const all = new Map<string, Map<string, Response>>(), key = (q: RequestInfo | URL) => typeof q === 'string' ? q : q instanceof URL ? q.href : q.url, full = { on: false };
  const open = async (n: string) => { const b = all.get(n) ?? all.set(n, new Map()).get(n)!; return { match: async (q: string) => b.get(key(q))?.clone(), put: async (q: string, r: Response) => { if (full.on) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); b.set(key(q), r); }, keys: async () => [...b.keys()].map(url => ({ url })), delete: async (q: RequestInfo) => b.delete(key(q)) }; };
  return { all, full, api: { open, keys: async () => [...all.keys()], has: async (n: string) => all.has(n), delete: async (n: string) => all.delete(n) } as unknown as CacheStorage };
}
type Site = Record<string, string>;
/** A server with files and boxes of four. */
async function site(f: Site, size = 4) { const list: Shelf[] = [], names = Object.keys(f), data = new Map<string, Uint8Array>(names.map(n => [n, text(f[n])])); for (let i = 0; i < names.length; i += size) { const own = names.slice(i, i + size), box = `assets/box-${await hashOf(text(own.map(n => n + f[n]).join()).buffer)}.bin`; data.set(box, pack(own.map(n => [n, data.get(n)!]))); list.push({ box, mask: 255, lang: '', files: await Promise.all(own.map(async n => [n, data.get(n)!.length, await hashOf(data.get(n)!.slice().buffer)] as Item)) }); } data.set('list.json', text(JSON.stringify(list))); return { list, data }; }

async function rig(s: Awaited<ReturnType<typeof site>>, id: string, o: { box?: ReturnType<typeof shelves>; keep?: Map<string, string>; line?: (url: string, n: number) => Response | Error | null; room?: number | null; online?: () => boolean; back?: Back; seen?: () => boolean } = {}) {
  const box = o.box ?? shelves(), keep = o.keep ?? new Map<string, string>(), asked: string[] = [], seen: StockView['phase'][] = []; let t = 0, renewed = 0;
  const d: StockDeps = { root, list: 'list.json', id, store: box.api, sleep: async ms => { t += ms; await new Promise(f => setTimeout(f)); }, online: o.online ?? (() => true), now: () => t, seen: o.seen ?? (() => true), back: o.back ?? null, room: async () => o.room ?? null, persist: async () => {}, control: async () => {}, renew: () => { renewed++; return false; },
    keep: { getItem: k => keep.get(k) ?? null, setItem: (k, v) => { keep.set(k, v); }, removeItem: k => { keep.delete(k); } },
    fetch: (async (u: string, q?: RequestInit) => { const p = u.slice(root.length).split('?')[0]; asked.push(p); const own = o.line?.(p, asked.length); if (own instanceof Error) throw own; if (own) return Promise.race([own, new Promise<Response>((_, no) => q?.signal?.addEventListener('abort', () => no(new DOMException('', 'AbortError'))))]); const b = s.data.get(p); return b ? new Response(b.slice()) : new Response('', { status: 404 }); }) as typeof fetch };
  const stock = new Stock(d); stock.view.subscribe(v => { if (seen.at(-1) !== v.phase) seen.push(v.phase); }); return { stock, box, keep, asked, seen, pass: (ms: number) => { t += ms; }, get renewed() { return renewed; }, held: () => [...box.all.get(STOCK)?.keys() ?? []].map(u => u.slice(u.lastIndexOf('/') + 1)).sort() };
}
const hashes = (s: Awaited<ReturnType<typeof site>>) => s.list.flatMap(x => x.files.map(f => f[2])).sort();
async function loadWorker(list: Shelf[], box: ReturnType<typeof shelves>, net: (u: string) => Response) {
  const ears: Record<string, (e: unknown) => void> = {}, asked: string[] = []; await (await box.api.open('dd-app-v')).put('./assets/shelf-1.json', new Response(JSON.stringify(list)));
  new Function('self', 'caches', 'fetch', readFileSync('tools/sw.js', 'utf8').replace('__VERSION__', 'v').replace('__SHELL__', '["./assets/shelf-1.json"]'))({ registration: { scope: root }, location: { origin: 'https://h' }, addEventListener: (k: string, f: (e: unknown) => void) => { ears[k] = f; } }, box.api, async (q: { url: string }) => { asked.push(q.url); return net(q.url); });
  return { asked, /** the end of a download in the background */ ended: async (end: Ending, id: string, records: unknown[]) => { let p: Promise<unknown> | null = null; ears[{ success: 'backgroundfetchsuccess', failure: 'backgroundfetchfail', aborted: 'backgroundfetchabort' }[end]]({ registration: { id, result: end === 'success' ? end : 'failure', matchAll: async () => records }, waitUntil: (q: Promise<unknown>) => { p = q; } }); await p; }, get: async (p: string) => { let r: Promise<Response> | null = null; ears.fetch({ request: { url: root + p, method: 'GET', mode: 'cors' }, respondWith: (q: Promise<Response>) => { r = q; } }); if (!r) return null; const t = await (await (r as Promise<Response>)).text(); await new Promise(f => setTimeout(f, 20)); return t; } };
}

describe('the download', () => {
  const dev = { level: 'low' as const, phone: true, lang: 'en' }, FILES: Site = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`world/t/${i}.gz`, `tile ${i} `.repeat(20 + i)]));
  const until = async (r: { stock: Stock }, p: StockView['phase']) => { for (let i = 0; i < 400 && r.stock.view.value.phase !== p; i++) await new Promise(f => setTimeout(f)); expect(r.stock.view.value.phase).toBe(p); };

  it('shows the size first, fetches everything after the yes, and asks for nothing the next time', async () => {
    const s = await site(FILES), r = await rig(s, 'v1'), end = r.stock.open(() => dev); await until(r, 'ask'); expect(r.asked).toEqual(['list.json']); expect(r.stock.view.value.left).toBe(weigh(s.list.flatMap(x => x.files))); r.stock.start(); await end;
    expect(r.held()).toEqual(hashes(s)); expect(r.asked).toHaveLength(1 + s.list.length); expect(r.stock.view.value).toMatchObject({ phase: 'done', got: r.stock.view.value.of });
    const two = await rig(s, 'v1', { box: r.box, keep: r.keep }); await two.stock.open(() => dev); expect(two.asked).toEqual([]); expect(two.seen).toEqual(['done']);
  });
  it('counts two files with the same content once, so the bar ends at the end', async () => { const s = await site({ ...FILES, 'world/t/twin.gz': FILES['world/t/5.gz'] }), r = await rig(s, 'v1'), end = r.stock.open(() => dev); await until(r, 'ask'); r.stock.start(); await end; const v = r.stock.view.value; expect(v.got).toBe(v.of); expect(v.of).toBe(await r.stock.size()); });
  it('fetches only what a new version has changed, without a question, and lets the old content go', async () => {
    const a = await site(FILES), r = await rig(a, 'v1'), end = r.stock.open(() => dev); await until(r, 'ask'); r.stock.start(); await end;
    const b = await site({ ...FILES, 'world/t/3.gz': 'another street', 'world/t/90.gz': 'a new one' }), two = await rig(b, 'v2', { box: r.box, keep: r.keep }); await two.stock.open(() => dev); expect(two.asked.sort()).toEqual(['list.json', 'world/t/3.gz', b.list.at(-1)!.box].sort()); expect(two.seen).not.toContain('ask'); expect(two.held()).toEqual(hashes(b));
  });
  it('goes on where it was when the page was closed in the middle', async () => {
    const s = await site(FILES), never = new Promise<Response>(() => {}); let n = 0; const r = await rig(s, 'v1', { line: p => p.startsWith('assets/box') && ++n > 3 ? never as unknown as Response : null }); void r.stock.open(() => dev); await until(r, 'ask'); r.stock.start(); for (let i = 0; i < 50; i++) await new Promise(f => setTimeout(f)); expect(r.held()).toHaveLength(12);
    const two = await rig(s, 'v1', { box: r.box, keep: r.keep }); await two.stock.open(() => dev); expect(two.seen).not.toContain('ask'); expect(two.asked).toHaveLength(1 + 3); expect(two.held()).toEqual(hashes(s));
  });
  it('waits for the network and keeps what a cut box had brought', async () => {
    const s = await site(FILES, 24), whole = s.data.get(s.list[0].box)!; let n = 0, up = true; const half = () => new Response(new ReadableStream({ start(c) { c.enqueue(whole.slice(0, whole.length * .8 | 0)); setTimeout(() => { up = false; c.error(new TypeError('network')); setTimeout(() => { up = true; }, 20); }, 5); } }));
    const r = await rig(s, 'v1', { online: () => up, line: p => p.startsWith('assets/box') && !n++ ? half() : null }), end = r.stock.open(() => dev); await until(r, 'ask'); r.stock.start(); await until(r, 'wait'); expect(r.held().length).toBeGreaterThan(10); await end; expect(r.held()).toEqual(hashes(s)); expect(r.seen).toContain('wait');
  });
  it('measures the speed afresh after a break, and does not count the break', async () => {
    const s = await site(Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`world/t/${i}.gz`, `tile ${i} `.repeat(30)])), 2), size = weigh(s.list.flatMap(x => x.files)); let up = true, asks = 0; const r = await rig(s, 'v1', { online: () => up, line: (p, n) => { if (!p.startsWith('assets/box')) return null; if (!up) return new TypeError('network'); r.pass(500); if (++asks === 15) { up = false; setTimeout(() => { r.pass(600000); up = true; }, 30); return new TypeError('network'); } return null; } }), rates: [string, number][] = []; r.stock.view.subscribe(v => rates.push([v.phase, v.rate])); const end = r.stock.open(() => dev); await until(r, 'ask'); r.stock.start(); await end;
    expect(rates.some(([p, n]) => p === 'get' && n > 0)).toBe(true); expect(rates.filter(([p]) => p === 'wait').every(([, n]) => n === 0)).toBe(true); const after = rates.slice(rates.findIndex(([p]) => p === 'wait')).filter(([p, n]) => p === 'get' && n > 0).map(([, n]) => n); expect(after.length).toBeGreaterThan(0); /* ten minutes of silence would give a few bytes a second */ expect(Math.min(...after)).toBeGreaterThan(size / 200);
  });
  it('never keeps a file with another content: a release came in between', async () => {
    const s = await site(FILES), bad = s.list[2].box, r = await rig(s, 'v1', { line: p => p === bad ? new Response(pack(s.list[2].files.map(f => [f[0], text('x'.repeat(f[1]))])).slice()) : null }), end = r.stock.open(() => dev); await until(r, 'ask'); r.stock.start(); await until(r, 'stop'); expect(r.renewed).toBe(1); const ok = new Set(hashes(s)); expect(r.held().every(h => ok.has(h))).toBe(true); expect(r.held().some(h => s.list[2].files.some(f => f[2] === h))).toBe(false); r.stock.without(); await end; expect(r.stock.view.value.phase).toBe('off');
  });
  it('says how much room is missing before it starts, and the game can be played without', async () => { const s = await site(FILES), r = await rig(s, 'v1', { room: 100 }), end = r.stock.open(() => dev); await until(r, 'space'); expect(r.stock.view.value.short).toBeGreaterThan(1000); expect(r.asked).toEqual(['list.json']); r.stock.without(); await end; expect(r.stock.view.value.phase).toBe('off'); });
  it('says so when the disk is full in the middle', async () => { const s = await site(FILES), r = await rig(s, 'v1'), end = r.stock.open(() => dev); await until(r, 'ask'); r.box.full.on = true; r.stock.start(); await until(r, 'space'); r.box.full.on = false; r.stock.start(); await end; expect(r.held()).toEqual(hashes(s)); });
  it('takes over what earlier versions had kept, and clears their stores', async () => { const s = await site(FILES), box = shelves(); for (const [n, i] of [['dd-seen-m1', 1], ['dd-world-m1', 2]] as const) await (await box.api.open(n)).put(`${root}world/t/${i}.gz`, new Response(FILES[`world/t/${i}.gz`])); await (await box.api.open('dd-photos')).put(root + 'photo/1.jpg', new Response('mine')); const r = await rig(s, 'v1', { box }), end = r.stock.open(() => dev); await until(r, 'ask'); expect(r.stock.view.value.got).toBeGreaterThan(0); r.stock.start(); await end; expect([...box.all.keys()].sort()).toEqual(['dd-photos', STOCK]); });
  it('brings another voice later, and the next start waits for nothing', async () => {
    const s = await site(FILES); s.list.push({ box: '', mask: 255, lang: 'hi', files: [['assets/voice/hi/a.mp3', 5, await hashOf(text('namas').buffer)]] }); s.data.set('assets/voice/hi/a.mp3', text('namas')); s.data.set('list.json', text(JSON.stringify(s.list))); const r = await rig(s, 'v1'), end = r.stock.open(() => dev); await until(r, 'ask'); r.stock.start(); await end; expect(r.held()).toHaveLength(24); await r.stock.more({ ...dev, lang: 'hi' }); expect(r.held()).toHaveLength(25); expect(r.stock.view.value.phase).toBe('done');
    const two = await rig(s, 'v1', { box: r.box, keep: r.keep }); await two.stock.open(() => ({ ...dev, lang: 'hi' })); await two.stock.more({ ...dev, lang: 'hi' }); expect(two.asked).toEqual([]);
  });
  it('brings the voice of the language that was chosen on the screen with the size', async () => { const s = await site(FILES); for (const l of ['en', 'hi']) { const t = text('voice ' + l); s.data.set(`assets/voice/${l}/a.mp3`, t); s.list.push({ box: '', mask: 255, lang: l, files: [[`assets/voice/${l}/a.mp3`, t.length, await hashOf(t.slice().buffer)]] }); } s.data.set('list.json', text(JSON.stringify(s.list))); let lang = 'en'; const r = await rig(s, 'v1'), end = r.stock.open(() => ({ ...dev, lang })); await until(r, 'ask'); lang = 'hi'; r.stock.start(); await end; expect(r.asked).toContain('assets/voice/hi/a.mp3'); expect(r.asked).not.toContain('assets/voice/en/a.mp3'); expect(JSON.parse(r.keep.get('dd.stock')!).lang).toBe('hi'); });
  it('tells what lies on the device and gives the space back', async () => { const s = await site(FILES), r = await rig(s, 'v1'), end = r.stock.open(() => dev); await until(r, 'ask'); r.stock.start(); await end; expect(await r.stock.size()).toBe(weigh(s.list.flatMap(x => x.files))); await r.stock.clear(); expect(await r.stock.size()).toBe(0); const two = await rig(s, 'v1', { box: r.box, keep: r.keep }); void two.stock.open(() => dev); await until(two, 'ask'); });
  it('does nothing where the browser cannot keep files', async () => { const s = new Stock(null); await s.open(() => dev); expect(s.on).toBe(false); expect(s.view.value.phase).toBe('off'); });
});

describe('a download that goes on without the page', () => {
  const dev = { level: 'low' as const, phone: true, lang: 'en' }, tick = (n = 1) => new Promise<void>(f => { const go = () => n-- > 0 ? setTimeout(go) : f(); go(); });
  /** Large enough that it is worth it. */
  const big = () => site(Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`world/t/${i}.gz`, String.fromCharCode(97 + i).repeat(1e6)])), 2);
  /** The browser. It works through the list one by one, and the real worker puts everything away at the end. */
  function phone(s: Awaited<ReturnType<typeof site>>, box: ReturnType<typeof shelves>, o: { ready?: () => boolean; refuse?: boolean; bad?: string } = {}) {
    const runs = new Map<string, { urls: string[]; n: number; bytes: number; end: '' | Ending }>(), asked: string[] = []; let id = 0;
    const finish = async (k: string, end: Ending) => { const x = runs.get(k)!; if (x.end) return; x.end = end; await end2(k, end); }, end2 = async (k: string, end: Ending) => { const x = runs.get(k)!, w = await loadWorker(s.list, box, () => new Response('net')); await w.ended(end, k, x.urls.map((u, i) => ({ request: { url: u }, get responseReady() { return i < x.n && !u.includes(o.bad ?? '#') ? Promise.resolve(new Response(s.data.get(u.slice(root.length).split('?')[0])!.slice())) : Promise.reject(new Error('not there')); } }))); };
    const back: Back = { ready: async () => o.ready?.() ?? true, start: async jobs => { if (o.refuse) throw new Error('no'); const k = `dd-stock-${++id}`; runs.set(k, { urls: jobs.map(j => `${root}${j.url}?dl=1`), n: 0, bytes: 0, end: '' }); asked.push(...jobs.map(j => j.url)); return k; },
      find: async k => { const x = runs.get(k); return !x || x.end ? null : { bytes: () => x.bytes, end: () => x.end, abort: () => finish(k, 'aborted') }; },
      stored: async k => { for (let i = 0; i < 200; i++) { const m = await (await box.api.open('dd-meta')).match(root + 'back'); const v = m && await m.json() as { id: string; end: Ending }; if (v && v.id === k) return v.end; await tick(); } return 'failure'; } };
    const step = (k: string, n = 1) => { const x = runs.get(k)!; for (; n-- > 0 && x.n < x.urls.length; x.n++) x.bytes += s.data.get(x.urls[x.n].slice(root.length).split('?')[0])!.length; };
    return { back, runs, asked, step, finish, get last() { return `dd-stock-${id}`; } };
  }
  const until = async (f: () => boolean) => { for (let i = 0; i < 600 && !f(); i++) await tick(); expect(f()).toBe(true); };

  it('hands everything to the browser after the yes, shows how far it is, and asks for nothing twice', async () => {
    const s = await big(), box = shelves(), ph = phone(s, box), r = await rig(s, 'v1', { box, back: ph.back }), end = r.stock.open(() => dev); await until(() => r.stock.view.value.phase === 'ask'); expect(r.stock.view.value.back).toBe(true); r.stock.start(); await until(() => ph.runs.size === 1); ph.step(ph.last, 3); await until(() => r.stock.view.value.got >= 6e6 && r.stock.view.value.rate > 0); expect(r.stock.view.value).toMatchObject({ phase: 'get', back: true });
    ph.step(ph.last, 9); await ph.finish(ph.last, 'success'); await end; expect(r.stock.view.value.phase).toBe('done'); expect(r.held()).toEqual(hashes(s)); expect(r.asked).toEqual(['list.json']); expect(r.keep.has('dd.stock.back')).toBe(false); expect(ph.asked).toHaveLength(6);
  });
  it('finds it again when the page was closed, while it runs and after it', async () => {
    for (const over of [false, true]) { const s = await big(), box = shelves(), ph = phone(s, box), r = await rig(s, 'v1', { box, back: ph.back }); void r.stock.open(() => dev); await until(() => r.stock.view.value.phase === 'ask'); r.stock.start(); await until(() => r.keep.has('dd.stock.back')); ph.step(ph.last, 4); if (over) { ph.step(ph.last, 9); await ph.finish(ph.last, 'success'); }
      const two = await rig(s, 'v1', { box, keep: new Map(r.keep.size ? r.keep : [['dd.stock.back', ph.last], ['dd.stock.yes', '1']]), back: ph.back }), end = two.stock.open(() => dev); if (!over) { await until(() => two.stock.view.value.got >= 8e6); ph.step(ph.last, 9); await ph.finish(ph.last, 'success'); } await end; expect(two.seen).not.toContain('ask'); expect(two.held()).toEqual(hashes(s)); expect(two.asked).toEqual(['list.json']); expect(ph.runs.size).toBe(1); }
  });
  it('keeps what had come when the player calls it off, and asks with what is left', async () => {
    const s = await big(), box = shelves(), ph = phone(s, box), r = await rig(s, 'v1', { box, back: ph.back }), end = r.stock.open(() => dev); await until(() => r.stock.view.value.phase === 'ask'); const all = r.stock.view.value.left; r.stock.start(); await until(() => r.keep.has('dd.stock.back')); ph.step(ph.last, 4); await ph.finish(ph.last, 'aborted'); await until(() => r.stock.view.value.phase === 'ask'); expect(r.held()).toHaveLength(8); expect(r.stock.view.value.left).toBeLessThan(all * .4); expect(r.asked).toEqual(['list.json']);
    r.stock.start(); await end; expect(r.held()).toEqual(hashes(s)); /* so little comes with the page */ expect(r.asked).toEqual(['list.json', s.list[4].box, s.list[5].box]);
  });
  it('goes on with the page when the browser does not want to, or when a file failed', async () => {
    for (const o of [{ refuse: true }, {}]) { const s = await big(), box = shelves(), ph = phone(s, box, { ...o, bad: s.list[3].box }), r = await rig(s, 'v1', { box, back: ph.back }), end = r.stock.open(() => dev); await until(() => r.stock.view.value.phase === 'ask'); r.stock.start(); if (!o.refuse) { await until(() => r.keep.has('dd.stock.back')); ph.step(ph.last, 12); await ph.finish(ph.last, 'failure'); } await end; expect(r.held()).toEqual(hashes(s)); expect(r.asked).toHaveLength(o.refuse ? 7 : 2); expect(r.seen).toEqual(o.refuse ? ['off', 'ask', 'get', 'done'] : ['off', 'ask', 'get', 'save', 'get', 'done']); }
  });
  it('begins with the page and hands over when the worker is there', async () => {
    const s = await big(), box = shelves(); let here = false; const ph = phone(s, box, { ready: () => here }), ready = ph.back.ready; let tries = 0; ph.back.ready = async ms => { if (!tries++) return ready(ms); await until(() => box.all.get(STOCK)?.size! >= 2); return here = true; };
    const hang = new Promise<Response>(() => {}); let n = 0; const r = await rig(s, 'v1', { box, back: ph.back, line: p => p.startsWith('assets/box') && ++n > 1 ? hang as unknown as Response : null }), end = r.stock.open(() => dev); await until(() => r.stock.view.value.phase === 'ask'); r.stock.start(); await until(() => ph.runs.size === 1); expect(ph.asked).toHaveLength(5); ph.step(ph.last, 9); await ph.finish(ph.last, 'success'); await end; expect(r.held()).toEqual(hashes(s));
  });
  it('says so when it stands still, and goes on here when the player wants that', async () => {
    const s = await big(), box = shelves(), ph = phone(s, box), r = await rig(s, 'v1', { box, back: ph.back }), end = r.stock.open(() => dev); await until(() => r.stock.view.value.phase === 'ask'); r.stock.start(); await until(() => r.keep.has('dd.stock.back')); ph.step(ph.last, 2); await until(() => r.stock.view.value.phase === 'hold'); expect(r.stock.view.value.got).toBeGreaterThan(4e6); r.stock.start(); await end; expect(r.held()).toEqual(hashes(s)); expect(r.asked).toHaveLength(5);
  });
  it('does not take silence for a stop while nobody looks or there is no line', async () => {
    const s = await big(), box = shelves(), ph = phone(s, box); let up = true, seen = false; const r = await rig(s, 'v1', { box, back: ph.back, online: () => up, seen: () => seen }); void r.stock.open(() => dev); await until(() => r.stock.view.value.phase === 'ask'); r.stock.start(); await until(() => r.keep.has('dd.stock.back')); await tick(200); expect(r.stock.view.value.phase).toBe('get'); seen = true; up = false; await tick(200); expect(r.stock.view.value.phase).toBe('wait'); up = true; await tick(3); expect(r.stock.view.value.phase).toBe('get'); await ph.finish(ph.last, 'aborted');
  });
  it('stays with the page when there is little to fetch, or no room for it twice', async () => {
    for (const o of [{ small: true }, { room: 15e6 }]) { const s = o.small ? await site({ a: 'x', b: 'y' }) : await big(), box = shelves(), ph = phone(s, box), r = await rig(s, 'v1', { box, back: ph.back, room: o.room }), end = r.stock.open(() => dev); await until(() => r.stock.view.value.phase === 'ask'); r.stock.start(); await end; expect(ph.runs.size).toBe(0); expect(r.held()).toEqual(hashes(s)); }
  });
});

describe('the worker', () => {
  const worker = loadWorker;
  it('hands out the saved file under its name, also the list of the map, and asks the network for nothing', async () => {
    const s = await site({ 'world/manifest.json': '{"map_version":"1"}', 'assets/models/a.glb': 'model' }), box = shelves(); for (const f of s.list[0].files) await (await box.api.open(STOCK)).put(`${root}stock/${f[2]}`, new Response(s.data.get(f[0])!.slice())); const w = await worker(s.list, box, () => new Response('net')); expect(await w.get('assets/models/a.glb')).toBe('model'); expect(await w.get('world/manifest.json?v=x')).toBe('{"map_version":"1"}'); expect(w.asked).toEqual([]);
  });
  it('keeps what came over the line when it is the right content, and only then', async () => {
    const s = await site({ 'assets/models/a.glb': 'model', 'assets/models/b.glb': 'other' }), box = shelves(), w = await worker(s.list, box, u => new Response(u.includes('a.glb') ? 'model' : 'wrong')); expect(await w.get('assets/models/a.glb')).toBe('model'); expect(await w.get('assets/models/a.glb')).toBe('model'); expect(w.asked).toHaveLength(1); expect(await w.get('assets/models/b.glb')).toBe('wrong'); expect(await w.get('assets/models/b.glb')).toBe('wrong'); expect(w.asked).toHaveLength(3);
  });
  it('stays out of the download itself', async () => { const s = await site({ a: 'x' }), w = await worker(s.list, shelves(), () => new Response('net')); expect(await w.get('assets/box-1.bin?dl=1')).toBeNull(); });
});
