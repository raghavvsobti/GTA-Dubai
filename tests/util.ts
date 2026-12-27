import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { RoadGraph } from '../src/core/graph';
import { openHouses } from '../src/core/passages';
import { besideKeys, clearRoads, decodeTile, gunzip, reaching } from '../src/core/tile';
import { layoutStreet } from '../src/render/streetLayout';
import { taperTile, type Tapers } from '../src/core/tapers';
import type { Edge, Tile } from '../src/core/types';
import { World } from '../src/core/world';

const root = new URL('../public/world/', import.meta.url);
export const bin = async (p: string) => { const b = readFileSync(new URL(p, root)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
export const loadGraph = () => RoadGraph.load(bin);
/** Greenery is guessed from land use here: Node has no picture decoder. Cars and furniture are placed first, so they are the same as in the game. */
export async function loadTile(key: string, joints: Tapers | null = null) { const t = clearRoads(taperTile(decodeTile(JSON.parse(new TextDecoder().decode(await gunzip(await bin(`t/${key}.json.gz`))))), joints)); if (beside?.joints !== joints) beside = new Tiles(joints); beside.trim(24); openHouses(t, [...t.edges, ...beside.reach(t)]); t.street = layoutStreet(t, null); return t; }
export async function loadWorld(keys: string[], joints: Tapers | null = null) { const w = new World(); for (const k of keys) w.add(await loadTile(k, joints)); return w; }
export const square = (x0: number, y0: number, x1: number, y1: number) => { const o: string[] = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) o.push(`${x}_${y}`); return o; };
/** Tiles as the worker of the game prepares them: with the roads of the tiles beside them where they matter. */
export class Tiles {
  readonly have = new Set(readdirSync(new URL('t/', root)).filter(f => f.endsWith('.json.gz')).map(f => f.slice(0, -8))); private raws = new Map<string, Tile>(); private nears = new Map<string, Edge[]>();
  constructor(readonly joints: Tapers | null) {}
  /** Forgets the tiles that were read first. */ trim(n: number) { for (const k of this.raws.keys()) { if (this.raws.size <= n) break; this.raws.delete(k); this.nears.delete(k); } }
  /** Roads of the tiles beside this one that matter here. */
  reach(t: Tile): Edge[] { return besideKeys(t).flatMap(q => this.have.has(q) ? reaching(t, this.raw(q)) : []); }
  private raw(k: string) { let t = this.raws.get(k); if (!t) this.raws.set(k, t = clearRoads(taperTile(decodeTile(JSON.parse(gunzipSync(readFileSync(new URL(`t/${k}.json.gz`, root))).toString())), this.joints))); return t; }
  get(k: string): Tile { const t = this.raw(k); if (!this.nears.has(k)) { const near = this.reach(t); openHouses(t, near.length ? [...t.edges, ...near] : t.edges); this.nears.set(k, near); } return t; }
  near(k: string) { this.get(k); return this.nears.get(k)!; }
  /** A world with these tiles and the ones around them. Tiles further away are given back. */
  world(keys: string[], street = false): World { const l = new Set<string>(), w = new World(); for (const k of keys) for (const q of this.around(k)) l.add(q); const keep = new Set(l); for (const k of l) for (const q of this.around(k)) keep.add(q); for (const k of this.raws.keys()) if (!keep.has(k)) { this.raws.delete(k); this.nears.delete(k); } const own = new Set(keys); for (const k of l) { const t = this.get(k); if (street && own.has(k) && t.edges.length && !t.street) t.street = layoutStreet(t, null); if (t.street) for (const r of [t.street.cars, t.street.bays, t.street.items]) r.off.fill(0); w.add(t); } return w; }
  private around(k: string) { const [x, y] = k.split('_').map(Number), l: string[] = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (this.have.has(`${x + i}_${y + j}`)) l.push(`${x + i}_${y + j}`); return l; }
}
let beside: Tiles | null = null;
