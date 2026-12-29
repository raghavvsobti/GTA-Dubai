import { expect, test } from 'vitest';
import type { Body } from '../src/core/person';
import { Person } from '../src/core/person';
import { Traffic, type PlayerState } from '../src/core/traffic';
import { halfAt } from '../src/core/tapers';
import { Down } from '../src/game/foot/down';
import { loadWorld } from './util';

const dice = (s: number) => () => { s = s * 1664525 + 1013904223 >>> 0; return s / 4294967296; };
const DT = 1 / 30, far: PlayerState = { pos: null, x: 476, y: 338, z: -50, v: 0, h: 0, len: 4.5, wid: 1.8, ind: 0 };
const bodies = (t: Traffic, p: Person): Body[] => t.near(p.x, p.y).filter(b => b.id > 0).map(b => ({ x: b.x, y: b.y, z: b.z, h: b.h, len: b.len, wid: b.wid, v: b.v, kind: b.kind, of: b }));
/** Somebody steps out right in front of cars that drive. gap = seconds before the car is there. */
async function stepOut(strikes: boolean, gap: number) {
  const w = await loadWorld(['0_0', '0_1', '1_0', '1_1', '-1_0', '-1_1', '0_-1', '1_-1', '-1_-1']), t = new Traffic(w, 7), p = new Person(w); t.density = 'peak'; t.people = 0; t.strikes = strikes; t.eye = { x: 471, y: 333, h: 0 }; t.step(DT, far, true); const got: { v: number; blow: string; own: boolean }[] = []; let closest = 9; const used = new Set<number>();
  for (let k = 0, i = 0; k < 40 && i < 30 * 400; i++) { t.guests.update(w, null); t.step(DT, far); const a = t.agents.find(a => a.v > 9 && a.id > 0 && !a.tow && !used.has(a.id) && Math.hypot(a.x - 471, a.y - 333) < 350); if (!a) continue; k++; used.add(a.id); /* every second one is in a hurry */ if (k % 2) a.v = 62 / 3.6; const D = new Down(), g = a.len / 2 + a.v * gap + 1, x = a.x + Math.cos(a.h) * g, y = a.y + Math.sin(a.h) * g; p.place(x, y, a.z, a.h + 1.57); let hit = false; for (let n = 0; n < 60 && !hit; n++) { t.guests.update(w, { x: p.x, y: p.y, z: p.z, h: p.h, v: 0 }); t.step(DT, far); if (D.step(p, DT, bodies(t, p))) { hit = true; got.push({ v: D.last.kmh, blow: D.last.blow, own: D.last.of === a }); expect(D.last.of!.v * 3.6).toBeLessThan(D.last.kmh * .5); } const c = Math.cos(a.h), s = Math.sin(a.h); closest = Math.min(closest, Math.abs((p.x - a.x) * c + (p.y - a.y) * s) - a.len / 2); } if (!hit) got.push({ v: 0, blow: 'none', own: true }); }
  return { got, closest };
}
test('who steps right in front of a fast car is hit, and nobody is as long as the rule is off', async () => { const on = await stepOut(true, .15), off = await stepOut(false, .15); console.log(JSON.stringify(on.got.map(g => Math.round(g.v)))); expect(on.got.length).toBeGreaterThan(15); expect(on.got.filter(g => g.blow !== 'none').length / on.got.length).toBeGreaterThan(.8); expect(on.got.some(g => g.blow === 'down')).toBe(true); expect(on.got.some(g => g.blow === 'end')).toBe(true); expect(off.got.every(g => g.blow === 'none')).toBe(true); }, 160000);
test('with two and a half seconds to see you, drivers stop', async () => { const r = await stepOut(true, 2.5); expect(r.got.filter(g => g.own /* another one may be nearer */ && (g.blow === 'down' || g.blow === 'end')).length).toBe(0); }, 160000);
test('ordinary walking over the roads for minutes does not end in the hospital', async () => {
  const w = await loadWorld(['0_0', '0_1', '1_0', '1_1', '-1_0', '-1_1', '0_-1', '1_-1', '-1_-1']), t = new Traffic(w, 3), rnd = dice(3), p = new Person(w), D = new Down(); t.density = 'normal'; t.people = 0; t.strikes = true; const roads = [...w.edges.values()].filter(e => e.cls >= 3 && e.cls <= 6 && e.len > 40 && !e.o.some(o => Math.abs(o) > .3) && Math.hypot(e.x[0] - 471, e.y[0] - 333) < 260); let end = 0, down = 0, walks = 0; t.eye = { x: 471, y: 333, h: 0 }; t.step(DT, far, true);
  for (let k = 0; k < 110; k++) { const e = roads[Math.floor(rnd() * roads.length)], s = 10 + rnd() * (e.len - 20), m = w.at(e, 1, s, halfAt(e, s, 1) + 1); if (!p.free(m.x, m.y, m.z)) continue; p.place(m.x, m.y, m.z, m.h); walks++; D.t = -1; const q = w.at(e, 1, s, -halfAt(e, s, -1) - 1.2), a = Math.atan2(q.y - m.y, q.x - m.x); for (let i = 0; i < 30 * 14; i++) { t.eye = { x: p.x, y: p.y, h: a }; t.guests.update(w, { x: p.x, y: p.y, z: p.z, h: p.h, v: p.v }); t.step(DT, far); const b = bodies(t, p); if (D.step(p, DT, b)) { if (D.t === 0) { if (D.last.blow === 'end') end++; else down++; } continue; } p.step(DT, { x: Math.cos(a), y: Math.sin(a), run: false }, b); } }
  console.log({ walks, down, end }); expect(walks).toBeGreaterThan(35); expect(end).toBeLessThanOrEqual(1); expect(down).toBeLessThanOrEqual(4);
}, 160000);
