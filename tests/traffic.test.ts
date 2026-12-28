import { describe, expect, test } from 'vitest';
import { crowd } from '../src/core/walkers';
import { MODELS } from '../src/core/models';
import { Traffic, type Agent, type PlayerState } from '../src/core/traffic';
import { boxHit, inside } from '../src/core/vehicle';
import { angle, laneCentre, World } from '../src/core/world';
import { tapers } from '../src/core/tapers';
import { P } from '../src/game/content';
import { Drive } from '../src/game/drive';
import { loadGraph, loadTile } from './util';

/** Numbers of the high quality tier, see TIERS in src/render/scene.ts. */
const CARS = 160, PEOPLE = 110;
/** The map as the game loads it, with tapers where the lane count changes. */
const joints = tapers(await loadGraph());
async function around(x: number, y: number) { const w = new World(); for (let i = Math.floor((x - 900) / 1000); i <= Math.floor((x + 900) / 1000); i++) for (let j = Math.floor((y - 900) / 1000); j <= Math.floor((y + 900) / 1000); j++) await loadTile(`${i}_${j}`, joints).then(t => w.add(t)).catch(() => {}); return w; }
/** You look along the road from a place beside the lanes, so nobody has to go round you. */
async function scene(x: number, y: number, cars = CARS, people = PEOPLE, motorway = false, seed = 7) {
  const g = await loadGraph(), w = await around(x, y), s = g.snap(x, y, motorway ? { maxCls: 0 } as never : undefined)!, e = w.edges.get(s.edge)!, q = w.at(e, s.dir, s.s, 0), p = { pos: { ...w.lanePos(e, s.dir, s.s, 0, 0), lat: 99, lane: -1 }, x: q.x, y: q.y, z: q.z + 40, v: 0, h: q.h, len: 4.8, wid: 1.85, ind: 0 } as unknown as PlayerState;
  const tr = new Traffic(w, seed); tr.max = cars; tr.people = people; tr.density = 'normal'; tr.step(1 / 30, p, true); return { tr, w, p };
}
const PLACES: [name: string, x: number, y: number, ahead: number, people: number, motorway?: boolean][] = [['BurJuman', 260, 900, 8, 90], ['Al Karama', 460, 330, 8, 90], ['Deira clock tower', 0, 0, 8, 90], ['Sheikh Zayed Road at Trade Centre', -1208, -2274, 15, 0, true], ['Dubai Marina', -16115, -18647, 0, 90], ['Al Quoz', -5866, -8364, 0, 0]];

describe('three minutes of traffic as the high tier shows it', () => {
  test.each(PLACES)('%s', async (_, x, y, wantAhead, wantPeople, motorway) => {
    const { tr, w, p } = await scene(x, y, CARS, PEOPLE, motorway), deep = new Set<string>(), bad: string[] = []; let ahead = 0, n = 0, off = 0, lanes = 0, people = 0, wrong = 0, looks = 0, seen = new Map(tr.agents.map(a => [a.id, [a.x, a.y]]));
    for (let i = 0; i < 5400; i++) {
      const was = tr.agents.map(a => ({ a, e: a.edge, s: a.s, l: tr.lightFor(a.edge, a.dir) })); tr.step(1 / 30, p);
      for (const { a, e, s, l } of was) if (l?.state === 'red' && !a.siren && s + a.len / 2 <= l.s && (a.edge !== e || a.s + a.len / 2 > l.s + .3)) bad.push(`${a.id} ran a red light`);
      const now = new Map(tr.agents.map(a => [a.id, [a.x, a.y]])), close = ([ax, ay]: number[]) => Math.hypot(ax - p.x, ay - p.y) < 170; if (i > 20) { for (const [id, q] of now) if (!seen.has(id) && close(q)) bad.push(`${id} came out of nothing`); for (const [id, q] of seen) if (!now.has(id) && close(q)) bad.push(`${id} vanished`); } seen = now; if (i % 10) continue;
      const A = tr.agents; n++; for (let a = 0; a < A.length; a++) {
        const u = A[a], dx = u.x - p.x, dy = u.y - p.y, d = Math.hypot(dx, dy); if (d < 250 && d > 3 && Math.abs(angle(Math.atan2(dy, dx) - p.h)) < .6) ahead++; if (!u.changing && !u.tow && u.v > 2 && u.s > 12 && u.edge.len - u.s > 18) { lanes++; if (Math.abs(u.lat - laneCentre(u.edge, u.dir, u.lane) - tr.ways.aside(u.edge, u.dir, u.lane, u.s)) > .7) off++; }
        for (let b = a + 1; b < A.length; b++) { const v = A[b]; if (u.tow === v || v.tow === u || Math.abs(u.x - v.x) + Math.abs(u.y - v.y) > 20 || Math.abs(u.z - v.z) > 2) continue; const o = boxHit(u.x, u.y, u.h, u.len, u.wid, v.x, v.y, v.h, v.len, v.wid); if (o && o.d > .6) deep.add(`${u.kind} ${u.id} and ${v.kind} ${v.id} at ${u.x.toFixed(0)}, ${u.y.toFixed(0)}`); }
      }
      if (i % 60 === 0) for (const q of tr.peds) { people++; if (q.cross) continue; looks++; if (w.buildingsNear(q.x, q.y).some(({ t, b }) => inside(b.rings[0], q.x - t.ox, q.y - t.oy)) || w.parked.blocked(q.x, q.y, .1) || w.edgesNear(q.x, q.y).some(e => { if (e.cls > 7) return false; const r = w.project(e, q.x, q.y); return Math.abs(r.lat) < e.hw - .3 && r.s > .5 && r.s < e.len - .5 && Math.abs(w.at(e, 1, r.s, r.lat).z - q.z) < 2; })) wrong++; }
    }
    expect([...deep]).toEqual([]); expect(bad).toEqual([]); expect(tr.agents.filter(a => a.wait > 120).map(a => `${a.kind} ${a.id} waits ${a.wait.toFixed(0)} s`)).toEqual([]);
    expect(off / lanes).toBeLessThan(.01); expect(ahead / n).toBeGreaterThanOrEqual(wantAhead); expect(people / 90).toBeGreaterThanOrEqual(wantPeople); expect(wrong / looks).toBeLessThan(.003);
  }, 180000);
});

describe('what drives and walks here', async () => {
  const { tr, p } = await scene(460, 330), g = await loadGraph(), step = (T: Traffic, q: PlayerState, n: number, f?: (i: number) => void) => { for (let i = 0; i < n; i++) { T.step(1 / 30, q); f?.(i); } };
  test('vehicles have the true size of the table, and use the road classes of their row', () => {
    const seen = new Set<number>(), wrong: string[] = []; step(tr, p, 5400, i => { if (i % 60) return; for (const a of tr.agents) { if (a.tow) continue; seen.add(a.model); const m = MODELS[a.model]; if (!m) { wrong.push(`${a.kind} without a model`); continue; } if (m.kind !== a.kind || Math.abs(a.len + (a.rear?.len ?? 0) - m.len) > .01 || a.wid !== m.wid) wrong.push(`${m.id} is ${a.len} by ${a.wid}`); if (m.roads && a.s < 1 && a.edge.cls > m.roads[1] + 1) wrong.push(`${m.id} on class ${a.edge.cls}`); } });
    expect([...new Set(wrong)]).toEqual([]); const from = (kind: string) => [...seen].filter(i => MODELS[i].kind === kind).length; expect(from('suv')).toBeGreaterThanOrEqual(5); expect(from('sedan')).toBeGreaterThanOrEqual(4); expect([...seen].some(i => MODELS[i].kind === 'bus')).toBe(true); expect([...seen].some(i => MODELS[i].kind === 'van')).toBe(true); expect(seen.size).toBeGreaterThanOrEqual(18);
  }, 120000);
  test('people cross while the light lets them, and never step out in front of a car that drives', async () => {
    const { tr, w, p } = await scene(1057, 3777), was = new Map<object, boolean>(); let starts = 0; const bad: string[] = [];
    step(tr, p, 3600, () => { for (const q of tr.peds) { const on = !!q.cross && q.waitT < 0; if (on && !was.get(q)) { starts++; const e = w.edges.get(q.cross!.edge)!; for (const d of [1, -1] as const) { const l = tr.lightFor(e, d); if (l && l.state === 'green' && l.s > 0 && Math.abs((d === 1 ? q.cross!.s : e.len - q.cross!.s) - l.s) < 12) bad.push(`green for cars on ${e.id}`); } } was.set(q, on); } });
    expect(starts).toBeGreaterThan(5); expect(bad).toEqual([]);
  }, 120000);
  test('trucks keep out of a road in the hours of its ban', async () => {
    const SPOTS = [[-1208, -2274], [-3980, -5900], [-9946, -14600]], run = async (hour: number) => { let all = 0; for (const [x, y] of SPOTS) all += await at(hour, x, y); return all; }, at = async (hour: number, x: number, y: number) => { const s = await scene(x, y, CARS, 0, true); s.tr.names = g.names; s.tr.clock = { hour, day: 2 }; s.tr.agents.length = 0; s.tr.step(1 / 30, s.p, true); let n = 0; step(s.tr, s.p, 1800, i => { if (i % 30) return; for (const a of s.tr.agents) if (MODELS[a.model]?.ban === 'truck' && a.edge.name >= 0 && /^Sheikh Zayed Road/.test(g.names[a.edge.name][0])) n++; }); return n; };
    expect(await run(12)).toBe(0); expect(await run(2)).toBeGreaterThan(0);
  }, 240000);
  test('the same seed gives the same cars and people', async () => {
    const run = async () => { const s = await scene(260, 900); step(s.tr, s.p, 900); return [s.tr.agents.map(a => [a.id, a.x, a.y, a.h]), s.tr.peds.map(q => [q.x, q.y, q.h])]; };
    expect(await run()).toEqual(await run());
  }, 120000);
  test('a car turns through a corner without a jump', async () => {
    const { tr, p } = await scene(460, 330, CARS, 0), far: string[] = []; let turns = 0; step(tr, p, 60);
    for (let i = 0; i < 1800; i++) { const was = tr.agents.filter(a => !a.tow).map(a => ({ a, x: a.x, y: a.y, e: a.edge })); tr.step(1 / 30, p); for (const { a, x, y, e } of was) { if (a.edge !== e) turns++; const d = Math.hypot(a.x - x, a.y - y); if (d > a.v / 30 + 1.3 && d < 200) far.push(`${a.kind} ${d.toFixed(1)} m on ${e.id}`); } }
    expect(turns).toBeGreaterThan(300); expect(far).toEqual([]);
  }, 120000);
  test('whoever waits at a give way line gets a turn, however busy the road is', async () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { tr, w, p } = await scene(460, 330, CARS, 0, false, seed); tr.density = 'jam'; const e = w.edges.get(190399)!, on = [190368, 190367, 190174].map(id => ({ edge: w.edges.get(id)!, dir: -1 as const, turn: id === 190368 ? -1.5 : 0 })), s = e.len - tr.ways.hold(e, 1) - 2.7, q = w.at(e, 1, s, laneCentre(e, 1, 0));
      Object.assign(p, { ...q, pos: w.lanePos(e, 1, s, laneCentre(e, 1, 0), 0) }); step(tr, p, 900); let wait = 0; while (wait < 60 && !tr.way(e, 1, 0, on, e.len - s, p, wait)!.free) { tr.step(1 / 30, p); wait += 1 / 30; } expect(wait, `seed ${seed}`).toBeLessThan(20);
      expect(Math.max(...tr.agents.filter(a => a.claims[0] && !a.claims[0].sig && a.claims[0].start - a.odo < 3).map(a => a.wait), 0)).toBeLessThan(60);
    }
  }, 240000);
  test('on a long motorway piece before a fork everybody takes the road its lane leads to', async () => {
    const { tr, w, p } = await scene(-3720, -5570, CARS, 0, true); let n = 0; const wrong: string[] = [];
    for (let i = 0; i < 2700; i++) { const was = tr.agents.map(a => ({ a, e: a.edge, d: a.dir, l: a.lane })); tr.step(1 / 30, p); for (const { a, e, d, l } of was) if (a.edge !== e && !a.tow && e.len > 280 && a.x < 1e8) { const m = tr.ways.moves(e, d).find(q => q.hops[0].edge === a.edge); if (!m || tr.ways.moves(e, d).length < 2) continue; n++; if (m.ok[l] === false) wrong.push(`${a.kind} ${a.id} from lane ${l} of ${e.id} to ${a.edge.id}`); } }
    void w; expect(n).toBeGreaterThan(20); expect(wrong).toEqual([]);
  }, 120000);
  test('130 cars and 150 people take less than 1.5 ms of work a step', async () => {
    const s = await scene(260, 900, Math.round(130 / .62), 150); step(s.tr, s.p, 300); const c = process.cpuUsage(); step(s.tr, s.p, 1800); const u = process.cpuUsage(c); expect(s.tr.agents.length).toBeGreaterThan(120); expect((u.user + u.system) / 1000 / 1800).toBeLessThan(1.5);
  }, 120000);
});

describe('you stop and reverse', async () => {
  const g = await loadGraph(), HANDS = { steer: 0, throttle: 0, brake: 0, handbrake: true }, ENV = { wet: 0, night: false }, places = async (l: { x: number; y: number }[], o?: object) => Promise.all(l.map(async q => ({ a: g.snap(q.x, q.y, o as never)!, w: await around(q.x, q.y) }))), starts = await places([P.karama, P.burjuman, { x: 1057, y: 3777 }]), main = await places([{ x: 260, y: 900 }, { x: 460, y: 330 }, { x: 0, y: 0 }, { x: -1208, y: -2274 }], { maxCls: 4 });
  const start = ({ a, w }: typeof starts[0], density: 'light' | 'normal', seed: number) => { const d = new Drive({ world: w, graph: g, car: 'sahra', mode: 'free', mission: null, route: null, dest: null, density, maxTraffic: CARS, seed }); expect(d.placeAt(a)).toBe(true); d.fill(); return d; };
  /** Free metres behind the player's bumper in its own lane, and who stands there. */
  const rear = (d: Drive) => { const c = d.car, l = d.traffic.agents.map(a => { const x = a.x - c.x, y = a.y - c.y; return { a, gap: -(x * Math.cos(c.heading) + y * Math.sin(c.heading)) - (a.len + c.spec.length) / 2, off: Math.abs(y * Math.cos(c.heading) - x * Math.sin(c.heading)), turn: Math.abs(angle(a.h - c.heading)) }; }).filter(o => o.gap > -2 && o.off < 1.6 && o.turn < .5 && Math.abs(o.a.z - c.z) < 3).sort((p, q) => p.gap - q.gap); return l[0]; };
  const touching = (d: Drive) => d.traffic.near(d.car.x, d.car.y).some(a => Math.abs(a.z - d.car.z) < 2 && boxHit(d.car.x, d.car.y, d.car.heading, d.car.spec.length, d.car.spec.width, a.x, a.y, a.h, a.len, a.wid));
  /** Drives backwards until `m` metres are done. */
  const back = (d: Drive, m: number, stop = () => false) => { const c = d.car, { x, y } = c; expect(c.lever(-1)).toBe(true); let hit = false, far = 0; for (let i = 0; i < 900 && far < m && !stop(); i++) { d.step(1 / 30, { steer: 0, throttle: Math.abs(c.vx) < 1.3 ? .3 : 0, brake: 0, handbrake: false }, ENV); far = Math.hypot(c.x - x, c.y - y); hit ||= touching(d); } return { far, hit }; };
  test.each([1, 2, 3, 4, 5])('five seconds after the start, six metres back, without contact (seed %i)', seed => {
    for (const density of ['light', 'normal'] as const) for (let k = 0; k < starts.length; k++) {
      const d = start(starts[k], density, seed), q = d.pos!; const near = d.traffic.agents.filter(a => a.edge === q.edge && a.dir === q.dir && a.s < q.s && q.s - a.s < 60); expect(near.map(a => a.id)).toEqual([]);
      for (let i = 0; i < 150; i++) d.step(1 / 30, HANDS, ENV); const r = back(d, 6); expect(r.far).toBeGreaterThanOrEqual(6); expect(r.hit).toBe(false);
    }
  }, 120000);
  /** Stands still until somebody has stopped behind. */
  const wait = (d: Drive) => { let u = rear(d); for (let i = 0; i < 1500 && !(u && u.a.v < .05 && u.a.wait > 3 && u.gap < 9); i++) { d.step(1 / 30, HANDS, ENV); u = rear(d); } return u && u.gap < 9 ? u : null; };
  test('a car that stops behind you keeps four to five metres, and makes room or uses the horn once when you are in R', () => {
    const gaps: number[] = []; let room = 0, horn = 0; for (const m of main) for (const seed of [1, 2, 3, 4, 5]) {
      const d = start(m, 'normal', seed), u = wait(d); if (!u) continue; gaps.push(u.gap); const H = d.traffic.horns, r = back(d, 6, () => H.length > 0 && (rear(d)?.gap ?? 9) < 2);
      expect(r.hit).toBe(false); expect(H.length).toBeLessThanOrEqual(1); expect(u.a.gave).toBeLessThan(10.2); if (H.length) horn++; else { expect(r.far).toBeGreaterThanOrEqual(6); if (u.a.gave > 2) room++; }
    }
    expect(gaps.length).toBeGreaterThanOrEqual(10); expect(Math.min(...gaps)).toBeGreaterThan(4); expect(gaps.filter(q => q < 5).length / gaps.length).toBeGreaterThan(.8); expect(room).toBeGreaterThanOrEqual(6); expect(horn).toBeGreaterThanOrEqual(1);
  }, 300000);
  test('you are at fault when you back into a standing car, not when it rolls into you', () => {
    const faults = (d: Drive) => d.events.filter(e => e.t === 'finding' && e.f.det === 'collision').length, /* the first three patterns of traffic in which a car comes to wait behind you */ queued = () => { const l: { d: Drive; a: Agent }[] = []; for (let seed = 1; seed <= 12 && l.length < 3; seed++) { const d = start(main[0], 'normal', seed), q = wait(d); if (q) l.push({ d, a: q.a }); } expect(l.length).toBe(3); return l; }, cars = queued();
    for (const { d, a } of cars) { // it stands there and cannot move away
      const c = d.car; d.events.length = 0; c.lever(-1); for (let i = 0; i < 240 && !faults(d); i++) { a.crashed = 1; a.give = 0; a.gave = 10; d.step(1 / 30, { steer: 0, throttle: 1, brake: 0, handbrake: false }, ENV); } expect(faults(d)).toBe(1); expect(d.events.some(e => e.t === 'tip' && e.key === 'other_driver_hit')).toBe(false);
    }
    for (const { d, a } of queued()) {
      const c = d.car, g = (a.len + c.spec.length) / 2 - .05; d.events.length = 0; a.x = c.x - Math.cos(c.heading) * g; a.y = c.y - Math.sin(c.heading) * g; a.h = c.heading; a.v = 2; for (let i = 0; i < 30; i++) d.step(1 / 30, HANDS, ENV);
      expect(d.events.some(e => e.t === 'tip' && e.key === 'other_driver_hit')).toBe(true); expect(faults(d)).toBe(0);
    }
  }, 120000);
});

test('traffic does not take a turn that a sign forbids', async () => {
  const g = await loadGraph(), w = new World(), e = 184615, to = 184663; w.add(await loadTile(`${Math.floor(g.nx[g.b[e]] / 10000)}_${Math.floor(g.ny[g.b[e]] / 10000)}`)); const at = w.edges.get(e)!; expect(g.banned(e * 2, to * 2)).toBe(true);
  expect(w.next(at, 1).some(q => q.edge.id === to)).toBe(true); /* without the network nothing is known about signs */ w.side.graph = g; const n = w.next(at, 1); expect(n.length).toBeGreaterThan(0); expect(n.some(q => q.edge.id === to)).toBe(false);
});
