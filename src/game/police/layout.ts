/** Where the barriers and cones of a road block stand: barriers in front of the parked patrol cars, cones that lead to the gap. The cars themselves are units of the brain. Plain numbers, so the picture and the hits can both read it. */
import { GAP_W, type RoadBlock } from './types';
export interface Piece { kind: 'barrier' | 'cone'; x: number; y: number; h: number }
/** Metres along the road in front of the line of the block, where you come from. */ const FRONT = -4.6;
/** Length of one barrier with its joint. */ const BAR = 2.15;
export function blockLayout(b: RoadBlock): Piece[] {
  const out: Piece[] = [], c = Math.cos(b.h), s = Math.sin(b.h), put = (kind: Piece['kind'], along: number, left: number) => out.push({ kind, x: b.x + c * along - s * left, y: b.y + s * along + c * left, h: b.h });
  const lo = b.gap - GAP_W / 2, hi = b.gap + GAP_W / 2, sides: [from: number, to: number, way: 1 | -1][] = [[hi, b.w / 2, 1], [-b.w / 2, lo, -1]];
  for (const [a, e, way] of sides) { const n = Math.floor((e - a - .35) / BAR + .15); for (let i = 0; i < n; i++) put('barrier', FRONT, way > 0 ? a + .45 + BAR * (i + .5) : e - .45 - BAR * (i + .5)); }
  for (const e of [-1, 1]) for (let i = 0; i < 3; i++) put('cone', FRONT - 1.6 - i * 2.4, b.gap + e * (GAP_W / 2 + .3 + i * .55));
  return out;
}
