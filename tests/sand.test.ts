import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, test } from 'vitest';
import { DUNES, duneAt } from '../src/core/dunes';
import { GROUND, groundAt, groundOf, SAND, SAND_FLOAT, sandDrag } from '../src/core/ground';
import { tapers } from '../src/core/tapers';
import type { Tile } from '../src/core/types';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { World } from '../src/core/world';
import { loadGraph, loadTile } from './util';

const ring = (...p: number[]) => Float32Array.from(p), sq = (x: number, y: number, s: number) => ring(x, y, x + s, y, x + s, y + s, x, y + s);
const share = (id: string) => { const s = SPECS[id]; return s.drive === 'awd' ? 1 : s.drive === 'fwd' ? s.front : 1 - s.front; };

describe('the ground under a point', () => {
  const t = { ground: [{ k: GROUND.green, rings: [sq(100, 100, 200), sq(150, 150, 50)] }, { k: GROUND.parking, rings: [sq(250, 250, 100)] }, { k: GROUND.sand, rings: [sq(600, 600, 50)] }] } as unknown as Tile;
  test('a shape gives its kind, a hole in it does not, and land without a shape is sand', () => {
    expect(groundAt(t, 120, 120)).toBe(GROUND.green); expect(groundAt(t, 170, 170)).toBe(GROUND.sand); expect(groundAt(t, 500, 500)).toBe(GROUND.sand); expect(groundAt(t, 620, 620)).toBe(GROUND.sand); expect(groundAt(t, 99, 120)).toBe(GROUND.sand);
  });
  test('where two shapes lie on each other the later one counts', () => { expect(groundAt(t, 270, 270)).toBe(GROUND.parking); expect(groundAt(t, 240, 240)).toBe(GROUND.green); });
  test('a point outside the loaded map is sand', () => { expect(groundOf(new Map(), 5, 5)).toBe(GROUND.sand); });
});

describe('the table for sand', () => {
  test('four driven wheels grip more and drag less than two', () => { for (const k of ['fwd', 'rwd'] as const) { expect(SAND.awd.grip).toBeGreaterThan(SAND[k].grip); expect(SAND.awd.drag).toBeLessThan(SAND[k].drag); expect(SAND[k].soft).toBeGreaterThan(0); } expect(SAND.awd.soft).toBe(0); });
  test('two driven wheels dig in at a standstill and float from 15 km/h', () => {
    expect(sandDrag('fwd', 1, .61, 0, 0)).toBeCloseTo(SAND.fwd.drag + SAND.fwd.soft, 5); expect(sandDrag('fwd', 1, .61, SAND_FLOAT, 0)).toBeCloseTo(SAND.fwd.drag, 5); expect(sandDrag('fwd', 1, .61, 30, 0)).toBeCloseTo(SAND.fwd.drag, 5); expect(sandDrag('awd', 1, 1, 0, 0)).toBeCloseTo(SAND.awd.drag, 5);
  });
  test('nobody gets stuck for good: on every slope a car can hold, the sand leaves at least 30 % of the push', () => {
    for (const [id, s] of Object.entries(SPECS)) {
      const mu = s.grip * SAND[s.drive].grip, push = mu * share(id); expect(push, id).toBeGreaterThan(.2);
      for (let deg = 0; deg <= 20; deg += .5) { const slope = Math.sin(deg * Math.PI / 180); if (push * .7 - slope < .03) break; for (const v of [0, 1, 3, 10]) { const left = push - slope - sandDrag(s.drive, mu, share(id), v, slope); expect(left, `${id} at ${deg} degrees, ${v} m/s`).toBeGreaterThanOrEqual(push * .3 - 1e-9); } }
      // Flat sand takes the full table value from every car, and no car loses more than half of its push to it.
      expect(sandDrag(s.drive, mu, share(id), 0, 0), id).toBeCloseTo(SAND[s.drive].drag + SAND[s.drive].soft, 5); expect(sandDrag(s.drive, mu, share(id), 0, 0), id).toBeLessThan(push * .6);
    }
  });
});

describe('cars on the sand near Al Lahbab', () => {
  const w = new World(); let spot = { x: 0, y: 0 }, up = { x: 0, y: 0, h: 0, deg: 0 };
  beforeAll(async () => {
    const g = await loadGraph(), joints = tapers(g), have = new Set<string>(JSON.parse(readFileSync('public/world/manifest.json', 'utf8')).tiles);
    for (let i = 29; i <= 32; i++) for (let j = -24; j <= -22; j++) if (have.has(`${i}_${j}`)) w.add(await loadTile(`${i}_${j}`, joints));
    // An open place: sand, no road within 150 m, 700 m of room to the east. And the steepest place of these tiles, facing uphill.
    // Both on the measured ground. The estimated dunes are left out here, tests/dunes.test.ts drives on them: the way of 700 m passes no dune, and the steepest place is looked for outside their field.
    const field = (x: number, y: number) => x > DUNES.x0 - 30 && x < DUNES.x1 + 30 && y > DUNES.y0 - 30 && y < DUNES.y1 + 30, plain = (x: number, y: number) => { for (let d = 0; d < 50; d += 10) for (const s of [-20, 0, 20]) if (duneAt(x + d, y + s) > 0) return false; return true; };
    const free = (x: number, y: number, r: number) => { for (let a = -r; a <= r; a += 50) for (let b = -r; b <= r; b += 50) if (w.edgesNear(x + a, y + b).length || w.buildingsNear(x + a, y + b).length) return false; return true; };
    find: for (let y = -22900; y < -21200; y += 50) for (let x = 30100; x < 32200; x += 50) { let ok = groundOf(w.tiles, x, y) === GROUND.sand && free(x, y, 150); for (let d = 0; ok && d <= 700; d += 50) ok = free(x + d, y, 50) && groundOf(w.tiles, x + d, y) === GROUND.sand && plain(x + d, y); if (ok) { spot = { x, y }; break find; } }
    for (let y = -23900; y < -22100; y += 25) for (let x = 29100; x < 32900; x += 25) { if (field(x, y) || !free(x, y, 100) || groundOf(w.tiles, x, y) !== GROUND.sand) continue; const dx = (w.terrain(x + 12, y) - w.terrain(x - 12, y)) / 24, dy = (w.terrain(x, y + 12) - w.terrain(x, y - 12)) / 24, deg = Math.atan(Math.hypot(dx, dy)) * 180 / Math.PI; if (deg > up.deg) up = { x, y, h: Math.atan2(dy, dx), deg }; }
  }, 120000);
  /** Foot down for sec seconds, or until the car is `far` metres away. */
  const run = (id: string, at: { x: number; y: number }, h: number, sec: number, far = 1e9) => {
    const car = new Vehicle(SPECS[id], w), dt = 1 / 60; car.place(at.x, at.y, h); let air = 0, jump = 0, sand = 0, n = 0, off = 0;
    for (let t = 0; t < sec && Math.hypot(car.x - at.x, car.y - at.y) < far; t += dt) { const z = car.z; car.step(dt, { steer: 0, throttle: 1, brake: 0, handbrake: false }, 0); n++; if (car.airborne) air++; if (car.onSand) sand++; jump = Math.max(jump, Math.abs(car.z - z)); off = Math.max(off, Math.abs(car.z - w.terrain(car.x, car.y))); }
    return { car, t: n * dt, far: Math.hypot(car.x - at.x, car.y - at.y), kmh: car.vx * 3.6, air: air / n, sand: sand / n, jump, off, hits: car.contacts.length };
  };
  test('the place is open sand, and the height data has a slope there', () => { expect(spot.x, 'an open place on the sand').not.toBe(0); expect(up.deg).toBeGreaterThan(1.5); expect(up.deg).toBeLessThan(8); });
  test('every car of the game pulls away on the sand and reaches 25 km/h in 10 s, also up the steepest slope there', () => {
    for (const id of Object.keys(SPECS)) { const flat = run(id, spot, 0, 10), hill = run(id, up, up.h, 10); expect(flat.kmh, `${id} on flat sand`).toBeGreaterThan(25); expect(hill.kmh, `${id} up ${up.deg.toFixed(1)} degrees`).toBeGreaterThan(25); expect(flat.sand, id).toBeGreaterThan(.95); }
  });
  test('a Patrol and a Sunny drive 500 m over the sand: no fall, no jump, and the Patrol is ahead', () => {
    const p = run('patrol', spot, 0, 90, 500), s = run('sunny', spot, 0, 90, 500);
    for (const [id, r] of [['patrol', p], ['sunny', s]] as const) { expect(r.far, id).toBeGreaterThanOrEqual(500); expect(r.t, id).toBeLessThan(45); expect(Number.isFinite(r.car.x + r.car.y + r.car.z + r.car.vx), id).toBe(true); expect(r.off, `${id} leaves the ground`).toBeLessThan(.6); expect(r.jump, `${id} jumps`).toBeLessThan(.12); expect(r.air, id).toBeLessThan(.02); expect(r.hits, id).toBe(0); expect(r.sand, id).toBeGreaterThan(.95); }
    expect(p.t, `Patrol ${p.t.toFixed(1)} s, Sunny ${s.t.toFixed(1)} s`).toBeLessThan(s.t * .9); const p5 = run('patrol', spot, 0, 5), s5 = run('sunny', spot, 0, 5); expect(p5.kmh).toBeGreaterThan(s5.kmh);
  });
  test('a car on the road is not on sand', () => { const e = [...w.edges.values()].find(q => q.cls <= 5 && q.len > 80 && !(q.flags & 128))!, a = w.at(e, 1, 40, 0), car = new Vehicle(SPECS.sunny, w); car.place(a.x, a.y, a.h); for (let i = 0; i < 120; i++) car.step(1 / 60, { steer: 0, throttle: .3, brake: 0, handbrake: false }, 0); expect(car.onSand).toBe(false); expect(car.offWheels).toBe(0); });
});
