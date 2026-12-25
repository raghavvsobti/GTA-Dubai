import { beforeAll, describe, expect, test } from 'vitest';
import { RoadGraph, type Route } from '../src/core/graph';
import { buildManeuvers, carryLanes, Navigator, type Phrase } from '../src/core/guidance';
import { EF } from '../src/core/types';
import { ASSESSMENTS, HAZARDS, JOURNEYS, LESSONS, P, PARKING } from '../src/game/content';
import { loadGraph } from './util';

let g: RoadGraph; beforeAll(async () => { g = await loadGraph(); });
const go = (m: { from: { x: number; y: number }; to: { x: number; y: number }; via?: { x: number; y: number }[] }, o = {}): Route | null => { const s = [m.from, ...(m.via ?? []), m.to].map(p => g.snap(p.x, p.y)); return s.some(q => !q) ? null : s.length > 2 ? g.routeVia(s as never, o) : g.route(s[0]!, s[1]!, o); };
const legal = (r: Route) => { for (let i = 0; i < r.arcs.length; i++) { const a = r.arcs[i]; if (a & 1 && g.flags[a >> 1] & EF.ONEWAY) return `arc ${i} runs against a one-way road`; if (i && g.arcEnd(r.arcs[i - 1]) !== g.arcStart(a)) return `gap at ${i}`; if (i && g.banned(r.arcs[i - 1], a)) return `banned turn at ${i}`; } return ''; };

describe('the ten required journeys', () => {
  // Straight-line distance bounds the length from below. Three times that bounds it from above.
  test.each(JOURNEYS.slice(0, 10).map(m => [m.title, m] as const))('%s has a legal route', (_, m) => {
    const r = go(m)!; expect(r).toBeTruthy(); expect(legal(r)).toBe(''); const d = [m.from, ...(m.via ?? []), m.to].reduce((s, p, i, a) => i ? s + Math.hypot(p.x - a[i - 1].x, p.y - a[i - 1].y) : 0, 0); expect(r.length).toBeGreaterThan(d * .85); expect(r.length).toBeLessThan(d * 3); const n = r.line.length;
    expect(Math.hypot(r.line[n - 2] - m.to.x, r.line[n - 1] - m.to.y)).toBeLessThan(260);
  });
  test('Al Karama to Burj Khalifa is about 9 km', () => { const r = go(JOURNEYS[0])!; expect(r.length).toBeGreaterThan(7500); expect(r.length).toBeLessThan(11500); });
  test('Dubai to Hatta crosses the emirate', () => { const r = go(JOURNEYS.find(j => j.id === 'dubai-hatta')!)!; expect(r.length).toBeGreaterThan(100e3); expect(r.length).toBeLessThan(160e3); });
});
test('every lesson, test and hazard run has a legal route', () => { for (const m of [...LESSONS, ...ASSESSMENTS, ...HAZARDS]) { const r = go(m); expect(r, m.id).toBeTruthy(); expect(legal(r!), m.id).toBe(''); } });
test('every practice bay starts on a road', () => { for (const m of PARKING) expect(g.snap(m.from.x, m.from.y)!.d, m.id).toBeLessThan(200); });
test('alternatives differ and are legal', () => { const a = g.snap(P.karama.x, P.karama.y)!, b = g.snap(P.burj.x, P.burj.y)!, l = g.routes(a, b); expect(l.length).toBeGreaterThan(1); for (const r of l) expect(legal(r)).toBe(''); expect(new Set(l.map(r => r.arcs.join())).size).toBe(l.length); });
test('avoiding tolls removes every gate where a free road exists', async () => { const { readFileSync } = await import('node:fs'); for (const q of JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).salik) for (const e of q.edges) g.tolls.set(e, q.name); const m = JOURNEYS.find(j => j.id === 'dcc-marina')!, r = go(m)!, f = go(m, { avoidTolls: true })!; expect(f.tolls.length).toBeLessThanOrEqual(r.tolls.length); expect(f.tolls).toEqual([]); });
test('the coast mission stays on the coast: no Salik gate', async () => { const { readFileSync } = await import('node:fs'); const r = go(JOURNEYS.find(j => j.id === 'mosque-sail')!)!, gates = new Set(JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).salik.flatMap((q: { edges: number[] }) => q.edges)); expect(r.arcs.filter(a => gates.has(a >> 1))).toEqual([]); });
test('no mission asks for a hairpin between two single lanes', () => { for (const m of JOURNEYS) { const s = [m.from, ...(m.via ?? []), m.to].map(p => g.snap(p.x, p.y)!); s[0] = g.leaving(s[0], s[1]); const r = s.length > 2 ? g.routeVia(s)! : g.route(s[0], s[1])!; for (let i = 1; i < r.arcs.length; i++) { const a = r.arcs[i - 1], b = r.arcs[i], t = g.headingStart(b) - g.headingEnd(a), d = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); if (g.outArcs(g.arcEnd(a)).filter(o => (o ^ 1) !== a).length > 1) expect(d < 2.1 || g.arcLanes(a) > 1 || g.arcLanes(b) > 1, `${m.id} edge ${a >> 1} to ${b >> 1}`).toBe(true); } } });
test('the Marina ramp off Sheikh Zayed Road is a right exit, although it starts parallel', () => { const r = go(JOURNEYS.find(j => j.id === 'bay-jbr')!)!, m = buildManeuvers(g, r).find(q => q.toward.includes('Dubai Harbour'))!; expect(m.kind).toBe('exit_right'); expect(m.lanes!.good.at(-1)).toBe(true); expect(m.lanes!.good[0]).toBe(false); });
test('routing stays fast across the emirate', () => { const m = JOURNEYS.find(j => j.id === 'dubai-hatta')!, t = performance.now(); go(m); expect(performance.now() - t).toBeLessThan(2500); });

describe('guidance', () => {
  test('manoeuvres come in order and end at the destination', () => { const M = buildManeuvers(g, go(JOURNEYS[0])!); for (let i = 1; i < M.length; i++) expect(M[i].at).toBeGreaterThanOrEqual(M[i - 1].at); expect(M.at(-1)!.kind).toBe('arrive'); });
  test('lane advice names its source, fits the road and never claims more than the map holds', () => {
    let mapped = 0, inferred = 0; for (const j of JOURNEYS.slice(0, 10)) { const r = go(j)!; for (const m of buildManeuvers(g, r)) if (m.lanes) { expect(['mapped', 'inferred', 'unknown']).toContain(m.lanes.trust); expect(m.lanes.good.some(Boolean)).toBe(true); if (m.lanes.trust === 'mapped') { mapped++; const near = r.arcs.some(a => g.arcTurnLanes(a)); expect(near).toBe(true); } else inferred++; } }
    expect(mapped).toBeGreaterThan(0); expect(inferred).toBeGreaterThan(0);
  });
  test('a left turn across a dual carriageway uses the left lane before the junction', () => {
    // Kuwait Street is mapped left|through|through|right. The route crosses the first carriageway of Sheikh Khalifa Bin Zayed Street, then turns left.
    const M = buildManeuvers(g, go(JOURNEYS[0])!), i = M.findIndex(m => m.kind === 'left' && g.roadName(m.road) === 'Sheikh Khalifa Bin Zayed Street'), m = M[i];
    expect(m.lanes!.arrows!.map(l => l.join())).toEqual(['left', 'through', 'through', 'right']); expect(m.lanes!.good).toEqual([true, false, false, false]); expect(m.lanes!.trust).toBe('mapped'); expect(m.at - M[i - 1].at).toBeGreaterThan(120);
  });
  test('the voice speaks before each turn, never first after it', () => {
    const r = go(JOURNEYS[0])!, nav = new Navigator(g, r), said: { p: Phrase; at: number }[] = []; let at = 0, i = 0, s = r.startS; const v = 14;
    while (at < r.length - 5) { const L = g.arcLen(r.arcs[i]); s += v * .1; at += v * .1; if (s > L && i < r.arcs.length - 1) { s -= L; i++; } for (const p of nav.update(.1, r.arcs[i], Math.min(s, g.arcLen(r.arcs[i])), 0, v).say) said.push({ p, at }); }
    const turns = buildManeuvers(g, r).filter(m => ['left', 'right', 'exit_right', 'exit_left', 'roundabout'].includes(m.kind)); for (const m of turns) expect(said.some(q => q.at < m.at + 12 && q.at > m.at - 2600), `${m.kind} at ${m.at | 0}`).toBe(true);
    expect(said.filter(q => q.p.key === 'reroute').length).toBe(0);
  });
  test('lanes carry back over a road with more lanes', () => { const a = { count: 3, good: [false, false, true], exitOnly: [false, false, false], trust: 'mapped' } as never; expect(carryLanes(a, 5, 'exit_right')!.at(-1)).toBe(true); expect(carryLanes(a, 5, 'exit_right')![0]).toBe(false); });
});
