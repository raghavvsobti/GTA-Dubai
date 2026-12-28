import * as THREE from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { DUNES as D, duneAt, freeOf } from '../src/core/dunes';
import { GROUND, groundOf } from '../src/core/ground';
import { tapers } from '../src/core/tapers';
import { boxHit, SPECS, Vehicle } from '../src/core/vehicle';
import { World } from '../src/core/world';
import { DESERT } from '../src/game/explore';
import { SAND, SAND_LINE as L, SandRun, sandAt, sandStart } from '../src/game/sandrun';
import { SP, STORY_MISSIONS } from '../src/game/story/missions';
import { OUTING_BEATS } from '../src/game/story/outings';
import { SCRIPT } from '../src/game/story/script';
import type { Beat } from '../src/game/story/types';
import { say } from '../src/game/text';
import { loadGraph, loadTile } from './util';
import { GROUND_DROP, seat } from '../src/core/ground';
import { buildTile, type Geo } from '../src/render/mesh';

const mission = (id: string) => STORY_MISSIONS.find(m => m.id === id);
let graph: Awaited<ReturnType<typeof loadGraph>>;
const w = new World(), dt = 1 / 60, deg = (rise: number) => Math.atan(rise) * 180 / Math.PI, z = (x: number, y: number) => w.surface(x, y, w.terrain(x, y)).z;
beforeAll(async () => { graph = await loadGraph(); const joints = tapers(graph); for (const k of ['31_-22', '32_-22', '31_-23', '32_-23']) w.add(await loadTile(k, joints)); }, 120000);

const slider = (id: string) => Object.assign(new Vehicle(SPECS[id], w), { slides: true }); // as the game sets it for this drive

/** A driver behind Saif: looks at the line 14 m ahead of the own car, keeps `gap` metres to him and never goes faster than `top`. */
function follow(id: string, o: { sec?: number; gap?: number; top?: number; wait?: number; halt?: number } = {}) {
  const s = sandStart(), car = slider(id), run = new SandRun(z); car.place(s.x, s.y, s.h, z(s.x, s.y)); let at = 0, closest = 1e9, fastest = 0, air = 0, n = 0, hits = 0, lead = 0, side = 0;
  for (let t = 0; t < (o.sec ?? 240) && !run.done; t += dt, n++) {
    for (let k = 0; k < 40 && Math.hypot(sandAt(at + 2).x - car.x, sandAt(at + 2).y - car.y) < Math.hypot(sandAt(at).x - car.x, sandAt(at).y - car.y); k++) at += 2; const aim = sandAt(Math.min(run.length, at + 14)), want = Math.atan2(aim.y - car.y, aim.x - car.x), err = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading));
    const far = run.far(car.x, car.y), go = t >= (o.wait ?? 0) && t < (o.halt ?? 1e9) && far > (o.gap ?? 20) && Math.abs(car.vx) < (o.top ?? 12), stop = far < (o.gap ?? 20) - 6 || t >= (o.halt ?? 1e9);
    car.step(dt, { steer: Math.max(-1, Math.min(1, -err * 2.2)) /* plus is to the right */, throttle: go ? .7 : 0, brake: stop ? .8 : 0, handbrake: false }, 0); const before = car.contacts.length; run.touch(car); if (car.contacts.length > before) hits++; run.step(dt, car.x, car.y, car.vx);
    closest = Math.min(closest, far); fastest = Math.max(fastest, Math.abs(car.vx)); lead = Math.max(lead, run.v); side = Math.max(side, Math.abs(car.vy)); if (car.airborne) air++;
  }
  return { car, run, t: n * dt, closest, fastest, lead, air: air / Math.max(1, n), hits, side };
}

describe('the line over the sand', () => {
  test('it starts on the open sand past the end of the road, is about 600 m long and stays on free sand: no road and no house beside it', () => {
    const past = Math.hypot(L.x[0] - DESERT.start.x, L.y[0] - DESERT.start.y); expect(past).toBeGreaterThan(70); expect(past).toBeLessThan(90); expect(Math.hypot(DESERT.start.x - SP.dunes.x, DESERT.start.y - SP.dunes.y)).toBeLessThan(40); /* no road near the start: beside one the ground is drawn without ripples */ expect(graph.snap(L.x[0], L.y[0])?.d ?? 999).toBeGreaterThan(65); expect(L.length).toBeGreaterThan(520); expect(L.length).toBeLessThan(720);
    for (let i = 0; i < L.n; i++) { expect(groundOf(w.tiles, L.x[i], L.y[i]), `${i * 2} m`).toBe(GROUND.sand); if (i * 2 > 40) { expect(freeOf(L.x[i], L.y[i]), `${i * 2} m`).toBeGreaterThan(30); expect(w.edgesNear(L.x[i], L.y[i]).length + w.buildingsNear(L.x[i], L.y[i]).length, `${i * 2} m`).toBe(0); } }
    for (let i = 1; i < L.n; i++) expect(Math.abs(Math.atan2(Math.sin(L.h[i] - L.h[i - 1]), Math.cos(L.h[i] - L.h[i - 1]))), `bend at ${i * 2} m`).toBeLessThan(.08); // 2 m of line turn less than 5 degrees: a bend of 25 m or wider
  });
  test('it leads over the soft side of two dunes and down one steep side, and ends below a crest: up 12 degrees at most, down 28 at most', () => {
    let up = 0, down = 0, high = 0, crests = 0; for (let i = 1; i < L.n; i++) { const g = (z(L.x[i], L.y[i]) - z(L.x[i - 1], L.y[i - 1])) / 2; up = Math.max(up, g); down = Math.min(down, g); const h = duneAt(L.x[i], L.y[i]); high = Math.max(high, h); if (i > 1 && i < L.n - 1 && h > 6 && h > duneAt(L.x[i - 1], L.y[i - 1]) && h >= duneAt(L.x[i + 1], L.y[i + 1])) crests++; }
    expect(deg(up)).toBeLessThanOrEqual(12); expect(deg(up)).toBeGreaterThan(7); expect(deg(-down)).toBeLessThanOrEqual(28); expect(deg(-down)).toBeGreaterThan(18); expect(crests).toBeGreaterThanOrEqual(1); expect(crests).toBeLessThanOrEqual(3); expect(high).toBeGreaterThan(15); expect(high).toBeLessThan(30);
    const e = sandAt(L.length), h = duneAt(e.x, e.y); expect(h).toBeGreaterThan(8); expect(duneAt(e.x + D.wx * 40, e.y + D.wy * 40)).toBeLessThan(h - 4); // the photo stop is high on the second ridge
    expect(Math.hypot(e.x - SP.desert.x, e.y - SP.desert.y)).toBeGreaterThan(1500); // nobody drives in the camp
  });
  test('Saif keeps a calm pace: 32 km/h at most on flat sand, walking pace over the crest and down the steep side, and he brakes early', () => {
    expect(Math.max(...L.v)).toBe(SAND.flat); expect(SAND.flat * 3.6).toBeLessThanOrEqual(33); expect(L.v[L.n - 1]).toBe(0);
    for (let i = 1; i < L.n - 1; i++) { const g = (duneAt(L.x[i + 1], L.y[i + 1]) - duneAt(L.x[i - 1], L.y[i - 1])) / 4; if (g < -.12) expect(L.v[i] * 3.6, `${i * 2} m`).toBeLessThanOrEqual(11); expect((L.v[i - 1] ** 2 - L.v[i] ** 2) / 4, `braking at ${i * 2} m`).toBeLessThanOrEqual(1.61); }
  });
});

describe('behind Saif', () => {
  test('a driver who follows arrives in about a minute and a half, never touches him and stays on the ground', () => {
    for (const id of [SAND.car, 'patrol', 'sunny']) {
      const r = follow(id); expect(r.run.done, `${id} after ${r.t.toFixed(0)} s`).toBe(true); expect(r.t, id).toBeGreaterThan(60); expect(r.t, id).toBeLessThan(170); expect(r.hits, id).toBe(0); expect(r.closest, id).toBeGreaterThan(SAND.len + 1); expect(r.air, id).toBeLessThan(.03); expect(r.lead * 3.6, id).toBeLessThanOrEqual(33);
      expect(Math.abs(r.car.vx), id).toBeLessThan(1); expect(r.run.far(r.car.x, r.car.y), id).toBeLessThan(40); expect(Number.isFinite(r.car.x + r.car.y + r.car.z + r.car.heading), id).toBe(true); if (id === SAND.car) console.log(`behind Saif in the ${id}: ${r.t.toFixed(0)} s for ${Math.round(r.run.length)} m, fastest ${Math.round(r.fastest * 3.6)} km/h, sideways ${r.side.toFixed(2)} m/s`); if (id === SAND.car) expect(r.side, 'the car slides a little on the way').toBeGreaterThan(.25);
    }
  });
  test('Saif starts when the player does, and waits for a player who stops or falls back', () => {
    const still = follow(SAND.car, { sec: 30, wait: 1e9 }); expect(still.run.s).toBe(SAND.ahead); expect(still.run.v).toBe(0); expect(still.run.done).toBe(false);
    const slow = follow(SAND.car, { sec: 400, top: 2.5 }); expect(slow.run.done, `${slow.t.toFixed(0)} s`).toBe(true); expect(slow.t).toBeGreaterThan(200); // at walking pace it still ends, he never drives away
    // A player who stops half way: he stands within sight.
    const half = follow(SAND.car, { sec: 80, halt: 20 }), run = half.run, car = half.car; expect(run.s).toBeGreaterThan(120); expect(Math.abs(car.vx)).toBeLessThan(.3);
    expect(run.v).toBe(0); expect(run.far(car.x, car.y)).toBeLessThanOrEqual(SAND.wait + 1); expect(run.far(car.x, car.y)).toBeGreaterThan(SAND.near); expect(run.done).toBe(false);
  });
  test('his car is solid: a player at full speed bumps into it and is never inside it, and the stretch still ends', () => {
    const s = sandStart(), car = slider(SAND.car), run = new SandRun(z); car.place(s.x, s.y, s.h, z(s.x, s.y)); let deep = 0, hits = 0;
    for (let t = 0; t < 12; t += dt) { const p = run.pose, want = Math.atan2(p.y - car.y, p.x - car.x), err = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading)); car.step(dt, { steer: Math.max(-1, Math.min(1, -err * 2.2)) /* plus is to the right */, throttle: 1, brake: 0, handbrake: false }, 0); const n = car.contacts.length; run.touch(car); if (car.contacts.length > n) hits++; const q = boxHit(car.x, car.y, car.heading, car.spec.length, car.spec.width, p.x, p.y, p.h, SAND.len, SAND.wid); if (q) deep = Math.max(deep, q.d); run.step(dt, car.x, car.y, car.vx); }
    expect(hits).toBeGreaterThan(0); expect(deep).toBeLessThan(.25); expect(Number.isFinite(car.x + car.y + car.vx)).toBe(true);
  });
  test('he does not drive into a car that stands in front of his nose, and goes on when the way is free', () => {
    const run = new SandRun(z), p = run.pose, ax = p.x + Math.cos(p.h) * 8, ay = p.y + Math.sin(p.h) * 8; for (let t = 0; t < 1; t += dt) run.step(dt, ax, ay, 2); for (let t = 0; t < 20; t += dt) run.step(dt, ax, ay, 0); expect(run.s).toBeLessThan(SAND.ahead + 3); expect(run.v).toBe(0);
    for (let t = 0; t < 5; t += dt) run.step(dt, ax - Math.sin(p.h) * 8, ay + Math.cos(p.h) * 8, 0); expect(run.s).toBeGreaterThan(SAND.ahead + 10);
  });
  test('the button that puts the car back sets it on the line behind him', () => {
    const run = new SandRun(z); run.s = 300; const b = run.behind(), p = run.pose; expect(Math.hypot(b.x - p.x, b.y - p.y)).toBeGreaterThan(20); expect(Math.hypot(b.x - p.x, b.y - p.y)).toBeLessThan(26); expect(Math.abs(Math.atan2(Math.sin(b.h - Math.atan2(p.y - b.y, p.x - b.x)), Math.cos(b.h - Math.atan2(p.y - b.y, p.x - b.x))))).toBeLessThan(.3);
  });
});

describe('the wheels on the sand', () => {
  /** Heights of the four wheels as drawn (the attitude of rig.ground) above the sand under them, metres. */
  const gaps = (x: number, y: number, zc: number, h: number, pitch: number, side: number, base: number, track: number) => [[base / 2, track / 2], [base / 2, -track / 2], [-base / 2, track / 2], [-base / 2, -track / 2]].map(([f, l]) => {
    const v = new THREE.Vector3(f, 0, -l).applyEuler(new THREE.Euler(side, 0, pitch, 'YZX')); return zc + v.y - z(x + Math.cos(h) * v.x + Math.sin(h) * v.z, y + Math.sin(h) * v.x - Math.cos(h) * v.z);
  });
  const worst = (a: number[]) => Math.max(...a.map(Math.abs));
  test('neither car sinks into the sand or floats over it by more than 10 cm, from the start to the end, also at full speed', () => {
    for (const top of [12, 30]) {
      const s = sandStart(), car = slider(SAND.car), run = new SandRun(z); car.place(s.x, s.y, s.h, z(s.x, s.y)); let at = 0, mine = 0, his = 0;
      for (let t = 0; t < 240 && !run.done; t += dt) {
        for (let k = 0; k < 40 && Math.hypot(sandAt(at + 2).x - car.x, sandAt(at + 2).y - car.y) < Math.hypot(sandAt(at).x - car.x, sandAt(at).y - car.y); k++) at += 2;
        const aim = sandAt(Math.min(run.length, at + 14)), want = Math.atan2(aim.y - car.y, aim.x - car.x), err = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading)), far = run.far(car.x, car.y);
        car.step(dt, { steer: Math.max(-1, Math.min(1, -err * 2.2)), throttle: far > 20 && car.vx < top ? (top > 12 ? 1 : .7) : 0, brake: far < 14 ? .8 : 0, handbrake: false }, 0); run.touch(car); run.step(dt, car.x, car.y, car.vx);
        const q = car.wheels, p = Math.atan2((q[0] + q[1] - q[2] - q[3]) / 2, car.spec.wheelbase), r = Math.atan2((q[1] + q[3] - q[0] - q[2]) / 2, car.spec.track); mine = Math.max(mine, worst(gaps(car.x, car.y, car.z, car.heading, p, -r, car.spec.wheelbase, car.spec.track)));
        const o = run.pose; his = Math.max(his, worst(gaps(o.x, o.y, o.z, o.h, o.pitch, o.roll, SAND.base, SAND.track)));
      }
      expect(run.done).toBe(true); expect(mine, `own car, top ${top}`).toBeLessThan(.1); expect(his, `car of Saif, top ${top}`).toBeLessThan(.1);
    }
  });
});

describe('the wheels on the sand as it is drawn', () => {
  /** The height of the drawn ground: the triangles of the mesh of the tile, not the formula behind them. */
  class Drawn {
    private cells = new Map<number, number[]>();
    constructor(private g: Geo, private ox: number, private oy: number) { const p = g.pos, I = g.idx; for (let k = 0; k < I.length; k += 3) { const xs = [0, 1, 2].map(i => p[I[k + i] * 3]), ys = [0, 1, 2].map(i => -p[I[k + i] * 3 + 2]); for (let i = Math.floor(Math.min(...xs) / 10); i <= Math.floor(Math.max(...xs) / 10); i++) for (let j = Math.floor(Math.min(...ys) / 10); j <= Math.floor(Math.max(...ys) / 10); j++) { let l = this.cells.get(i * 1000 + j); if (!l) this.cells.set(i * 1000 + j, l = []); l.push(k); } } }
    at(x: number, y: number) {
      const p = this.g.pos, I = this.g.idx, X = x - this.ox, Y = y - this.oy; let top = -Infinity;
      for (const k of this.cells.get(Math.floor(X / 10) * 1000 + Math.floor(Y / 10)) ?? []) { const [a, b, c] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3], ax = p[a], ay = -p[a + 2], bx = p[b] - ax, by = -p[b + 2] - ay, cx = p[c] - ax, cy = -p[c + 2] - ay, d = bx * cy - cx * by; if (!d) continue; const u = ((X - ax) * cy - cx * (Y - ay)) / d, v = (bx * (Y - ay) - (X - ax) * by) / d; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) top = Math.max(top, p[a + 1] + u * (p[b + 1] - p[a + 1]) + v * (p[c + 1] - p[a + 1])); }
      return top;
    }
  }
  test('all four wheels of both cars stand on the drawn mesh within 3 cm, over the whole route', () => {
    const drawn = new Map([...w.tiles.values()].map(t => [`${Math.floor(t.ox / 1000)}_${Math.floor(t.oy / 1000)}`, new Drawn(buildTile(t, 1).ground!, t.ox, t.oy)])), mesh = (x: number, y: number) => drawn.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)!.at(x, y), sand = (x: number, y: number) => w.terrain(x, y) - GROUND_DROP;
    const spec = SPECS[SAND.car], wheels = [[1, -1], [1, 1], [-1, -1], [-1, 1]].map(([f, r]) => ({ x: f * spec.wheelbase / 2, z: r * spec.track / 2 }));
    /** The tyre as the screen draws it: turned as the model is, in the order x, z, y, and lifted on its spring. */
    const worst = (x: number, y: number, h: number) => { const q = seat(x, y, h, wheels, sand); return Math.max(...wheels.map((o, i) => { const v = new THREE.Vector3(o.x, q.lift[i], o.z).applyEuler(new THREE.Euler(q.roll, h, q.pitch, 'YZX')); return Math.abs(q.z + v.y - mesh(x + v.x, y - v.z)); })); };
    const s = sandStart(), car = slider(SAND.car), run = new SandRun(z); car.place(s.x, s.y, s.h, z(s.x, s.y)); let at = 0, mine = 0, his = 0;
    for (let t = 0, n = 0; t < 240 && !run.done; t += dt, n++) {
      for (let k = 0; k < 40 && Math.hypot(sandAt(at + 2).x - car.x, sandAt(at + 2).y - car.y) < Math.hypot(sandAt(at).x - car.x, sandAt(at).y - car.y); k++) at += 2;
      const aim = sandAt(Math.min(run.length, at + 14)), want = Math.atan2(aim.y - car.y, aim.x - car.x), err = Math.atan2(Math.sin(want - car.heading), Math.cos(want - car.heading)), far = run.far(car.x, car.y);
      car.step(dt, { steer: Math.max(-1, Math.min(1, -err * 2.2)), throttle: far > 20 && car.vx < 12 ? .7 : 0, brake: far < 14 ? .8 : 0, handbrake: false }, 0); run.touch(car); run.step(dt, car.x, car.y, car.vx);
      if (n % 6 === 0) { const o = run.pose; mine = Math.max(mine, worst(car.x, car.y, car.heading)); his = Math.max(his, worst(o.x, o.y, o.h)); }
    }
    expect(run.done).toBe(true); expect(mine, 'own car').toBeLessThan(.03); expect(his, 'car of Saif').toBeLessThan(.03);
  });
});

describe('the choice in the story', () => {
  const B = SCRIPT.beats, i = B.findIndex(b => b.id === 'safari-way'), way = B[i] as Extract<Beat, { t: 'choice' }>, drive = B[i + 1] as Extract<Beat, { t: 'drive' }>;
  test('after the drive to the desert Saif asks, and both ways lead to the camp', () => {
    expect(B[i - 1].id).toBe('safari-drive'); expect(way.t).toBe('choice'); expect(way.from).toBe('guide'); expect(way.options.map(o => o.id)).toEqual(['drive', 'ride']); expect(drive.id).toBe('safari-sand'); expect(drive.when).toEqual({ choice: 'safari-way', is: ['drive'] }); expect(B[i + 2].id).toBe('safari-camp'); expect(B[i + 2].when).toBeUndefined();
  });
  test('nothing is won on the sand: no money, no score to reach, no word about speed, and the note says so', () => {
    const m = mission(drive.mission)!; expect(m.reward).toBe(0); expect(drive.pass).toBe(0); expect(drive.sand).toBe(true); expect(drive.money ?? 0).toBe(0); expect(drive.gives).toBeUndefined(); for (const o of way.options) expect(o.money ?? 0).toBe(0);
    expect(`${m.brief} ${m.objectives.join(' ')} ${way.ask.en} ${way.options.map(o => `${o.text.en} ${o.note?.en}`).join(' ')}`).not.toMatch(/fast|quick|race|hurry|record|AED|XP/i);
    for (const l of ['en', 'ar', 'hi'] as const) { expect(say('sand_start', l).length).toBeGreaterThan(20); expect(say('sand_obj', l).length).toBeGreaterThan(5); expect(say('sand_wait', l, { n: 120 })).toMatch(/120/); } expect(say('sand_start', 'en')).toMatch(/Nothing is counted here, not speed and not a jump/);
  });
  test('the player drives the second Land Cruiser of Saif, a car of the game with four driven wheels', () => { expect(drive.car).toBe(SAND.car); expect(SPECS[SAND.car]).toBeTruthy(); expect(SPECS[SAND.car].drive).toBe('awd'); expect(drive.goal.en).toMatch(/Saif/); });
  test('Saif says on the sand what he says on the evening safari, so every line has its recorded voice', () => {
    const his = Object.values(OUTING_BEATS).flatMap(b => b ?? []).flatMap(b => 'lines' in b && b.lines ? b.lines : []).filter(l => l.who === 'guide').map(l => l.text.en); expect(drive.lines!.length).toBe(3);
    for (const l of drive.lines!) { expect(l.who).toBe('guide'); expect(his, l.text.en).toContain(l.text.en); }
  });
});
