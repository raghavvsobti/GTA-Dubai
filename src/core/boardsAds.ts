import file from '../../data/boards.json';
import places from '../../data/boards_places.json';
import type { Post } from './standing';
import { Solid } from './solids';

/** Billboards for a family of phone apps. They are additions of the game: no real advertising place stands behind them, see docs/BILLBOARDS.md. tools/boardPlaces.ts finds the places from the map, tests/boardsAds.test.ts checks them. */
export type Words = Record<'en' | 'ar' | 'hi', string>;
export interface AdLine { id: string; en: string[]; ar: string[]; /** 1 and 2 stand one after the other */ half?: number; /** near the sea */ sea?: boolean }
export interface AdApp { id: string; name: string; ground: string; about: Words; lines: AdLine[] }
export const APPS = file.apps as unknown as readonly AdApp[];
const OF = new Map(APPS.flatMap(a => a.lines.map(l => [l.id, { app: a, line: l }] as const)));
export const adOf = (id: string) => OF.get(id)!;

/** pole: a large board on one column. gantry: its own frame over the road. city: a lit panel on the pavement with two faces. wall: a banner on a house. screen: a large screen that changes its picture. */
export type AdKind = 'pole' | 'gantry' | 'city' | 'wall' | 'screen';
export interface AdPlace {
  k: AdKind; zone: string; /** foot, or the middle of the face for a wall and the middle of the road for a gantry */ x: number; y: number; /** ground at the foot */ z: number;
  /** the way a reader looks. A city panel shows its other face the other way */ h: number; /** height of the underside, metres of the map */ u: number; /** width of the face */ w: number; /** the picture, several on a screen */ l: string[];
  /** columns of a gantry: metres to the right of the middle and height of the foot */ legs?: [lat: number, z: number][];
}
export const PLACES = (places as unknown as { places: AdPlace[] }).places;

/** Width by height of the faces, metres. A narrower board keeps the shape. */
export const FACE: Record<AdKind, readonly [number, number]> = { pole: [14, 5], gantry: [14, 5], screen: [14, 5], city: [1.2, 1.8], wall: [8, 12] };
export const tall = (k: AdKind) => k === 'city' || k === 'wall';
export const heightOf = (p: Pick<AdPlace, 'k' | 'w'>) => p.w * FACE[p.k][1] / FACE[p.k][0];
/** Radius of the column, and the smallest room between the road and anything over it. */
export const COLUMN = .55, OVER = 6.5;
/** Seconds that a picture stays on a screen, and of the change. */
export const STAY = 8, TURN = .6;
/** What a screen shows at a time: the picture, the next one, and how far the change has come. still: it jumps, for people who want no movement. */
export function shown(n: number, time: number, still = false): { a: number; b: number; mix: number } { const t = (time % (n * STAY) + n * STAY) % (n * STAY), a = Math.floor(t / STAY), r = t - a * STAY - (STAY - TURN); return { a, b: (a + 1) % n, mix: still || r <= 0 ? 0 : r / TURN }; }

/** Columns and cases as solids: a car stops there. */
export function* adPosts(l: Iterable<AdPlace>): Generator<Post> {
  for (const p of l) {
    if (p.k === 'wall') continue; if (p.k === 'city') { for (const a of [-.42, .42]) yield [p.x + Math.sin(p.h) * a, p.y - Math.cos(p.h) * a, .24, p.z - .3, p.u + heightOf(p) + .15, Solid.POST]; continue; }
    if (p.legs) { for (const [a, z] of p.legs) yield [p.x + Math.sin(p.h) * a, p.y - Math.cos(p.h) * a, .32, z - .5, p.u + 1, Solid.POST]; continue; } yield [p.x, p.y, COLUMN + .12, p.z - 1, p.u + 1, Solid.POST];
  }
}
/** The board that somebody on foot looks at: near enough for its size and in front of the eyes. */
export function lookedAt(l: readonly AdPlace[], x: number, y: number, yaw: number): AdPlace | null {
  let best: AdPlace | null = null, d0 = 1e9; for (const p of l) { const d = Math.hypot(p.x - x, p.y - y), far = p.k === 'city' ? 7 : p.k === 'wall' ? 45 : 60; if (d > far || d / far >= d0) continue; const a = Math.atan2(p.y - y, p.x - x); if (d > 1 && Math.cos(a - yaw) < .8) continue; if (p.k !== 'city' && Math.cos(p.h - a) < .2) continue; d0 = d / far; best = p; } return best;
}
