/** Getting out of a car and in again: where the person stands, and whether there is room. */
import { FOOT, Person, type Body } from './person';

export interface Exit { x: number; y: number; z: number; h: number; /** 1 = the driver's side */ side: 1 | -1 | 0 }
const GAP = .24;
/** Beside the driver's door, else on the other side, else behind or in front of the car. 'space' = no room anywhere, 'cars' = somebody drives by now. */
export function exitAt(p: Person, c: Body, others: readonly Body[]): Exit | 'space' | 'cars' {
  const ch = Math.cos(c.h), sh = Math.sin(c.h), side = c.wid / 2 + FOOT.body + GAP, end = c.len / 2 + FOOT.body + GAP; let risk = false;
  /* a lorry and a bus have their door far in front */ const nose = c.len > 6.4 ? c.len / 2 - 1.6 : 0; const spots: [number, number, Exit['side']][] = []; for (const s of [1, -1] as const) for (const [f, more] of [[.3, 0], [-.3, 0], [.8, 0], [-.9, 0], [.3, .25], [1.4, 0], [-1.5, 0]]) spots.push([f + nose, s * (side + more), s]); spots.push([-end, 0, 0], [end, 0, 0], [-end, .5, 0], [end, .5, 0]);
  for (const [f, l, s] of spots) {
    const x = c.x + ch * f - sh * l, y = c.y + sh * f + ch * l; if (!p.free(x, y, c.z, [c, ...others])) continue;
    // Nothing thin stands between the door and the place.
    const near = (k: number) => { const F = s ? f : f * k, L = s ? l * k : l; return p.solid(c.x + ch * F - sh * L, c.y + sh * F + ch * L, c.z, .03); }, edge = s ? c.wid / 2 / side : c.len / 2 / end; if ([edge, (edge + 1) / 2].some(near)) continue;
    if (others.some(b => Person.risk(b, x, y, c.z, .5))) { risk = true; continue; } return { x, y, z: p.ground.at(x, y, c.z).z, h: s ? c.h + s * Math.PI / 2 : c.h + (f < 0 ? Math.PI : 0), side: s };
  } return risk ? 'cars' : 'space';
}
/** Metres from a person to the side of the car. */
export function reach(p: { x: number; y: number }, c: Body) { const dx = p.x - c.x, dy = p.y - c.y, k = Math.cos(c.h), s = Math.sin(c.h); return Math.hypot(Math.max(0, Math.abs(dx * k + dy * s) - c.len / 2), Math.max(0, Math.abs(dy * k - dx * s) - c.wid / 2)); }
/** From here one can get in: the person goes to the door alone. */
export const REACH = 5;
/** So near the hand is at the door already. */
export const BESIDE = 1.7;
