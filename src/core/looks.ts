import rows from '../../data/building_looks.json';
import type { Building, Tile } from './types';

/** What the map knows about the outside of a building comes before anything the game picks: colour and material of the facade, 259 buildings (pipeline/18_building_looks.py). */
const r4 = (seed: number) => { const v = seed / 65536 * 733.7; return v - Math.floor(v); };
/** The next seed that gives the wanted kind of wall, see isCurtain() in src/render/grammar.ts. */
const seek = (seed: number, ok: (r: number) => boolean) => { for (let i = 0; i < 400; i++) { const s = (seed + i) % 65536; if (ok(r4(s))) return s; } return seed; };
export function applyLook(b: Building, rgb: number, material: number) {
  if (rgb >= 0) b.paint = rgb; if (![0, 2, 6, 7].includes(b.kind) || !material) return; if (material === 1) { b.kind = 2; if (b.h <= 16) b.seed = seek(b.seed, r => r > .56); return; }
  if (b.kind === 2) b.kind = 0; b.seed = seek(b.seed, material === 3 && b.h <= 50 ? r => r > .87 : r => r < .29);
}
const inside = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
export function knownLooks<T extends Tile>(t: T, size = 1000): T {
  for (const [X, Y, rgb, m] of rows) { const x = X - t.ox, y = Y - t.oy; if (x < -200 || y < -200 || x > size + 200 || y > size + 200) continue; for (const b of t.buildings) if (x >= b.minx && x <= b.maxx && y >= b.miny && y <= b.maxy && inside(b.rings[0], x, y)) applyLook(b, rgb, m); }
  return t;
}
