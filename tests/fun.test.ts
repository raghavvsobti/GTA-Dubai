/** The things to do in Explore Dubai. `SPOTS=write npx vitest run tests/fun.test.ts` writes src/game/fun/spots.json again from the map. */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { loadGraph, Tiles } from './util';
import { DESERT } from '../src/game/explore';
import { SZR } from '../src/game/fun/chips';
import { basePay, Job, topPay, type Car, type Spot } from '../src/game/fun/job';
import { AREA, connected, kerb, spotsFor, WANT, type Bay, type Source } from '../src/game/fun/place';
import { nextReward, REWARDS, unlocked } from '../src/game/fun/rewards';
import { Ride } from '../src/game/fun/ride';
import { P } from '../src/game/content';
import { Places } from '../src/game/places';
import { Marks, type MarkRow } from '../src/core/marks';
import saved from '../src/game/fun/spots.json';

const AREAS = ['Downtown Dubai', 'Dubai Marina', 'Palm Jumeirah', 'Deira', 'Al Fahidi', 'Jumeirah', 'Business Bay', 'Al Barsha 1', 'Al Karama', 'Hatta'];
const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/world/places.json.gz', import.meta.url))).toString());

async function chips() {
  const graph = await loadGraph(), places = new Places(data.places, data.districts, graph);
  const list = AREAS.map(n => { const d = data.districts.find((q: [string, string, number, number]) => q[0] === n); return { name: n, x: d[2] as number, y: d[3] as number }; });
  return { graph, places, list: [{ name: 'start', x: P.burj.x, y: P.burj.y }, SZR, ...list, DESERT] };
}

/** A car standing there would be inside a house: the game would put it back on the road. */
function houses() {
  const tiles = new Tiles(null);
  const file = (f: string) => { const b = readFileSync(new URL(`../public/world/${f}`, import.meta.url)); return JSON.parse((f.endsWith('gz') ? gunzipSync(b) : b).toString()); };
  const marks = new Marks(file('landmarks.json').landmarks as MarkRow[], file('marks.json.gz'));
  const worlds = new Map<string, ReturnType<Tiles['world']>>();
  return (x: number, y: number, h: number) => {
    const key = `${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`; let w = worlds.get(key); if (!w) { if (worlds.size > 40) worlds.delete(worlds.keys().next().value!); worlds.set(key, w = tiles.world([key])); w.solids.show(marks); }
    const c = Math.cos(h), s = Math.sin(h);
    return [[0, 0], [2.3, 1], [2.3, -1], [-2.3, 1], [-2.3, -1]].some(([f, o]) => { const X = x + c * f - s * o, Y = y + s * f + c * o; return w!.solids.inside(X, Y, w!.terrain(X, Y) + .5); });
  };
}

describe('the rule that places the spots', () => {
  test('spots.json follows the map, 12 or more near every start', async () => {
    const { graph, places, list } = await chips(), tiles = new Tiles(null), housed = houses(), main = connected(graph, P.burj);
    const district = (x: number, y: number): [string, string, string] => { const n = places.district(x, y) || 'Dubai', a = places.districtAr(n); return [n, a, n]; };
    const bays = (x: number, y: number, r: number): Bay[] => {
      const out: Bay[] = [], keys: string[] = []; for (let i = Math.floor((x - r) / 1000); i <= Math.floor((x + r) / 1000); i++) for (let j = Math.floor((y - r) / 1000); j <= Math.floor((y + r) / 1000); j++) if (tiles.have.has(`${i}_${j}`)) keys.push(`${i}_${j}`);
      for (let k = 0; k < keys.length; k += 6) {
        const some = keys.slice(k, k + 6), w = tiles.world(some, true);
        for (const key of some) { const t = w.tiles.get(key); if (!t?.street) continue; const q = t.street.bays; for (let n = 0; n < q.n; n++) { if (q.off[n]) continue; const o = n * 8, bx = t.ox + q.d[o], by = t.oy + q.d[o + 1]; if (Math.hypot(bx - x, by - y) < r && !w.parked.cars(bx, by, 2.2).length) out.push({ x: bx, y: by, h: q.d[o + 3], w: q.d[o + 6], l: q.d[o + 7] }); } }
      }
      return out;
    };
    const shops = JSON.parse(gunzipSync(readFileSync(new URL('../public/world/shops.json.gz', import.meta.url))).toString()) as { groups: string[]; rows: [string, string, number, number, number, number][] }, coffee = shops.groups.indexOf('coffee'), cafes = shops.rows.filter(r => r[4] === coffee && r[5] === 0).map(r => [r[0], r[1], r[2], r[3]] as const);
    const src: Source = { graph, main, places: data.places, district, bays, cafes, clear: (x, y, h) => !housed(x, y, h) }, spots: Spot[] = [];
    if (process.env.SPOTS === 'write') {
      for (const c of list) spots.push(...spotsFor(src, c, spots, c === DESERT ? AREA.far : AREA.near));
      writeFileSync(new URL('../src/game/fun/spots.json', import.meta.url), `[\n${spots.map(s => JSON.stringify(s)).join(',\n')}\n]\n`);
    } else spots.push(...saved as unknown as Spot[]);
    expect(new Set(spots.map(s => s.id)).size).toBe(spots.length);
    for (const s of spots) {
      expect(kerb(graph, main, s.x, s.y, 30), s.id).not.toBeNull();
      expect(s.k === 'park' ? s.to.length : s.to.length > 0 ? 0 : 1, s.id).toBe(0);
      expect(s.m, s.id).toBeGreaterThanOrEqual(AREA.cup[0]); expect(s.m, s.id).toBeLessThanOrEqual(/* two doors, four minutes at a calm pace */ s.k === 'parcel' ? 1900 : AREA.way[1]);
      for (const t of s.to) expect(kerb(graph, main, t[0], t[1], 5), `${s.id} to ${t[2]}`).not.toBeNull();
    }
    const real = spots.filter(s => s.shop); expect(real.length / spots.filter(s => s.k === 'cup').length).toBeGreaterThan(.6); for (const s of real) expect(cafes.some(c => c[0] === s.at[0] && Math.hypot(c[2] - s.x, c[3] - s.y) < 34), s.id).toBe(true);
    const stuck = spots.flatMap(s => [...(housed(s.x, s.y, s.h) ? [s.id] : []), ...s.to.filter(t => housed(t[0], t[1], 0)).map(t => `${s.id} to ${t[2]}`)]);
    expect(stuck).toEqual([]);
    const counts = list.map(c => { const r = c === DESERT ? AREA.far : AREA.near + 300, l = spots.filter(s => Math.hypot(s.x - c.x, s.y - c.y) < r); return `${c.name}: ${l.length} (${Object.keys(WANT).map(k => `${k} ${l.filter(s => s.k === k).length}`).join(', ')})`; });
    console.log(spots.length, 'spots\n' + counts.join('\n'));
    for (const [i, c] of list.entries()) { const n = +counts[i].split(': ')[1].split(' ')[0]; expect(n, counts[i]).toBeGreaterThanOrEqual(12); void c; }
  }, 900_000);

  test('the road of the towers is one choice in the search', async () => {
    const { places } = await chips(), hits = places.search('sheikh zayed road', 10).filter(p => p.kind === 'road' && p.name.startsWith('Sheikh Zayed Road'));
    expect(hits).toHaveLength(1); expect([hits[0].x, hits[0].y]).toEqual([SZR.x, SZR.y]);
  });
});

const spot = (k: Spot['k'], o: Partial<Spot> = {}): Spot => ({ id: `${k}:t`, k, x: 0, y: 0, h: 0, w: 2.6, l: 5.7, at: ['A', 'A', 'A'], to: [[500, 0, 'B', 'B', 'B']], m: 1000, ...o });
const car = (o: Partial<Car>): Car => ({ x: 0, y: 0, h: 0, v: 0, yaw: 0, len: 4.6, wid: 1.85, limit: 50, ...o });
const stand = (j: Job, x: number, seconds = 2) => { for (let t = 0; t < seconds; t += .1) { const e = j.step(.1, car({ x })); if (e) return e; } return null; };
/** Drives at a calm pace from the start to the end: pulls away, rolls, brakes. */
const drive = (j: Job, hard: boolean) => { let v = 0; const a = hard ? 8 : 1.5; for (let i = 0; i < 4; i++) { for (let t = 0; t < 12 / a; t += .05) j.step(.05, car({ x: 100, v: v += a * .05 })); for (let t = 0; t < 12 / a; t += .05) j.step(.05, car({ x: 200, v: v = Math.max(0, v - a * .05) })); } };

describe('a job', () => {
  test('a calm fare gets five stars and the full tip, a rough one less', () => {
    for (const hard of [false, true]) {
      const j = new Job(spot('fare'), false); expect(stand(j, 0)).toEqual({ t: 'loaded' }); drive(j, hard); const e = stand(j, 500); if (e?.t !== 'done') throw new Error('not done');
      if (hard) { expect(e.result.stars).toBeLessThan(4); expect(e.result.pay).toBeLessThan(topPay(spot('fare'))); } else expect([e.result.stars, e.result.pay]).toEqual([5, topPay(spot('fare'))]);
    }
  });
  test('the cup spills by hard driving and keeps by calm driving', () => {
    const calm = new Job(spot('cup'), false); stand(calm, 0); drive(calm, false); expect(calm.ride.cup).toBe(100);
    const hard = new Job(spot('cup'), false); stand(hard, 0); drive(hard, true); drive(hard, true); expect(hard.phase).toBe('spilt'); expect(stand(hard, 500)).toBeNull();
  });
  test('parcels go door by door, a second time pays a quarter', () => {
    const s = spot('parcel', { to: [[300, 0, 'B', 'B', 'B'], [500, 0, 'C', 'C', 'C']] }), j = new Job(s, true); stand(j, 0); expect(stand(j, 300)).toEqual({ t: 'leg', n: 1 });
    const e = stand(j, 500); if (e?.t !== 'done') throw new Error('not done'); expect(e.result.pay).toBe(Math.round(basePay(s) / 4) + Math.round(20 / 4));
  });
  test('a parking spot counts only with the whole car inside and standing', () => {
    const j = new Job(spot('park'), false); expect(stand(j, 1.2)).toBeNull(); for (let i = 0; i < 40; i++) expect(j.step(.1, car({ v: 2 }))).toBeNull(); const e = stand(j, 0, 3); expect(e?.t === 'done' && e.result.straight).toBe(true);
  });
  test('a car that only drives past loads nobody', () => { const j = new Job(spot('fare'), false); for (let x = -40; x < 40; x += .5) expect(j.step(.05, car({ x, v: 10 }))).toBeNull(); });
  test('speed is never worth anything', () => { const r = new Ride(); for (let t = 0; t < 20; t += .1) r.step(.1, 30, 0, 60); expect(r.stars()).toBeLessThan(5); });
});

test('stamps unlock paints and plates, all plates begin with a zero', () => {
  expect(unlocked(0)).toEqual([]); expect(nextReward(99)).toBeNull(); expect(unlocked(99)).toHaveLength(REWARDS.length);
  for (const r of REWARDS) if (r.plate) expect(r.plate).toMatch(/^0\d{4}$/);
});
