import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { World } from '../src/core/world';
import { Autopilot } from '../src/game/autopilot';
import { P } from '../src/game/content';
import { Drive } from '../src/game/drive';
import { loadGraph, loadTile } from './util';

/** Whole journeys on the real map: car physics, traffic, guidance and rules together, with tiles loaded and dropped as in the game. */
async function drive(from: { x: number; y: number }, to: { x: number; y: number }) {
  const g = await loadGraph(), man = JSON.parse(readFileSync('public/world/manifest.json', 'utf8')), have = new Set<string>(man.tiles); for (const q of man.salik) for (const e of q.edges) g.tolls.set(e, q.name);
  const a = g.snap(from.x, from.y)!, b = g.snap(to.x, to.y)!, route = g.route(a, b)!, w = new World(); let most = 0;
  const near = async (x: number, y: number) => {
    for (let i = Math.floor((x - 700) / 1000); i <= Math.floor((x + 700) / 1000); i++) for (let j = Math.floor((y - 700) / 1000); j <= Math.floor((y + 700) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !w.tiles.has(k)) w.add(await loadTile(k)); }
    for (const k of [...w.tiles.keys()]) { const [i, j] = k.split('_').map(Number); if (Math.hypot(i * 1000 + 500 - x, j * 1000 + 500 - y) > 2600) w.remove(k); } most = Math.max(most, w.tiles.size);
  };
  await near(a.x, a.y); const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'navigate', mission: null, route, dest: { x: b.x, y: b.y }, density: 'normal', maxTraffic: 70 }); expect(d.placeAt(a)).toBe(true); d.fill();
  const ap = new Autopilot(d); for (let n = 1; d.t < 1200 && !d.arrived; n++) { d.step(1 / 30, ap.controls(1 / 30), { wet: 0, night: false }); d.events.length = 0; if (n % 30 === 0) await near(d.car.x, d.car.y); }
  return { d, route, most, left: Math.hypot(d.car.x - b.x, d.car.y - b.y) };
}
test('after a missed exit the new route starts on the road you are on, not on the exit beside it', async () => {
  // Sheikh Zayed Road at the Marina exit: the slip road runs 6 m beside the outer lane.
  const g = await loadGraph(), w = new World(); for (const k of ['-16_-19', '-15_-19', '-16_-18']) w.add(await loadTile(k)); const h = -2.34, b = g.snap(P.marina.x, P.marina.y)!;
  for (const [x, y] of [[-15597.1, -18384.1], [-15643.7, -18431.9], [-15719.1, -18509.1]]) {
    const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'navigate', mission: null, route: null, dest: { x: b.x, y: b.y }, density: 'empty' }); d.car.place(x, y, h, 5); d.step(1 / 30, { steer: 0, throttle: 0, brake: 0, handbrake: false }, { wet: 0, night: false });
    expect(d.pos!.edge.cls).toBe(0); expect(d.pos!.edge.lf).toBeGreaterThan(3); d.replan(); expect(d.route!.arcs[0] >> 1).toBe(d.pos!.edge.id);
  }
});
describe('whole journeys', () => {
  for (const [name, a, b] of [['Al Karama to Burj Khalifa', P.karama, P.burj], ['BurJuman to Dubai Mall', P.burjuman, P.mall]] as const) test.concurrent(name, async () => {
    const { d, route, most, left } = await drive(a, b), s = d.monitor.skills();
    expect(route.length).toBeGreaterThan(7000); expect(route.length).toBeLessThan(12000); expect(d.arrived).toBe(true); expect(left).toBeLessThan(80); expect(d.reroutes).toBe(0); expect(most).toBeLessThanOrEqual(30);
    expect(s.speed).toBeGreaterThan(90); expect(s.signals).toBe(100); expect(s.route).toBeGreaterThan(90);
  }, 100000);
});
