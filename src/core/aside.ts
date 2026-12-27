/** Nobody is run over. People in the way of the car step aside, and before somebody who is still there the car stops. */
import type { Ped } from './walkers';
import type { Vehicle } from './vehicle';

const STEP_AWAY = 3.8, BODY = .36;
export function aside(peds: readonly Ped[], c: Vehicle, dt: number): boolean {
  if (Math.abs(c.vx) < .2) return false; const dir = Math.sign(c.vx), ch = Math.cos(c.heading), sh = Math.sin(c.heading), l = c.spec.length / 2, w = c.spec.width / 2 + BODY, reach = l + Math.abs(c.vx) * 1.2 + 3; let stopped = false;
  for (const q of peds) {
    const dx = q.x - c.x, dy = q.y - c.y; if (Math.abs(dx) > reach || Math.abs(dy) > reach || Math.abs(q.z - c.z) > 2) continue;
    const f = (dx * ch + dy * sh) * dir, side = dy * ch - dx * sh; if (f < -l - BODY || f > reach || Math.abs(side) > w + .5) continue;
    // Somebody on a crossing keeps walking: the rules of the road deal with a driver who does not stop for them.
    const k = Math.min(STEP_AWAY * dt, w + .5 - Math.abs(side)), s = side >= 0 ? 1 : -1; q.x -= sh * s * k; q.y += ch * s * k; q.phase += k * 4.4;
    const gap = f - l - BODY; if (gap < .6 && f > 0 && Math.abs(side) < w - .05) { c.vx = 0; c.vy = 0; c.yaw = 0; stopped = true; const push = .6 - gap; q.x += ch * dir * push; q.y += sh * dir * push; }
  }
  return stopped;
}
