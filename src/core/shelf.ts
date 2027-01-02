/**
 * The whole game is downloaded before the first drive and stays on the device. `vite build` writes the list of all files with a hash of each content (tools/shelf.ts).
 * A file is kept under its hash, so a release fetches only what has changed, and a download that was cut goes on with the files that are missing.
 * Small files travel together in boxes: one request for about 3 MB instead of one for each piece of the map.
 * This file holds what the page, the build and the tests share. The download itself is src/game/stock.ts, the reading is tools/sw.js.
 */
declare const __SHELF__: { list: string; id: string } | undefined;
const BUILT = typeof __SHELF__ === 'undefined' ? null : __SHELF__;
/** Address of the list, from the folder of the game. Empty while developing and in tests. */
export const LIST = BUILT?.list ?? '', LIST_ID = BUILT?.id ?? '';
/** Name of the store of the browser. tools/sw.js reads it under the same name. */
export const STOCK = 'dd-stock';

export type Level = 'low' | 'medium' | 'high' | 'ultra';
const LEVELS: readonly Level[] = ['low', 'medium', 'high', 'ultra'];
/** A device is one bit: its level of graphics, and whether it is a phone, which gets smaller pictures. */
export const bitOf = (level: Level, phone: boolean) => 1 << LEVELS.indexOf(level) + (phone ? 4 : 0);
export const DEVICES = [false, true].flatMap(phone => LEVELS.map(level => ({ level, phone, bit: bitOf(level, phone) })));

export type Item = [path: string, size: number, hash: string];
/** Files that the same devices need. box = the file they travel in together, '' when each comes by itself. lang = a voice, only players of this language need it. */
export interface Shelf { box: string; mask: number; lang: string; files: Item[] }

export const wanted = (list: Shelf[], bit: number, lang: string) => list.filter(s => (s.mask & bit) !== 0 && (!s.lang || s.lang === lang));
export const weigh = (files: Item[]) => files.reduce((a, f) => a + f[1], 0);
export interface Job { /** from the folder of the game */ url: string; box: boolean; files: Item[]; /** what comes over the line */ bytes: number }

/** A box is fetched whole when more than this share of it is missing. Below it, each missing file comes by itself: a release that changes two pieces of the map costs two small files. */
const WHOLE = .35;
/** What has to be fetched, in the order of the list. The same content under two names comes once. */
export function plan(list: Shelf[], have: ReadonlySet<string>): Job[] {
  const jobs: Job[] = [], seen = new Set(have);
  for (const s of list) {
    const miss = s.files.filter(f => !seen.has(f[2]) && seen.add(f[2])); if (!miss.length) continue;
    const all = weigh(s.files); if (s.box && weigh(miss) > all * WHOLE) jobs.push({ url: s.box, box: true, files: miss, bytes: all });
    else for (const f of miss) jobs.push({ url: f[0], box: false, files: [f], bytes: f[1] });
  }
  return jobs;
}

export const HASH = 16;
export async function hashOf(b: ArrayBuffer): Promise<string> { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', b)); let s = ''; for (let i = 0; i < HASH / 2; i++) s += d[i].toString(16).padStart(2, '0'); return s; }
/** Where a content lies in the store. */
export const placeOf = (root: string, hash: string) => `${root}stock/${hash}`;
const TYPES: Record<string, string> = { json: 'application/json', js: 'text/javascript', wasm: 'application/wasm', webp: 'image/webp', avif: 'image/avif', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', mp3: 'audio/mpeg', glb: 'model/gltf-binary' };
export const typeOf = (path: string) => TYPES[path.slice(path.lastIndexOf('.') + 1)] ?? 'application/octet-stream';

/** Minutes until the download ends, as shown: whole minutes, 0 = less than one. null = the speed is not known yet. before = what stood there, so the number does not jump to and fro between two minutes. */
export function minutesLeft(bytes: number, rate: number, before: number | null = null): number | null {
  if (!(rate > 0)) return null; const m = bytes / rate / 60, n = m < 1 ? 0 : Math.ceil(m); return before !== null && n === before + 1 && m - before < .5 ? before : n;
}
