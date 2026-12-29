/** Water with a bottom: how high it stands, where the ground lies under it, and what a car does in it. No renderer, no clock, no chance. The map knows only the shore line, so the depths are estimates. */
import { Shore, shoreLines, waterAt } from './shore';
import { shoalAt } from './shoal';
import type { Tile } from './types';
import type { Vehicle } from './vehicle';
import type { World } from './world';

/** Metres under the level: a harbour or a lake, a fountain or a small basin, the sea at most. */
export const DEEP = 3.4, BASIN = .4, SEABED = 4.5, /** a basin is smaller than this, m² */ SMALL = 1500;
/** The sand of a beach: metres out from the shore line, and height, 1 = the land, 0 = the level. The same line as the sand that is drawn, see render/water.ts. Past 10.2 m it lies this much deeper for each metre, and from 17 m on, where no sand is drawn any more, the ground falls away. */
const SAND: readonly (readonly [number, number])[] = [[0, 1], [3, .78], [6.8, .34], [10.2, 0]], FALL = .11, SHELF = 17, STEEP = .36;
export const beach = (out: number, land: number) => { if (out >= 10.2) return -Math.min(SEABED, (Math.min(out, SHELF) - 10.2) * FALL + Math.max(0, out - SHELF) * STEEP); for (let i = 1; i < SAND.length; i++) if (out <= SAND[i][0]) { const [a, p] = SAND[i - 1], [b, q] = SAND[i]; return land * (p + (q - p) * Math.max(0, out - a) / (b - a)); } return 0; };

interface Coast { level: number; small: Uint8Array; /** x0, y0, x1, y1, soft for each piece */ l: Float32Array; cells: Map<number, number[]> }
const CELL = 25, FAR = 60, near = new WeakMap<Tile, Coast>(), key = (i: number, j: number) => (i + 8) * 100 + j + 8;
function coastOf(t: Tile): Coast {
  let c = near.get(t); if (c) return c; const { lines } = shoreLines(t, 256), l = new Float32Array(lines.length * 5), cells = new Map<number, number[]>();
  lines.forEach((q, n) => { l.set([q.x0, q.y0, q.x1, q.y1, q.kind === Shore.QUAY ? 0 : 1], n * 5); for (let i = Math.floor(Math.min(q.x0, q.x1) / CELL); i <= Math.floor(Math.max(q.x0, q.x1) / CELL); i++) for (let j = Math.floor(Math.min(q.y0, q.y1) / CELL); j <= Math.floor(Math.max(q.y0, q.y1) / CELL); j++) { const k = key(i, j), o = cells.get(k); if (o) o.push(n); else cells.set(k, [n]); } });
  const small = Uint8Array.from(t.water, w => { let a = 0, rim = false; const r = w.rings[0]; for (let i = 0, p = r.length - 2; i < r.length; p = i, i += 2) { a += r[p] * r[i + 1] - r[i] * r[p + 1]; if (r[i] < .3 || r[i + 1] < .3 || r[i] > 999.7 || r[i + 1] > 999.7) rim = true; } return !rim && Math.abs(a) / 2 < SMALL ? 1 : 0; });
  near.set(t, c = { level: t.water[0]?.z ?? 0, small, l, cells }); return c;
}
const HIT = { d: 0, soft: false };
/** The nearest shore of a place on the water, at most 60 m away. */
export function shoreNear(w: World, x: number, y: number): { d: number; soft: boolean } {
  let best = FAR; HIT.soft = false; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
    const t = a || b ? w.tiles.get(`${Math.floor(x / 1000) + a}_${Math.floor(y / 1000) + b}`) : w.tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`); if (!t?.water?.length) continue; const X = x - t.ox, Y = y - t.oy; if (X < -best || Y < -best || X > 1000 + best || Y > 1000 + best) continue;
    const c = coastOf(t), ci = Math.floor(X / CELL), cj = Math.floor(Y / CELL); for (let r = 0; r < 4 && (r - 1) * CELL < best; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const o = c.cells.get(key(ci + i, cj + j)); if (!o) continue; for (const n of o) { const q = n * 5, l = c.l, ax = l[q], ay = l[q + 1], u = l[q + 2] - ax, v = l[q + 3] - ay, f = Math.max(0, Math.min(1, ((X - ax) * u + (Y - ay) * v) / (u * u + v * v || 1))), d = Math.hypot(ax + u * f - X, ay + v * f - Y); if (d < best) { best = d; HIT.soft = l[q + 4] > 0; } } }
  } HIT.d = best; return HIT;
}
export interface Wet { /** height of the water */ level: number; /** height of the ground under it */ bed: number }
const inPolygon = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** The water of the map at a place, or null. Whether a road or a deck lies over it is for the caller to say. */
export function wetAt(w: World, x: number, y: number, out: Wet = { level: 0, bed: 0 }): Wet | null { if (!mapWet(w, x, y, out)) return null; for (const s of w.shoals) out.bed = Math.max(out.bed, shoalAt(s, x, y)); return out; }
function mapWet(w: World, x: number, y: number, out: Wet): Wet | null {
  if (!waterAt(w.tiles, x, y)) return null; const t = w.tiles.get(`${Math.floor(x / 1000)}_${Math.floor(y / 1000)}`)!, c = coastOf(t); out.level = c.level;
  if (c.small.includes(1)) { let big = false; const X = x - t.ox, Y = y - t.oy; for (let i = 0; i < t.water.length && !big; i++) if (!c.small[i] && inPolygon(t.water[i].rings[0], X, Y) && !t.water[i].rings.slice(1).some(h => inPolygon(h, X, Y))) big = true; if (!big) { out.bed = c.level - BASIN; return out; } }
  const s = shoreNear(w, x, y); out.bed = s.soft || s.d >= FAR ? c.level + (s.d >= FAR ? -SEABED : beach(s.d * (w.steepBeach ? 3 : 1), w.terrain(x, y) - c.level)) : c.level - DEEP; return out;
}
/** From here on wheels, feet and pieces lie on the bottom of the water, not on a lid over it. */
export function flood(w: World) { if (w.bed) return; const q: Wet = { level: 0, bed: 0 }; w.bed = (x, y) => wetAt(w, x, y, q)?.bed ?? null; }

/** dry: no water. wade: the wheels are in it. float: it swims, nose down. sink: it goes. gone: under water. */
export type Stage = 'dry' | 'wade' | 'float' | 'sink' | 'gone';
/** seconds afloat until the engine stops, until it sinks, and until the lamps go out */
export const TIMES = { engine: 2, float: 4.6, lamps: 8.2, gone: 10.5 } as const;
export type WaterNews = { t: 'splash' | 'wade' | 'engine' | 'sink' | 'gone'; v: number };
/** Water over the wheels in which a car no longer stands, metres. */
export const floats = (c: Pick<Vehicle, 'spec'>) => c.spec.length < 3 ? .5 : c.spec.cgh > .6 ? .85 : .62;

/** The player's car in the water. The physics of the wheels rest while it floats. */
export class Afloat {
  stage: Stage = 'dry'; /** seconds since it floats */ t = 0; /** water over the bottom of the wheels, m */ deep = 0; level = 0; news: WaterNews[] = []; /** seconds under water */ under = 0; private wx = 0; private wy = 0; private spray = 0; private at = { x: 0, y: 0 }; private readonly q: Wet = { level: 0, bed: 0 };
  constructor(private w: World) {}
  get on() { return this.stage === 'float' || this.stage === 'sink' || this.stage === 'gone'; }
  /** the engine has drawn water */ get dead() { return this.on && this.t > TIMES.engine; }
  /** the lamps are out */ get dark() { return this.on && this.t > TIMES.lamps; }
  clear() { this.stage = 'dry'; this.t = this.deep = this.under = 0; }
  /** Is a corner or the middle of the car over water, with no road under it? The level is left in this.level. */
  private touches(c: Vehicle): boolean {
    /* a road that carries the car keeps it dry, also in a tunnel under the sea */ const g = this.w.surface(c.x, c.y, c.z); if (g.edge && Math.abs(c.z - g.z) < 1.5) return false;
    let any = false; for (const [x, y] of [[c.x, c.y], ...c.corners()]) { const q = wetAt(this.w, x, y, this.q); if (q) { this.level = q.level; any = true; } } return any && this.level > -1e8;
  }
  /** After each step of the car, 120 a second. look = ask the map again. */
  step(dt: number, c: Vehicle, look: boolean) {
    if (this.on) { /* somebody has put the car elsewhere */ if (Math.hypot(c.x - this.at.x, c.y - this.at.y) > 5) this.clear(); else { this.move(dt, c); this.at.x = c.x; this.at.y = c.y; return; } }
    if (look) this.wet = this.touches(c); if (!this.wet) { if (this.stage !== 'dry') this.clear(); return; }
    const hz = (c.wheels[0] + c.wheels[1] + c.wheels[2] + c.wheels[3]) / 4; this.deep = Math.max(0, this.level - Math.max(c.z, Math.min(hz, c.z + .35))); if (this.deep <= .02) { this.stage = 'dry'; return; }
    if (this.stage === 'dry') { this.stage = 'wade'; this.news.push({ t: c.vz < -3 ? 'splash' : 'wade', v: Math.max(c.speed, -c.vz) }); }
    if (this.deep > floats(c)) { const s = Math.sin(c.heading), k = Math.cos(c.heading); this.stage = 'float'; this.t = 0; this.at.x = c.x; this.at.y = c.y; this.wx = k * c.vx - s * c.vy; this.wy = s * c.vx + k * c.vy; if (c.vz < -2 || c.speed > 6) this.news.push({ t: 'splash', v: Math.max(c.speed, -c.vz) }); return; }
    /* wading: the water holds the car back, more the deeper and the faster */ const k = Math.exp(-dt * this.deep * (1.1 + Math.abs(c.vx) * .32)); c.vx *= k; c.vy *= k; if ((this.spray -= dt) < 0 && Math.abs(c.vx) > 1.5) { this.spray = .12; this.news.push({ t: 'wade', v: Math.abs(c.vx) }); }
  }
  private wet = false;
  private move(dt: number, c: Vehicle) {
    const s = c.spec, t = this.t += dt, was = t - dt, nose = s.front >= .45 ? 1 : -1; if (was < TIMES.engine && t >= TIMES.engine) this.news.push({ t: 'engine', v: 0 }); if (this.stage === 'float' && t > TIMES.float) { this.stage = 'sink'; this.news.push({ t: 'sink', v: 0 }); }
    const g = Math.max(0, t - TIMES.float), bed = this.w.surface(c.x, c.y, c.z).z, down = Math.min(1, t / TIMES.float), z = Math.max(bed, this.level - .55 * Math.min(1, .5 + down * .5) - g * g * .085 - g * .06 + Math.sin(t * 2.3) * .035 * (1 - Math.min(1, g)));
    c.vz += ((z - c.z) * 16 - c.vz * 5) * dt; c.z += c.vz * dt; if (c.z < bed) { c.z = bed; c.vz = 0; } const calm = Math.exp(-dt * .95); this.wx *= calm; this.wy *= calm; c.yaw *= Math.exp(-dt * .8);
    /* a quay is a wall for what swims */ const x = c.x + this.wx * dt, y = c.y + this.wy * dt, r = s.length / 2; const l = Math.hypot(this.wx, this.wy) || 1; if (this.w.surface(x + this.wx / l * r, y + this.wy / l * r, c.z).z > c.z + .9) { this.wx *= -.25; this.wy *= -.25; } else { c.x = x; c.y = y; }
    c.heading += c.yaw * dt; const C = Math.cos(c.heading), S = Math.sin(c.heading); c.vx = C * this.wx + S * this.wy; c.vy = C * this.wy - S * this.wx;
    const flat = Math.min(1, Math.max(.25, (this.level - bed) / 1.3)), pitch = -nose * flat * (.05 + .11 * down + Math.min(.5, g * .13)), roll = flat * (Math.sin(t * 1.7) * .035 + Math.min(.2, g * .035)); c.pitch += (pitch - c.pitch) * Math.min(1, dt * 1.8); c.roll += (roll - c.roll) * Math.min(1, dt * 1.8);
    for (let i = 0; i < 4; i++) c.wheels[i] = c.z + (i < 2 ? 1 : -1) * s.wheelbase / 2 * Math.sin(c.pitch); c.offWheels = 4; c.airborne = false; c.steer *= calm; c.rpm = t > TIMES.engine ? c.rpm * Math.exp(-dt * 6) : c.rpm; c.power = t > TIMES.engine ? 0 : c.power;
    if (this.stage === 'gone') { this.under += dt; return; } if (t > TIMES.gone || c.z < this.level - 2.6) { this.stage = 'gone'; this.under = 0; this.news.push({ t: 'gone', v: 0 }); }
  }
}
