import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { World } from '../src/core/world';
import { Autopilot } from '../src/game/autopilot';
import { JOURNEYS } from '../src/game/content';
import { Drive } from '../src/game/drive';
import { loadGraph, loadTile } from './util';

/** Places where traffic once locked itself: the car starts a hundred metres before, with the traffic of the high tier, and has to come through. A red light may take most of the first minute. */
const SPOTS: [mission: string, x: number, y: number, seed: number][] = [['intl-downtown', 10972, -8527, 7], ['moe-palm', -8978, -14228, 7], ['karama-burj', -1453, -2016, 9], ['dubai-hatta', 82593, -48974, 7]];
test.each(SPOTS)('%s gets past %i, %i', async (id, x, y, seed) => {
  const g = await loadGraph(), m = JOURNEYS.find(q => q.id === id)!, have = new Set<string>(JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).tiles), w = new World(), s = [m.from, ...(m.via ?? []), m.to].map(p => g.snap(p.x, p.y)!); s[0] = g.leaving(s[0], s[1]);
  const whole = s.length > 2 ? g.routeVia(s)! : g.route(s[0], s[1])!; for (let i = Math.floor((x - 900) / 1000); i <= Math.floor((x + 900) / 1000); i++) for (let j = Math.floor((y - 900) / 1000); j <= Math.floor((y + 900) / 1000); j++) if (have.has(`${i}_${j}`)) w.add(await loadTile(`${i}_${j}`));
  // The spot on the route, and the arc a hundred metres before it.
  let k = -1, best = 1e9; whole.arcs.forEach((a, i) => { const e = w.edges.get(a >> 1); if (!e) return; const p = w.project(e, x, y), q = w.at(e, 1, p.s, 0), D = Math.hypot(q.x - x, q.y - y); if (D < best) { best = D; k = i; } });
  expect(best).toBeLessThan(20); let i = k, back = 0; while (i > 0 && back < 100 && w.edges.has(whole.arcs[i - 1] >> 1)) back += g.arcLen(whole.arcs[--i]);
  const a = { edge: whole.arcs[i] >> 1, dir: (whole.arcs[i] & 1 ? -1 : 1) as 1 | -1, s: Math.max(3, back - 100), x: 0, y: 0 } as never, r = g.route(a, s.at(-1)!)!, d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'navigate', mission: null, route: r, dest: { x: s.at(-1)!.x, y: s.at(-1)!.y }, density: m.density ?? 'normal', maxTraffic: 160, seed });
  d.traffic.people = 110; expect(d.placeAt(a)).toBe(true); d.fill();
  // Ninety seconds of traffic first, as if you were not there, so the queues are real.
  const none = { ...d.player(), pos: null, z: d.car.z + 40, v: 0 }; for (let n = 0; n < 2700; n++) d.traffic.step(1 / 30, none); d.traffic.agents = d.traffic.agents.filter(q => Math.hypot(q.x - d.car.x, q.y - d.car.y) > 14 && !(q.rear && Math.hypot(q.rear.x - d.car.x, q.rear.y - d.car.y) < 14)); d.traffic.agents = d.traffic.agents.filter(q => !q.tow || d.traffic.agents.includes(q.tow)); const ap = new Autopilot(d); let still = 0, gone = false, near = false;
  while (d.t < 180 && !gone && !d.arrived) { d.step(1 / 30, ap.controls(1 / 30), { wet: 0, night: false }); still = d.car.vx < .3 ? still + 1 / 30 : 0; const D = Math.hypot(d.car.x - x, d.car.y - y); near ||= D < 25; gone = near && D > 60; }
  const long = d.traffic.agents.filter(q => q.wait > 120).map(q => `${q.kind} ${q.id} on road ${q.edge.id}`);
  expect(gone, `at ${d.car.x.toFixed(0)}, ${d.car.y.toFixed(0)}, road ${d.pos?.edge.id}, still for ${still.toFixed(0)} s, held up by: ${ap.note}`).toBe(true); expect(long).toEqual([]);
}, 120000);
