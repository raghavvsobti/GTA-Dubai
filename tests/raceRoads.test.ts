/** Every race course against the map: legal links, nothing solid in the way, and a real car of the physics that drives it from the start to the end. */
import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { wrap } from '../src/core/raceLine';
import { find, pace, placeAt, raceCar, type Course } from '../src/core/raceLine';
import { tapers } from '../src/core/tapers';
import { EF } from '../src/core/types';
import { SPECS, Vehicle } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { COURSES } from '../src/game/race/courses';
import { Field, type Entry } from '../src/core/raceField';
import { asRace, dice, lengthOf, RACE_SAND, rivalCars, sizes } from '../src/game/race/setup';
import { MODELS } from '../src/core/models';
import { arcsOf, tilesOf, trackArcs } from '../tools/race/bake';
import { FILE, load } from './raceUtil';
import { loadGraph, Tiles } from './util';

const g = await loadGraph(), tiles = new Tiles(tapers(g)), man = JSON.parse(readFileSync(new URL('../public/world/manifest.json', import.meta.url), 'utf8')) as { map_version: string; raceways: unknown };
const worldOf = (c: Course): World => { const pts: number[] = []; for (let i = 0; i < c.n; i += 8) pts.push(c.x[i], c.y[i]); const w = tiles.world(tilesOf(pts).filter(k => tiles.have.has(k)), true); w.side.graph = g; return w; };

test('the courses were laid on this map, on the roads that carry their names, along legal links', () => {
  expect(FILE.map).toBe(man.map_version);
  for (const d of COURSES) {
    if (d.sand) { expect(FILE.courses[d.id].arcs).toEqual([]); continue; } const l = FILE.courses[d.id].arcs; expect(l, d.id).toEqual(d.kind === 'track' ? trackArcs(g, man.raceways) : arcsOf(g, d)); const loop = FILE.courses[d.id].loop;
    for (let i = 0; i < l.length; i++) { const a = l[i]; if (d.kind !== 'track') { expect(!!(g.flags[a >> 1] & EF.ONEWAY) && (a & 1) === 1, `${d.id}: against a one-way road`).toBe(false); expect(g.flags[a >> 1] & EF.CLOSED).toBe(0); } if (!i && !loop) continue; const b = l[(i + l.length - 1) % l.length]; expect(g.arcEnd(b), `${d.id}: gap at link ${i}`).toBe(g.arcStart(a)); expect(a, `${d.id}: turns round on the spot`).not.toBe(b ^ 1); if (d.kind !== 'track') expect(g.banned(b, a), `${d.id}: turn not allowed at link ${i}`).toBe(false); }
    if (d.road) { let own = 0, all = 0; for (const a of l) { all += g.arcLen(a); if (d.road.names.includes(g.roadName(a >> 1))) own += g.arcLen(a); } expect(own / all, `${d.id}: share on its own road`).toBeGreaterThan(d.kind === 'loop' ? .55 : .75); }
  }
});

/** A driver for the real physics: looks ahead on the fast line, holds the pace. */
export function drive(c: Course, w: World, id: string, o: { skill: number; wet?: number; sand?: number; low?: number; most: number; /** metres, else to the end */ stop?: number }) {
  const s = { ...SPECS[id] }; if (o.low) s.sandy = (s.sandy ?? 1) * o.low; const v = new Vehicle(s, w), p0 = placeAt(c, c.from, 0), car = raceCar(s), want = pace(c, car, { wet: o.wet, skill: o.skill, sand: o.sand, roll: o.sand ? .07 * s.sandy : .012 }); v.slides = !!o.sand; v.place(p0.x, p0.y, p0.h, 0); if (v.z < p0.z - 2 || v.z > p0.z + 2) v.z = p0.z;
  let s0 = c.from, t = 0, hits = 0, off = 0, slow = 0, far = 0; const end = o.stop ? c.from + o.stop : c.loop ? c.from + c.len : c.len - 30, q = placeAt(c, 0);
  while (s0 < end && t < o.most) {
    const f = find(c, v.x, v.y, ((s0 % c.len) + c.len) % c.len), ds = c.loop ? wrap((f.s - s0) / c.len * 2 * Math.PI) / (2 * Math.PI) * c.len : f.s - s0; s0 += ds; if (f.d > far) far = f.d; if (f.d > 60) return { t, hits, off, slow, far, s: s0, why: `lost at ${s0 | 0}` };
    const room = placeAt(c, s0, 0, q); if (f.side > room.l + .3 || -f.side > room.r + .3) off += 1 / 60; const look = 7 + Math.max(0, v.vx) * .42, a = placeAt(c, s0 + look, 0), tx = a.x - Math.sin(a.h) * a.off, ty = a.y + Math.cos(a.h) * a.off, al = wrap(Math.atan2(ty - v.y, tx - v.x) - v.heading), steer = -Math.max(-1, Math.min(1, Math.atan2(2 * s.wheelbase * Math.sin(al), Math.hypot(tx - v.x, ty - v.y)) * (1 + v.vx * v.vx / 700) / Math.max(.05, v.lock)));
    const i = Math.min(c.n - 1, Math.floor((((s0 + v.vx * .15) % c.len) + c.len) % c.len / c.step)), dv = want.v[i] - v.vx;
    for (let k = 0; k < 2; k++) { const n0 = v.contacts.length; v.step(1 / 120, { steer, throttle: Math.max(0, Math.min(1, dv * .8)), brake: dv < -.6 ? Math.min(1, -dv * .3) : 0, handbrake: false }, o.wet ?? 0); if (v.contacts.length > n0 || v.touch > .5) hits += 1 / 120; } v.contacts.length = 0;
    t += 1 / 60; if (v.vx < 1.5) { if ((slow += 1 / 60) > 12) return { t, hits, off, slow, far, s: s0, why: `stands at ${s0 | 0}` }; } else slow = Math.max(0, slow - .02);
  } return { t, hits, off, slow, far, s: s0, why: s0 >= end ? '' : `time at ${s0 | 0}` };
}
test.each(COURSES.map(d => [d.id, d] as const))('%s: nothing solid on the road and a real car gets to the end', (id, d) => {
  const c = load(id), w = worldOf(c); const bad: string[] = []; for (let i = 0; i < c.n; i++) for (const o of d.sand ? [0] : [c.off[i], 0, c.l[i] - 1, 1 - c.r[i]]) { const x = c.x[i] - Math.sin(c.h[i]) * o, y = c.y[i] + Math.cos(c.h[i]) * o; if (w.solids.hit(x, y, c.z[i] + .7, .3)) bad.push(`${(i * c.step) | 0}:${o.toFixed(1)}`); } expect(bad.slice(0, 5), `${id}: solid`).toEqual([]);
  const sand = d.sand ? .62 : undefined, r = drive(c, w, d.sand ? 'patrol' : 'corolla', { skill: .72, sand, low: d.sand ? .7 : 1, most: c.len / (d.sand ? 5 : 9) }); console.log(id, `${(r.t / 60).toFixed(1)} min, beside the road ${r.off.toFixed(1)} s, touched ${r.hits.toFixed(2)} s, farthest ${r.far.toFixed(0)}`, r.why); expect(r.why, id).toBe(''); expect(r.hits, `${id}: touched something`).toBeLessThan(.5); expect(r.off, `${id}: beside the course`).toBeLessThan(d.sand ? 20 : 6);
}, 60000);

/** Seven rivals as a race has them, for a car of the player. */
const rivals = (d: (typeof COURSES)[number], c: Course, mine: string, level: 'easy' | 'normal' | 'hard', seed: number, m: number) => new Field(c, m, rivalCars(mine, d, 7, dice(seed)).map((n, i): Entry => { const q = MODELS.find(x => x.id === n)!; return { car: asRace(n, d.sand ? 'soft' : 'road', !!d.sand), len: q.len, wid: q.wid, form: 1.012 - i * .012 }; }), { wet: 0, sand: d.sand ? RACE_SAND.grip : 1, roll: d.sand ? RACE_SAND.roll : .012 }, level, seed);
test.each(COURSES.map(d => [d.id, d] as const))('%s: all seven rivals finish, none stands, none leaves the road', (id, d) => {
  const c = load(id), n = sizes(d, c), f = rivals(d, c, d.sand ? 'patrol' : 'camry', 'normal', 3, lengthOf(d, c, n[n.length > 1 && d.laps ? 0 : n.length - 1])), still = f.cars.map(() => 0), worst = f.cars.map(() => 0); let out = 0, t = 0; const q = placeAt(c, 0);
  for (; t < 1500 && f.cars.some(r => !r.done); t += 1 / 30) { f.step(1 / 30, null, true); f.cars.forEach((r, i) => { if (r.done) return; still[i] = r.v < 1 ? still[i] + 1 / 30 : 0; worst[i] = Math.max(worst[i], still[i]); placeAt(c, c.from + r.p, 0, q); const e = Math.hypot(r.x - q.x, r.y - q.y); if (r.side + r.wid / 2 > q.l + .05 || -r.side + r.wid / 2 > q.r + .05 || Math.abs(e - Math.abs(r.side)) > .3) out++; }); }
  expect(f.cars.filter(r => !r.done).length, `${id}: not at the finish`).toBe(0); expect(Math.max(...worst), `${id}: stands`).toBeLessThan(5); expect(out, `${id}: beside the road`).toBe(0);
}, 60000);
test.each([['szr', 'mustang'], ['jumeirah', 'camry'], ['downtown', 'mustang'], ['autodrome', 'p911'], ['hatta', 'mustang'], ['lahbab', 'patrol']])('%s with the %s: a clean drive of the real car, alone on the road, has the time to win on easy and for the podium on normal', (id, mine) => {
  const d = COURSES.find(x => x.id === id)!, c = load(id), m = d.laps ? c.len : 5000, r = drive(c, worldOf(c), mine, { skill: .84, sand: d.sand ? .62 : undefined, low: d.sand ? .68 : 1, most: 400, stop: m }); expect(r.why).toBe('');
  const place = (level: 'easy' | 'normal') => { const f = rivals(d, c, mine, level, 2, m); for (let i = 0; i < 60 * 600 && f.cars.some(x => !x.done); i++) f.step(1 / 60, null, true); return 1 + f.cars.filter(x => x.time < r.t).length; }; const e = place('easy'), n = place('normal'); console.log(id, `${r.t.toFixed(1)} s, easy ${e}, normal ${n}`); expect(e).toBe(1); expect(n).toBeLessThanOrEqual(3);
}, 60000);
