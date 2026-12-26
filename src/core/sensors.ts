/** Parking sensors and the lines of the rear camera. Plain numbers, so tests and the game use the same code. */
export interface Box { x: number; y: number; h: number; len: number; wid: number }
export interface Around { boxes: readonly Box[]; posts: readonly { x: number; y: number; r: number }[]; /** x1, y1, x2, y2 of walls */ walls: readonly (readonly [number, number, number, number])[] }
/** Metres to the next thing, left, middle and right as the driver sees them. Infinity = nothing in reach. */
export type Zones = [left: number, middle: number, right: number];
export interface Sense { rear: Zones; front: Zones }
/** How far the sensors reach, metres. */
export const REACH = { rear: 2, front: 1.2 } as const;
const none = (): Zones => [Infinity, Infinity, Infinity];

export function sense(car: { x: number; y: number; heading: number; spec: { length: number; width: number } }, a: Around): Sense {
  const out: Sense = { rear: none(), front: none() }, c = Math.cos(car.heading), s = Math.sin(car.heading), L = car.spec.length / 2, W = car.spec.width / 2, R = L + REACH.rear + .5, S = W + .4;
  const point = (f: number, w: number, r = 0) => {
    if (Math.abs(w) > S + r) return; const side = f < 0 ? 'rear' : 'front', gap = Math.abs(f) - L; if (gap < -.35 - r) return; // beside the car: the sensors sit in the bumpers
    const d = Math.max(0, Math.hypot(Math.max(0, gap), Math.max(0, Math.abs(w) - W)) - r); if (d > REACH[side]) return; const k = w > W / 3 ? 0 : w < -W / 3 ? 2 : 1; if (d < out[side][k]) out[side][k] = d;
  };
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    const ax = x1 - car.x, ay = y1 - car.y, f1 = ax * c + ay * s, w1 = -ax * s + ay * c, bx = x2 - car.x, by = y2 - car.y, df = bx * c + by * s - f1, dw = -bx * s + by * c - w1; let u = 0, v = 1;
    for (const [p, d, m] of [[f1, df, R], [w1, dw, S]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > m) return; continue; } const a = (-m - p) / d, b = (m - p) / d; u = Math.max(u, Math.min(a, b)); v = Math.min(v, Math.max(a, b)); } if (u > v) return;
    const n = Math.max(1, Math.ceil(Math.hypot(df, dw) * (v - u) / .1)); for (let i = 0; i <= n; i++) { const q = u + (v - u) * i / n; point(f1 + df * q, w1 + dw * q); }
  };
  for (const b of a.boxes) { if (Math.hypot(b.x - car.x, b.y - car.y) > R + Math.hypot(b.len, b.wid) / 2 + 1) continue; const p = corners(b); for (let i = 0; i < 4; i++) { const [q, r] = [p[i], p[(i + 1) % 4]]; line(q[0], q[1], r[0], r[1]); } }
  for (const w of a.walls) line(w[0], w[1], w[2], w[3]); for (const p of a.posts) { const x = p.x - car.x, y = p.y - car.y; point(x * c + y * s, -x * s + y * c, p.r); } return out;
}
function corners(b: Box): [number, number][] { const c = Math.cos(b.h), s = Math.sin(b.h), l = b.len / 2, w = b.wid / 2; return [[l, w], [l, -w], [-l, -w], [-l, w]].map(([f, t]) => [b.x + c * f - s * t, b.y + s * f + c * t]); }
export const nearest = (z: Zones) => Math.min(...z);

/** Seconds from one beep to the next. 0 = one long tone, null = silence. */
export const beepGap = (d: number): number | null => !Number.isFinite(d) ? null : d <= .3 ? 0 : .1 + (Math.min(d, 2) - .3) * .4;
/** 0 nothing, 1 far, 2 near, 3 stop. */
export const step = (d: number): 0 | 1 | 2 | 3 => !Number.isFinite(d) ? 0 : d <= .35 ? 3 : d <= .9 ? 2 : 1;

/** Where a point of the rear bumper stands after the car has rolled back by s metres with this steering. x = forward, y = left, seen from the middle of the car now. */
export function backTrack(steer: number, spec: { length: number; wheelbase: number; front: number }, s: number, side: number): [number, number] {
  const axle = -spec.wheelbase * spec.front, k = Math.tan(steer) / spec.wheelbase, t = -k * s, X = Math.abs(k) < 1e-5 ? -s : -Math.sin(k * s) / k, Y = Math.abs(k) < 1e-5 ? 0 : (1 - Math.cos(k * s)) / k, o = -spec.length / 2 - axle;
  return [axle + X + Math.cos(t) * o - Math.sin(t) * side, Y + Math.sin(t) * o + Math.cos(t) * side];
}
/** The marks across the lines and the colours between them, metres behind the bumper. */
export const BANDS = [{ to: .6, colour: '#ff4a3d' }, { to: 1.5, colour: '#ffb52e' }, { to: 3.2, colour: '#4fd68a' }] as const;
