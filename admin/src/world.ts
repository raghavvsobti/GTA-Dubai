import { RoadGraph, type NameRow } from '../../src/core/graph';
import { decodeTile, gunzip } from '../../src/core/tile';
import type { Edge, Tile } from '../../src/core/types';
import { toLonLat } from '../../server/geo';

const ROOT = new URL('../world/', document.baseURI).href;
export interface Coverage { d: string; ar: string; x: number; y: number; status: string; km: number; km_main?: number; km_lanes?: number; km_speed?: number; km_connected?: number }
export interface Manifest { map_version: string; attribution: string; tiles: string[] }

const once = <T>(f: () => Promise<T>) => { let p: Promise<T> | null = null; return () => p ??= f().catch(e => { p = null; throw e; }); };
async function bin(path: string): Promise<ArrayBuffer> { const r = await fetch(ROOT + path); if (!r.ok) throw new Error(`${path} is missing`); return r.arrayBuffer(); }
const json = async (path: string) => JSON.parse(new TextDecoder().decode(await gunzip(await bin(path))));

const head = once(async () => { const r = await fetch(`${ROOT}manifest.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error('manifest.json is missing'); return { m: await r.json() as Manifest, tag: r.headers.get('etag') ?? r.headers.get('last-modified') ?? '' }; });
export const manifest = async () => (await head()).m;
/** The browser may keep a file for good while v stays the same. Two builds on one day share a map version, so the file tag goes in as well. */
const version = async () => { try { const { m, tag } = await head(); return `?v=${encodeURIComponent(`${m.map_version}-${tag.replace(/[^\w]/g, '')}`)}`; } catch { return ''; } };
export const graph = once(async () => { const v = await version(); return RoadGraph.load(p => bin(p + v)); });
export const names = once(async () => json(`names.json.gz${await version()}`) as Promise<NameRow[]>);
export const coverage = once(async () => json(`coverage.json.gz${await version()}`) as Promise<Coverage[]>);
export async function tile(key: string): Promise<Tile | null> {
  const m = await manifest().catch(() => null); if (m && !m.tiles.includes(key)) return null;
  try { return decodeTile(await json(`t/${key}.json.gz${await version()}`)); } catch { return null; }
}

export const wayOf = (src: string) => /^w(\d+)(?:@(\d+))?$/.exec(src);
export const sameWay = (a: string, b: string) => a.split('@')[0] === b.split('@')[0];
export function pointAt(e: Edge, s: number): [number, number] {
  let i = 1; while (i < e.s.length - 1 && e.s[i] < s) i++;
  const t = (s - e.s[i - 1]) / (e.s[i] - e.s[i - 1] || 1); return [e.x[i - 1] + (e.x[i] - e.x[i - 1]) * t, e.y[i - 1] + (e.y[i] - e.y[i - 1]) * t];
}
export const lonLat = (x: number, y: number): [number, number] => toLonLat(x, y).map(v => Math.round(v * 1e6) / 1e6) as [number, number];
/** The build applies a correction to the piece of the way nearest to this point. The middle of the piece is never ambiguous. */
export const nearOf = (e: Edge) => lonLat(...pointAt(e, e.len / 2));
const POINTS = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
export const heads = (e: Edge, back = false) => { const n = e.x.length - 1, a = Math.atan2(e.y[n] - e.y[0], e.x[n] - e.x[0]) + (back ? Math.PI : 0); return POINTS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]; };
export const CLASSES = ['Motorway', 'Trunk', 'Primary', 'Secondary', 'Tertiary', 'Residential', 'Living street', 'Unclassified', 'Service', 'Track'];
