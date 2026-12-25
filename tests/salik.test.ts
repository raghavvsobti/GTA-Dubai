import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { clearOf, layoutPortal, pairTime, placeNotice, tollPrice, type Gate } from '../src/core/salik';
import type { RoadGraph } from '../src/core/graph';
import { EF } from '../src/core/types';
import type { World } from '../src/core/world';
import { Drive, type DriveEvent } from '../src/game/drive';
import { BEAM, LOWEST, portalGeometry } from '../src/render/salik';
import { loadGraph, loadWorld, square } from './util';

const man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')) as { salik: Gate[]; tiles: string[] }, have = new Set(man.tiles);
const rules = JSON.parse(readFileSync('data/rules/uae-dubai.v1.json', 'utf8')) as { salik: { gates: { name: string }[] } };
const around = (x: number, y: number, r = 700) => loadWorld(square(Math.floor((x - r) / 1000), Math.floor((y - r) / 1000), Math.floor((x + r) / 1000), Math.floor((y + r) / 1000)).filter(k => have.has(k)));
let g: RoadGraph; beforeAll(async () => { g = await loadGraph(); g.setSalik(man.salik); });

test('all ten gates of the official list are on the map, each with a gantry in both directions', () => {
  expect(man.salik.map(q => q.name).sort()).toEqual(rules.salik.gates.map(q => q.name).sort());
  for (const q of man.salik) { expect(q.gantries.length, q.name).toBe(2); expect(Math.cos(q.gantries[0].h - q.gantries[1].h), q.name).toBeLessThan(-.8); expect(new Set(q.gantries.flatMap(t => t.edges.map(e => e[0])))).toEqual(new Set(q.edges)); }
});
test('every gate has roads in the routing graph: one direction each, a main road among them, no service road', () => {
  for (const q of man.salik) for (const t of q.gantries) {
    expect(t.edges.length, q.name).toBeGreaterThan(0); expect(t.edges.some(e => !(g.flags[e[0]] & EF.LINK) && g.lf[e[0]] >= 3), q.name).toBe(true);
    for (const [e, dir, s] of t.edges) { expect(e).toBeLessThan(g.m); expect(g.tolls.get(e)).toBe(q.name); expect(g.flags[e] & EF.ONEWAY).toBeTruthy(); expect(g.cls[e]).toBeLessThanOrEqual(3); expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(g.arcLen(e * 2) + 1); expect(Math.cos(g.headingStart(e * 2) - t.h), `${q.name} ${e}`).toBeGreaterThan(.7); expect(dir).toBe(1); }
  }
});
test('price follows the published tariff, and the paired gates know each other', () => {
  expect([2, 7, 12, 18, 22, .5].map(tollPrice)).toEqual([0, 6.3, 4.2, 6.3, 4.2, 4.2]); expect(pairTime('Al Safa North', 'Al Safa South')).toBe(3600); expect(pairTime('Al Safa North', 'Al Barsha')).toBe(0);
});

describe('on the drawn roads', () => {
  for (const q of man.salik) test(q.name, async () => {
    const w: World = await around(q.x, q.y);
    for (const t of q.gantries) {
      const p = layoutPortal(w, t)!; expect(p, q.name).toBeTruthy(); expect(p.legs.length).toBeGreaterThanOrEqual(2); const rx = Math.sin(t.h), ry = -Math.cos(t.h);
      // Every road below lies between the outer legs, and all lanes with it.
      const L = p.legs[0].lat, R = p.legs[p.legs.length - 1].lat; expect(p.lanes.length).toBe(t.edges.reduce((n, e) => n + w.edges.get(e[0])!.lf, 0)); for (const [a, b] of p.spans) { expect(a).toBeGreaterThan(L); expect(b).toBeLessThan(R); } expect(R - L, q.name).toBeLessThan(60);
      // Legs stand beside the roads: on the ground, or on the side wall of a bridge.
      for (const l of p.legs) { const x = t.x + rx * l.lat, y = t.y + ry * l.lat; for (const [a, b] of p.spans) expect(l.lat < a || l.lat > b, `${q.name} leg ${l.lat}`).toBe(true); if (!l.deck) expect(clearOf(w, x, y, l.z, .3), `${q.name} to ${(t as { toward?: string }).toward}: leg at ${l.lat.toFixed(1)} m`).toBe(true); expect(Math.abs(l.z - p.hi), q.name).toBeLessThan(3); }
      // Clearance: nothing hangs lower than 5.8 m above the highest lane.
      const geo = portalGeometry(p).attributes, a = geo.position.array; let low = 1e9; for (let i = 0; i < a.length; i += 3) if (p.spans.some(([u, v]) => a[i + 2] > u && a[i + 2] < v)) low = Math.min(low, a[i + 1]); expect(low).toBeGreaterThanOrEqual(LOWEST); expect(LOWEST).toBeGreaterThanOrEqual(5.5); expect(BEAM).toBeGreaterThan(LOWEST);
    }
    for (const b of q.boards) { const w2 = w.edges.has(b.edge) ? w : null; if (!w2) continue; const p = placeNotice(w2, b, 1.8); if (p && !p.deck) expect(clearOf(w2, p.x, p.y, p.z, .3), `${q.name} board`).toBe(true); }
  }, 60000);
});
test('boards stand before the gate, at the distance they show', () => {
  for (const q of man.salik) for (const b of q.boards) { const e = g.poly(b.edge * 2); expect(b.s).toBeGreaterThanOrEqual(0); expect(b.s).toBeLessThanOrEqual(g.arcLen(b.edge * 2) + 1); expect([0, 500, 1000]).toContain(b.ahead); const d = Math.min(...q.gantries.map(t => Math.hypot(t.x - e[0], t.y - e[1]))); expect(d, `${q.name} ${b.ahead}`).toBeLessThan(3500); }
});

describe('drive through', () => {
  for (const n of ['Al Barsha', 'Al Maktoum Bridge', 'Airport Tunnel']) test(`${n} charges once, under the gantry`, async () => {
    const q = man.salik.find(o => o.name === n)!, t = q.gantries[0], main = t.edges.find(e => !(g.flags[e[0]] & EF.LINK))!, w = await around(t.x, t.y), d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density: 'empty' });
    // A car that follows the middle of the first lane from 90 m before the gate to 90 m behind it.
    const e0 = w.edges.get(main[0])!, seen: { along: number; e: DriveEvent }[] = [], tips: number[] = []; let x = 0;
    const f = (px: number, py: number) => (px - t.x) * Math.cos(t.h) + (py - t.y) * Math.sin(t.h);
    const lane = -e0.hw * .4, pose = (s: number) => { let e = e0, k = main[2] + s, guard = 0; while (k < 0 && guard++ < 9) { const p = (w.nodes.get(e.a) ?? []).filter(o => o.b === e.a && !(o.flags & EF.LINK)).sort((a, b) => b.lf - a.lf)[0]; if (!p) return null; e = p; k += e.len; } while (k > e.len && guard++ < 18) { const p = (w.nodes.get(e.b) ?? []).filter(o => o.a === e.b && !(o.flags & EF.LINK)).sort((a, b) => b.lf - a.lf)[0]; if (!p) return null; k -= e.len; e = p; } return w.at(e, 1, k, lane); };
    for (x = -90; x < 90; x += .7) { const p = pose(x); if (!p) continue; d.car.place(p.x, p.y, p.h, p.z); d.car.vx = 21; d.step(1 / 30, { steer: 0, throttle: 0, brake: 0, handbrake: false }, { wet: 0, night: false }); for (const e of d.events.splice(0)) { if (e.t === 'toll') seen.push({ along: f(d.car.x, d.car.y), e }); if (e.t === 'tip' && e.key === 'salik_gate') tips.push(f(d.car.x, d.car.y)); } }
    expect(seen.map(s => s.e)).toEqual([{ t: 'toll', gate: n, paid: false }]); expect(Math.abs(seen[0].along)).toBeLessThan(2.5); expect(d.tolls).toEqual([n]); expect(tips.length, 'coach line').toBeGreaterThan(0); expect(tips[0]).toBeLessThan(0);
  }, 60000);
  test('a route counts a gate only when it passes the gantry', () => {
    const t = man.salik.find(q => q.name === 'Al Barsha')!.gantries[0], [e, , s] = t.edges.find(o => !(g.flags[o[0]] & EF.LINK))!, at = (m: number) => { const p = g.poly(e * 2); return { edge: e, dir: 1 as const, s: m, x: p[0], y: p[1], d: 0 }; };
    expect(g.route(at(Math.max(0, s - 20)), at(Math.min(g.arcLen(e * 2), s + 20)))!.tolls).toEqual(['Al Barsha']); expect(g.route(at(s + 1), at(Math.min(g.arcLen(e * 2), s + 20)))!.tolls).toEqual([]);
  });
});
