import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Marks } from '../src/core/marks';
import { plainTile, replacingPlain } from '../src/core/plain';
import { between, parse, some, whole } from '../src/core/slices';
import type { Tile } from '../src/core/types';
import { World } from '../src/core/world';
import { loadGraph, loadTile } from './util';

const text = (f: string) => { const b = readFileSync(`public/world/${f}`); return f.endsWith('.gz') ? gunzipSync(b).toString() : b.toString(); };
const read = (s: string, part?: number) => whole(parse<unknown>(s, part));

describe('JSON in small steps', () => {
  it('gives the same as JSON.parse for the files of the game', () => { for (const f of ['landmarks.json', 'sights.json', 'marks.json.gz', 'far.json.gz', 'cuts.json.gz', 'places.json.gz', 'skyline.json.gz']) { if (!existsSync(`public/world/${f}`)) continue; const t = text(f), a = read(t); expect(JSON.stringify(a) === JSON.stringify(JSON.parse(t)), f).toBe(true); } }, 60000);
  it('splits a list or an object at any place without a change', () => { const o = { a: [1, [2, { b: ',]}"' }], 'x\\', 'y"\\"', null, true, -1.5e3], 'k"ey': { p: { q: [] }, '__proto__x': 1, r: 'ü,,', s: {} }, n: 3, e: [], f: {}, t: 'a,b', z: null }; for (const s of [JSON.stringify(o), JSON.stringify(o, null, 2), '{}', ' { } ', '[1,2]', '3', '"a"']) for (const part of [0, 1, 5, 20, 1e9]) expect(read(s, part), `${part} ${s}`).toEqual(JSON.parse(s)); });
  it('refuses broken text as JSON.parse does', () => { for (const s of ['{"a":[1,2}', '{"a":[1,,2]}', '{"a":[1,2,]}', '{"a":1,}', '{"a" 1}', '{"a":[1', '{"a":"b', '{"a":1}x', '{a:1}', '', '{"a":[1] "b":2}']) for (const part of [0, 1e9]) expect(() => read(s, part), s).toThrow(); });
  it('takes many steps for a big file, none of them a big one', () => { const t = text('marks.json.gz'); let n = 0; const s = parse(t); while (!s.next().done) n++; expect(n).toBeGreaterThan(15); });
  it('works between the pictures and ends within its time', async () => { const t = text('sights.json'); expect(await between(parse(t))).toEqual(JSON.parse(t)); let now = 0, n = 0; const s = (function* () { for (;;) { n++; now += 2; yield; } })(); expect(some(s, 5, () => now)).toBe(false); expect(n).toBe(3); });
});
it('landmarks are the same in steps', () => { const rows = JSON.parse(text('landmarks.json')).landmarks, f = JSON.parse(text('marks.json.gz')); expect(whole(Marks.build(rows, f))).toEqual(new Marks(rows, f)); }, 60000);

describe('a tile that comes in steps', () => {
  const keys = ['-1_0', '0_-1', '1_0', '-1_-1', '0_1'], state = (w: World) => [...w.tiles.values()].map(t => [t.key, t.lamps, t.palms, t.bus, t.street && [t.street.cars.off, t.street.bays.off, t.street.items.off, t.street.plots?.fence]]), fresh = async (k: string) => structuredClone(await loadTile(k)) as Tile;
  it('leaves the same world as one that is added at once', async () => {
    const a = new World(), b = new World(); let steps = 0; for (const k of [...keys, '0_0']) { a.add(await fresh(k)); const s = b.adding(await fresh(k)); while (!s.next().done) steps++; }
    expect(state(b)).toEqual(state(a)); expect([...b.nodes.keys()]).toEqual([...a.nodes.keys()]); expect(steps).toBeGreaterThan(100);
  }, 120000);
  it('stops when the tile is taken away meanwhile', async () => { const w = new World(); for (const k of keys) w.add(await fresh(k)); const s = w.adding(await fresh('0_0')); s.next(); s.next(); w.remove('0_0'); let n = 0; while (!s.next().done) n++; expect(n).toBeLessThan(2); expect(w.tiles.has('0_0')).toBe(false); expect([...w.edges.values()].some(e => e.tile === '0_0')).toBe(false); }, 120000);
  it('takes the place of a plain one at the first step', async () => { const g = await loadGraph(), w = new World(), t = await fresh('0_0'), p = plainTile(g, w, '0_0'); w.add(p); const s = replacingPlain(w, p, t); s.next(); expect(w.tiles.get('0_0')).toBe(t); expect(w.edges.size).toBe(t.edges.length); expect(p.edges.every(e => w.edges.get(e.id) === e)).toBe(true); while (!s.next().done); }, 120000);
});
