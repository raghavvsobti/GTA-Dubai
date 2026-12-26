import { readFileSync } from 'node:fs';
import { RoadGraph } from '../src/core/graph';
import { clearRoads, decodeTile, gunzip } from '../src/core/tile';
import { layoutStreet } from '../src/render/streetLayout';
import { taperTile, type Tapers } from '../src/core/tapers';
import { World } from '../src/core/world';

const root = new URL('../public/world/', import.meta.url);
export const bin = async (p: string) => { const b = readFileSync(new URL(p, root)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
export const loadGraph = () => RoadGraph.load(bin);
/** Greenery is guessed from land use here: Node has no picture decoder. Cars and furniture are placed first, so they are the same as in the game. */
export async function loadTile(key: string, joints: Tapers | null = null) { const t = clearRoads(taperTile(decodeTile(JSON.parse(new TextDecoder().decode(await gunzip(await bin(`t/${key}.json.gz`))))), joints)); t.street = layoutStreet(t, null); return t; }
export async function loadWorld(keys: string[], joints: Tapers | null = null) { const w = new World(); for (const k of keys) w.add(await loadTile(k, joints)); return w; }
export const square = (x0: number, y0: number, x1: number, y1: number) => { const o: string[] = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) o.push(`${x}_${y}`); return o; };
