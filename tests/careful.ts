import { readFileSync } from 'node:fs';
import { expect } from 'vitest';
import { Autopilot } from '../src/game/autopilot';
import { Drive } from '../src/game/drive';
import { Shift, windowFor } from '../src/game/shift';
import type { Mission } from '../src/game/api';
import { tapers } from '../src/core/tapers';
import { World } from '../src/core/world';
import { loadGraph, loadTile } from './util';

/** A careful driver in the real streets: the limit, the lights, a stop at each door. Without other traffic, so that the time is the same in every run. */
export async function careful(m: Mission, seed: number, skip = false) {
  const g = await loadGraph(), joints = tapers(g), have = new Set<string>(JSON.parse(readFileSync("public/world/manifest.json", "utf8")).tiles), w = new World();
  const near = async (x: number, y: number) => { for (let i = Math.floor((x - 700) / 1000); i <= Math.floor((x + 700) / 1000); i++) for (let j = Math.floor((y - 700) / 1000); j <= Math.floor((y + 700) / 1000); j++) { const k = `${i}_${j}`; if (have.has(k) && !w.tiles.has(k)) w.add(await loadTile(k, joints)); } };
  const pts = [m.from, ...m.via ?? [], m.to], s = pts.map(p => g.snap(p.x, p.y)!); s[0] = g.leaving(s[0], s[1]); const route = g.routeVia(s)!;
  await near(s[0].x, s[0].y); const d = new Drive({ world: w, graph: g, car: 'sunny', mode: m.mode, mission: m, route, dest: { x: s.at(-1)!.x, y: s.at(-1)!.y }, via: s.slice(1, -1).map(q => ({ x: q.x, y: q.y })), collect: !skip, density: 'empty', seed }); expect(d.placeAt(s[0])).toBe(true); d.fill();
  const shift = new Shift(s.slice(1, -1).map(q => ({ x: q.x, y: q.y })), windowFor(route.time, s.length - 1), m.rates), pilot = new Autopilot(d), found: string[] = [];
  let t = 0; for (let n = 0; n < 30 * 420 && !d.arrived; n++, t += 1 / 30) {
    d.step(1 / 30, pilot.controls(1 / 30), { wet: 0, night: false }); if (!skip && shift.step(1 / 30, d.car.x, d.car.y, d.car.vx)) d.collected();
    for (const e of d.events.splice(0)) if (e.t === 'finding') { shift.spoil(); found.push(`${Math.round(t)}s ${e.f.det}`); }
    if (n % 150 === 0) await near(d.car.x, d.car.y);
  }
  if (d.arrived) shift.arrive(); return { time: Math.round(t), metres: Math.round(route.length), arrived: d.arrived, pay: shift.pay().pay, found };
}

