import { describe, expect, test } from 'vitest';
import { Between } from '../src/core/between';
import { World } from '../src/core/world';
import { Drive } from '../src/game/drive';
import { loadGraph, loadTile } from './util';

let map: Promise<World> | null = null;
/** Largest jump of a picture against an even movement, metres: your car, and the cars around it as you see them from yours. */
async function ride(hz: number, shown: boolean) {
  const g = await loadGraph(), w = await (map ??= (async () => { const w = new World(); for (const k of ['-4_-6', '-5_-6', '-5_-7']) w.add(await loadTile(k)); return w; })());
  const d = new Drive({ world: w, graph: g, car: 'camry', mode: 'explore' as never, mission: null, route: null, dest: null as never, density: 'normal', maxTraffic: 60 }); expect(d.placeAt(g.snap(-3980, -5900)!)).toBe(true); d.fill(); d.car.vx = 33;
  const env = { wet: 0, night: false }, keep = { steer: 0, throttle: .35, brake: 0, handbrake: false }, was = new Map<object, { x: number; y: number }>(); let own = 0, others = 0, seen = 0, lx = d.car.x, ly = d.car.y, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < hz * 2; i++) {
    const dt = (1 + (rnd() - .5) * .06) / hz; d.step(dt, keep, env); d.events.length = 0; if (shown) d.show(); const c = d.car, dx = c.x - lx, dy = c.y - ly; lx = c.x; ly = c.y;
    if (i > hz / 10) own = Math.max(own, Math.abs(Math.hypot(dx, dy) - c.speed * dt));
    for (const a of d.traffic.agents) { const o = was.get(a); if (o && i > hz / 10 && a.v > 5 && !a.loose && !a.tow && Math.hypot(a.x - c.x, a.y - c.y) < 120) { others = Math.max(others, Math.abs(Math.hypot(a.x - o.x, a.y - o.y) - a.v * dt)); seen++; } was.set(a, { x: a.x, y: a.y }); }
  }
  return { own, others, seen };
}
describe('pictures between two steps', () => {
  test('at 120 km/h your car and the others move evenly on the screen, at 60, 120 and 144 pictures a second', async () => {
    for (const hz of [60, 120, 144]) { const raw = await ride(hz, false), now = await ride(hz, true); expect(now.seen).toBeGreaterThan(200); expect(raw.others).toBeGreaterThan(.4); if (hz > 60) expect(raw.own).toBeGreaterThan(.2); expect(now.own, `${hz} own`).toBeLessThan(.02); expect(now.others, `${hz} others`).toBeLessThan(.06); }
  }, 60000);
  test('the simulation never sees the shown places, a thing that was put elsewhere stays there', () => {
    const b = new Between(['x', 'y', 'z', 'h']), t = { x: 0, y: 0, z: 0, h: 3.1 }; b.before([t]); t.x = 1; t.h = -3.1; b.show([t], .5); expect(t.x).toBeCloseTo(.5); expect(Math.abs(t.h)).toBeGreaterThan(3.1); b.back(); expect(t).toEqual({ x: 1, y: 0, z: 0, h: -3.1 });
    b.show([t], .5); t.x = 700; b.back(); expect(t.x).toBe(700); b.show([t], .5); expect(t.x).toBe(700);
  });
});
