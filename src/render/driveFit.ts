/** Where the player's car stands on the screen in the view from behind, as part of the screen (0 to 1), and how far the picture moves up so that a bar at the lower edge leaves it free. Pure, so it has tests. The numbers of the camera live here, CameraRig uses them. */
import type { Box } from './stageFit';
export const CHASE = { dist: (len: number) => len * .95 + 1.9, up: (h: number) => h * .95 + .75, lead: 2.2, look: .78, fov: 56, /** highest share of the screen that the picture moves up */ most: .16 };
export interface Seen { x0: number; x1: number; top: number; wheels: number; horizon: number }
/** v: speed in m/s, the camera falls back and opens a little. lift: part of the screen that the picture is moved up. */
export function chaseBox(car: Box, aspect: number, v = 0, lift = 0): Seen {
  const d = CHASE.dist(car.len) + v * .035, up = CHASE.up(car.h), f = CHASE.fov + v * .22, t = Math.tan((aspect < 1 ? f * 1.22 : f) * Math.PI / 360) * 2, pitch = Math.atan((up - car.h * CHASE.look) / (d + CHASE.lead)), c = Math.cos(pitch), s = Math.sin(pitch);
  const y = (ahead: number, z: number) => { const deep = ahead * c + (up - z) * s; return .5 + ((up - z) * c - ahead * s) / deep / t - lift; }, rear = d - car.len / 2, half = car.wid / 2 / (rear * c + (up - car.h / 2) * s) / t / aspect;
  return { x0: .5 - half, x1: .5 + half, top: Math.min(y(rear, car.h), y(d, car.h)), wheels: y(rear, 0), horizon: .5 - s / c / t - lift };
}
/** floor: upper edge of whatever stands in front of the car at the bottom of the screen, 1 = nothing. */
export const liftFor = (car: Box, aspect: number, floor: number) => Math.max(0, Math.min(CHASE.most, chaseBox(car, aspect).wheels + .012 - floor));
