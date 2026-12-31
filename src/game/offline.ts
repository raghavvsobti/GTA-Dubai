import { lookFile, lookPack, PACKS } from '../core/packs';
import { packed } from '../core/paths';
import { Store } from '../core/store';
import type { CoverageRow, GameApi } from './api';

let CACHE = 'dd-world';
type Region = { id: string; name: string; tiles: number; mb: number; have: number };
/** Named areas, each a set of 1 km tiles around a centre. Sizes come from the real tile list. */
const AREAS: [id: string, name: string, x: number, y: number, r: number][] = [['old', 'Al Karama, Bur Dubai and Deira', 1000, 1000, 4500], ['downtown', 'Downtown, DIFC and Business Bay', -2600, -5000, 3500], ['jumeirah', 'Jumeirah and Al Quoz', -7500, -8500, 5000], ['marina', 'Marina, JBR, Palm and Internet City', -15500, -16500, 5500], ['airport', 'Airport, Garhoud and Mirdif', 8000, -1500, 5000], ['south', 'JVC, Sports City and Arabian Ranches', -8000, -21000, 5500], ['silicon', 'Silicon Oasis, International City and Global Village', 7500, -13500, 7000], ['expo', 'Expo City and Dubai South', -15000, -34000, 7000], ['jebel', 'Jebel Ali', -23000, -28000, 8000], ['hatta', 'Hatta', 82000, -49000, 6000]];
export const available = () => typeof caches !== 'undefined';

/** Downloads tiles to the browser cache. The service worker serves them when there is no connection. */
export function makeOffline(tiles: string[], bytes: number, base: string, version: string, extra: () => string[] = () => [], /** tiles with real shop names */ shops: () => ReadonlySet<string> = () => new Set()): GameApi['offline'] {
  CACHE = 'dd-world-' + version; // one cache per map version, so roads and tiles always match
  const avg = bytes / Math.max(tiles.length, 1) / 1e6, sets = new Map<string, string[]>(); for (const [id, , x, y, r] of AREAS) sets.set(id, tiles.filter(k => { const [i, j] = k.split('_').map(Number); return Math.hypot(i * 1000 + 500 - x, j * 1000 + 500 - y) < r; })); sets.set('all', tiles);
  const single = (k: string) => [...(['sat', 'city'] as const), ...(shops().has(k) ? ['shops' as const] : [])].map(d => new URL(packed(base + lookFile(d, k)), location.href).href);
  /** The looks of a tile come in the pack of its neighbourhood, or as single files when this build has no packs. */ const looks = (k: string) => PACKS ? [lookPack(new URL(base, location.href).href, k)] : single(k);
  const url = (k: string) => new URL(packed(`${base}t/${k}.json.gz`), location.href).href, regions = new Store<Region[]>([...AREAS.map(a => [a[0], a[1]]), ['all', 'All of Dubai']].map(([id, name]) => ({ id, name, tiles: sets.get(id)!.length, mb: Math.round(sets.get(id)!.length * avg * (id === 'all' ? 1 : 2.4) * 10) / 10, have: 0 })));
  const refresh = async () => { if (!available()) return; const c = await caches.open(CACHE), have = new Set((await c.keys()).map(r => r.url)); regions.set(regions.value.map(r => ({ ...r, have: sets.get(r.id)!.filter(k => have.has(url(k))).length }))); }; void refresh().catch(() => {}); void version;
  return {
    regions,
    async download(id) {
      if (!available()) throw new Error('This browser cannot store maps.'); const c = await caches.open(CACHE), list = sets.get(id) ?? []; let i = 0, n = 0, bad = 0; await navigator.storage?.persist?.().catch(() => false);
      const core = ['manifest.json', 'graph.bin.gz', 'names.json.gz', 'places.json.gz', 'coverage.json.gz', 'far.webp', 'far.json.gz', 'skyline.json.gz', 'sights.json', 'shops.json.gz', 'shops/tiles.json', 'race.json.gz'].map(f => new URL(packed(base + f), location.href).href); const land = ['colour.webp', 'shape.bin.gz', 'water.webp', 'clouds.webp'].map(f => new URL(`${import.meta.env.BASE_URL}assets/far/${f}`, document.baseURI).href); const skies = ['clear', 'late', 'clouds', 'sunset', 'dusk', 'overcast'].flatMap(n => [`${n}.bin`, `${n}.webp`, `${n}_m.webp`]).map(f => new URL(`${import.meta.env.BASE_URL}assets/sky/${f}`, document.baseURI).href); await Promise.all([...core, ...land, ...skies, ...extra()].map(async u => { if (!await c.match(u)) await c.add(u).catch(() => {}); }));
      const asked = new Set<string>(), work = async () => { while (i < list.length) { const k = list[i++], u = url(k); for (const s of looks(k)) if (!asked.has(s)) { asked.add(s); if (!await c.match(s)) await c.add(s).catch(() => {}); } if (!await c.match(u)) try { await c.add(u); } catch (e) { bad++; if ((e as Error).name === 'QuotaExceededError') throw e; } if (++n % 12 === 0) regions.set(regions.value.map(r => r.id === id ? { ...r, have: n - bad } : r)); } }; await Promise.all([0, 1, 2, 3, 4, 5].map(work)); await refresh();
    },
    async remove(id) { if (!available()) return; const c = await caches.open(CACHE), keep = new Set<string>(); for (const r of regions.value) if (r.id !== id && r.have === r.tiles && r.id !== 'all') for (const k of sets.get(r.id)!) keep.add(k); const held = new Set([...keep].flatMap(looks)); await Promise.all((sets.get(id) ?? []).filter(k => !keep.has(k)).flatMap(k => [c.delete(url(k)), ...[...looks(k), ...single(k)].filter(s => !held.has(s)).map(s => c.delete(s))])); await refresh(); },
  };
}
