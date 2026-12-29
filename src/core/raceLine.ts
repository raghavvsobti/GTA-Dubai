/** A race course: the middle of a closed road, how much room there is on both sides, the fast line through it, and how fast a car can take it.
 *  The points come from the map (tools/race/bake.ts lays them along real roads). This file draws nothing and knows no screen. */

/** What stands in public/world/race.json.gz, whole numbers: x, y, z, off in centimetres, room in decimetres, each as the step from the one before. */
export interface RaceRow { step: number; loop: boolean; /** arcs of the road graph, in order. Empty on sand */ arcs: number[]; /** the grid stands before this place, metres */ from: number; x: number[]; y: number[]; z: number[]; l: number[]; r: number[]; off: number[]; /** closed side roads: x, y, z in dm, heading in 1/100, width in dm */ shut: number[] }
export interface RaceFile { v: 1; map: string; courses: Record<string, RaceRow> }
export interface Shut { x: number; y: number; z: number; h: number; w: number }
export interface Course {
  id: string; n: number; step: number; len: number; loop: boolean; sand: boolean; arcs: number[]; /** metres: the start line */ from: number;
  /** middle of the road */ x: Float64Array; y: Float64Array; z: Float64Array; h: Float64Array;
  /** metres from the middle to the edge, left and right */ l: Float32Array; r: Float32Array;
  /** the fast line: metres to the left of the middle */ off: Float32Array; /** bend of the fast line, 1/m, left is positive */ k: Float32Array; shut: Shut[];
}
export interface RaceCar { mass: number; powerKw: number; grip: number; brake: number; cda: number; vmax: number; eff: number; drive: 'fwd' | 'rwd' | 'awd'; sandy: number; /** N at the road at each m/s in the best gear, see raceCar */ force?: Float32Array; /** share of the weight that pushes */ hold?: number }
const G = 9.81;
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const sums = (l: number[], f: number) => { const o = new Float64Array(l.length); let s = 0; for (let i = 0; i < l.length; i++) { s += l[i]; o[i] = s * f; } return o; };
export const steps = (l: ArrayLike<number>, f: number) => { const o: number[] = []; let was = 0; for (let i = 0; i < l.length; i++) { const v = Math.round(l[i] * f); o.push(v - was); was = v; } return o; };
export const at = (c: { n: number; loop: boolean }, i: number) => c.loop ? ((i % c.n) + c.n) % c.n : Math.max(0, Math.min(c.n - 1, i));

export function readCourse(id: string, row: RaceRow, sand = false): Course {
  const x = sums(row.x, .01), n = x.length, c: Course = { id, n, step: row.step, len: row.loop ? n * row.step : (n - 1) * row.step, loop: row.loop, sand, arcs: row.arcs, from: row.from, x, y: sums(row.y, .01), z: sums(row.z, .01), h: new Float64Array(n), l: Float32Array.from(sums(row.l, .1)), r: Float32Array.from(sums(row.r, .1)), off: Float32Array.from(sums(row.off, .01)), k: new Float32Array(n), shut: [] };
  for (let i = 0; i + 4 < row.shut.length; i += 5) c.shut.push({ x: row.shut[i] / 10, y: row.shut[i + 1] / 10, z: row.shut[i + 2] / 10, h: row.shut[i + 3] / 100, w: row.shut[i + 4] / 10 });
  turns(c); return c;
}
/** Headings of the middle and bends of the fast line. */
export function turns(c: Course) {
  for (let i = 0; i < c.n; i++) { const a = at(c, i - 1), b = at(c, i + 1); c.h[i] = Math.atan2(c.y[b] - c.y[a], c.x[b] - c.x[a]); }
  const X = (i: number) => c.x[i] - Math.sin(c.h[i]) * c.off[i], Y = (i: number) => c.y[i] + Math.cos(c.h[i]) * c.off[i];
  for (let i = 0; i < c.n; i++) { const a = at(c, i - 2), b = at(c, i + 2), ax = X(i) - X(a), ay = Y(i) - Y(a), bx = X(b) - X(i), by = Y(b) - Y(i), d = (Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2; c.k[i] = d < 1 ? 0 : Math.atan2(ax * by - ay * bx, ax * bx + ay * by) / d; }
}
/** Lays the fast line: the points move sideways inside the road until the bends are as wide as they get. First few points, then more. half = half a car and some air. */
export function layLine(c: Course, half = 1.7) {
  const nx = c.h.map(h => -Math.sin(h)), ny = c.h.map(h => Math.cos(h)), lo = c.r.map(r => -Math.max(0, r - half)), hi = c.l.map(l => Math.max(0, l - half));
  for (const k of [16, 8, 4, 2, 1]) {
    const m = Math.floor(c.n / k); if (m < 8) continue; const id = Array.from({ length: m }, (_, i) => c.loop ? Math.round(i * c.n / m) % c.n : Math.round(i * (c.n - 1) / (m - 1))), q = (j: number) => c.loop ? ((j % m) + m) % m : Math.max(0, Math.min(m - 1, j)), o = id.map(i => c.off[i]);
    const px = (j: number) => { const i = id[q(j)]; return c.x[i] + nx[i] * o[q(j)]; }, py = (j: number) => { const i = id[q(j)]; return c.y[i] + ny[i] * o[q(j)]; };
    for (let t = 0; t < 120; t++) for (let j = 0; j < m; j++) { if (!c.loop && (j < 2 || j > m - 3)) continue; const i = id[j], tx = (4 * (px(j - 1) + px(j + 1)) - px(j - 2) - px(j + 2)) / 6, ty = (4 * (py(j - 1) + py(j + 1)) - py(j - 2) - py(j + 2)) / 6, w = (tx - c.x[i]) * nx[i] + (ty - c.y[i]) * ny[i]; o[j] += (Math.max(lo[i], Math.min(hi[i], w)) - o[j]) * .9; }
    for (let i = 0; i < c.n; i++) { const t = c.loop ? i * m / c.n : i * (m - 1) / (c.n - 1), j = Math.floor(t), u = t - j; c.off[i] = Math.max(lo[i], Math.min(hi[i], o[q(j)] * (1 - u) + o[q(j + 1)] * u)); }
  }
}

export interface Place { x: number; y: number; z: number; h: number; /** slope along the way */ up: number; l: number; r: number; off: number; k: number }
/** A place on the course. s in metres, side in metres to the left of the middle. */
export function placeAt(c: Course, s: number, side = 0, p: Place = { x: 0, y: 0, z: 0, h: 0, up: 0, l: 0, r: 0, off: 0, k: 0 }): Place {
  const t = c.loop ? (((s % c.len) + c.len) % c.len) / c.step : Math.max(0, Math.min(c.n - 1.001, s / c.step)), i = Math.floor(t) % c.n, j = at(c, i + 1), u = t - Math.floor(t), mix = (a: ArrayLike<number>) => a[i] + (a[j] - a[i]) * u;
  p.h = c.h[i] + wrap(c.h[j] - c.h[i]) * u; p.x = mix(c.x) - Math.sin(p.h) * side; p.y = mix(c.y) + Math.cos(p.h) * side; p.z = mix(c.z); p.up = (c.z[j] - c.z[i]) / c.step; p.l = mix(c.l); p.r = mix(c.r); p.off = mix(c.off); p.k = mix(c.k); return p;
}
/** Where a point is on the course. guess: metres from the last time, so a road that crosses or comes back does not count. */
export function find(c: Course, x: number, y: number, guess = -1, o = { s: 0, side: 0, d: 0 }) {
  let b = 0, bd = Infinity; const look = (i: number) => { if (!c.loop && (i < 0 || i >= c.n)) return; const q = at(c, i), d = (c.x[q] - x) ** 2 + (c.y[q] - y) ** 2; if (d < bd) { bd = d; b = q; } };
  if (guess >= 0) { const g = Math.round(guess / c.step); for (let i = -8; i <= 16; i++) look(g + i); } else for (let i = 0; i < c.n; i++) look(i);
  const dx = x - c.x[b], dy = y - c.y[b], cs = Math.cos(c.h[b]), sn = Math.sin(c.h[b]), s = b * c.step + dx * cs + dy * sn; o.s = c.loop ? ((s % c.len) + c.len) % c.len : s; o.side = -dx * sn + dy * cs; o.d = Math.sqrt(bd); return o;
}
/** From a to b along the way, the short way round on a loop. */
export const ahead = (c: { loop: boolean; len: number }, a: number, b: number) => { let d = b - a; if (c.loop) { if (d < -c.len / 2) d += c.len; else if (d > c.len / 2) d -= c.len; } return d; };

export interface Air { /** 0 to 1 */ wet: number; /** share of the grip that is left on this ground */ hold: number }
interface Gears { wheelR: number; torque: number; redline: number; gears: readonly number[]; final: number; ev?: boolean; front: number; wheelbase: number; cgh: number }
/** The type of a car as a race car: what its engine pushes with at each speed, from the same torque curve and gears as in vehicle.ts. */
export function raceCar(s: RaceCar & Gears): RaceCar {
  const force = new Float32Array(120); for (let v = 0; v < 120; v++) for (const g of s.gears) { const q = g * s.final, rpm = Math.max(s.ev ? 1 : 1900, Math.max(v, .5) / s.wheelR * 9.549 * q); if (rpm > s.redline * .97) continue; const x = rpm / s.redline, c = s.ev ? 1 : .62 + .9 * x - .55 * x * x - .25 * Math.max(0, x - .85); force[v] = Math.max(force[v], Math.min(s.torque * c, s.powerKw * 1000 / (rpm / 9.549)) * q * s.eff / s.wheelR * (s.ev ? 1 : .95)); }
  const move = .35 * s.cgh / s.wheelbase, hold = s.drive === 'fwd' ? (s.front - move) * .9 : s.drive === 'rwd' ? (1 - s.front + move) * .9 : Math.min(1, (s.front - move) / .45, (1 - s.front + move) / .55) * .9;
  return { mass: s.mass, powerKw: s.powerKw, grip: s.grip, brake: s.brake, cda: s.cda, vmax: s.vmax, eff: s.eff, drive: s.drive, sandy: s.sandy ?? 1, force, hold };
}
export const holdOf = (car: RaceCar, wet: number, sand = 1) => car.grip * sand * (1 - .3 * wet);
/** m/s2 that the engine gives at a speed: what the tyres carry, what the power allows. The same numbers as in vehicle.ts, without its gears. */
export function pull(car: RaceCar, v: number, hold: number) { const F = car.force, i = Math.min(118, Math.floor(v)), f = F ? F[i] + (F[i + 1] - F[i]) * Math.min(1, v - i) : car.powerKw * 1000 * car.eff * .87 / Math.max(v, 6); return Math.min(hold * G * (car.hold ?? .55), f / car.mass) * Math.min(1, Math.max(0, (car.vmax + 1 - v * 3.6) / 3)); }
/** m/s2 that air and wheels take. draft: share of the air that a car ahead takes away. */
export const drag = (car: RaceCar, v: number, draft = 0, roll = .012) => .5 * 1.17 * car.cda * (1 - draft) * v * v / car.mass + roll * G;

export interface Pace { /** m/s at each point of the course */ v: Float32Array; /** seconds from the start line to the end, or for one lap */ time: number }
/** How fast this car can be at each place: the bend sets the most, then it has to be able to brake for it and to get there. skill 1 = all that the tyres hold in a careful model. */
export function pace(c: Course, car: RaceCar, o: { wet?: number; skill?: number; sand?: number; /** rolling resistance */ roll?: number } = {}): Pace {
  const { n } = c, skill = o.skill ?? 1, hold = holdOf(car, o.wet ?? 0, o.sand ?? 1), side = hold * G * .82 * skill * skill, stop = Math.min(car.brake * G, hold * G * .9) * .82 * skill, top = car.vmax / 3.6, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = Math.min(top, Math.sqrt(side / Math.max(Math.abs(c.k[i]), 1e-5)));
  // Four points around count: a bend is entered before it is measured.
  const w = v.slice(); for (let i = 0; i < n; i++) v[i] = Math.min(w[i], w[at(c, i - 1)] * 1.03, w[at(c, i + 1)] * 1.03);
  const rounds = c.loop ? 2 : 1, slope = (i: number) => G * (c.z[at(c, i + 1)] - c.z[i]) / c.step; if (!c.loop) v[0] = Math.min(v[0], 8);
  for (let r = 0; r < rounds; r++) for (let i = c.loop ? 0 : 1; i < n; i++) { const a = at(c, i - 1), u = v[a], g = pull(car, u, hold) - drag(car, u, 0, o.roll) - slope(a); v[i] = Math.min(v[i], Math.sqrt(Math.max(9, u * u + 2 * g * c.step))); }
  for (let r = 0; r < rounds; r++) for (let i = c.loop ? n - 1 : n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[at(c, i + 1)] ** 2 + 2 * Math.max(1, stop + slope(i)) * c.step));
  let time = 0; for (let i = 0; i < (c.loop ? n : n - 1); i++) if (c.loop || i * c.step >= c.from) time += c.step / Math.max(1, (v[i] + v[at(c, i + 1)]) / 2); return { v, time };
}
/** Bends that need the brake, and the fastest place, for the setup screen. Whole course, or its first part. */
export function facts(c: Course, p: Pace, to = c.len) {
  let bends = 0, top = 0, where = 0, turn = 0, side = 0; const last = Math.min(c.n, Math.round(to / c.step));
  for (let i = 0; i < last; i++) { const k = c.k[i]; if (p.v[i] > top + .01) { top = p.v[i]; where = i * c.step; } if (Math.abs(k) > 1 / 350 && (!side || Math.sign(k) === side)) { side = Math.sign(k); turn += Math.abs(k) * c.step; } else { if (turn > .35) bends++; turn = 0; side = 0; } } if (turn > .35) bends++;
  return { bends, top, where };
}
