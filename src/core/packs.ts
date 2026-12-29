import { packed } from './paths.ts';

/**
 * Small files travel together. `vite build` puts them into packs (tools/packs.ts), this file reads them.
 * A pack: four bytes with the length of the list, the list as JSON, [name, size] for each file, then the files one after another.
 * The single files stay on the server. When a pack does not come, and while developing, each file is loaded by itself.
 */
declare const __PACKS__: { id: string; towers: string[] } | undefined;
const BUILT = typeof __PACKS__ === 'undefined' ? null : __PACKS__;
/** Name of this state of the packed files and of the map. Empty while developing and in tests. */
export const PACKS = BUILT?.id ?? '';

const T = 'assets/textures/', pair = (l: string[]) => l.flatMap(s => [`${T}512/${s}_albedo.ktx2`, `${T}512/${s}_nra.ktx2`]);
/** What every start needs on every device, in the order it is needed. Paths from the folder of the game.
 *  near: ranks 0 to 2 of texturePlan(). rest: rank 3. street: plants, furniture, rails and trains. A fourth pack, towers, holds the landmarks one sees from the menu. The build finds them, see tools/packs.ts. */
export const FILE_PACKS: Record<string, string[]> = {
  near: [...pair(['asphalt', 'pavers']), T + 'shopsigns_2048.webp', T + '1024/facade_rooms.ktx2', ...pair(['asphalt_new', 'sand', 'plaster', 'concrete', 'kerb'])],
  rest: [`${T}512/sea_nra.ktx2`, `${T}512/water_nra.ktx2`, `${T}512/glass_nra.ktx2`, ...pair(['grass', 'metal'])],
  street: ['assets/models/props.glb', 'assets/roadside/roadside.glb', ...['plants.glb', 'street.glb', 'roofs.glb', 'leaf_color.ktx2', 'leaf_data.ktx2', 'tree_color.ktx2', 'tree_data.ktx2'].map(f => 'assets/plants/' + f), 'assets/models/trains.glb'],
  ...(BUILT ? { towers: BUILT.towers } : {}),
};
export const packFile = (id: string) => `assets/packs/${id}.bin`;
/** The place of the menu picture, east and north in metres. Every start begins with the streets around it. */
export const STAGE_AT = { x: -4876, y: -4177 };
/** From how far a landmark is shown, in metres: src/render/sights.ts. */
export const reachOf = (r: { height?: number; size?: number[] }) => { const h = r.height ?? 10, w = Math.max(...(r.size ?? [20])); return h >= 100 ? 1e9 : Math.max(1200, Math.min(6000, Math.max(h * 40, w * 6))); };

/** Tiles in one pack of looks, in each direction. */
const SIDE = 3, KINDS = ['shops', 'city', 'sat'] as const;
/** What a tile has beside its map: names of the shops, colour of the roofs with the greenery, colour of the ground. About 4 KB each. */
export type Look = (typeof KINDS)[number];
export const lookFile = (d: Look, key: string) => `${d}/${key}.${d === 'shops' ? 'json.gz' : 'webp'}`;
export const blockOf = (key: string) => key.split('_').map(n => Math.floor(+n / SIDE)).join('_');
export const lookFiles = (keys: string[]) => keys.flatMap(k => KINDS.map(d => lookFile(d, k)));

export function pack(files: [name: string, data: Uint8Array][]): Uint8Array {
  const list = new TextEncoder().encode(JSON.stringify(files.map(([n, d]) => [n, d.length]))), out = new Uint8Array(4 + list.length + files.reduce((a, f) => a + f[1].length, 0)); new DataView(out.buffer).setUint32(0, list.length, true); out.set(list, 4);
  let at = 4 + list.length; for (const [, d] of files) { out.set(d, at); at += d.length; } return out;
}

/** Cuts a pack into its files while it arrives: `done` gets each file the moment its last byte is here, `part` hears of the bytes before. */
export function cutter(done: (name: string, data: ArrayBuffer) => void, part: (name: string, bytes: number) => void = () => {}) {
  let head: Uint8Array | null = new Uint8Array(4), have = 0, sized = false, list: [string, number][] = [], i = 0, cur: Uint8Array | null = null, n = 0;
  const next = () => { for (; i < list.length && !cur; ) { cur = new Uint8Array(list[i][1]); n = 0; if (!cur.length) { done(list[i++][0], cur.buffer as ArrayBuffer); cur = null; } } };
  return {
    add(b: Uint8Array) {
      for (let at = 0; at < b.length;) {
        if (head) {
          const k = Math.min(head.length - have, b.length - at); head.set(b.subarray(at, at + k), have); have += k; at += k; if (have < head.length) return;
          if (!sized) { const size = new DataView(head.buffer).getUint32(0, true); if (!size || size > 1 << 20) throw new Error('not a pack'); head = new Uint8Array(size); have = 0; sized = true; } else { list = JSON.parse(new TextDecoder().decode(head)) as [string, number][]; head = null; next(); } continue;
        }
        if (!cur) return; const k = Math.min(cur.length - n, b.length - at); cur.set(b.subarray(at, at + k), n); n += k; at += k; if (n < cur.length) part(list[i][0], n); else { const c = cur; cur = null; done(list[i++][0], c.buffer as ArrayBuffer); next(); }
      }
    },
    /** True when every file is out. */ get full() { return !head && i >= list.length; },
  };
}

/** One pack on its way. `file` gives a file as soon as it is here, or null when the pack does not hold it, was cut off, or gave it away before. */
export class Arriving {
  private files = new Map<string, ArrayBuffer>(); private ears = new Map<string, { ok: (b: ArrayBuffer | null) => void; got?: (n: number) => void }>(); private over = false;
  constructor(url: string, private names: ReadonlySet<string>, get: (u: string, chunk: (b: Uint8Array) => void) => Promise<void>) {
    const c = cutter((n, d) => { const e = this.ears.get(n); if (e) { this.ears.delete(n); e.got?.(d.byteLength); e.ok(d); } else this.files.set(n, d); }, (n, b) => this.ears.get(n)?.got?.(b));
    void get(url, b => c.add(b)).catch(e => console.debug('pack', url, e)).then(() => { this.over = true; for (const e of this.ears.values()) e.ok(null); this.ears.clear(); });
  }
  file(name: string, got?: (n: number) => void): Promise<ArrayBuffer | null> {
    if (!this.names.has(name)) return Promise.resolve(null); const f = this.files.get(name); if (f) { this.files.delete(name); got?.(f.byteLength); return Promise.resolve(f); }
    return this.over || this.ears.has(name) ? Promise.resolve(null) : new Promise(ok => this.ears.set(name, { ok, got }));
  }
}

/** Hands over a file piece by piece. A line that is silent for 25 seconds counts as cut. */
async function read(u: string, chunk: (b: Uint8Array) => void): Promise<void> {
  const stop = new AbortController(); let timer = setTimeout(() => stop.abort(), 25000); const alive = () => { clearTimeout(timer); timer = setTimeout(() => stop.abort(), 25000); };
  try {
    const res = await fetch(u, { signal: stop.signal }); if (!res.ok || res.headers.get('content-type')?.includes('html')) throw new Error(`${res.status} ${u}`); if (!res.body) return chunk(new Uint8Array(await res.arrayBuffer()));
    const rd = res.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; chunk(value); alive(); }
  } finally { clearTimeout(timer); }
}
/** Packs that this page has asked for. Each comes once: after a lost context, or when a pack was cut off, the files come by themselves. */
const packs = new Map<string, Arriving>(), root = () => new URL('./', document.baseURI).href;
const arriving = (id: string) => { let p = packs.get(id); if (!p) packs.set(id, p = new Arriving(root() + packFile(id), new Set(FILE_PACKS[id]), read)); return p; };
/** Packs start before the parts that use them. */
export function startPacks(...ids: string[]) { if (PACKS) for (const id of ids) arriving(id); }
/** A file of the game with its full address, out of its pack when it has one. got hears of the bytes on the way. */
export async function bytes(u: string, got: (n: number) => void = () => {}): Promise<ArrayBuffer> {
  if (PACKS) { const r = root(), name = u.startsWith(r) ? u.slice(r.length) : '', id = name && Object.keys(FILE_PACKS).find(k => FILE_PACKS[k].includes(name)), f = id ? await arriving(id).file(name, got) : null; if (f) return f; }
  const part: Uint8Array[] = []; let n = 0; await read(u, b => { part.push(b); got(n += b.length); }); const all = new Uint8Array(n); n = 0; for (const p of part) { all.set(p, n); n += p.length; } return all.buffer;
}
const held = new Map<string, Promise<ArrayBuffer>>();
/** For a file that two parts of the game read about the same time: it travels once. The bytes are let go a minute after they came unless they are kept, who asks later loads the file again. Nobody may write into them. */
export function once(u: string, keep = false): Promise<ArrayBuffer> { let h = held.get(u); if (!h) { held.set(u, h = bytes(u)); const go = () => held.delete(u); h.then(() => { if (!keep) setTimeout(go, 60000); }, go); } return h; }

/**
 * A file that the page and several workers read, or that comes again soon: it travels once. The name of the build in the address says which state of the map is meant, so the copy of the browser is never an old one.
 * The service worker keeps files without that name, see tools/sw.js.
 */
export async function shared(url: string, init: RequestInit = {}): Promise<Response> {
  if (!PACKS) return fetch(url, init); const u = `${url}?v=${PACKS}`, r = await fetch(u, { ...init, cache: 'force-cache' }).catch(e => { if (init.signal?.aborted) throw e; return null; }); return r?.ok ? r : fetch(u, { ...init, cache: 'reload' });
}

const blocks = new Map<string, Promise<Map<string, ArrayBuffer> | null>>();
function block(url: string) {
  let b = blocks.get(url); if (b) { blocks.delete(url); blocks.set(url, b); return b; }
  b = shared(url, { signal: AbortSignal.timeout?.(30000) }).then(async r => { if (!r.ok || r.headers.get('content-type')?.includes('html')) return null; const files = new Map<string, ArrayBuffer>(), c = cutter((n, d) => { files.set(n, d); }); c.add(new Uint8Array(await r.arrayBuffer())); return c.full ? files : null; }).catch(() => null).then(f => { if (!f) blocks.delete(url); return f; });
  blocks.set(url, b); if (blocks.size > 6) blocks.delete(blocks.keys().next().value!); return b;
}
/** One of the looks of a tile, from the pack of its neighbourhood or by itself. base = the folder of the map with its full address. Null when there is none. */
export async function look(base: string, d: Look, key: string, signal?: AbortSignal): Promise<ArrayBuffer | null> {
  const name = lookFile(d, key); if (PACKS) { const f = await block(lookPack(base, key)); if (f) return f.get(name)?.slice(0) ?? null; }
  const r = await fetch(base + packed(name), { signal }); return r.ok && !r.headers.get('content-type')?.includes('html') ? r.arrayBuffer() : null;
}
export const lookPack = (base: string, key: string) => `${base}looks/${blockOf(key)}.bin`;
