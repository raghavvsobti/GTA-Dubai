import { readFileSync } from 'node:fs';
import { RoadGraph } from '../src/core/graph';
import { clearRoads, decodeTile, gunzip } from '../src/core/tile';
import { World } from '../src/core/world';

const root = new URL('../public/world/', import.meta.url);
export const bin = async (p: string) => { const b = readFileSync(new URL(p, root)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
export const loadGraph = () => RoadGraph.load(bin);
export async function loadTile(key: string) { return clearRoads(decodeTile(JSON.parse(new TextDecoder().decode(await gunzip(await bin(`t/${key}.json.gz`)))))); }
export async function loadWorld(keys: string[]) { const w = new World(); for (const k of keys) w.add(await loadTile(k)); return w; }
export const square = (x0: number, y0: number, x1: number, y1: number) => { const o: string[] = []; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) o.push(`${x}_${y}`); return o; };
