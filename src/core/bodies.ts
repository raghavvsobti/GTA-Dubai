/** Rigid bodies after a crash: cars that are pushed and turn, and things that tip over or fly a short way. Pure steps of a fixed size, nothing is created in them. */
import { SOLID_N, touches, type Push } from './solids';

export const G = 9.81;
/** a car that is hit: e = what springs back, MU = friction between two bodies */
export const E = .12, MU = .35;
export interface Mover { x: number; y: number; vx: number; vy: number; /** yaw rate, counter-clockwise */ w: number; m: number; /** moment of inertia about the upright axis */ I: number }
export interface Box extends Mover { h: number; hl: number; hw: number }
/** A thing also moves up and down and tips about its foot. */
export interface Thing extends Box { z: number; vz: number; tall: number; /** 0 upright, PI/2 flat */ tilt: number; tiltW: number; /** the way it falls, radians from east */ fall: number }
export const inertia = (m: number, len: number, wid: number) => m * (len * len + wid * wid) / 12;

/** Where two boxes that overlap touch: the middle of the corners of one that lie in the other. n points from b to a. */
export function contactPoint(a: Box, b: Box, nx: number, ny: number, out: { x: number; y: number }) {
  let n = 0, X = 0, Y = 0;
  for (let k = 0; k < 2; k++) { const p = k ? b : a, q = k ? a : b, c = Math.cos(p.h), s = Math.sin(p.h), C = Math.cos(q.h), S = Math.sin(q.h);
    for (let i = 0; i < 4; i++) { const f = i < 2 ? p.hl : -p.hl, l = i % 2 ? p.hw : -p.hw, x = p.x + c * f - s * l, y = p.y + s * f + c * l, dx = x - q.x, dy = y - q.y; if (Math.abs(dx * C + dy * S) <= q.hl + .02 && Math.abs(dy * C - dx * S) <= q.hw + .02) { X += x; Y += y; n++; } } }
  if (n) { out.x = X / n; out.y = Y / n; } else { const c = Math.cos(a.h), s = Math.sin(a.h), r = Math.abs(c * nx + s * ny) * a.hl + Math.abs(-s * nx + c * ny) * a.hw; out.x = a.x - nx * r; out.y = a.y - ny * r; }
  return out;
}
/**
 * Equal and opposite impulse on two bodies at the point (px, py), n from b to a. b may have an endless mass: a wall.
 * Returns the closing speed, 0 when they move apart. jx, jy of `last` hold the impulse on a.
 */
export const last = { jx: 0, jy: 0 };
export function impulse(a: Mover, b: Mover, nx: number, ny: number, px: number, py: number, e = E, mu = MU): number {
  const ax = px - a.x, ay = py - a.y, bx = px - b.x, by = py - b.y, ia = 1 / a.m, ib = 1 / b.m, Ia = 1 / a.I, Ib = 1 / b.I;
  const rx = a.vx - a.w * ay - (b.vx - b.w * by), ry = a.vy + a.w * ax - (b.vy + b.w * bx), vn = rx * nx + ry * ny; last.jx = last.jy = 0; if (vn >= 0) return 0;
  const an = ax * ny - ay * nx, bn = bx * ny - by * nx, kn = ia + ib + an * an * Ia + bn * bn * Ib, j = -(1 + e) * vn / kn;
  apply(a, b, nx * j, ny * j, ax, ay, bx, by); last.jx = nx * j; last.jy = ny * j;
  // Friction along the face, never more than what stops the sliding there.
  const tx = -ny, ty = nx, sx = a.vx - a.w * ay - (b.vx - b.w * by), sy = a.vy + a.w * ax - (b.vy + b.w * bx), vt = sx * tx + sy * ty, at = ax * ty - ay * tx, bt = bx * ty - by * tx, jt = Math.max(-mu * j, Math.min(mu * j, -vt / (ia + ib + at * at * Ia + bt * bt * Ib)));
  apply(a, b, tx * jt, ty * jt, ax, ay, bx, by); last.jx += tx * jt; last.jy += ty * jt; return -vn;
}
function apply(a: Mover, b: Mover, jx: number, jy: number, ax: number, ay: number, bx: number, by: number) {
  a.vx += jx / a.m; a.vy += jy / a.m; a.w += (ax * jy - ay * jx) / a.I; b.vx -= jx / b.m; b.vy -= jy / b.m; b.w -= (bx * jy - by * jx) / b.I;
}
/** An endless mass, for walls. */
export const WALL = (): Mover => ({ x: 0, y: 0, vx: 0, vy: 0, w: 0, m: Infinity, I: Infinity });
const still = WALL(), P: Push = { nx: 0, ny: 0, d: 0, x: 0, y: 0 };
/** Pushes a body out of the solids of a list and takes away the speed into them. from, to = the heights the body covers. */
export function walls(b: Box, list: { n: number; d: Float64Array }, from: number, to: number) {
  const { n, d } = list, reach = b.hl + b.hw;
  for (let round = 0; round < 3; round++) { let any = false; const c = Math.cos(b.h), s = Math.sin(b.h);
    for (let i = 0, q = 0; i < n; i++, q += SOLID_N) { const r = reach + d[q + 4] + d[q + 5], dx = d[q] - b.x, dy = d[q + 1] - b.y; if (dx > r || dx < -r || dy > r || dy < -r || d[q + 7] < from || d[q + 6] > to || !touches(b.x, b.y, c, s, b.hl, b.hw, d, q, P)) continue;
      any = true; b.x += P.nx * (P.d + .002); b.y += P.ny * (P.d + .002); still.x = P.x; still.y = P.y; impulse(b, still, P.nx, P.ny, P.x, P.y, .15, .3); }
    if (!any) break; }
}
/** A car that nobody steers slides on its tyres: more across than along, and it stops turning. Never adds speed. */
export function stepCar(b: Box, dt: number) {
  const c = Math.cos(b.h), s = Math.sin(b.h); let f = b.vx * c + b.vy * s, l = b.vy * c - b.vx * s;
  f -= Math.sign(f) * Math.min(Math.abs(f), 3.5 * dt); l -= Math.sign(l) * Math.min(Math.abs(l), 7 * dt); b.vx = f * c - l * s; b.vy = f * s + l * c;
  b.w -= Math.sign(b.w) * Math.min(Math.abs(b.w), 3.5 * dt); b.x += b.vx * dt; b.y += b.vy * dt; b.h += b.w * dt;
}
export const resting = (b: Mover) => Math.abs(b.vx) < .03 && Math.abs(b.vy) < .03 && Math.abs(b.w) < .03;

/** Height of the middle of a thing that is tipped by `tilt` about the edge of its foot. */
const middle = (t: Thing, tilt: number) => t.tall / 2 * Math.cos(tilt) + t.hw * Math.sin(tilt);
const tipI = (t: Thing) => t.m * (t.tall * t.tall / 4 + t.hw * t.hw) * 4 / 3;
export const energy = (t: Thing, ground: number) => .5 * t.m * (t.vx * t.vx + t.vy * t.vy + t.vz * t.vz) + .5 * t.I * t.w * t.w + .5 * tipI(t) * t.tiltW * t.tiltW + t.m * G * (t.z - ground + middle(t, t.tilt));
export function stepThing(t: Thing, dt: number, ground: number) {
  t.x += t.vx * dt; t.y += t.vy * dt; t.h += t.w * dt;
  if (t.z > ground + 1e-4 || t.vz > 0) { t.z += t.vz * dt - G * dt * dt / 2; t.vz -= G * dt; }
  if (t.z <= ground) { // it lands, springs a little and slides
    t.z = ground; t.vz = t.vz < -1.2 ? -t.vz * .2 : 0; const v = Math.hypot(t.vx, t.vy), k = v > 0 ? Math.max(0, v - 6 * dt) / v : 0; t.vx *= k; t.vy *= k; t.w -= Math.sign(t.w) * Math.min(Math.abs(t.w), 6 * dt);
  }
  // Tipping: what the middle loses in height turns into speed of the fall, and back.
  const flat = Math.PI / 2; if (t.tiltW === 0 && (t.tilt <= 0 || t.tilt >= flat)) return;
  let to = t.tilt + t.tiltW * dt; if (to >= flat) { t.tilt = flat; t.tiltW = 0; return; } if (to <= 0) { t.tilt = 0; t.tiltW = 0; return; }
  const sq = t.tiltW * t.tiltW + 2 * t.m * G * (middle(t, t.tilt) - middle(t, to)) / tipI(t), way = Math.sign(t.tiltW) || 1;
  // At the top of its swing it turns back.
  if (sq <= 4e-4) { t.tiltW = -way * .02; return; } t.tilt = to; t.tiltW = way * Math.sqrt(sq) * (1 - .4 * dt);
}
export const thingResting = (t: Thing, ground: number) => resting(t) && Math.abs(t.vz) < .03 && t.z <= ground + .01 && t.tiltW === 0;
