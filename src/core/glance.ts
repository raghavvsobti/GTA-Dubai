/** A car that meets a wall, a rail or another car at a flat angle turns along it and slides on. It stops only head on. */
export interface Glancing { heading: number; vx: number; vy: number; yaw: number; gear: number }
/** sine of the steepest angle between the nose and a wall at which the car still slides off, about 64 degrees */
export const HEAD_ON = .9;
/** radians per second the nose swings along the wall, more than any hand on the wheel can turn it back */
const SWING = 3.5;
/** nx, ny point away from the thing. */
export function glance(c: Glancing, nx: number, ny: number, dt: number) {
  const dir = c.vx < -1 || Math.abs(c.vx) <= 1 && c.gear < 0 ? -1 : 1, ch = Math.cos(c.heading), sh = Math.sin(c.heading), into = -dir * (ch * nx + sh * ny);
  if (into <= .005 || into > HEAD_ON) return;
  const turn = Math.min(Math.asin(into), SWING * dt) * Math.sign(dir * (ch * ny - sh * nx) || 1), wx = ch * c.vx - sh * c.vy, wy = sh * c.vx + ch * c.vy, along = Math.abs(wx * -ny + wy * nx);
  c.heading += turn; if (c.heading > Math.PI) c.heading -= 2 * Math.PI; else if (c.heading < -Math.PI) c.heading += 2 * Math.PI;
  // What runs along the wall goes on: tyres would scrub it away while the nose is still swinging, and nothing is added that points into the wall again.
  const to = wx * -ny + wy * nx; if (along > .5) { const x = -ny * to, y = nx * to, a = Math.cos(c.heading), b = Math.sin(c.heading); c.vx = a * x + b * y; c.vy = a * y - b * x; }
  c.yaw *= .9;
}
