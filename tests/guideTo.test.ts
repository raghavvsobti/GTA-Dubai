import { expect, test } from 'vitest';
import { tapers } from '../src/core/tapers';
import { World } from '../src/core/world';
import { Drive } from '../src/game/drive';
import { startFor } from '../src/game/explore';
import { loadGraph, loadTile } from './util';

/** Explore Dubai: a goal from the map shows the way. The car stays where it is, the drive goes on. */
test('a running drive takes a goal, says the way and lets it go again', async () => {
  const g = await loadGraph(), joints = tapers(g), w = new World(), a = g.snap(-5346, -7489)!; for (let i = -7; i <= -4; i++) for (let j = -9; j <= -6; j++) try { w.add(await loadTile(`${i}_${j}`, joints)); } catch { /* sea */ }
  const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'explore', mission: null, route: null, dest: null, density: 'empty' }); expect(d.placeAt(a)).toBe(true); d.belt = true;
  const step = (s: number) => { for (let i = 0; i < s * 30; i++) d.step(1 / 30, { steer: 0, throttle: .3, brake: 0, handbrake: false }, { rain: 0, wet: 0, night: false } as never); };
  step(2); expect(d.nav).toBeNull(); const at = [d.car.x, d.car.y, d.car.vx], goal = g.snap(-2650, -5300)!, r = g.routes(a, goal, {})[0]; expect(r.length).toBeGreaterThan(2000);
  d.guide(r, { x: goal.x, y: goal.y }); expect([d.car.x, d.car.y, d.car.vx]).toEqual(at); expect(d.route).toBe(r); d.events.length = 0; step(3); expect(d.nav!.now.remaining).toBeGreaterThan(1500); expect(d.nav!.now.offRoute).toBe(false); expect(d.arrived).toBe(false);
  d.guide(null, null); step(1); expect(d.nav).toBeNull(); expect(d.route).toBeNull(); expect(d.arrived).toBe(false);
});

test('a goal chosen before the drive is never the place where the car stands', () => {
  const karama = { x: 460, y: 330 }, burj = { x: -2650, y: -5300 }, home = { x: 900, y: 500 };
  expect(startFor(karama, burj, [burj, karama])).toBe(burj); expect(startFor(karama, karama, [burj, karama])).toBe(burj); expect(startFor(karama, home, [burj, karama])).toBe(burj); expect(startFor(burj, burj, [burj, karama])).toBe(karama);
});
