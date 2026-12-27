/** People see a car coming and get out of its way where they have time for it. A slow car stops softly before them, a faster one that reaches them hits them (core/knock.ts). */
import { SOFT } from './knock';
import type { Ped } from './walkers';
import type { Vehicle } from './vehicle';

const STEP_AWAY = 3.8, JUMP = 4.2, /** seconds until a person has seen the car */ SEE = .45, BODY = .36;
/** What happens to people: hit = a fast car reached them (false: no room for another fall, the car stops), jump = they see it at the last moment. */
export interface Met { hit(q: Ped): boolean; jump(q: Ped): void }
export function aside(peds: readonly Ped[], c: Vehicle, dt: number, met?: Met): boolean {
  if (Math.abs(c.vx) < .2) return false; const dir = Math.sign(c.vx), ch = Math.cos(c.heading), sh = Math.sin(c.heading), l = c.spec.length / 2, w = c.spec.width / 2 + BODY, fast = Math.abs(c.vx) >= SOFT, reach = l + Math.abs(c.vx) * (fast ? 1.6 : 1.2) + 3; let stopped = false;
  /* radius of the bend, centre to the left when above 0; 0 = straight on */ const R = Math.abs(c.vx) > 1.5 && Math.abs(c.yaw / c.vx) > .004 ? c.vx / Math.max(-Math.abs(c.vx) / 4.5, Math.min(Math.abs(c.vx) / 4.5, c.yaw)) : 0;
  for (const q of peds) {
    if (q.down) continue;
    const dx = q.x - c.x, dy = q.y - c.y; if (Math.abs(dx) > reach || Math.abs(dy) > reach || Math.abs(q.z - c.z) > 2) { q.warn = 0; continue; }
    // Where the car goes, not where it points: in a bend the way ahead is an arc. Straight on lies the pavement there, and people on it stay where they are.
    const af = dx * ch + dy * sh, al = dy * ch - dx * sh; let f = af * dir, side = al, nx = -sh, ny = ch;
    if (R && f > l) { const a = Math.abs(R), t = Math.sign(R), up = a - al * t, rho = Math.hypot(af, up) || 1e-6; side = t * (a - rho); f = Math.max(l, a * Math.atan2(f, up)); /* to the left of the arc, seen from the car */ const u = -af / rho * t, v = up / rho; nx = ch * u - sh * v; ny = sh * u + ch * v; }
    if (f < -l - BODY || f > reach || Math.abs(side) > w + .5) { q.warn = 0; continue; }
    // Somebody on a crossing keeps walking: the rules of the road deal with a driver who does not stop for them.
    const gap = f - l - BODY, inWay = f > 0 && Math.abs(side) < w - .05; let pace = STEP_AWAY;
    if (fast && met && f > 0) { const before = q.warn ?? 0; q.warn = before + dt; if (q.warn < SEE) pace = 0; else { pace = JUMP; if (before < SEE && inWay && gap < Math.abs(c.vx) * 1.1) met.jump(q); } }
    const k = Math.min(pace * dt, w + .5 - Math.abs(side)), s = side >= 0 ? 1 : -1; q.x += nx * s * k; q.y += ny * s * k; q.phase += k * 4.4;
    if (gap < (fast && met ? 0 : .6) && inWay) {
      if (fast && met && met.hit(q)) continue;
      c.vx = 0; c.vy = 0; c.yaw = 0; stopped = true; const push = .6 - gap; q.x += ch * dir * push; q.y += sh * dir * push;
    }
  }
  return stopped;
}
/** People near a burning car walk away from it. */
export function stepBack(peds: readonly Ped[], at: { x: number; y: number }, dt: number, r = 9) {
  for (const q of peds) { const dx = q.x - at.x, dy = q.y - at.y, d = Math.hypot(dx, dy); if (d >= r || d < .01) continue; const k = Math.min(1.6 * dt, r - d) / d; q.x += dx * k; q.y += dy * k; q.phase += 1.6 * dt * 4.4; }
}
