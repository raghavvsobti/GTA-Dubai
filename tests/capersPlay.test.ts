/** Capers played from the first word to the last, by a driver who knows the idea of each one. */
import { appendFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import { CAMEL, oval } from '../src/game/capers/camel';
import { KEY } from '../src/game/capers/key';
import { free } from '../src/game/capers/lot';
import { NIGHT } from '../src/game/capers/night';
import { RACE } from '../src/game/capers/race';
import { LOST, RESCUE } from '../src/game/capers/rescue';
import { DUCK } from '../src/game/capers/duck';
import { METRO } from '../src/game/capers/metro';
import { PARTY } from '../src/game/capers/party';
import { RIDDLES, TREASURE } from '../src/game/capers/treasure';
import { CAMEL_AT } from '../src/game/capers/sites';
import { TAIL } from '../src/game/capers/tail';
import { placeOn, planLap } from '../src/game/play/track';
import { Bench, still, to } from './capersBench';
import { NEEDS } from '../src/render/caperNeeds';
import { Counter } from './capersDraw';
import { loadGraph, Tiles } from './util';

let g: RoadGraph; const draws = new Counter(); beforeAll(async () => { g = await loadGraph(); Bench.eye = b => draws.see(b); });
/** Played first, counted here: the budget is 15 draw calls for the things of a caper. */
afterAll(() => { if (process.env.CAPER_LOG) appendFileSync(process.env.CAPER_LOG, JSON.stringify([...draws.most]) + '\n'); if (process.env.CAPER_LOG) appendFileSync(process.env.CAPER_LOG + '.built', JSON.stringify([...draws.built].map(([k, s]) => [k, [...s].sort()])) + '\n'); for (const [id, n] of draws.most) expect(n, id).toBeLessThanOrEqual(15); /* nothing is built during the drive: the start card has it all */ for (const [id, s] of draws.built) expect([...s].filter(k => !NEEDS[id]?.includes(k)), id).toEqual([]); });
const tell = (b: Bench) => { const s = report(b); if (process.env.CAPER_LOG) appendFileSync(process.env.CAPER_LOG, s + '\n'); return s; }, report = (b: Bench) => JSON.stringify({ id: b.def.id, t: Math.round(b.r.t), over: b.r.over && [b.r.over.won, b.r.over.stars, b.r.over.bonus], task: b.r.task?.[0], low: +b.low.toFixed(2), v: b.r.meter?.v, at: [Math.round(b.r.car.x), Math.round(b.r.car.y), +b.r.car.vx.toFixed(1)], goal: b.r.goal?.name[0], heard: b.heard });

describe('capers of the road', () => {
  test('the tail: somebody who stays in the middle is never seen', () => {
    const b = new Bench(g, TAIL), way: { x: number; y: number }[] = []; const r = b.play({ max: 700, each: r => { if (r.choice) r.answer(0); const G = r.goal; if (G) { const e = way[way.length - 1]; if (!e || Math.hypot(G.x - e.x, G.y - e.y) > 3) way.push({ x: G.x, y: G.y }); } }, change: (r, c) => { const G = r.goal; if (!G) return still; const d = r.far(G); if (Math.floor(r.t * 60) % 150 === 0) { const e = way.at(-1)!, f = way.at(-3); b.chase(G, f && Math.atan2(e.y - f.y, e.x - f.x)); } return d < 30 ? still : d < 44 && r.car.speed > (d - 30) * .7 ? { ...c, throttle: 0, brake: .4 } : c; } });
    tell(b); expect(r.over?.won).toBe(true); expect(r.t).toBeLessThan(560);
  }, 200000);
  test('the night market: three hot dinners', () => {
    const b = new Bench(g, NIGHT); let asked = 0; const r = b.play({ max: 700, each: r => { if (r.choice) { asked++; r.answer(0); } }, hands: undefined, change: (r, c) => {
      const w = r.task?.[0] ?? '', k = w.includes('blue cat') ? 'cat' : w.includes('teapot') ? 'teapot' : w.includes('umbrella') ? 'umbrella' : ''; if (r.goal || !k) return c; const p = r.props.filter(q => q.kind === k && q.on).sort((a, b) => r.far(a) - r.far(b))[0]; if (!p) return still; const d = r.far(p); if (d < 6.4) return still; const q = r.g.lane(p.x, p.y); return to(r, q.x, q.y, Math.min(6, 1 + d * .2)); } });
    tell(b); expect(asked).toBe(1); expect(r.over?.won).toBe(true);
  }, 200000);
  test('the key: slow over the humps, a horn for the gull', () => {
    const b = new Bench(g, KEY); const r = b.play({ max: 700, each: r => { const q = r.props.find(p => p.kind === 'gull'); b.toot = !!q?.on && (q.z ?? 99) - r.car.z < 8 && Math.floor(r.t * 2) % 2 === 0; }, change: (r, c) => { const h = r.props.filter(p => p.kind === 'hump').find(p => r.far(p) < 34 && Math.abs(r.side(p)) < 1.2); const v = r.car.vx; return h && v > 2.2 && v > 2 + Math.max(0, r.far(h) - 8) * .35 ? { ...c, throttle: 0, brake: .5 } : c; } });
    tell(b); expect(r.over?.won).toBe(true);
  }, 200000);
});
describe('capers of closed places', () => {
  test('the camel track is free ground', () => { const { lot } = CAMEL_AT, f = free(new Tiles(null).world([`${Math.floor(lot.x / 1000)}_${Math.floor(lot.y / 1000)}`]), lot); expect(f).not.toBeNull(); expect(f!.hi - f!.lo).toBeLessThan(2); });
  test('the race: one lap, and Rico needs a lift', () => {
    const b = new Bench(g, RACE); const C = b.r.g.circuit!()!, P = planLap(C, b.r.car.spec); const r = b.play({ max: 500, hands: r => { const c = r.car, q = placeOn(C, c.x, c.y), i = Math.round((q.s + 6 + c.speed * .75) / C.step) % C.n; let v = P.v[Math.round((q.s + c.speed * .3) / C.step) % C.n] * .82; if (r.goal) { const d = r.far(r.goal); if (d < 12) return still; v = Math.min(v, Math.sqrt(2 * 5 * Math.max(0, d - 9)) + 1); } const h = C.h[i], rico = r.props.find(p => p.kind === 'car') ?? { x: 0, y: 0 }, near = r.far(rico) < 40 && Math.abs(r.side(rico)) < 1.6 ? (placeOn(C, rico.x, rico.y).side > 0 ? -2.8 : 2.8) : 0; return to(r, C.x[i] - Math.sin(h) * near, C.y[i] + Math.cos(h) * near, v); } });
    console.error(tell(b), P.time); expect(r.over?.won).toBe(true); expect(r.over!.bonus).toBe(true);
  }, 200000);
  test('the camels: beside the leader, then behind number 7', () => {
    const b = new Bench(g, CAMEL); const r = b.play({ max: 400, hands: r => { const l = r.props.filter(p => p.kind === 'camel'), t = r.t; if (t < 3.2) return still; const solo = r.goal?.name[0] === 'number 7'; if (!solo) { const c = r.car, s = l[0].n.s, me = oval(s + 1, 18), p = r.spot(me.x, me.y), o = oval(s + 9, 18), q = r.spot(o.x, o.y, o.h), gap = (p.x - c.x) * Math.cos(q.h) + (p.y - c.y) * Math.sin(q.h); return to(r, q.x, q.y, Math.max(0, Math.min(16, 9.5 + gap * .6))); } const s = l[1], d = r.far(s); return d < 9 ? still : to(r, s.x, s.y, Math.min(9, 1 + d * .3)); } });
    tell(b); expect(r.over?.won).toBe(true);
  }, 200000);
  test('the storm: the horn finds them, the rope pulls them', () => {
    const b = new Bench(g, RESCUE); let hold = 0, tx = LOST[0]; const r = b.play({ max: 900, each: r => { b.toot = r.task?.[0].startsWith('Press the horn') === true && Math.floor(r.t * 10) % 50 < 3; const w = r.goal; if (w && !w.name[0].includes('camp')) tx = { ...tx, x: w.x, y: w.y }; }, hands: r => {
      const w = r.task?.[0] ?? '', c = r.car; if (w.startsWith('The rope')) { hold += 1 / 60; const p = r.props.find(p => p.kind === 'car' && r.far(p) < 16)!; const a = p ? Math.atan2(c.y - p.y, c.x - p.x) : c.heading; return to(r, c.x + Math.cos(a) * 9, c.y + Math.sin(a) * 9, 2.6); } const G = r.goal && r.goal.r ? r.goal : tx, d = r.far(G), camp = w.startsWith('Lead'); return d < (camp ? 10 : 7.6) ? still : to(r, G.x, G.y, Math.min(camp ? 6.4 : 11, .8 + d * .3)); } });
    console.error(tell(b), hold); expect(r.over?.won).toBe(true);
  }, 200000);
});
describe('capers with a search', () => {
  test('the treasure: two places, one car', () => {
    const b = new Bench(g, TREASURE); let set = -1; const r = b.play({ max: 760, each: r => { const n = r.count?.n ?? 0; if (n < 2 && n !== set && r.t > 1) { set = n; b.chase(n ? RIDDLES.abra : RIDDLES.fort); } const at = n ? RIDDLES.abra : RIDDLES.fort, near = n >= 2 || r.far(at) < 45; b.toot = near && r.car.speed < 1 && Math.floor(r.t * 2) % 4 === 0; }, change: (r, c) => { const n = r.count?.n ?? 0; return n >= 2 || r.far(n ? RIDDLES.abra : RIDDLES.fort) < 45 ? still : c; } }); const s = tell(b); expect(r.over?.won, s).toBe(true); expect(r.t).toBeLessThan(560);
  }, 200000);
  test('Omar takes the metro', () => { const b = new Bench(g, METRO), r = b.play({ max: 900 }), s = tell(b); expect(r.over?.won, s).toBe(true); }, 300000);
  test('the surprise party', () => { const b = new Bench(g, PARTY), r = b.play({ max: 900, each: r => { if (r.choice && r.choice.left < 8) r.answer(0); } }), s = tell(b); expect(r.over?.won, s).toBe(true); }, 300000);
  test('seven ducklings', () => { const b = new Bench(g, DUCK), r = b.play({ max: 900, change: (r, c) => { const d = r.goal && r.far(r.goal); if (d !== null && d < 26 && r.goal!.name[0] !== undefined && r.count!.n < 6) return r.car.speed > 3 ? { ...c, throttle: 0, brake: .5 } : d < 5 ? still : r.car.speed < 2.2 ? { ...c, throttle: .25, brake: 0, handbrake: false } : { ...c, throttle: 0 }; return r.car.speed > 8 ? { ...c, throttle: 0 } : c; } }), s = tell(b); expect(r.over?.won, s).toBe(true); }, 300000);
});
