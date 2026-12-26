import { expect, test } from 'vitest';
import { Traffic, type PlayerState } from '../src/core/traffic';
import { tapers } from '../src/core/tapers';
import { World } from '../src/core/world';
import { steady, steadyWet, trafficAir } from '../src/game/sky/weather';
import type { Weather } from '../src/game/api';
import { loadGraph, loadTile } from './util';

/** Three minutes at BurJuman in one kind of weather. */
async function drive(kind: Weather) {
  const g = await loadGraph(), joints = tapers(g), w = new World(); for (const i of [-1, 0, 1]) for (const j of [0, 1]) w.add(await loadTile(`${i}_${j}`, joints)); const s = g.snap(260, 900)!, e = w.edges.get(s.edge)!, q = w.at(e, s.dir, s.s, 0);
  const p: PlayerState = { pos: { ...w.lanePos(e, s.dir, s.s, 0, 0), lat: 99, lane: -1 }, x: q.x, y: q.y, z: q.z + 40, v: 0, h: q.h, len: 4.8, wid: 1.9, ind: 0 }, tr = new Traffic(w, 7); tr.max = 160; tr.people = 60; tr.density = 'normal'; tr.air = trafficAir(steady(kind), steadyWet(kind)); tr.step(1 / 30, p, true);
  let v = 0, gap = 0, n = 0, m = 0, red = 0, stuck = 0, crash = 0; const moved = new Map<number, number>();
  for (let i = 0; i < 5400; i++) {
    const was = tr.agents.map(a => ({ a, e: a.edge, s: a.s, l: tr.lightFor(a.edge, a.dir) })); tr.step(1 / 30, p); for (const { a, e: from, s: at, l } of was) if (l?.state === 'red' && !a.siren && at + a.len / 2 <= l.s && (a.edge !== from || a.s + a.len / 2 > l.s + .3)) red++;
    if (i % 30) continue; for (const a of tr.agents) { if (a.kind === 'cyclist' || a.tow) continue; if (a.crashed > 0) crash++; if (a.v > 3) { v += a.v; n++; const f = tr.agents.find(o => o !== a && !o.tow && o.edge === a.edge && o.dir === a.dir && o.lane === a.lane && o.s > a.s && o.s - a.s < 60 && !tr.agents.some(z => z !== a && z !== o && z.edge === a.edge && z.dir === a.dir && z.lane === a.lane && z.s > a.s && z.s < o.s)); if (f && f.v > 3) { gap += (f.s - a.s - (f.len + a.len) / 2) / a.v; m++; } moved.set(a.id, i); } else if (i - (moved.get(a.id) ?? i) > 5000) stuck++; }
  }
  return { v: v / n, gap: gap / m, red, stuck, crash, cars: tr.agents.length };
}

test('in a thunderstorm the traffic is slower, keeps more distance and still flows', async () => {
  const dry = await drive('clear'), wet = await drive('storm'); expect(dry.cars).toBeGreaterThan(40); expect(wet.v).toBeLessThan(dry.v * .95); expect(wet.v).toBeGreaterThan(dry.v * .5); expect(wet.gap).toBeGreaterThan(dry.gap * 1.1); expect(wet.red).toBe(0); expect(wet.crash).toBeLessThanOrEqual(dry.crash); expect(wet.stuck).toBeLessThanOrEqual(dry.stuck);
}, 180000);
