import { KEEP } from './dunes.keep';
import { KEEP as KEEP_QUDRA } from './dunes.qudra.keep';
import type { Fine } from './types';

/**
 * Dunes near Al Lahbab. ESTIMATED: the height data of the map has a 25 m grid, and it has smoothed the dunes away.
 * So the game lays dune shapes from a formula on top of the measured ground, in one field of 2 by 2 km east of the village.
 * The shapes are not measured and no real dune stands where one stands here. Nothing of this is in the map data.
 *
 * The field ends 60 m before every road and every house, and at its own edge. There the ground is the measured ground again.
 * The wind comes from the north west (shamal): the long soft side of a dune faces it, the short steep side lies behind the crest.
 */
export const DUNES = {
  /** the field, metres of the map */ x0: 31000, y0: -24000, x1: 33000, y1: -22000,
  /** metres between two heights of the fine ground */ step: 5,
  /** metres from the edge of the field to the full height */ edge: 200, 
  /** metres to a road or a house without any dune, and the metres after that up to the full height */ clear: 60, fade: 200,
  /** the way the sand travels, a unit vector: to the south east */ wx: .819152, wy: -.573576,
  /** metres from one ridge to the next, and where the crest lies in that strip */ gap: 286, top: .765,
  /** metres: how far a crest swings to and fro in long and in short bends, and how far each crest does it on its own */ sway: 280, bend: 30, own: 90,
  /** metres: lowest crest that counts as a dune, highest crest */ low: 6, high: 33,
  /** slope of the side that faces the wind and of the side behind the crest, as rise over run: 9 and 24.2 degrees */ windward: .1584, lee: .45,
} as const;
/**
 * Low pale dunes in the empty desert south of the Al Qudra lakes. ESTIMATED like the field of Lahbab, by the same formula and the same rules: 2 by 2 km without a road, a house or water on them in the map.
 * They are lower and closer together, with wide gaps. Their slopes are those of the high ones, so every car that climbs there climbs here.
 */
export const QUDRA = { ...DUNES, x0: 7000, y0: -48000, x1: 9000, y1: -46000, gap: 150, low: 3, high: 9, sway: 70, bend: 12, own: 20 } as const;
interface Keep { roads: number[][]; houses: number[] }
interface Dunes { x0: number; y0: number; x1: number; y1: number; step: number; edge: number; clear: number; fade: number; wx: number; wy: number; gap: number; top: number; sway: number; bend: number; own: number; low: number; high: number; windward: number; lee: number }
/** Where the round foot of the wind side ends, as a share of its run, and the same for the toe behind. The ground shader draws the light of the crest from these two numbers. */
export const FOOT = .3, TOE = .3;

/** A number from 0 to 1 for a whole number, the same on every machine. */
const rnd = (i: number, k: number) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
/** Soft noise along a line, 0 to 1. */
const noise = (t: number, k: number) => { const i = Math.floor(t), f = t - i, a = rnd(i, k), b = rnd(i + 1, k); return a + (b - a) * f * f * (3 - 2 * f); };
const soft = (v: number) => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
/** A ramp from 0 to 1 that starts round and then runs straight. Its steepest part is 1 / (1 - r / 2). */
const ramp = (u: number, r: number) => (u < r ? u * u / (2 * r) : u - r / 2) / (1 - r / 2);

/** Height on a ridge from its numbers, 0 beside it. */
const rise = ([q, H, w, l]: [number, number, number, number]) => q <= -w || q >= l ? 0 : H * (q <= 0 ? ramp((q + w) / w, FOOT) : ramp((l - q) / l, TOE));
const CELL = 100;
/** One field of dunes: its shape, and the roads and houses it keeps away from. seed: another field has other ridges. */
class Field {
  private cells: number[][][] | null = null;
  readonly reach: number; private gx: number; private gy: number; private gw: number; private gh: number; private top: number;
  constructor(readonly d: Dunes, private keep: Keep, private seed: number) { const R = this.reach = d.clear + d.fade; this.gx = Math.floor((d.x0 - R) / CELL); this.gy = Math.floor((d.y0 - R) / CELL); this.gw = Math.ceil((d.x1 + R) / CELL) - this.gx; this.gh = Math.ceil((d.y1 + R) / CELL) - this.gy; this.top = d.gap * d.top; }
  /** Roads and houses near the field, sorted into cells of 100 m. */
  private sort() {
    const { gx, gy, gw, gh, reach, keep } = this, c: number[][][] = Array.from({ length: gw * gh }, () => [[], []]);
    const put = (x0: number, y0: number, x1: number, y1: number, kind: 0 | 1, i: number) => { for (let a = Math.max(0, Math.floor((x0 - reach) / CELL) - gx); a <= Math.min(gw - 1, Math.floor((x1 + reach) / CELL) - gx); a++) for (let b = Math.max(0, Math.floor((y0 - reach) / CELL) - gy); b <= Math.min(gh - 1, Math.floor((y1 + reach) / CELL) - gy); b++) c[b * gw + a][kind].push(i); };
    keep.roads.forEach((r, n) => { for (let i = 3; i < r.length; i += 2) put(Math.min(r[i - 2], r[i]) - r[0], Math.min(r[i - 1], r[i + 1]) - r[0], Math.max(r[i - 2], r[i]) + r[0], Math.max(r[i - 1], r[i + 1]) + r[0], 0, n * 4096 + i); });
    for (let i = 0; i < keep.houses.length; i += 3) { const r = keep.houses[i + 2]; put(keep.houses[i] - r, keep.houses[i + 1] - r, keep.houses[i] + r, keep.houses[i + 1] + r, 1, i); }
    return c;
  }
  /** The last point asked for: the sand, the light and the shoulders ask for the same one in turn. */
  private fx = NaN; private fy = NaN; private fv = 0; private rx = NaN; private ry = NaN; private rv: [number, number, number, number] | null = null;
  freeOf(x: number, y: number): number { if (x !== this.fx || y !== this.fy) { this.fv = this.free(x, y); this.fx = x; this.fy = y; } return this.fv; }
  private free(x: number, y: number): number {
    const { gx, gy, gw, gh, reach, keep: { roads, houses } } = this, a = Math.floor(x / CELL) - gx, b = Math.floor(y / CELL) - gy; if (a < 0 || b < 0 || a >= gw || b >= gh) return reach; const [near, homes] = (this.cells ??= this.sort())[b * gw + a]; let best = reach;
    for (const k of near) { const r = roads[k >> 12], i = k & 4095, ax = r[i - 2], ay = r[i - 1], dx = r[i] - ax, dy = r[i + 1] - ay, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + dx * u - x, ay + dy * u - y) - r[0]; if (d < best) best = d; }
    for (const i of homes) { const d = Math.hypot(houses[i] - x, houses[i + 1] - y) - houses[i + 2]; if (d < best) best = d; }
    return best;
  }
  /**
   * Metres of sand at a point. A shoulder of 11 degrees rises from every road, every house and the edge of the field, and no dune stands higher than it.
   * So the ground beside a road stays flat, and no slope gets steeper where a dune meets the shoulder: there the two run into each other.
   */
  sand(x: number, y: number): number {
    const r = this.ridge(x, y); if (!r) return 0; const v = rise(r); if (v <= 0) return 0; const cap = this.d.high * this.room(x, y);
    if (cap <= 0) return 0; const k = Math.min(4, .3 * cap), e = Math.max(0, 1 - Math.abs(v - cap) / k); return Math.max(0, Math.min(v, cap) - e * e * k / 4);
  }
  room(x: number, y: number): number {
    // No sand in the cells along the edge: there the fine ground meets the coarse ground of the next tile.
    const D = this.d, e = Math.min(x - D.x0, D.x1 - x, y - D.y0, D.y1 - y) - 25; if (e <= 0) return 0; const f = this.freeOf(x, y); if (f <= D.clear) return 0; const up = (v: number) => ramp(Math.min(1, v), FOOT); return Math.min(up(e / D.edge), up((f - D.clear) / D.fade));
  }
  /** The line of the ridges swings a little. Metres along the wind, for a place across it. */
  private swing(c: number) { return this.d.sway * noise(c / 360, 11 + this.seed) + this.d.bend * noise(c / 130, 12 + this.seed); }
  /** Where the crest of ridge k lies in its strip: each one bends a little on its own, so no two lines run side by side. */
  private topOf(k: number, c: number) { return this.top - this.d.own * noise(c / 290 + k * 7.73, 40 + k + this.seed); }
  /** Height of the crest of ridge k at a place across the wind, before roads and edges take from it. It rises and sinks along the ridge, and here and there the ridge has a gap to drive through. */
  private crest(k: number, c: number) { const n = k + this.seed; return this.d.high * (.52 + .44 * noise(c / 270 + k * 5.31, 60 + n) + .10 * noise(c / 140, 90 + n)) * soft((noise(c / 900 + k * 17.31, 13 + n) + .06) / .55); }
  /** Rise of both sides for a lean of the ridge line: metres of run for each metre of height. */
  private runs(k: number, c: number): [up: number, down: number] { const lean = (this.swing(c + 1) - this.topOf(k, c + 1) - this.swing(c - 1) + this.topOf(k, c - 1)) / 2, g = Math.sqrt(1 + lean * lean); return [g / (this.d.windward * (1 - FOOT / 2)), g / (this.d.lee * (1 - TOE / 2))]; }
  has(x: number, y: number) { const D = this.d; return x > D.x0 && x < D.x1 && y > D.y0 && y < D.y1; }
  /** The ridge as far as the ground has its shape. Where a shoulder cuts it, there is no crest to draw. */
  private shown(x: number, y: number) { const r = this.ridge(x, y); return r && r[0] > -r[2] - 8 && r[0] < r[3] + 8 && (v => v + Math.min(3, v / 2) > this.d.high * this.room(x, y))(rise(r)) ? null : r; }
  light(x: number, y: number): [number, number, number] {
    const l = this.lit(x, y), h = this.sand(x, y); /* on a shoulder the third number follows the sand itself: 0 where it ends beside a road */ if (h > 0 ? l[2] >= 0 || !l[1] : l[2] <= 0) l[2] = h > 0 ? -Math.min(20, .01 + 4 * h) : Math.min(20, Math.max(.01, this.d.clear - this.freeOf(x, y))); return l;
  }
  private lit(x: number, y: number): [number, number, number] {
    const { gap, wx, wy, x0, y0, high } = this.d, r = this.shown(x, y), X = x - x0, Y = y - y0, c = Y * wx - X * wy, s = X * wx + Y * wy + this.swing(c), k = Math.floor(s / gap), top = this.topOf(k, c), q = s - k * gap - top, [, H, w, l] = r ?? [0, 0, 0, 0];
    const past = r ? Math.min(20, Math.max(-w - q, q - l)) : 20, edge = q < 7.5 - top || q > gap - top - 7.5 && q > l; if (r && past < 8 && !edge) return [q, H, past];
    // In front of this ridge, but nearer to the toe of the one before it.
    return [q < -w && q + gap - 2.33 * high < -w - q ? q + gap : q, 0, past];
  }
  /** The ridge at a point: metres behind its crest line along the wind (less than 0 on the wind side), its height there, and the length of both sides. Null where none stands in this strip. */
  ridge(x: number, y: number): [behind: number, high: number, up: number, down: number] | null { if (x !== this.rx || y !== this.ry) { this.rv = this.ridgeAt(x, y); this.rx = x; this.ry = y; } return this.rv; }
  private ridgeAt(x: number, y: number): [number, number, number, number] | null {
    const D = this.d, X = x - D.x0, Y = y - D.y0, c = Y * D.wx - X * D.wy, s = X * D.wx + Y * D.wy + this.swing(c), k = Math.floor(s / D.gap), q = s - k * D.gap, TOP = this.topOf(k, c);
    // The ridge line is not square to the wind where it swings: the slopes are measured along the steepest way.
    const [up, down] = this.runs(k, c);
    const most = .97 * Math.min(TOP / up, (D.gap - TOP) / down), h = this.crest(k, c), H = h * most / (h ** 6 + most ** 6) ** (1 / 6); return H < .05 ? null : [q - TOP, H, H * up, H * down];
  }
}
const LAHBAB = new Field(DUNES, KEEP, 541), FIELDS = [LAHBAB, new Field(QUDRA, KEEP_QUDRA, 500)], fieldAt = (x: number, y: number) => { for (const f of FIELDS) if (f.has(x, y)) return f; return null; };

/** Metres from a point to the nearest road edge or house, at most clear + fade. Far from every field it answers for the field of Lahbab. */
export const freeOf = (x: number, y: number) => (fieldAt(x, y) ?? LAHBAB).freeOf(x, y);
/** How much of a dune may stand at a point: 0 at the edge of the field and near roads and houses, 1 in the open. */
export const room = (x: number, y: number) => fieldAt(x, y)?.room(x, y) ?? 0;

/**
 * Metres of sand on top of the measured ground at a point of the map. 0 outside the fields.
 * Each ridge lies in a strip across the wind. From its foot the ground rises at 9 degrees to the crest and falls at 25.5 behind it.
 * A lower ridge is shorter, not flatter, so the slopes stay the same where a dune fades out.
 */
export function duneAt(x: number, y: number): number {
  return fieldAt(x, y)?.sand(x, y) ?? 0;
}
/**
 * For the light, at one corner of the drawn ground: metres behind the nearest crest line (less than 0 on the wind side), the height of that ridge, and metres past its foot (less than 0 on it, 20 at most).
 * Between two corners the shader takes the numbers in between. So on the line between two strips the height is 0 on both sides, and a corner on flat ground still knows on which side of the nearer ridge it lies.
 */
export const crestAt = (x: number, y: number): [behind: number, high: number, past: number] => fieldAt(x, y)?.light(x, y) ?? [0, 0, 20];

/** Tiles with a part of a field. */
export const duneTiles = (D: { x0: number; y0: number; x1: number; y1: number } = DUNES): string[] => { const o: string[] = []; for (let tx = Math.floor(D.x0 / 1000); tx * 1000 < D.x1; tx++) for (let ty = Math.floor(D.y0 / 1000); ty * 1000 < D.y1; ty++) o.push(`${tx}_${ty}`); return o; };

/** The sand of one tile on the fine grid. off: metres at (n + 1) by (n + 1) points, rough: 1 for each cell of the coarse grid (side cells of them) with sand in it or on its rim.
 * split: 1 for each coarse cell that needs the fine grid: a crest, a steep face that bends, a foot. The others lie so flat that two triangles do.
 * light: number n of crestAt at a point of the fine grid, each point worked out once. */
export interface DuneTile { n: number; off: Float32Array; side: number; rough: Uint8Array; split: Uint8Array; light: (i: number, j: number, n: number) => number }
/** What two large triangles may miss, metres: of the ground, and of the numbers of the light (metres to the crest, height of the ridge). The light counts where the sand is higher than over: at the round foot it has nothing to show. First near roads and houses, then more than 250 m from them. */
const NEAR = { ground: .2, behind: 2, high: 1, over: .3 }, FAR = { ground: .5, behind: 4, high: 2.5, over: 1 };
const made = new Map<string, DuneTile | null>();
/** The sand of a tile of 1000 m, null where no field reaches. coarse = cells of the height grid along one side. */
export function duneTile(tx: number, ty: number, coarse = 40): DuneTile | null {
  const key = `${tx}_${ty}_${coarse}`, had = made.get(key); if (had !== undefined) return had;
  const ox = tx * 1000, oy = ty * 1000; let t: DuneTile | null = null;
  const D = FIELDS.find(({ d }) => ox < d.x1 && ox + 1000 > d.x0 && oy < d.y1 && oy + 1000 > d.y0)?.d;
  if (D) {
    const n = 1000 / D.step, w = n + 1, off = new Float32Array(w * w), rough = new Uint8Array(coarse * coarse), split = new Uint8Array(coarse * coarse), per = n / coarse; let any = false;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const v = duneAt(ox + i * D.step, oy + j * D.step); if (!(v > 0)) continue; off[j * w + i] = v; any = true;
      // A point on the rim of a coarse cell belongs to both cells.
      const a1 = Math.min(coarse - 1, Math.floor(i / per)), b1 = Math.min(coarse - 1, Math.floor(j / per)), a0 = i % per === 0 && i > 0 ? a1 - (i === n ? 0 : 1) : a1, b0 = j % per === 0 && j > 0 ? b1 - (j === n ? 0 : 1) : b1;
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) rough[b * coarse + a] = 1;
    }
    if (any) {
      const L = new Float32Array(w * w * 3), known = new Uint8Array(w * w);
      const light = (i: number, j: number, n: number) => { const k = j * w + i; if (!known[k]) { known[k] = 1; L.set(crestAt(ox + i * D.step, oy + j * D.step), k * 3); } return L[k * 3 + n]; };
      /** Does a grid of numbers leave the two triangles of a coarse cell by more than e? */
      const leaves = (i0: number, j0: number, f: (i: number, j: number) => number, e: number, on: (i: number, j: number) => boolean = () => true, step = 1) => {
        const a = f(i0, j0), b = f(i0 + per, j0), c = f(i0 + per, j0 + per), d = f(i0, j0 + per);
        for (let j = 0; j <= per; j += step) for (let i = 0; i <= per; i += step) { const u = i / per, v = j / per; if (on(i0 + i, j0 + j) && Math.abs(f(i0 + i, j0 + j) - (u >= v ? a + (b - a) * u + (c - b) * v : a + (d - a) * v + (c - d) * u)) > e) return true; } return false; };
      for (let b = 0; b < coarse; b++) for (let a = 0; a < coarse; a++) {
        const k = b * coarse + a, i = a * per, j = b * per; if (!rough[k]) continue;
        const miss = freeOf(ox + (i + per / 2) * D.step, oy + (j + per / 2) * D.step) > 250 ? FAR : NEAR, on = (x: number, y: number) => off[y * w + x] > miss.over;
        split[k] = +(leaves(i, j, (x, y) => off[y * w + x], miss.ground) || leaves(i, j, (x, y) => light(x, y, 1), miss.high, on, 2) || leaves(i, j, (x, y) => light(x, y, 0), miss.behind, on, 2));
      }
      t = { n, off, side: coarse, rough, split, light };
    }
  }
  made.set(key, t); return t;
}
/** Has the coarse cell (i, j) of a tile sand in it? i and j may leave the tile: then the tile next to it answers. */
export const roughAt = (tx: number, ty: number, i: number, j: number, coarse = 40) => cellAt('rough', tx, ty, i, j, coarse);
/** Is the coarse cell (i, j) drawn and driven on the fine grid? */
export const splitAt = (tx: number, ty: number, i: number, j: number, coarse = 40) => cellAt('split', tx, ty, i, j, coarse);
function cellAt(what: 'rough' | 'split', tx: number, ty: number, i: number, j: number, coarse: number): boolean {
  const a = Math.floor(i / coarse), b = Math.floor(j / coarse), t = duneTile(tx + a, ty + b, coarse); return !!t && t[what][(j - b * coarse) * coarse + (i - a * coarse)] === 1;
}

/** Height from the measured grid of a tile: hn points along one side, hm cells of margin around. Each cell is two flat triangles, cut from its low corner to its high one, as the ground is drawn. */
export function coarseAt(hn: number, hm: number, h: Float32Array, lx: number, ly: number): number {
  const n = hn - 1, c = 1000 / n, w = hn + 2 * hm, u = Math.max(0, Math.min(w - 1.0001, lx / c + hm)), v = Math.max(0, Math.min(w - 1.0001, ly / c + hm)), i = u | 0, j = v | 0, fu = u - i, fv = v - j;
  const a = h[j * w + i], b = h[j * w + i + 1], d = h[(j + 1) * w + i], e = h[(j + 1) * w + i + 1];
  return fu >= fv ? a + (b - a) * fu + (e - b) * fv : a + (d - a) * fv + (e - d) * fu;
}
/** Height from the fine grid of a tile with dunes, for a point inside the tile. The same two triangles per cell. */
export function fineAt(f: Fine, lx: number, ly: number): number {
  // On the far rim the last cell answers with its far side, so two tiles give the same height on their shared line.
  const n = f.n, w = n + 1, u = Math.max(0, Math.min(n, lx * n / 1000)), v = Math.max(0, Math.min(n, ly * n / 1000)), i = Math.min(n - 1, u | 0), j = Math.min(n - 1, v | 0), fu = u - i, fv = v - j, h = f.h;
  const a = h[j * w + i], b = h[j * w + i + 1], d = h[(j + 1) * w + i], e = h[(j + 1) * w + i + 1];
  return fu >= fv ? a + (b - a) * fu + (e - b) * fv : a + (d - a) * fv + (e - d) * fu;
}
/** The ground of a tile with its dunes, null for a tile without. Ground picture, wheels and camera all read this one grid. */
export function fineGround(tx: number, ty: number, hn: number, hm: number, h: Float32Array): Fine | null {
  const d = duneTile(tx, ty, hn - 1); if (!d) return null; const n = d.n, w = n + 1, s = 1000 / n, o = new Float32Array(w * w);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) o[j * w + i] = coarseAt(hn, hm, h, i * s, j * s) + d.off[j * w + i];
  // A cell that is not split is two flat triangles, for the wheels as for the picture. Its sides are straight, so the cells beside it fit, in the next tile too.
  const m = d.side, per = n / m, at = (i: number, j: number) => j * w + i;
  for (let b = -1; b <= m; b++) for (let a = -1; a <= m; a++) {
    const in_ = a >= 0 && b >= 0 && a < m && b < m; if (!in_ && (a < 0 || a === m) && (b < 0 || b === m)) continue; if (in_ ? !d.rough[b * m + a] || d.split[b * m + a] : !roughAt(tx, ty, a, b, m) || splitAt(tx, ty, a, b, m)) continue;
    const i0 = a * per, j0 = b * per, I = (i: number) => Math.max(0, Math.min(n, i)), A = Math.max(0, i0), B = Math.max(0, j0), C = I(i0 + per), D = I(j0 + per), p = o[at(A, B)], q = o[at(C, B)], r = o[at(C, D)], s = o[at(A, D)];
    for (let j = B; j <= D; j++) for (let i = A; i <= C; i++) { const u = (i - A) / per, v = (j - B) / per; o[at(i, j)] = A === C ? p + (s - p) * v : B === D ? p + (q - p) * u : u >= v ? p + (q - p) * u + (r - q) * v : p + (s - p) * v + (r - s) * u; }
  }
  return { n, h: o, side: d.side, rough: d.rough, split: d.split };
}
