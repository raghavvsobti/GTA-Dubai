import rows from '../../data/towers.json';
import type { Building, Tile } from './types';

/** How a tower that people know looks. Read from photos, the places come from the map (pipeline/19_towers.py). */
export interface Shape {
  /** [part of the height where this piece ends, size of its outline]. The map gives the height of the tip, so the last piece may end below 1. */ steps?: [number, number][];
  /** two legs with a gap of so many metres at the ground that closes at this part of the height */ legs?: [number, number];
  /** what stands on the last piece up to the tip */ top?: 'mast' | 'frame' | 'lattice' | 'drum' | 'blade'; /** no cut corners */ sharp?: boolean; /** paint of the pieces from this one on, 0xrgb */ roof?: [number, number]; /** four clocks at this part of the height */ clock?: number;
}
interface Style extends Shape { /** paint of walls and frames, 0xrgb */ rgb: number; /** 0 grey blue, 1 teal, 2 pale, 3 deep blue, 4 bronze, 5 black, none: a concrete tower */ glass?: number; /** 0 white, 1 black, 2 grey, 3 paint */ frame?: number; /** solid strips beside the glass */ sides?: boolean }
export const STYLES: Record<string, Style> = {
  tower: { rgb: 0xdcb, glass: 0, frame: 3, sides: false, steps: [[.74, 1], [.775, .88], [.81, .75], [.845, .61], [.88, .46], [.915, .31], [.94, .16]], top: 'mast' },
  yaqoub: { rgb: 0xedb, steps: [[.80, 1], [.825, .84], [.85, .72], [.88, .58], [.905, .46], [.93, .34], [.95, .2]], roof: [1, 0x744], clock: .745, top: 'mast' },
  plaza: { rgb: 0xeee, steps: [[.90, 1]], top: 'drum', sharp: true }, gevora: { rgb: 0xba9, glass: 1, frame: 3, sides: true, steps: [[.86, 1]], top: 'lattice', sharp: true }, attar: { rgb: 0xcba, steps: [[.965, 1], [1, .86]] },
  chelsea: { rgb: 0xeee, glass: 0, frame: 3, sides: true, steps: [[.8, 1]], top: 'frame', sharp: true }, shangrila: { rgb: 0xcb9, steps: [[.86, 1], [.93, .84], [1, .66]] }, dusit: { rgb: 0xbbb, glass: 5, frame: 3, sides: false, legs: [9, .5], steps: [[.56, 1], [.6, .9], [.90, .78], [.94, .64], [.975, .48], [1, .3]], sharp: true }, kharbash: { rgb: 0xdca, steps: [[.8, 1], [.85, .8], [.89, .62], [.925, .44], [.955, .28]], roof: [1, 0xddd], top: 'mast' },
  hhhr: { rgb: 0xeee, glass: 0, frame: 3, sides: true, steps: [[.84, 1], [.92, .78], [.95, .55]], top: 'mast' }, millennium: { rgb: 0xdcb, glass: 0, frame: 3, sides: true, steps: [[.93, 1]], top: 'blade' }, century: { rgb: 0xeee, glass: 3, frame: 3, sides: true, steps: [[.97, 1], [1, .7]] }, rolex: { rgb: 0x333, glass: 5, frame: 1, sides: false, steps: [[1, 1]], sharp: true },
  fairmont: { rgb: 0xdca, steps: [[1, 1]] }, teal: { rgb: 0xbbb, glass: 1, frame: 2, sides: false, steps: [[.93, 1], [1, .72]] }, almas: { rgb: 0xaab, glass: 0, frame: 0, sides: false, steps: [[.05, 1], [.70, .42], [.84, .35], [.88, .22]], top: 'mast' },
  marina23: { rgb: 0xdcb, glass: 0, frame: 3, sides: true, steps: [[.85, 1], [.885, .88], [.915, .74], [.94, .58], [.962, .4], [.98, .22]], top: 'mast' }, elite: { rgb: 0xca8, glass: 3, frame: 3, sides: true, steps: [[.87, 1], [.905, .87], [.935, .72], [.96, .54], [.98, .34]], top: 'mast' },
  ocean: { rgb: 0xccc, glass: 3, frame: 0, sides: false, steps: [[.3, 1], [.5, .96], [.68, .91], [.82, .85], [.92, .78], [1, .7]] }, damac: { rgb: 0xeee, glass: 0, frame: 0, sides: false, steps: [[.52, 1], [.66, .95], [.77, .88], [.86, .79], [.93, .67], [1, .5]] }, crown: { rgb: 0xdca, glass: 0, frame: 3, sides: true, steps: [[.8, 1], [.88, .8]], top: 'blade' },
  jbr: { rgb: 0xdca }, oldtown: { rgb: 0xecb, glass: 1, frame: 3, sides: true, steps: [[.84, 1], [.94, .82], [1, .56]] }, executive: { rgb: 0xddc, glass: 0, frame: 3, sides: true }, plazablue: { rgb: 0x9ab, glass: 3, frame: 2, sides: false, steps: [[.55, 1], [.75, .94], [.9, .85], [1, .72]] },
};
const fr = (v: number) => v - Math.floor(v), TINT = [[0, .3], [.3, .52], [.52, .68], [.68, .8], [.8, .9], [.9, 1]], FRAME = [[0, .22], [.22, .55], [.55, .8], [.8, 1]], inside = (v: number, [a, b]: number[]) => v > a + .004 && v < b - .004;
/** Glass towers with solid strips, the same choice as in facade.ts. */ export const solidSides = (s: number) => fr(s * 97.3) < .5;
/** The next seed whose tower has this glass, this frame and these sides, see look() in src/render/grammar.ts. */
export function seedFor(seed: number, q: Pick<Style, 'glass' | 'frame' | 'sides'>): number {
  for (let i = 0; i < 65536; i++) { const n = (seed + i) % 65536, s = n / 65536, r = (k: number) => fr(s * k); if (q.glass === undefined) { if (r(733.7) < .36) return n; continue; } if (inside(r(91.7), TINT[q.glass]) && inside(r(313.1), FRAME[q.frame ?? 1]) && solidSides(s) === !!q.sides) return n; } return seed;
}
const has = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
export function knownTowers<T extends Tile>(t: T, size = 1000): T {
  for (const [X, Y, id] of rows as [number, number, string][]) { const x = X - t.ox, y = Y - t.oy; if (x < -200 || y < -200 || x > size + 200 || y > size + 200) continue; for (const b of t.buildings) if (x >= b.minx && x <= b.maxx && y >= b.miny && y <= b.maxy && b.h > 40 && !(b.flags & 4) && has(b.rings[0], x, y)) dressTower(b, id); }
  return t;
}
export function dressTower(b: Building, id: string) { const q = STYLES[id]; if (!q) return; b.paint = q.rgb; b.kind = q.glass === undefined ? 0 : 2; b.seed = seedFor(b.seed, q); if (q.steps || q.top || q.legs) b.shape = q; }
/** The far skyline as boxes [x, y, length, width, angle, height, seed]: a tower that gets narrower becomes a few boxes inside each other, a wide block a base with a slim tower. */
export function skylineRows(l: number[][]): number[][] {
  const at = new Map<string, Style>(); for (const [X, Y, id] of rows as [number, number, string][]) { const q = STYLES[id]; if (!q.steps) continue; let b: number[] | null = null, d = 45; for (const r of l) { const e = Math.hypot(r[0] - X, r[1] - Y); if (e < d) { d = e; b = r; } } if (b) at.set(b.join(), q); }
  return l.flatMap(r => { const q = at.get(r.join()), [x, y, a, b, w, h, s] = r; if (q) { const o = q.steps!.map(([f, k]) => [x, y, a * k, b * k, w, h * f, s]); if (q.top) o.push([x, y, 2, 2, w, h, s]); return o; } if (a * b < 4600 || h < 70) return [r]; const k = Math.min(.8, Math.sqrt(2300 / (a * b))); return [[x, y, a, b, w, 22, s], [x, y, a * k, b * k, w, h, s]]; });
}
