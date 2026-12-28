import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { layoutLimits } from '../src/core/limitSigns';
import { Marks, type MarkRow } from '../src/core/marks';
import { Rail } from '../src/core/rail';
import { limitPosts, railPosts } from '../src/core/standing';
import { SOLID_N, Solid } from '../src/core/solids';
import { tapers } from '../src/core/tapers';
import { World } from '../src/core/world';
import { SPECS, Vehicle } from '../src/core/vehicle';
import { Drive } from '../src/game/drive';
import { blocked, turns } from './sweep';
import { loadGraph, loadTile } from './util';

const file = (f: string) => { const b = readFileSync(new URL(`../public/world/${f}`, import.meta.url)); return JSON.parse((f.endsWith('gz') ? gunzipSync(b) : b).toString()); }, ROWS: MarkRow[] = file('landmarks.json').landmarks, marks = new Marks(ROWS, file('marks.json.gz')), rail = new Rail(file('rail.json.gz'));
const DT = 1 / 120, g = await loadGraph(), joints = tapers(g);
async function around(x: number, y: number, r = 1): Promise<World> { const w = new World(); w.side.graph = g; w.solids.show(marks); w.standing.set('rail', railPosts(rail)); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) try { w.add(await loadTile(`${Math.floor(x / 1000) + i}_${Math.floor(y / 1000) + j}`, joints)); } catch { /* the edge of the map */ } return w; }
const start = (w: World, x: number, y: number, car = 'sahra', seed = 7) => { const s = g.snap(x, y)!, d = new Drive({ world: w, graph: g, car, mode: 'free', mission: null, route: null, dest: null, density: 'empty', maxTraffic: 1, seed }); d.placeAt(s); return d; };
const cross = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => { const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px); return o(ax, ay, bx, by, cx, cy) * o(ax, ay, bx, by, dx, dy) < 0 && o(cx, cy, dx, dy, ax, ay) * o(cx, cy, dx, dy, bx, by) < 0; };

/** Drives like a kid: full throttle, wild steering, back a little when nothing moves, and on again. Counts walls that the middle of the car has crossed and how long it stayed inside something. */
export function kid(d: Drive, seconds: number, seed: number) {
  let r = seed * 7919 + 1; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, w = d.o.world, c = d.car, out = { through: [] as string[], held: [] as string[], back: 0, hits: 0, far: 0, top: 0 }; let steer = 0, left = 0, slow = 0, back = 0, px = c.x, py = c.y, held = 0;
  for (let t = 0; t < seconds; t += 1 / 30) {
    if ((left -= 1 / 30) < 0) { left = .5 + rnd() * 2.5; steer = rnd() < .4 ? 0 : rnd() * 2 - 1; } slow = c.speed < .8 && back <= 0 ? slow + 1 / 30 : 0; if (slow > .8) { slow = 0; back = 1 + rnd() * 1.5; c.lever(-1); steer = rnd() * 2 - 1; } if (back > 0 && (back -= 1 / 30) <= 0) { c.vx = Math.max(c.vx, -1); c.lever(1); }
    const n = d.events.length, z = c.z; d.step(1 / 30, { steer, throttle: 1, brake: 0, handbrake: false }, { wet: 0, night: false }); const ev = d.events.splice(0), jump = ev.some(e => e.t === 'back'); void n; out.hits += ev.filter(e => e.t === 'impact').length; out.back += +jump; out.top = Math.max(out.top, c.speed); out.far += Math.hypot(c.x - px, c.y - py);
    if (!jump) { const { n: m, d: q } = w.solids.near(px, py); for (let i = 0, o = 0; i < m; i++, o += SOLID_N) { const k = q[o + 8]; if (k !== Solid.HOUSE && k !== Solid.BARRIER && k !== Solid.MODEL || q[o + 7] < z + .3 || q[o + 6] > z + 1.2) continue; const a = q[o + 2] * q[o + 4], b = q[o + 3] * q[o + 4]; if (cross(px, py, c.x, c.y, q[o] - a, q[o + 1] - b, q[o] + a, q[o + 1] + b)) out.through.push(`${t.toFixed(1)} s ${c.x.toFixed(0)},${c.y.toFixed(0)} kind ${k} v ${c.speed.toFixed(0)}`); } }
    held = !jump && (w.solids.inside(c.x, c.y, c.z) || c.wedged > .1) ? held + 1 / 30 : 0; if (held > 2) { out.held.push(`${t.toFixed(1)} s ${c.x.toFixed(0)},${c.y.toFixed(0)}`); held = -60; } px = c.x; py = c.y;
  }
  return out;
}
export const SPOTS: [string, number, number][] = [['Karama', 460, 330], ['Downtown', -2060, -5330], ['Marina', -16500, -17800], ['Deira souks', 900, 2300], ['Al Fahidi', 300, 1500], ['Trade Centre', -1100, -1700], ['Business Bay', -3980, -5900], ['Satwa', -1500, -800], ['International City', 10880, -8840], ['Al Mankhool', -456, 500], ['Expo City', -15037, -31548], ['Festival City', 5264, -2554]];

describe('the player and solid things', () => {
  test('the check itself sees a car that drives through houses', async () => {
    const w = await around(460, 330), d = start(w, 460, 330); (d.car as unknown as { collideWorld(): void }).collideWorld = () => {}; const r = kid(d, 60, 1); expect(r.through.length).toBeGreaterThan(3);
  });
  test('a car that was put into a house or below the ground stands on the road again within two seconds', async () => {
    const w = await around(-2060, -5330), d = start(w, -2060, -5330), c = d.car, idle = { steer: 0, throttle: 0, brake: 0, handbrake: false }, run = (s: number) => { for (let t = 0; t < s; t += 1 / 30) d.step(1 / 30, idle, { wet: 0, night: false }); }; run(4); let n = 0;
    for (const [i, h] of [...w.tiles.values()].flatMap(t => t.buildings.filter(b => b.mh < 1 && b.kind !== 11 && b.maxx - b.minx > 25 && b.maxy - b.miny > 25).map(b => ({ x: t.ox + (b.minx + b.maxx) / 2, y: t.oy + (b.miny + b.maxy) / 2 }))).filter(q => w.solids.inside(q.x, q.y, w.terrain(q.x, q.y))).slice(0, 12).entries()) { c.place(h.x, h.y, i); run(2); expect(w.solids.inside(c.x, c.y, c.z)).toBe(false); expect(c.wedged).toBeLessThan(.1); if (d.events.splice(0).some(e => e.t === 'back')) { n++; expect(w.surface(c.x, c.y, c.z).edge).toBeTruthy(); } } expect(n).toBeGreaterThan(8);
    c.x = NaN; run(2); expect(Number.isFinite(c.x + c.y + c.z)).toBe(true); c.place(-2.5e5, 9e4, 0); run(2); expect(w.surface(c.x, c.y, c.z).edge).toBeTruthy();
  });
  test('a wall stops the car at 20 and at 200 km/h, head on and at an angle, and the car is damaged', async () => {
    const w = await around(460, 330); let n = 0;
    for (const t of w.tiles.values()) for (const b of t.buildings) { if (n >= 25 || b.mh > 0 || b.kind === 11) continue; const r = b.rings[0]; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const dx = r[i] - r[j], dy = r[i + 1] - r[j + 1], L = Math.hypot(dx, dy); if (L < 14) continue; const mx = t.ox + (r[i] + r[j]) / 2, my = t.oy + (r[i + 1] + r[j + 1]) / 2; let nx = -dy / L, ny = dx / L; if (w.solids.inside(mx + nx, my + ny, w.terrain(mx, my))) { nx = -nx; ny = -ny; }
        const free = [3, 5, 7, 9, 11].every(k => !w.solids.hit(mx + nx * k, my + ny * k, w.terrain(mx, my) + .8, 1.6) && !w.solids.inside(mx + nx * k, my + ny * k, w.terrain(mx, my))); if (!free || !w.solids.hit(mx, my, w.terrain(mx, my) + .8, .1)) continue; n++;
        for (const kmh of [20, 80, 200]) for (const a of [0, .7]) { const d = start(w, 460, 330), c = d.car; c.place(mx + nx * 9, my + ny * 9, Math.atan2(-ny, -nx) + a); c.vx = kmh / 3.6; let near = 9; for (let k = 0; k < 1.2 / DT; k++) { c.step(DT, { steer: 0, throttle: 0, brake: 0, handbrake: false }, 0); if (Math.abs((c.x - mx) * -ny + (c.y - my) * nx) > L / 2) break; /* round the corner */ near = Math.min(near, (c.x - mx) * nx + (c.y - my) * ny); } expect(near).toBeGreaterThan(c.spec.width / 2 - .05); if (kmh > 60 && near < 3) { expect(c.damage).toBeGreaterThan(.02); } }
        break; } } expect(n).toBeGreaterThan(10);
  });
  test('the car springs back from a wall, a little more when it was faster, and slides along it at a flat angle', () => {
    const w = new World(); w.surface = () => ({ z: 0, edge: null, paved: true, deck: false, edgeDist: 9 }); w.solids.near = () => ({ n: 1, d: Float64Array.from([10, 0, 0, 1, 200, .06, -1, 9, Solid.HOUSE, 3]) });
    const run = (kmh: number, a: number) => { const c = new Vehicle(SPECS.sahra, w); c.place(0, 0, a, 0); c.vx = kmh / 3.6; let far = 0, back = 0; for (let k = 0; k < 480; k++) { c.step(DT, { steer: 0, throttle: 0, brake: 0, handbrake: false }, 0); far = Math.max(far, c.x); back = Math.max(back, far - c.x); expect(c.x).toBeLessThan(10); } return { back, y: c.y, dmg: c.damage, n: c.contacts.length }; };
    const l = [20, 40, 80, 160].map(v => run(v, 0)); for (let i = 0; i < 4; i++) { expect(l[i].back).toBeGreaterThan(.5); expect(l[i].back).toBeLessThan(20); expect(l[i].n).toBeLessThan(4); if (i) { expect(l[i].back).toBeGreaterThan(l[i - 1].back); expect(l[i].dmg).toBeGreaterThan(l[i - 1].dmg); } } const s = run(80, 1.3); expect(s.y).toBeGreaterThan(30); expect(s.dmg).toBeLessThan(.15);
  });
  const drive = (w: World, x: number, y: number, z: number, h: number, kmh: number) => { const c = new Vehicle(SPECS.sahra, w); c.place(x, y, h, z); c.vx = kmh / 3.6; const l: number[] = []; for (let k = 0; k < 360; k++) { c.step(DT, { steer: 0, throttle: .5, brake: 0, handbrake: false }, 0); l.push(c.x, c.y); } return { c, l }; };
  /** A car starts d metres before a thing and drives at its middle. The thing has to be free from one side at least. */
  const at = (w: World, x: number, y: number, d: number, what: string) => { let ran = 0; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, X = x - Math.cos(a) * d, Y = y - Math.sin(a) * d, z = w.terrain(X, Y); if (Math.abs(z - w.terrain(x, y)) > .6 || w.solids.inside(X, Y, z)) continue; let clear = true; for (let q = -3; q < d - 4 && clear; q += 1) for (const o of [-1.3, 0, 1.3]) if (w.solids.hit(X + Math.cos(a) * q - Math.sin(a) * o, Y + Math.sin(a) * q + Math.cos(a) * o, z + .7, .2) || w.surface(X + Math.cos(a) * q, Y + Math.sin(a) * q, z).z > z + .5) clear = false; if (!clear) continue; ran++; const { c, l } = drive(w, X, Y, z, a, 50); let min = 99; for (let k = 0; k < l.length; k += 2) min = Math.min(min, Math.hypot(l[k] - x, l[k + 1] - y)); expect(c.contacts.length, `${what} at ${x.toFixed(0)}, ${y.toFixed(0)} from ${i * 30} degrees`).toBeGreaterThan(0); expect(min, what).toBeGreaterThan(.6); } return ran; };
  test('metro columns stop a car', async () => {
    const w = await around(-1100, -1700); const col = rail.piers.filter(p => p[4] === 1 && Math.hypot(p[0] + 1100, p[1] + 1700) < 1200).map(p => [p[0] - Math.sin(p[3]) * p[6], p[1] + Math.cos(p[3]) * p[6]]); expect(col.length).toBeGreaterThan(10); let n = 0; for (const p of col.slice(0, 25)) n += at(w, p[0], p[1], 9, 'metro column'); expect(n).toBeGreaterThan(10);
  });
  test('bus shelters stop a car', async () => {
    /* Every shelter stands in the list, only one that reaches into a lane is left out. */ const w = await around(1500, 2500), t = w.tiles.get('1_2')!, bus = t.bus.map(b => [t.ox + b.x + Math.sin(b.h) * .9, t.oy + b.y - Math.cos(b.h) * .9]); let kept = 0, n = 0; expect(bus.length).toBeGreaterThan(3);
    for (const [x, y] of bus) { const lane = w.edgesNear(x, y).some(e => { const p = w.project(e, x, y); return p.over < 3 && Math.abs(p.lat) < e.hw + 2.7; }); if (w.solids.hit(x, y, w.terrain(x, y) + .7, .05)) { kept++; n += at(w, x, y, 8, 'bus shelter'); } else expect(lane, `shelter at ${x.toFixed(0)}, ${y.toFixed(0)} is missing and no lane is near`).toBe(true); } expect(kept).toBeGreaterThan(2); expect(n).toBeGreaterThan(0);
  });
  test('posts of speed limit signs are solid', async () => {
    const w = await around(460, 330), t = w.tiles.get('0_0')!; let n = 0; const signs = layoutLimits(w, t); w.standing.set('limits', limitPosts(signs)); for (const s of signs.filter(q => q.mount === 0).slice(0, 30)) { const { n: m, d } = w.solids.near(s.x, s.y); for (let i = 0, o = 0; i < m; i++, o += SOLID_N) if (d[o + 8] === Solid.POST && Math.hypot(d[o] - s.x, d[o + 1] - s.y) < .02) { n++; break; } } expect(n).toBeGreaterThan(15);
  });
  test('fences round building sites stop a car', async () => {
    let n = 0, all = 0; for (const k of ['-2_-4', '-4_-7']) { const [a, b] = k.split('_').map(Number), w = await around(a * 1000 + 500, b * 1000 + 500), t = w.tiles.get(k)!, f = t.street!.plots!.fence; all += f.length / 5; for (let o = 0; o < f.length && n < 8; o += 5 * 7) n += at(w, t.ox + f[o], t.oy + f[o + 1], 9, 'building fence'); } expect(all).toBeGreaterThan(20); expect(n).toBeGreaterThan(5);
  });
  test('umbrellas with loungers on a beach stop a car', async () => {
    const seats = (f: string) => JSON.parse(readFileSync(new URL(`../src/render/models/sights/${f}.json`, import.meta.url), 'utf8')), coast = seats('coast');
    for (const [id, rows] of [['the_beach', seats('jbr_seats')], ...['kite_beach', 'public_beach', 'j1_beach'].map(q => [q, coast[q].seats])] as [string, number[][]][]) {
      const r = ROWS.find(q => q.id === id)!, a = r.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), at_ = rows.map(([u, v]): [number, number] => [r.x + u * c - v * s, r.y + u * s + v * c]), W = await around(...at_[0]); let ran = 0;
      for (const [x, y] of at_) if (W.tiles.has(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)) expect(W.solids.near(x, y).n && W.solids.hit(x, y, W.terrain(x, y) + .7, 1.4), `${id} ${x.toFixed(0)},${y.toFixed(0)}`).toBe(true);
      for (let i = 0; i < at_.length && ran < 6; i += 9) ran += at(W, ...at_[i], 9, `loungers of ${id}`); expect(ran, id).toBeGreaterThan(0);
    }
  }, 60000);
  test.each(['burj_khalifa', 'museum_future', 'dubai_frame', 'atlantis', 'dubai_opera', 'deira_clocktower', 'jumeirah_mosque', 'etihad_museum'])('%s stops a car from all sides', async id => {
    const r = ROWS.find(q => q.id === id)!; const W = await around(r.x, r.y); let hit = 0; const low = marks.at(r.x, r.y).find(q => q.low && q.x === r.x && q.y === r.y); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; for (let d = 12; d < 160; d += 3) { const X = r.x - Math.cos(a) * d, Y = r.y - Math.sin(a) * d, z = W.terrain(X, Y); if (W.solids.inside(X, Y, z) || W.solids.hit(X, Y, z + .7, 3)) continue; const { c } = drive(W, X, Y, z, a, 90); if (c.contacts.length) hit++; expect(W.solids.inside(c.x, c.y, c.z), `${id} from ${i * 22.5} degrees`).toBe(false); break; } } expect(low, id).toBeTruthy(); expect(hit, id).toBeGreaterThan(5);
  });
  test('a solid that stands in a lane by mistake gives way after twenty seconds, a wall beside the road never does', async () => {
    const w = await around(-2060, -5330), d = start(w, -2060, -5330), c = d.car, go = (s: number) => { for (let t = 0; t < s; t += 1 / 30) d.step(1 / 30, { steer: 0, throttle: .3, brake: 0, handbrake: false }, { wet: 0, night: false }); }; const x = c.x + Math.cos(c.heading) * 12, y = c.y + Math.sin(c.heading) * 12, h = c.heading;
    const near = w.solids.near.bind(w.solids), row = [x, y, Math.cos(h + Math.PI / 2), Math.sin(h + Math.PI / 2), 4.5, .1, c.z - 5, c.z + 5, Solid.THING, 0];
    w.solids.add((_a, _b, _c, _d, put) => put(x, y, h + Math.PI / 2, 9, .2, c.z - 5, c.z + 5, Solid.THING)); expect(w.solids.hit(x, y, c.z + .7, .1)).toBe(false); /* the list leaves it out, so it goes in by force */ w.solids.near = (X, Y) => { const l = near(X, Y); return { n: l.n + 1, d: Float64Array.from([...l.d, ...row]) }; }; go(15); const on = (c.x - x) * Math.cos(h) + (c.y - y) * Math.sin(h); expect(on).toBeLessThan(0); expect(d.gaveWay.length).toBe(0); go(14); expect(d.gaveWay.length).toBe(1); expect((c.x - x) * Math.cos(h) + (c.y - y) * Math.sin(h)).toBeGreaterThan(1); go(4); expect(c.pass).toBe(null);
  });
  test('a car that is put back twice at one place goes on further along the road the third time', async () => {
    const w = await around(-2060, -5330), d = start(w, -2060, -5330), c = d.car, at: [number, number][] = []; for (let i = 0; i < 90; i++) d.step(1 / 30, { steer: 0, throttle: .3, brake: 0, handbrake: false }, { wet: 0, night: false }); const x = c.x, y = c.y;
    for (let i = 0; i < 4; i++) { c.place(x, y, c.heading); d.locate(); d.putBack('wall'); at.push([c.x, c.y]); expect(w.surface(c.x, c.y, c.z).edge).toBeTruthy(); expect(w.solids.hit(c.x, c.y, c.z + .7, .9)).toBe(false); } const D = at.map(q => Math.hypot(q[0] - x, q[1] - y)); expect(D[1]).toBeGreaterThan(15); expect(D[2]).toBeGreaterThan(D[1] + 10); expect(D[3]).toBeGreaterThan(D[2]);
  });
  const ROUND = 427;
  test('a wild driver never gets through a wall and is never held in one', async () => {
    const bad: string[] = [], round: string[] = []; for (const [name, x, y] of SPOTS) { const w = await around(x, y); const near = (X: number, Y: number) => Math.abs(X - x) < 500 && Math.abs(Y - y) < 500; for (const q of blocked(w, w.edges.values(), near)) bad.push(`${name} in a lane: ${q}`); for (const q of turns(w, w.edges.values(), near, round)) if ((q.kind === Solid.HOUSE || q.kind === Solid.BARRIER) && q.deep > .35 && Math.abs(q.turn) < 2.2) bad.push(`${name} in a turn: ${q.say}`); for (const [i, car] of ['sahra', 'mini', 'p911'].entries()) { const r = kid(start(w, x, y, car), 60, i + 1); if (process.env.SHOW) console.log(name, car, JSON.stringify(r)); for (const q of [...r.through.map(s => 'through ' + s), ...r.held.map(s => 'held ' + s)]) bad.push(`${name} ${car} ${q}`); } } expect(bad).toEqual([]);
    /* a car of this size does not drive these in one go: corners too tight in the map, or too tight for this simple driver. The number may only go down */ console.log(`${round.length} turns past 180 degrees\n${round.join('\n')}`); expect(round.length, round.join('\n')).toBeLessThanOrEqual(ROUND);
  }, 600000);
});
