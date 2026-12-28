import { beforeAll, describe, expect, it } from 'vitest';
import type { RoadGraph } from '../src/core/graph';
import { SPECS, type Controls } from '../src/core/vehicle';
import type { World } from '../src/core/world';
import { Drive } from '../src/game/drive';
import type { YardTask } from '../src/game/story/types';
import { FAULTS, findYard, HILL, hillAt, layoutYard, ORDER, plotFree, RULE, TASK_TEXT, toWorld, YARD_AT, YARD_TEXT, YardPilot, YardRun, type Fault, type YardSite } from '../src/game/yard';
import { loadGraph, loadWorld, square } from './util';

let W: World, G: RoadGraph, site: YardSite;
beforeAll(async () => { const x = Math.floor(YARD_AT.x / 1000), y = Math.floor(YARD_AT.y / 1000); W = await loadWorld(square(x - 1, y - 1, x + 1, y + 1)); G = await loadGraph(); site = findYard(W, YARD_AT.x, YARD_AT.y)!; });
const DT = 1 / 60, IDLE: Controls = { steer: 0, throttle: 0, brake: 0, handbrake: false };
function open(tasks: YardTask[], test: boolean, car = 'sahra', seed = 3) { W.parked.release(); const drive = new Drive({ world: W, graph: G, car, mode: 'school', mission: null, route: null, dest: null, density: 'empty', practice: true }), run = new YardRun({ world: W, drive, tasks, test, site, seed }), all: YardRun['events'] = []; return { drive, run, all, tick(c: Controls) { drive.step(DT, c, { wet: 0, night: false }); run.step(DT); all.push(...run.events.splice(0)); } }; }
type S = ReturnType<typeof open>;
const faults = (s: S) => s.all.flatMap(e => e.t === 'fault' ? [e.fault] : []);
/** The pilot drives until the session ends. */
function auto(s: S, secs: number, skip: ('belt' | 'mirror' | 'signal' | 'brake')[] = [], stop = () => false) { const p = new YardPilot(s.run); for (const k of skip) p.skip.add(k); for (let t = 0; t < secs && !s.run.result && !stop(); t += DT) s.tick(p.controls(DT)); return s.run.result; }
const hold = (s: S, secs: number, c: Partial<Controls>, stop: () => boolean = () => false) => { for (let t = 0; t < secs && !stop(); t += DT) s.tick({ ...IDLE, ...c }); };
const put = (s: S, x: number, y: number, h = 0) => { const [a, b] = toWorld(site, x, y); s.drive.car.place(a, b, site.h + h, site.z + hillAt(x, y)); };
const ready = (s: S) => { s.drive.belt = true; s.drive.mirror = 1; s.tick(IDLE); s.drive.mirror = 0; };

describe('the plot', () => {
  it('has room on the shipped map: level, no road, building, pavement, lamp or tree', () => {
    expect(site).toBeTruthy(); expect(Math.hypot(site.x - YARD_AT.x, site.y - YARD_AT.y)).toBeLessThan(60); expect(plotFree(W, { ...site })).toBe(true); let lo = 1e9, hi = -1e9;
    for (let a = -45; a <= 45; a++) for (let b = -27.5; b <= 27.5; b++) { const [x, y] = toWorld(site, a, b), z = W.terrain(x, y); lo = Math.min(lo, z); hi = Math.max(hi, z); expect(W.surface(x, y, z).edge).toBeNull(); expect(W.locate(x, y, z, 0)).toBeNull(); } expect(hi - lo).toBeLessThan(.4); expect(site.z).toBeGreaterThan(hi);
    const [gx, gy] = toWorld(site, -38, -27.5 - site.gap - 1); expect(W.surface(gx, gy, site.z).edge?.id).toBe(site.road);
  });
  it('says that the yard is ours, in three languages', () => { expect(YARD_TEXT.note.en).toContain('not on the real map'); for (const r of [YARD_TEXT, TASK_TEXT, Object.fromEntries(Object.entries(FAULTS).map(([k, f]) => [k, f.text]))]) for (const [k, q] of Object.entries(r)) { expect(q.en, k).toMatch(/[a-z]/); expect(q.ar, k).toMatch(/[\u0600-\u06ff]/); expect(q.hi, k).toMatch(/[\u0900-\u097f]/); expect(q.en, k).not.toMatch(/\b(can|may|just|very|really|maybe|could)\b|—/i); } });
  it('gives the ground to the physics and takes it back', () => { const s = open(['hill'], false), [x, y] = toWorld(site, -1, HILL.y); expect(W.surface(x, y, site.z).z - site.z).toBeCloseTo(1.3, 2); expect(W.surface(x, y, site.z).paved).toBe(true); hold(s, 1, {}); expect(s.drive.car.paved).toBe(true); s.run.dispose(); expect(W.surface(x, y, site.z).paved).toBe(false); expect(s.drive.touch).toBeNull(); });
  it('has bays that fit every car', () => { for (const c of Object.values(SPECS)) { const l = layoutYard(c); for (const a of Object.values(l.areas)) if (a.bay) { expect(a.bay.w).toBeGreaterThan(c.width + .8); expect(a.bay.l).toBeGreaterThan(c.length + .7); expect(a.bay.y - a.bay.l / 2).toBeGreaterThan(-28); } } });
});

describe('the pilot drives with the real physics', () => {
  for (const car of Object.keys(SPECS)) it(`${car}: the whole test in a row`, () => { const s = open([...ORDER], true, car), r = auto(s, 600); const [x, y] = s.run.local(); expect(r, `${s.run.state} ${s.run.task} at ${x.toFixed(1)} ${y.toFixed(1)}`).toBeTruthy(); expect(r!.reasons.map(q => q.en)).toEqual([]); expect(r!.passed).toBe(true); expect(r!.score).toBe(100); expect(r!.tasks.map(q => q.task)).toEqual(ORDER); expect(s.drive.monitor.incidents.filter(i => i.severity === 'critical')).toEqual([]); s.run.dispose(); }, 60000);
  for (const task of ORDER) it(`practice: ${task}`, () => { const s = open([task], false); expect(s.run.hud().help).toBeTruthy(); const r = auto(s, 200); expect(r?.passed, JSON.stringify(faults(s))).toBe(true); s.run.dispose(); });
});

describe('faults', () => {
  const has = (s: S, f: Fault) => { expect(faults(s)).toContain(f); s.run.dispose(); };
  it('no belt', () => { const s = open(['angle'], true); Object.defineProperty(s.drive, 'belt', { value: false, writable: true }); auto(s, 60, ['belt']); has(s, 'belt'); });
  it('no mirror', () => { const s = open(['angle'], true), r = auto(s, 60, ['mirror']); expect(r?.score).toBe(90); expect(r?.passed).toBe(true); has(s, 'mirror'); });
  it('no signal', () => { const s = open(['garage'], true); auto(s, 90, ['signal']); has(s, 'signal'); });
  it('a wheel on a line, and a car the wrong way round', () => { const s = open(['garage'], true); ready(s); put(s, .42, s.run.area.bay!.y, Math.PI / 2 + .03); hold(s, .2, {}); expect(faults(s)).toContain('line'); put(s, 0, s.run.area.bay!.y, -Math.PI / 2); hold(s, 2, { handbrake: true }); has(s, 'nose'); });
  it('a cone falls, counts once and is no crash', () => { const s = open(['brake'], true); ready(s); put(s, 27, 19.9, Math.PI); hold(s, 3, { throttle: .5 }); expect(s.run.layout.cones.filter(c => c.down !== null).length).toBeGreaterThan(0); expect(s.drive.monitor.incidents.filter(i => i.rule.startsWith('COL'))).toEqual([]); expect(s.drive.car.damage).toBe(0); expect(s.run.result?.critical).toBe('cone'); expect(s.run.result?.passed).toBe(false); has(s, 'cone'); });
  it('a kerb is solid', () => { const s = open(['parallel'], true); ready(s); put(s, 22, -9, Math.PI / 2); hold(s, 4, { throttle: .5 }); expect(s.run.local()[1]).toBeLessThan(-6); expect(s.drive.car.damage).toBe(0); has(s, 'kerb'); });
  it('too many corrections', () => { const s = open(['angle'], true); ready(s); for (let i = 0; i < 5; i++) { hold(s, .9, { throttle: .3 }); hold(s, 1.2, { handbrake: true }); s.drive.car.select(-1); hold(s, .9, { brake: .3 }); hold(s, 1.2, { handbrake: true }); s.drive.car.select(1); } has(s, 'moves'); });
  it('time', () => { const s = open(['angle'], true); ready(s); hold(s, 1.2, { throttle: .3 }); hold(s, 122, { handbrake: true }); has(s, 'time'); });
  it('leaving the area', () => { const s = open(['angle'], true); ready(s); put(s, 20, -10); hold(s, .2, {}); has(s, 'left'); });
  const slope = () => { const s = open(['hill'], true); ready(s); put(s, HILL.line + 2.45 + .6, HILL.y, Math.PI); hold(s, .3, { brake: 1 }); hold(s, 2.3, { handbrake: true }); return s; };
  it('a test gives no help line, on the hill the examiner says move off', () => { const s = open(['hill'], true); auto(s, 120); expect(s.run.result?.passed).toBe(true); const said = s.all.flatMap(e => e.t === 'say' ? [e.text] : []), help = Object.entries(YARD_TEXT).filter(([k]) => k.startsWith('h_')).map(([, v]) => v); expect(said).toContain(YARD_TEXT.off); for (const q of said) expect(help).not.toContain(q); });
  it('waits in the blue box until a pedal goes down, so nobody gets a fault while reading', () => { const s = open(['garage'], true), [x, y] = s.run.local(); hold(s, 20, {}); const [a, b] = s.run.local(); expect(Math.hypot(a - x, b - y)).toBeLessThan(.05); expect(faults(s)).toEqual([]); expect(s.run.hud().left).toBe(180); hold(s, 2, { throttle: .4 }); expect(s.run.local()[0]).toBeGreaterThan(x + .3); expect(faults(s)).toContain('mirror'); });
  it('hill: holding the brake does not select reverse, a roll of 30 cm costs points, 50 cm ends the test', () => { const s = slope(); expect(s.run.state).toBe('run'); expect(s.drive.car.gear).toBeGreaterThan(0); hold(s, 5, {}, () => faults(s).includes('roll')); expect(faults(s)).toContain('roll'); expect(s.run.result).toBeNull(); hold(s, 5, {}, () => !!s.run.result); expect(s.run.result?.critical).toBe('rollFail'); s.run.dispose(); });
  it('hill: no stop at the line', () => { const s = open(['hill'], true); ready(s); hold(s, 12, { throttle: .5 }, () => !!s.run.result); has(s, 'stopLine'); });
  it('brake: no reaction', () => { const s = open(['brake'], true); auto(s, 60, ['brake']); expect(faults(s)).toContain('late'); has(s, 'distance'); });
  it('brake: too early', () => { const s = open(['brake'], true); ready(s); hold(s, 9, { throttle: .6 }, () => s.drive.car.kmh > 25); hold(s, .3, { brake: .5 }); has(s, 'early'); });
  it('brake: too slow', () => { const s = open(['brake'], true); ready(s); hold(s, 30, { throttle: .1 }, () => !!s.run.result); has(s, 'slow'); });
  it('brake: too fast', () => { const s = open(['brake'], true, 'saqr'); ready(s); hold(s, 9, { throttle: 1 }, () => s.drive.car.kmh > 51); has(s, 'fast'); });
  it('brake: the car stops well inside the distance after a normal reaction', () => { for (const car of Object.keys(SPECS)) { const s = open(['brake'], true, car); ready(s); hold(s, 15, { throttle: 1 }, () => s.drive.car.kmh > RULE.brakeKmh); hold(s, 15, { throttle: .06 }, () => s.run.called); expect(s.run.called, car).toBe(true); hold(s, .8, {}); hold(s, 4, { brake: 1 }, () => !!s.run.result); expect(s.run.result?.passed, `${car} ${faults(s)}`).toBe(true); s.run.dispose(); } });
  it('one critical fault ends the test, practice starts the task again', () => {
    const a = open([...ORDER], true); ready(a); put(a, 20, -10); hold(a, .2, {}); expect(a.run.result).toMatchObject({ passed: false, critical: 'left', test: true }); expect(a.run.result!.score).toBeLessThan(20); a.run.dispose();
    const b = open(['angle'], false); ready(b); put(b, 20, -10); hold(b, .2, {}); expect(b.run.state).toBe('failed'); hold(b, 3.2, {}); expect(b.run.state).toBe('run'); expect(b.run.hud().attempts).toBe(2); expect(auto(b, 90)?.passed).toBe(true); expect(b.run.result!.tasks[0].attempts).toBe(2); b.run.dispose();
  });
  it('limits are the ones in the doc', () => expect(RULE).toMatchObject({ brakeKmh: 30, roll: .3, rollFail: .5, fail: 4 }));
});

it('the pilot of the story ends the yard at every pace of the pictures, with a car that rolls off by itself and one that does not', () => {
  for (const dt of [1 / 30, .1]) for (const creep of [true, false]) {
    const s = open(['parallel', 'garage', 'angle', 'hill', 'brake'], false, 'school_car'), p = new YardPilot(s.run); s.drive.car.creep = creep;
    let t = 0; for (; t < 400 && !s.run.result; t += dt) { s.drive.step(dt, p.controls(dt), { wet: 0, night: false }); s.run.step(dt); s.all.push(...s.run.events.splice(0)); }
    expect(s.run.result?.passed, `${dt} ${creep}`).toBe(true); expect(faults(s)).toEqual([]);
  }
}, 60000);
