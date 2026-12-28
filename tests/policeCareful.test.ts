import { expect, test } from 'vitest';
import { Autopilot } from '../src/game/autopilot';
import { Drive } from '../src/game/drive';
import { around, graph, PLACES, town } from './policeSim';

/** A careful driver in normal traffic with the police on: five drives of four minutes. */
test('a careful driver has no heat in 20 minutes', async () => {
  const g = await graph(); let time = 0, metres = 0; const heat: string[] = [], keys = Object.keys(PLACES) as (keyof typeof PLACES)[];
  for (let n = 0; time < 1200 && n < 12; n++) {
    const k = keys[n % 4], w = await town(k), [x, y] = PLACES[k], a = n * 2.4 + .4, s = [g.snap(x, y, { maxCls: 6 })!, g.snap(x + Math.cos(a) * 3000, y + Math.sin(a) * 3000, { maxCls: 6 })!]; s[0] = g.leaving(s[0], s[1]); const route = g.routeVia(s); if (!route || route.length < 1200) continue;
    const d = new Drive({ world: w, graph: g, car: 'camry', mode: 'explore' as never, mission: null, route, dest: { x: s[1].x, y: s[1].y }, density: 'normal', seed: n * 7 + 3, police: { calm: false, stations: [] } }); if (!d.placeAt(s[0])) continue; d.fill(); const pilot = new Autopilot(d); let gone = 0;
    for (let i = 0; i < 30 * 240 && !d.arrived; i++, time += 1 / 30) { d.step(1 / 30, pilot.controls(1 / 30), { wet: 0, night: false }); gone += Math.abs(d.car.vx) / 30; if (i % 90 === 0) await around(w, d.car.x, d.car.y, 700); for (const e of d.events.splice(0)) if (e.t === 'police') heat.push(`${k} ${(i / 30).toFixed(0)}s ${e.what} ${d.police!.heat.why}`); } metres += gone;
  }
  expect(heat).toEqual([]); expect(time).toBeGreaterThanOrEqual(1200); expect(metres).toBeGreaterThan(5000);
}, 400000);
