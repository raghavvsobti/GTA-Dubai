import { gardenAt, HALF } from '../core/gardens';
import { MAT, NEAR, STREET, dull, fr, hasBalcony, opening, shopUnits, type Look, type Wall } from './grammar';
import { roll, type Put } from './life';

/** What a driver sees on the lowest storeys at 5 to 60 m: the way in between the shops, cupboards for power and water, kitchen ducts, shutters, spouts, and the walls round the gardens of villas.
 *  All seeded by house, bay and storey. Only the garden walls are more than a picture: they stop cars and people, see core/gardens.ts. */
type RGB = readonly [number, number, number];
/** What these parts need of the dresser. */
export interface Kit { put: Put; /** nothing stands and no paving lies around a point, u metres along the wall and d before it */ open(w: Wall, u: number, d: number): boolean; /** the outline of a house crosses a line before the wall */ crossed(w: Wall, a: number, b: number, d: number): boolean; /** a part that no road can cut */ set: Put; /** a piece of garden wall or a gate that stops cars and people: its middle, ground, length, metres before the house, height */ fence(w: Wall, u: number, z: number, l: number, D: number, h: number, thick?: number): void; /** a road runs within 8 m of a point before the wall */ near(w: Wall, u: number, d: number): boolean }
const WHITE: RGB = [.66, .645, .60], IRON: RGB = [.13, .13, .13], GREY: RGB = [.40, .41, .41], ZINC: RGB = [.46, .47, .48], RED: RGB = [.42, .025, .02], PANE: RGB = [.05, .06, .065], LAMP: RGB = [1, .8, .5], STEEL: RGB = [.5, .5, .5];
const SHUTTER: RGB[] = [[.50, .48, .43], [.42, .36, .27], [.30, .31, .31], [.24, .15, .08]], GATE: RGB[] = [[.05, .05, .05], [.17, .09, .045], [.45, .44, .41], [.10, .14, .11]], BLOOM: RGB[] = [[.46, .03, .20], [.36, .06, .33], [.60, .17, .05]];

/** The door to the flats, in a shop unit that no real shop has: stone frame, glass door, lamp, bell plate and the number of the house. */
export function wayIn(put: Put, l: Look, w: Wall, z0: number, stone: RGB) {
  const { n, w: wide } = shopUnits(w.L); if (n < 2 || wide < 3.4) return -1; const i = Math.min(n - 1, Math.floor(n * (.25 + .5 * roll(l.s, 2, 0, 11)))), u = (i + .5) * wide, q = roll(l.s, 3, 0, 11), c = q < .5 ? stone : dull(l.paint, .62), m = q < .5 ? MAT.STONE : MAT.WALL;
  /* the whole unit is closed with plates, over the shop front and its board */ const side = wide / 2 - 1.69; for (const e of [-1, 1]) put(w, u + e * (1.54 + side / 2), z0, side, 3.1, .22, dull(l.paint, .95), MAT.WALL, STREET); put(w, u, z0 + 3.08, wide - .3, 1.04, .34, dull(l.paint, 1.04), MAT.WALL, STREET); put(w, u, z0 + 3.5, 2.7, .3, .03, stone, MAT.STONE, NEAR, .34); for (const e of [-1, 1]) put(w, u + e * (1.54 + side / 2), z0 + 2.2, .16, .3, .14, LAMP, MAT.LIGHT, NEAR, .22);
  for (const e of [-1, 1]) put(w, u + e * 1.32, z0, .44, 3.06, .30, c, m, NEAR); put(w, u, z0 + 2.6, 2.2, .46, .30, c, m, NEAR); put(w, u, z0 + .1, 2.2, 2.5, .08, PANE, MAT.GLASS, NEAR); for (const e of [-1, 0, 1]) put(w, u + e * 1.06, z0 + .1, .07, 2.5, .13, IRON, MAT.METAL, NEAR); put(w, u, z0 + 2.12, 2.2, .06, .13, IRON, MAT.METAL, NEAR);
  for (const e of [-1, 1]) put(w, u + e * .14, z0 + .85, .04, .7, .05, STEEL, MAT.METAL, NEAR, .13); put(w, u, z0, 2.6, .1, .36, stone, MAT.STONE, NEAR); put(w, u, z0 + 2.96, 3.1, .13, .78, dull(l.paint, 1.1), MAT.WALL, STREET); put(w, u, z0 + 2.92, 1.1, .05, .22, LAMP, MAT.LIGHT, NEAR, .34);
  put(w, u + 1.32, z0 + 1.3, .2, .32, .04, STEEL, MAT.METAL, NEAR, .30); put(w, u - 1.32, z0 + 1.75, .34, .22, .03, [.03, .10, .26], MAT.CLOTH, NEAR, .30); return i;
}
/** Meter cupboards, the red box for the fire brigade, conduits and a letter box at the ends of a wall. */
export function services(put: Put, l: Look, w: Wall, z0: number, shops: boolean, cnt: number, cw: number) {
  const a = roll(l.s, Math.round(w.L), 1, 12), b = roll(l.s, Math.round(w.L), 2, 12), { n, w: wide } = shopUnits(w.L), at = (k: number) => shops ? Math.min(n - 1, Math.max(1, Math.round(n * k))) * wide : Math.min(w.L - .3, Math.max(.3, Math.round(cnt * k) * cw)); /* on a wall without shops they stand between two windows */ if (w.L < 3.2 || shops && n < 2) return;
  if (a < .62) { const u = at(a < .3 ? 0 : 1), o = shops ? .19 : 0, W = .5; put(w, u, z0 + .38, W, 1.05, .2, GREY, MAT.METAL, NEAR, o); put(w, u, z0 + .42, .02, .97, .01, IRON, MAT.DARK, NEAR, o + .2); put(w, u, z0 + .8, W * .5, .16, .01, [.55, .42, .04], MAT.CLOTH, NEAR, o + .2); put(w, u - W * .3, z0 + 1.43, .06, 1.65, .06, GREY, MAT.METAL, NEAR, o); }
  if (b < .45 && l.H > 11) { const u = at(.5), o = shops ? .19 : 0; put(w, u, z0 + .55, .44, .5, .16, RED, MAT.METAL, NEAR, o); for (const e of [-1, 1]) put(w, u + e * .1, z0 + .72, .11, .11, .09, STEEL, MAT.METAL, NEAR, o + .16); }
}
/** The duct of a kitchen, from over the shops to the roof, with a cowl. Only between two windows. */
export function duct(put: Put, l: Look, w: Wall, cnt: number, cw: number, z: number, zt: number, taken: (i: number) => boolean) {
  if (l.tower || cnt < 3 || zt - z < 4 || roll(l.s, Math.round(w.L), 4, 13) > .5) return; let i = 1 + Math.floor(roll(l.s, 5, 5, 13) * (cnt - 1)); for (let k = 0; k < 3 && taken(i); k++) i = i % (cnt - 1) + 1; if (taken(i)) return;
  const u = i * cw - .02; put(w, u, z, .46, zt - z + .9, .36, ZINC, MAT.METAL, STREET, .06); put(w, u, zt + .9, .66, .2, .56, dull(ZINC, .8), MAT.METAL, STREET, -.04); put(w, u, z - .35, .62, .4, .5, dull(ZINC, .85), MAT.METAL, NEAR); for (let y = z + 1.2; y < zt; y += 2.5) put(w, u, y, .5, .045, .39, dull(ZINC, .7), MAT.METAL, NEAR, .05);
}
/** What people have done to their windows: a rolling shutter that hangs half down, its box, an old cooling unit through the wall, a hood of sheet metal, bars, a dish. */
export function windows(put: Put, l: Look, w: Wall, z0: number, open: number, top: number, cnt: number, cw: number) {
  const h = roll(l.s, 7, 7, 14), c = SHUTTER[Math.floor(roll(l.s, 8, 7, 14) * 4)], box = h < .26, hood = !box && h < .5 && !l.villa, few = l.villa ? .10 : box ? .30 : .05, aged = l.old || l.low && l.r[3] < .6;
  for (let i = 0; i < cnt; i++) for (let f = 0; f < l.st.n; f++) {
    const o = opening(l, i, f, cw, w.L, cnt); if (!o || o.type === 4 || o.type === 5) continue; const y = z0 + o.y, u = (i + .5) * cw, W = o.hw * 2; if (y - .1 < open || y + o.h + .3 > top) continue; /* nobody makes out so small things higher up */ if (o.y > 12) break; const q = roll(l.s, i, f, 15), r = roll(l.s, i, f, 16);
    if (box) put(w, u, y + o.h - .05, W + .12, .24, .17, c, MAT.METAL, NEAR); else if (hood) put(w, u, y + o.h + .06, W + .24, .05, .5, l.r[2] < .5 ? ZINC : dull(l.paint, .7), MAT.METAL + 16, NEAR);
    if (q < few) { const d = o.h * (.25 + .7 * r); put(w, u, y + o.h - d, W - .02, d, .05, c, MAT.CLOTH, NEAR); const n = Math.min(3, Math.floor(d / .28)); for (let k = 1; k <= n; k++) put(w, u, y + o.h - d * k / (n + 1), W - .04, .02, .012, dull(c, .6), MAT.CLOTH, NEAR, .05); put(w, u, y + o.h - d - .03, W, .05, .07, dull(c, .7), MAT.METAL, NEAR); }
    else if (aged && f > 0 && q < few + .12) { const e = r < .5 ? -1 : 1, x = u + e * (o.hw - .36); put(w, x, y - .02, .68, .46, .34, [.50, .47, .40], MAT.METAL, NEAR); put(w, x, y + .03, .56, .36, .01, IRON, MAT.DARK, NEAR, .34); put(w, x, y - .1, .6, .06, .3, IRON, MAT.METAL, NEAR); }
    else if (aged && q > .93) { const x = u + o.hw + .42; if (x < w.L - .5) { put(w, x, y + .3, .05, .3, .3, IRON, MAT.METAL, NEAR); put(w, x, y + .34, .64, .64, .05, [.50, .49, .47], MAT.DISH + 32, NEAR, .3); } }
  }
}
/** Where no balcony can hang out over the road, the shader paints a place to sit behind the wall. This is its sill and its parapet or rail. */
export function loggias(put: Put, l: Look, w: Wall, z0: number, top: number, cnt: number, cw: number, trim: RGB) {
  const r = l.r[2], c = r < .4 ? dull(l.paint, 1.05) : IRON; for (let i = 0; i < cnt; i++) if (hasBalcony(l, i, 2, cw)) for (let f = l.shops || w.hold ? 2 : 1; f < l.st.n; f++) { const z = z0 + l.st.base + (f - 1) * l.st.fh, u = (i + .5) * cw, W = cw * .9; if (z + 2 > top) break; put(w, u, z - .06, W + .16, .2, .26, trim, MAT.WALL, STREET);
    if (r < .4) put(w, u, z + .14, W, .86, .12, c, MAT.WALL, STREET); else { for (let y = .36; y < 1.05; y += z > z0 + 14 ? .44 : .22) put(w, u, z + y, W, .035, .035, c, MAT.METAL, NEAR, .1); for (const e of [-.5, 0, .5]) put(w, u + e * (W - .04), z + .14, .04, .9, .05, c, MAT.METAL, NEAR, .09); } put(w, u, z + 1.0, W + .04, .07, .16, r < .4 ? trim : c, r < .4 ? MAT.WALL : MAT.METAL, STREET); }
}
/** Rain spouts through the parapet. Their marks on the wall are in the shader. */
export function spouts(put: Put, l: Look, w: Wall, z: number) { if (w.L < 5 || roll(l.s, 9, 9, 17) > .7) return; const n = Math.max(1, Math.round(w.L / 7)), c = l.r[1] < .5 ? ZINC : dull(l.paint, .9); for (let i = 0; i < n; i++) put(w, (i + .5) * w.L / n + 1.1, z - .12, .11, .1, .42, c, MAT.METAL + 16, NEAR); }

/** Garden wall of a villa on the side where a road runs: wall or low wall with bars, coping, posts, a gate with lamps, flowers that hang over. Where it stands is decided in core/gardens.ts. */
export function garden(k: Kit, l: Look, w: Wall, z0: number, door: number, stone: RGB, trim: RGB) {
  const s = l.s, g = gardenAt(w.L, w.ca, w.cb, s, door, () => k.near(w, w.L / 2, 6), (u, d) => k.open(w, u, d), (a, b, d) => k.crossed(w, a, b, d)); if (!g) return 0; const { D, H, low } = g, put = k.set, q = fr(s * 911.7), P = q < .55 ? dull(l.paint, 1) : q < .8 ? WHITE as RGB : trim, bars = low < H, c = GATE[Math.floor(fr(s * 533.9) * 4)], T = HALF * 2;
  for (const [a, b] of g.runs) { const m = (a + b) / 2, len = b - a; k.fence(w, m, z0, len, D, H); put(w, m, z0 - .5, len, low + .5, T, P, MAT.WALL, STREET, D - HALF); put(w, m, z0 + low, len + .02, .08, .3, trim, MAT.WALL, STREET, D - .15); put(w, m, z0 - .05, len, .4, .03, stone, MAT.STONE, NEAR, D + HALF);
    if (bars) { for (const y of [.16, H - low - .1]) put(w, m, z0 + low + y, len, .05, .04, c, MAT.METAL, NEAR, D - .02); for (let y = .28; y < H - low - .12; y += .17) put(w, m, z0 + low + y, len, .085, .025, c, MAT.METAL, NEAR, D - .015); }
    const e = Math.max(1, Math.round(len / 3.4)); for (let i = 0; i <= e; i++) { const x = Math.min(b - .17, Math.max(a + .17, a + len * i / e)); put(w, x, z0 - .5, .34, H + .62, .34, P, MAT.WALL, STREET, D - .17); put(w, x, z0 + H + .12, .44, .09, .44, trim, MAT.WALL, NEAR, D - .22); }
    if (len > 2.4 && roll(s, Math.round(a), 0, 18) < .5) vine(put, w, a, b, z0, H, D, s); }
  if (g.gate) { const [g0, g1] = g.gate, way = (g0 + g1) / 2, wide = g1 - g0; k.fence(w, way, z0, wide, D, H); /* two leaves of sheet metal in a frame, a lamp on each post, bell and number */ put(w, way, z0 + .06, wide - .04, H - .12, .05, c, MAT.METAL, STREET, D - .05); for (const y of [.12, H * .5, H - .2]) put(w, way, z0 + y, wide - .04, .07, .03, dull(c, .7), MAT.METAL, NEAR, D); for (let x = g0 + .2; x < g1 - .1; x += .62) put(w, x, z0 + .1, .03, H - .2, .025, dull(c, .8), MAT.METAL, NEAR, D); put(w, way, z0 + .1, .03, H - .2, .035, IRON, MAT.DARK, NEAR, D);
    for (const x of [g0 - .17, g1 + .17]) { put(w, x, z0 + H + .21, .2, .28, .2, LAMP, MAT.LIGHT, NEAR, D - .1); put(w, x, z0 + H + .49, .26, .05, .26, IRON, MAT.METAL, NEAR, D - .13); } put(w, g1 + .17, z0 + 1.35, .16, .22, .04, STEEL, MAT.METAL, NEAR, D + .17); put(w, g0 - .17, z0 + 1.5, .32, .2, .03, [.03, .10, .26], MAT.CLOTH, NEAR, D + .17); }
  return g.runs.length;
}
/** Bougainvillea on a garden wall: a crown over the coping that falls to both sides in branches of uneven length, one behind the other, and petals on the ground below. The outline of the branches is cut in the shader. */
function vine(put: Put, w: Wall, a: number, b: number, z0: number, H: number, D: number, s: number) {
  const r = (i: number, k: number) => roll(s, i, Math.round(a) + k * 7, 19), c = BLOOM[Math.floor(roll(s, 0, 2, 18) * 3)], wide = Math.min(b - a - .3, 1.8 + 2.6 * r(0, 1)), m = a + .15 + wide / 2 + (b - a - .3 - wide) * r(0, 2), n = Math.max(3, Math.round(wide / .75)), V = MAT.VINE, top = z0 + H;
  for (let i = 0; i < n; i++) { const e = (i + .5) / n * 2 - 1, k = Math.sqrt(1 - e * e * .8), x = m + e * wide / 2 * .86, W = wide / n * 1.9 * (.8 + .4 * r(i, 3)), h = (.45 + .95 * r(i, 4)) * k;
    /* over the coping to the street and to the garden */ put(w, x, top + .02 + .16 * k, W, .3 * k + .12, .62 + .2 * r(i, 5), c, V + 16, STREET, D - .06); put(w, x + .15, top + .02 + .1 * k, W, .3 * k + .1, .02, c, V, NEAR, D - .22 - .1 * r(i, 6));
    /* hanging branches, three deep */ put(w, x, top + .14 * k - h, W, h + .12, .02, c, V, STREET, D + .17 + .1 * r(i, 7)); put(w, x + (r(i, 8) - .5) * .4, top + .1 - h * .7, W * .8, h * .7, .02, c, V, NEAR, D + .34 + .12 * r(i, 9)); if (i % 2) put(w, x, top + .1 - h * .8, W, h * .8 + .1, .02, c, V, NEAR, D - .36); }
  put(w, m, z0 + .02, wide * 1.1, .015, .9, c, V, NEAR, D + .14);
}
