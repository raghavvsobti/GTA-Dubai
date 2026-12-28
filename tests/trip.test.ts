import { h } from 'preact';
import { describe, expect, test } from 'vitest';
import { Navigator } from '../src/core/guidance';
import type { PlacePoint } from '../src/game/api';
import { findSaved, pinAt, pinOf, savedWith } from '../src/game/pins';
import { cutLine, tripOf } from '../src/game/trip';
import { TripPanel } from '../src/ui/map/TripPanel';
import { MAP_WORDS } from '../src/ui/map/words';
import { btn, extra, show } from './miniDom';
import { loadGraph } from './util';

const KARAMA = { x: 460, y: 330 }, BURJ: PlacePoint = { name: 'Burj Khalifa', x: -2650, y: -5300, kind: 'sight' };
const route = async () => { const g = await loadGraph(), r = g.routes(g.snap(KARAMA.x, KARAMA.y)!, g.snap(BURJ.x, BURJ.y)!, {})[0]; return { g, r, nav: new Navigator(g, r) }; };
/** Drives the navigator to a metre of the route and says where that is. */
const goTo = (g: Awaited<ReturnType<typeof loadGraph>>, nav: Navigator, m: number) => { let at = -nav.route.startS; for (const a of nav.route.arcs) { const l = g.arcLen(a); if (at + l > m) { nav.update(.1, a, m - at, 0, 14); const p = g.poly(a); return { x: p[0], y: p[1] }; } at += l; } throw new Error('too far'); };

describe('the running trip on the map', () => {
  test('the line is cut at the car: nothing is lost, the car stands on the cut', () => {
    const l = [0, 0, 100, 0, 100, 100, 200, 100], { done, left } = cutLine(l, .5, 98, 52); expect(done).toEqual([0, 0, 100, 0, 100, 52]); expect(left).toEqual([100, 52, 100, 100, 200, 100]);
    expect(cutLine(l, 0, 0, 0).left).toEqual([0, 0, ...l.slice(2)]); /* a road that crosses itself: the part near the share counts */ const eight = [0, 0, 1000, 0, 1000, 1000, 500, 1000, 500, -1000]; expect(cutLine(eight, .85, 500, 0).done.length).toBe(10);
  });
  test('time, distance and every turn count from the car and shrink on the way', async () => {
    const { g, r, nav } = await route(), o = { to: BURJ, via: [], free: true, hour: (s: number) => 10 + s / 600 }; goTo(g, nav, 5); const a = tripOf(g, nav, KARAMA, o), half = goTo(g, nav, r.length / 2), b = tripOf(g, nav, half, o);
    expect(a.eta).toBeGreaterThan(r.time * .97); expect(a.eta).toBeLessThanOrEqual(r.time + 1); expect(b.eta).toBeLessThan(a.eta * .8); expect(b.remaining).toBeCloseTo(r.length / 2, -1); expect(b.at).toBeCloseTo(10 + b.eta / 600, 5); expect(b.steps.length).toBeLessThan(a.steps.length);
    for (const t of [a, b]) { expect(t.steps.at(-1)!.m.kind).toBe('arrive'); expect(t.steps.at(-1)!.dist).toBeCloseTo(t.remaining, 0); expect(Math.abs(t.steps.at(-1)!.time - t.eta)).toBeLessThan(20); t.steps.reduce((q, s) => { expect(s.dist).toBeGreaterThanOrEqual(q.dist); expect(s.time).toBeGreaterThanOrEqual(q.time); return s; }); expect(t.steps.every(s => s.dist > 0)).toBe(true); }
    /* each turn stands on the line of the route */ for (const s of a.steps) { let d = 1e9; for (let i = 0; i < r.line.length; i += 2) d = Math.min(d, Math.hypot(r.line[i] - s.x, r.line[i + 1] - s.y)); expect(d).toBeLessThan(40); }
  });
  test('a new way counts in full before the car has moved', async () => {
    const { g, r, nav } = await route(), t = tripOf(g, nav, KARAMA, { to: BURJ, via: [], free: true, hour: () => null }); expect(t.remaining).toBeCloseTo(r.length, 3); expect(t.eta).toBeCloseTo(r.time, 3); expect(nav.now.next).toBe(t.steps[0].m); expect(nav.now.dist).toBeCloseTo(t.steps[0].dist, 3);
  });
  test('the toll gates of the way are the ones ahead', async () => {
    const { g, r, nav } = await route(); goTo(g, nav, 5); const t = tripOf(g, nav, KARAMA, { to: BURJ, via: [], free: true, hour: () => null }); expect([...new Set(t.gates.map(q => q.name))].sort()).toEqual([...r.tolls].filter(n => g.gantries.some(q => q.gate === n)).sort()); expect(t.at).toBeNull();
  });
  test('the panel says time, distance, arrival and turns, and its keys work', async () => {
    const { g, r, nav } = await route(); goTo(g, nav, 5); const trip = tripOf(g, nav, KARAMA, { to: BURJ, via: [], free: true, hour: () => 18.5 }), did: string[] = []; extra.api = { graph: g };
    const root = await show(h(TripPanel, { trip, ways: [{ ...r, time: trip.eta + 240 }], step: null, onStep: i => did.push('step ' + i), onWay: () => did.push('way'), onOther: () => did.push('other'), onEnd: () => did.push('end'), onGo: () => did.push('go') }));
    for (const w of ['To Burj Khalifa', '18:30', '4 min longer', 'Arrive']) expect(root.text).toContain(w); for (const b of ['4 min longer', 'New destination', 'End route', 'Keep driving']) btn(root, b).click(); root.all(e => e.localName === 'ol')[0].all(e => e.localName === 'button')[1].click(); expect(did).toEqual(['way', 'other', 'end', 'go', 'step 1']); expect(root.text).not.toMatch(/undefined|NaN/);
    const job = await show(h(TripPanel, { trip: { ...trip, free: false, at: null }, ways: [], step: null, onStep() {}, onWay() {}, onOther() {}, onEnd() {}, onGo() {} })); expect(job.text).not.toContain('End route'); expect(job.text).not.toContain('game clock');
  });
});

describe('own pins', () => {
  const spot: PlacePoint = { name: 'Al Karama', ar: 'الكرامة', x: 100, y: 200, kind: 'point', district: 'Al Karama' }, mine = pinOf(spot, '  My   real life residence ', 'home');
  test('a pin keeps the name of the player, one per spot', () => {
    expect(mine).toEqual({ name: 'My real life residence', x: 100, y: 200, kind: 'mine', tag: 'home', district: 'Al Karama' }); const two = savedWith(savedWith([], mine), pinOf({ ...spot, x: 900 }, 'Office', 'work')); expect(two.map(p => p.name)).toEqual(['Office', 'My real life residence']);
    expect(savedWith(two, pinOf(mine, 'Home', 'home')).map(p => p.name)).toEqual(['Home', 'Office']); expect(pinOf(spot, 'x'.repeat(99), 'star').name).toHaveLength(40);
  });
  test('the search and a tap on the map find it', () => {
    const list = [mine, spot]; expect(findSaved(list, 'RESID')).toEqual([mine]); expect(findSaved(list, 'karama')).toEqual([]); expect(findSaved(list, 'r')).toEqual([]);
    expect(pinAt(list, 100, 200 + 18 / .1, .1)).toBe(mine); expect(pinAt(list, 100, 200 + 600, .1)).toBeNull();
  });
  test('every word has three languages', () => { for (const [k, w] of Object.entries(MAP_WORDS)) { expect(w, k).toHaveLength(3); for (const l of w) { expect(l.trim(), k).not.toBe(''); expect((l.match(/\{\w+\}/g) ?? []).sort(), k).toEqual((w[0].match(/\{\w+\}/g) ?? []).sort()); } } });
});
