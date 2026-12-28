import { readdirSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import { gunzip } from '../src/core/tile';
import { Store } from '../src/core/store';
import type { World } from '../src/core/world';
import { EF } from '../src/core/types';
import { P } from '../src/game/content';
import { Places } from '../src/game/places';
import { ArcCamera, Blocks, clearView, endPoint, findSights, RULE, seenIn, seenKey, sightRange, SightBook, SightRule, type Passer, type Sight, type SightsFile } from '../src/game/sights';
import { AWARDS, contentLines, SAY, TOURS, tourMissions, UI } from '../src/game/sightsText';
import { bin, loadGraph } from './util';

const read = (f: string) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')), DIR = new URL('../data/sights/', import.meta.url);
const list: { n: number; name: string; tags: string[] }[] = read('data/sights/list.json').places;
interface Row { n: number; id: string; name: string; ar: string; hi: string; x: number; y: number; status: string; status_src: string; src: string; look: string; group: string }
const rows: Row[] = readdirSync(DIR).filter(f => f.endsWith('.json') && f !== 'list.json').flatMap(f => (read(`data/sights/${f}`).sights ?? []).map((r: Row) => ({ ...r, group: f.slice(0, -5) })));
const world = (() => { try { return read('public/world/sights.json') as SightsFile; } catch { return { total: 99, missing: [], places: [] } as SightsFile; } })(), tiles = new Set<string>(read('public/world/manifest.json').tiles);
const tag = (n: number) => `${n} ${list[n - 1]?.name}`, bare = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Names of the rows that fail, so a red test reads as a list of work. */
const fails = <R extends { n: number }>(l: R[], ok: (r: R) => unknown, say: (r: R) => string = () => '') => l.filter(r => !ok(r)).map(r => `${tag(r.n)} ${say(r)}`.trim());

describe('the 99 places', () => {
  test('the list holds the numbers 1 to 99 once, each with a filter', () => { expect(list.map(p => p.n)).toEqual(Array.from({ length: 99 }, (_, i) => i + 1)); expect(new Set(list.map(p => p.name)).size).toBe(99); expect(fails(list, p => p.tags.length)).toEqual([]); });
  test('every place has a row in a group file. This list is the work that is left', () => { const have = new Set(rows.map(r => r.n)); expect(list.filter(p => !have.has(p.n)).map(p => tag(p.n))).toEqual([]); });
  test('no number, no id twice, and no unknown number', () => { const n = new Map<number, string[]>(), id = new Map<string, number[]>(); for (const r of rows) { n.set(r.n, [...n.get(r.n) ?? [], r.group]); id.set(r.id, [...id.get(r.id) ?? [], r.n]); } expect([...n].filter(([, g]) => g.length > 1).map(([k, g]) => `${tag(k)}: ${g.join(', ')}`)).toEqual([]); expect([...id].filter(([, k]) => k.length > 1)).toEqual([]); expect(rows.filter(r => !(r.n >= 1 && r.n <= 99)).map(r => r.id)).toEqual([]); });
  test('the name the player gave, an Arabic and a Hindi one', () => { expect(fails(rows, r => bare(r.name) === bare(list[r.n - 1]?.name ?? ''), r => r.name)).toEqual([]); expect(fails(rows, r => /[\u0600-\u06ff]/.test(r.ar ?? ''))).toEqual([]); expect(fails(rows, r => /[\u0900-\u097f]/.test(r.hi ?? ''))).toEqual([]); });
  test('a position on the map of the emirate', () => expect(fails(rows, r => tiles.has(`${Math.floor(r.x / 1000)}_${Math.floor(r.y / 1000)}`), r => `${r.x}, ${r.y}`)).toEqual([]));
  test('a source for the position and one for the state', () => { expect(fails(rows, r => r.src?.trim())).toEqual([]); expect(fails(rows, r => ['open', 'closed', 'moved', 'unverified'].includes(r.status) && r.status_src?.trim(), r => r.status)).toEqual([]); });
  test('the map file is up to date with the group files (pipeline/12_sights.py)', () => { expect(world.places.map(s => s.n).sort((a, b) => a - b)).toEqual(rows.map(r => r.n).sort((a, b) => a - b)); const at = new Map(world.places.map(s => [s.n, s])); expect(fails(rows, r => { const s = at.get(r.n); return s && s.id === r.id && s.status === r.status && s.ar === r.ar && s.hi === r.hi && s.look[0] === (r.look ?? ''); })).toEqual([]); });
  test('a date of a check or of the source is a real day up to now', () => { const now = new Date(Date.now() + 864e5).toISOString().slice(0, 10); expect(fails(world.places, s => (!s.checked || /^20\d\d-\d\d-\d\d$/.test(s.checked)) && (!s.dated || /^20\d\d(-\d\d){0,2}$/.test(s.dated)) && s.checked <= now && s.dated <= now, s => `${s.checked} ${s.dated}`)).toEqual([]); });
  test('a place inside a building names it in three languages', () => expect(fails(world.places, s => !s.inside || s.inside.length === 3 && s.inside.every(Boolean), s => s.inside?.[0] ?? '')).toEqual([]));
  test('what you see, in three languages', () => expect(fails(world.places, s => s.look.length === 3 && s.look.every(Boolean))).toEqual([]));
});

describe('roads and search', () => {
  let g: RoadGraph, places: Places; beforeAll(async () => { g = await loadGraph(); const i = JSON.parse(new TextDecoder().decode(await gunzip(await bin('places.json.gz')))); places = new Places(i.places, i.districts, g); });
  test('a district stands once in the search, however its name is written', () => { for (const q of ['Al Karama', 'karama', 'Al Barsha', 'Dubai Marina']) { const l = places.search(q, 10).filter(p => p.kind !== 'road'), x = l[0]; expect(x.name.toLowerCase(), q).toContain(q.toLowerCase()); expect(l.filter(p => p.name.toLowerCase() === x.name.toLowerCase() && Math.hypot(p.x - x.x, p.y - x.y) < 900).length, `${q}: ${x.name}`).toBe(1); for (const d of l.filter(p => p.kind === 'district')) expect(l.filter(p => p !== d && p.name.toLowerCase() === d.name.toLowerCase() && Math.hypot(p.x - d.x, p.y - d.y) < 2500).length, `${q}: ${d.name}`).toBe(0); } });
  test('every drive ends on a public street that the router reaches', () => {
    // What Al Karama reaches also reaches what comes after it, so each route starts at the nearest place already reached. That keeps 99 routes short.
    const done = [{ x: P.karama.x, y: P.karama.y, q: g.snap(P.karama.x, P.karama.y)! }], bad: string[] = [], left = world.places.map(s => ({ s, x: s.ax, y: s.ay, q: g.snap(s.ax, s.ay)! })).filter(({ s, q }) => { if (!q || q.d > 6) { bad.push(`${tag(s.n)}: no public road at the end point`); return false; } if (g.cls[q.edge] < 2 && !(g.flags[q.edge] & EF.LINK)) bad.push(`${tag(s.n)}: the drive ends on a highway`); return true; });
    while (left.length) { let b = 1e12, L = 0, D = 0; left.forEach((l, i) => done.forEach((d, k) => { const w = Math.hypot(l.x - d.x, l.y - d.y); if (w < b) { b = w; L = i; D = k; } })); const [l] = left.splice(L, 1); if (g.route(done[D].q, l.q)) done.push(l); else bad.push(`${tag(l.s.n)}: no route`); } expect(bad).toEqual([]);
  });
  // 90, the desert camp: the last 2.5 km are a sand track (class 9), and no drive ends on one.
  test('the end of the drive is near the place', () => expect(fails(world.places, s => s.walk <= (s.n === 90 ? 2600 : 1500), s => `${s.walk} m`)).toEqual([]));
  test('the search of the map finds each place by its three names', () => { const bad: string[] = []; for (const s of world.places) for (const q of [s.name, s.ar, s.hi]) { const h = places.search(q, 5); if (!h.some(p => Math.abs(p.x - s.ax) < 1 && Math.abs(p.y - s.ay) < 1)) bad.push(`${tag(s.n)}: ${q}`); } expect(bad).toEqual([]); });
  test('tours: all stops exist and one route joins them', () => { const t = tourMissions(n => { const s = world.places.find(q => q.n === n); return s ? endPoint(s) : null; }); expect(t.map(m => m.id)).toEqual(TOURS.map(q => q.id)); for (const m of t) { const r = g.routeVia([m.from, ...m.via!, m.to].map(p => g.snap(p.x, p.y)!)); expect(r, m.id).toBeTruthy(); expect(r!.length / 1000, m.id).toBeGreaterThan(4); expect(r!.length / 1000, m.id).toBeLessThan(75); } });
});

type Ground = Pick<World, 'terrain' | 'buildingsNear'>;
const sight = (o: Partial<Sight> = {}): Sight => ({ n: 1, id: 'a', group: 'g', name: 'Burj Khalifa', ar: 'برج خليفة', hi: 'बुर्ज ख़लीफ़ा', kind: 'landmark', tags: ['towers'], district: 'Downtown Dubai', x: 300, y: 60, h: 100, r: 20, ax: 300, ay: 6, walk: 54, model: null, status: 'open', checked: '', dated: '', status_src: '', src: '', look: [], ...o });
const flat: Ground = { terrain: () => 0, buildingsNear: () => [] }, wall: Ground = { terrain: () => 0, buildingsNear: () => [{ t: { ox: 0, oy: 0 } as never, b: { h: 200, minx: 150, maxx: 170, miny: -400, maxy: 400, rings: [new Float32Array([150, -400, 170, -400, 170, 400, 150, 400])] } as never }] };
/** Drives east along y = 0 and returns what counted. */
function trip(s: Sight, o: { kmh?: number; limit?: number; cls?: number; from?: number; to?: number; stop?: number; lane?: number; world?: Ground }) {
  const rule = new SightRule([s]), v = (o.kmh ?? 50) / 3.6, seen = new Set<number>(), out: number[] = [], dt = 1 / 30, c: Passer = { x: o.from ?? -400, y: 0, z: 0, heading: 0, v, limit: o.limit ?? 60, road: { cls: o.cls ?? 4, lane: o.lane ?? 0 } };
  const go = () => { for (const q of rule.step(dt, c, seen, o.world ?? flat)) { seen.add(q.n); out.push(Math.round(c.x)); } }; while (c.x < (o.to ?? 700)) { c.x += v * dt; go(); } if (o.stop) { c.v = 0; for (let t = 0; t < o.stop; t += dt) go(); } return out;
}
describe('when a place counts', () => {
  test('passing it at a normal speed counts once, ahead of the car', () => { const x = trip(sight(), {}); expect(x.length).toBe(1); expect(x[0]).toBeGreaterThan(300 - sightRange(sight()) - 20); expect(x[0]).toBeLessThan(300); });
  test('speeding past does not count', () => { expect(trip(sight(), { kmh: 90, limit: 60 })).toEqual([]); expect(trip(sight(), { kmh: 62, limit: 60 }).length).toBe(1); });
  test('a building in the way hides it, and it counts after the building', () => { expect(clearView(wall, 0, 0, 1.4, sight())).toBe(false); expect(trip(sight(), { world: wall })[0]).toBeGreaterThan(165); });
  test('a landmark model hides what is behind it, and never itself', () => { const s = sight({ model: 'me' }), tower = { id: 'tower', x: 160, y: 30, rot: 30, size: [60, 60], height: 300 }, me = { id: 'me', x: 300, y: 60, rot: 0, size: [40, 40], height: 100 }; const g = new Blocks([tower, me]).ground(flat, s, 900); expect(clearView(g, 0, 0, 1.4, s)).toBe(false); expect(clearView(new Blocks([me]).ground(flat, s, 900), 0, 0, 1.4, s)).toBe(true); expect(clearView(g, 300, -300, 1.4, s)).toBe(true); });
  test('a quarter hidden by its own houses counts when you pass right beside it', () => { const s = sight({ x: 300, y: 90, r: 20, ax: 300, ay: 10, h: 8 }), row = { terrain: () => 0, buildingsNear: () => [{ t: { ox: 0, oy: 0 } as never, b: { h: 60, minx: -900, maxx: 900, miny: 20, maxy: 60, rings: [new Float32Array([-900, 20, 900, 20, 900, 60, -900, 60])] } as never }] }; expect(trip(s, { kmh: 25, world: row }).length).toBe(1); expect(trip({ ...s, ay: 300 }, { kmh: 25, world: row })).toEqual([]); });
  test('a place behind you does not count', () => expect(trip(sight(), { from: 420 })).toEqual([]));
  test('a stop counts on a side street and in a car park, not in the lane of a main road and never on a highway', () => { const s = sight({ h: 5, x: 300, y: 200, ax: 300, ay: 170 }), o = { from: -200, to: 300, stop: 6, world: wall }; const near = { ...s, r: 1 }; expect(trip(near, o).length).toBe(1); expect(trip(near, { ...o, cls: 2 })).toEqual([]); expect(trip(near, { ...o, cls: 2, lane: -1 }).length).toBe(1); expect(trip(near, { ...o, cls: 0, lane: -1 })).toEqual([]); });
  test('a start beside a place is no visit: the car has to drive first', () => expect(trip(sight(), { from: 280, to: 281, stop: 20 })).toEqual([]));
  test('the end of a drive to the place counts at once', () => { expect(new SightRule([sight()]).arrived(290, 0, new Set()).map(s => s.n)).toEqual([1]); expect(new SightRule([sight()]).arrived(290, 0, new Set([1]))).toEqual([]); });
  test('the profile keeps numbers beside older entries', () => expect([...seenIn(['Burj Khalifa', seenKey(4), seenKey(99)])]).toEqual([4, 99]));
  test('the limit of the rule stays small', () => expect(RULE.over).toBeLessThanOrEqual(3));
});

describe('screen data', () => {
  test('search on the screen: three languages, the number, a Hindi word without its dots', () => { const l = [sight(), sight({ n: 2, name: 'Dubai Frame', ar: 'برواز دبي', hi: 'दुबई फ़्रेम' })]; for (const q of ['khalifa', 'خليفة', 'خليفه', 'ख़लीफ़ा', 'खलीफा', '1', 'downtown burj']) expect(findSights(l, q).map(s => s.n), q).toEqual([1]); expect(findSights(l, 'nothing')).toEqual([]); });
  test('rewards name real places once and pay for places only', () => { for (const a of AWARDS) { expect(!a.of !== !a.any, a.id).toBe(true); if (a.of) { expect(new Set(a.of).size).toBe(a.of.length); expect(a.of.every(n => n >= 1 && n <= 99)).toBe(true); } } });
  test('a tour has one line of the guide for each stop', () => { for (const t of TOURS) { expect(t.say.length, t.id).toBe(t.stops.length); expect(new Set(t.stops).size).toBe(t.stops.length); } });
  test('every text exists in three languages with the same blanks', () => {
    const all = [...Object.values(UI), ...Object.values(SAY), ...AWARDS.flatMap(a => [a.name, a.what]), ...TOURS.flatMap(t => [t.title, t.brief, ...t.objectives, ...t.hazards, ...t.say])], holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
    for (const t of all) { expect(t.ar, t.en).toMatch(/[\u0600-\u06ff]|^\{d\}، \{t\}$/); expect(t.hi, t.en).toMatch(/[\u0900-\u097f]|^\{d\}, \{t\}$/); expect(holes(t.ar), t.en).toBe(holes(t.en)); expect(holes(t.hi), t.en).toBe(holes(t.en)); expect(t.en).not.toMatch(/\u2014/); } expect(Object.keys(contentLines('ar'))).toEqual(Object.keys(contentLines('hi')));
  });
  test('the camera finds a side without a building, and keeps the whole place in the picture', () => {
    const s = sight({ x: 0, y: 0, ax: 0, ay: -60 }), a = new ArcCamera(s); a.aim(flat, 1.78, 42); const p = a.step(.016, flat, true); expect(p.y).toBeLessThan(-80); expect(Math.hypot(p.x, p.y)).toBeGreaterThan(100); expect(p.z).toBeGreaterThan(2);
    const w = { terrain: () => 0, buildingsNear: () => [{ t: { ox: 0, oy: 0 } as never, b: { h: 900, minx: -4000, maxx: 4000, miny: -4000, maxy: -40, rings: [new Float32Array([-4000, -4000, 4000, -4000, 4000, -40, -4000, -40])] } as never }] }; const b = new ArcCamera(s); b.aim(w, 1.78, 42); for (let i = 0; i < 900; i++) expect(b.step(.1, w).y).toBeGreaterThan(-40);
  });
});

describe('the book of places in a drive', () => {
  const make = (discovered: string[] = []) => {
    const notes: string[] = [], lines: string[] = [], hud = { objective: '' }, profile = new Store({ discovered, achievements: {}, xp: 0, money: 100, level: 1 }), all = Array.from({ length: 99 }, (_, i) => sight({ n: i + 1, name: `Place ${i + 1}`, x: i * 3000, y: 60, ax: i * 3000, ay: 6 }));
    const b = new SightBook({ profile: () => profile, hud, lang: () => 'en', scene: () => ({ world: flat }), car: () => null, home: () => ({ x: 0, y: 0 }), note: (t: string) => notes.push(t), guide: (t: string) => lines.push(t), visit: async () => {}, leave: () => {}, sky: () => {} } as never); const tours = b.load({ total: 99, missing: [], places: all }); return { b, profile, notes, lines, hud, tours };
  };
  const still = { x: 1e6, y: 1e6, z: 0, heading: 0, v: 0, limit: 60, road: null };
  test('a seen place goes into the profile once, with a notice', () => { const { b, profile, notes } = make(['Old entry']); b.arrived(0, 0); b.arrived(0, 0); expect(profile.value.discovered).toEqual(['Old entry', 'sight:1']); expect(profile.value.xp).toBe(15); expect(profile.value.money).toBe(100); b.drive(.1, still); expect(notes.length).toBe(1); expect(notes[0]).toContain('Place 1'); });
  test('the last place of a group pays its reward once', () => { const a = AWARDS.find(q => q.of)!, last = a.of!.at(-1)!, { b, profile } = make(a.of!.slice(0, -1).map(seenKey)); b.arrived((last - 1) * 3000, 0); expect(profile.value.achievements).toHaveProperty([a.name.en]); const m = profile.value.money; expect(m).toBeGreaterThan(100); b.arrived((last - 1) * 3000, 0); expect(profile.value.money).toBe(m); });
  test('a tour speaks at each stop and names the next one', () => { const { b, lines, hud, tours } = make(), t = TOURS[0]; expect(tours.length).toBe(TOURS.length); b.begin(t.id); t.stops.forEach((n, i) => { b.drive(.1, { ...still, x: (n - 1) * 3000, y: 0 }); expect(lines[i]).toBe(t.say[i].en); if (i + 1 < t.stops.length) expect(hud.objective).toContain(`Place ${t.stops[i + 1]}`); }); expect(lines.length).toBe(t.stops.length); });
});
