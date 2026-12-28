import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { Solids, type Solids0 } from '../src/core/solids';
import type { Tile } from '../src/core/types';
import { World } from '../src/core/world';
import { wanted } from '../src/render/tileOrder';
import { ahead, HOUSES, Pieces, ROADS } from '../src/render/tilePieces';
import { Marks, type MarkRow } from '../src/core/marks';
import { loadTile } from './util';

const KEYS = ['0_0', '1_0', '0_1', '-1_0', '0_-1', '1_1'], tiles = Promise.all(KEYS.map(k => loadTile(k)));
const copy = (t: Tile) => structuredClone(t), flat = (s: Solids0) => [s.n, ...s.d];
const places = Array.from({ length: 60 }, (_, i) => [-400 + i * 31, 120 + i % 9 * 97] as const);

test('a tile in steps leaves the same world as a tile in one go', { timeout: 60000 }, async () => {
  const a = new World(), b = new World(); for (const t of await tiles) { a.add(copy(t)); let n = 0; for (const _ of b.adding(copy(t))) n++; expect(n).toBeGreaterThan(10); }
  const state = (w: World) => [...w.tiles.values()].map(t => [t.key, t.lamps, t.palms, t.bus, t.street?.items.off, t.street?.cars.off, t.street?.plots?.fence]); expect(state(b)).toEqual(state(a));
});
const file = (f: string) => { const b = readFileSync(new URL(`../public/world/${f}`, import.meta.url)); return JSON.parse((f.endsWith('gz') ? gunzipSync(b) : b).toString()); }, ROWS: MarkRow[] = file('landmarks.json').landmarks, marks = new Marks(ROWS, file('marks.json.gz'));
/** Loads tiles one after the other and compares what the list of solids kept with a list that is new. */
function kept(T: Tile[], places: (readonly [number, number])[]): number {
  const w = new World(); w.solids.show(marks); let n = 0, last: Solids0[] = [];
  const look = () => { const now = places.map(([x, y]) => w.solids.near(x, y)), fresh = new Solids(w), bad: string[] = []; fresh.show(marks); places.forEach(([x, y], i) => { if (flat(now[i]).join() !== flat(fresh.near(x, y)).join()) bad.push(`${x}, ${y} with ${w.tiles.size} tiles`); }); expect(bad).toEqual([]); now.forEach((c, i) => { if (c.n && c === last[i]) n++; }); last = now; };
  for (const t of T) { w.add(t); look(); } for (const t of [T[T.length - 1], T[0]]) { w.remove(t.key); look(); } return n;
}
test('solids that stay when a tile comes or goes are those of a new list', { timeout: 60000 }, async () => { expect(kept((await tiles).map(copy), places)).toBeGreaterThan(20); });
test('the same round the towers of Downtown, whose ground lies in one tile and whose walls in two', { timeout: 90000 }, async () => {
  const T: Tile[] = []; for (const k of ['-3_-6', '-2_-6', '-3_-5', '-2_-5', '-3_-4', '-1_-5']) T.push(await loadTile(k)); const near = ROWS.filter(q => q.x > -3000 && q.x < -1000 && q.y > -6000 && q.y < -4000).flatMap(q => [-60, -25, 0, 25, 60].flatMap(a => [-60, 0, 60].map(b => [q.x + a, q.y + b] as const))), more = Array.from({ length: 80 }, (_, i) => [-2990 + i * 24, -5990 + i % 11 * 180] as const);
  expect(near.length).toBeGreaterThan(20); expect(kept(T, [...near, ...more])).toBeGreaterThan(20);
});
test('a bin that falls is news beside it, a far tile is none', async () => {
  const [t, , , , , far] = (await tiles).map(copy), w = new World(); w.add(t); const p = w.parked, near = p.watch(), off = p.watch(); near(500, 500, 100); off(100, 100, 50);
  p.knocked(505, 500); expect(near(500, 500, 100)).toBe(true); expect(near(500, 500, 100)).toBe(false); expect(off(100, 100, 50)).toBe(false);
  w.add(far); expect(p.since(p.rev - 1, 1500, 1500, 10)).toBe(true); expect(p.since(p.rev - 1, 300, 300, 10)).toBe(false); expect(p.tiles(p.rev - 2)).toEqual([far]);
  p.keepClear(100, 100, 5); expect(near(500, 500, 100)).toBe(true); expect(p.tiles(p.rev - 1)).toBeNull();
});
test('roads and houses come in pieces and in order', async () => {
  const t = copy((await tiles)[0]), was = copy(t), p = new Pieces(); let n = 0; ahead(7, t, (m, tr) => { n++; expect(tr.length).toBe(1); p.add(structuredClone(m, { transfer: tr as ArrayBuffer[] })); });
  expect(n).toBe(Math.ceil(was.edges.length / ROADS) + Math.ceil(was.buildings.length / HOUSES)); expect(t.edges.length + t.buildings.length).toBe(0); p.into(7, t); expect(t.edges).toEqual(was.edges); expect(t.buildings).toEqual(was.buildings);
});
test('on the move the tile you will reach comes before one as near that you leave, and the same tiles are asked for', () => {
  const have = new Set<string>(); for (let i = -9; i < 10; i++) for (let j = -9; j < 10; j++) have.add(`${i}_${j}`); const still = wanted(have, 500, 500, 0, 0, 1800), east = wanted(have, 500, 500, 200, 0, 1800);
  expect(still[0]).toBe('0_0'); expect(east[0]).toBe('0_0'); expect(east.indexOf('1_0')).toBeLessThan(east.indexOf('-1_0')); for (const k of still) expect(east).toContain(k);
});
