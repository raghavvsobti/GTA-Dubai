import { MAT, NEAR, RISE, STREET, fr, type Look, type Wall } from './grammar';

/** Traces of the people who live in a house: washing on the rail, plants, blinds hung between the slabs, dishes, cupboards, pipes. All seeded by house, bay and storey. */
type RGB = readonly [number, number, number];
export type Put = (w: Wall, u: number, z: number, l: number, h: number, d: number, c: RGB, mat: number, reach: number, out?: number) => void;
const CLOTH: RGB[] = [[.62, .60, .56], [.42, .09, .08], [.10, .19, .36], [.55, .40, .12], [.10, .28, .22], [.45, .43, .42], [.52, .24, .30], [.07, .08, .11]], SCREEN: RGB[] = [[.42, .32, .18], [.12, .22, .15], [.46, .42, .34], [.15, .20, .30]], LEAF: RGB[] = [[.075, .16, .035], [.11, .20, .05], [.05, .12, .04]], POT: RGB = [.34, .13, .06], IRON: RGB = [.14, .14, .14], WHITE: RGB = [.56, .55, .52];
/** Two numbers of 0..1 for a place. */
export const roll = (s: number, i: number, f: number, n: number) => fr(fr(i * .618034 + f * .7548777 + s * 977.3 + n * .381966) * 91.7);

/** One balcony, w metres wide around u, floor at z, h metres to the slab above. The rail stands 1.12 m out and is 1.2 m high. */
export function balconyLife(put: Put, l: Look, wall: Wall, u: number, z: number, w: number, h: number, i: number, f: number) {
  const s = l.s, q = roll(s, i, f, 0), a = roll(s, i, f, 1), b = roll(s, i, f, 2), side = a < .5 ? -1 : 1, rich = l.tower ? .5 : 1;
  if (q < .20 * rich) { // washing over the rail
    const n = 2 + Math.floor(a * 3); let x = u - w * .40 + b * .3; for (let k = 0; k < n; k++) { const r = roll(s, i * 7 + k, f, 3), W = .34 + .5 * r, H = .42 + .5 * fr(r * 13.7); if (x + W > u + w * .46) break; put(wall, x + W / 2, z + 1.24 - H, W, H, .03, CLOTH[Math.floor(fr(r * 37.1) * CLOTH.length)], MAT.CLOTH, NEAR, 1.13); x += W + .06 + .2 * fr(r * 5.3); }
  } else if (q < .40 * rich) { // plants behind the rail, some hang over it
    const n = 1 + Math.floor(a * 3); for (let k = 0; k < n; k++) { const r = roll(s, i * 5 + k, f, 4), x = u - side * w * (.34 - .2 * k), H = .7 + .75 * r, c = LEAF[Math.floor(fr(r * 17.3) * 3)]; put(wall, x, z + .17, .3, .34, .3, POT, MAT.STONE, NEAR, .72); put(wall, x, z + .42, .42 + .3 * r, H, .5, c, MAT.LEAF, NEAR, .62); }
  } else if (q < .55 * rich) put(wall, u + side * w * (b < .4 ? .23 : 0), z + h - .5 - (h - 1.7) * (.35 + .6 * a), w * (b < .4 ? .46 : .92), (h - 1.7) * (.35 + .6 * a) + .3, .03, SCREEN[Math.floor(b * 4)], MAT.CLOTH, STREET, 1.05); // a blind against the sun, half down
  else if (q < .66 * rich) { put(wall, u + side * (w / 2 - .5), z + .17, .78, 1.5 + .4 * a, .38, a < .5 ? WHITE : [.30, .24, .17], MAT.METAL, NEAR, .04); if (b > .5) put(wall, u - side * (w / 2 - .6), z + .17, .84, .58, .34, WHITE, MAT.METAL, NEAR, .1); }
  if (b > .80 && !l.tower) { const x = u + side * (w / 2 - .35); put(wall, x, z + 1.18, .05, .42, .05, IRON, MAT.METAL, NEAR, 1.16); put(wall, x, z + 1.42, .72, .72, .05, [.50, .49, .47], MAT.DISH + RISE, NEAR, 1.22); }
}
/** Pipes that run down a wall beside a window: waste water, and the thin line of the cooling units with its brackets. */
export function wallPipes(put: Put, l: Look, w: Wall, cnt: number, cw: number, from: number, to: number, taken: (i: number) => boolean) {
  if (to - from < 5 || l.tower) return; for (let i = 1; i < cnt; i++) { if (taken(i) || roll(l.s, i, 3, 5) > .34) continue; const u = i * cw + .16, c: RGB = roll(l.s, i, 3, 6) < .5 ? WHITE : [l.paint[0] * .9, l.paint[1] * .9, l.paint[2] * .9]; put(w, u, from, .11, to - from + .3, .11, c, MAT.METAL, NEAR, .03); if (roll(l.s, i, 3, 7) < .5) put(w, u + .19, from + 2, .05, to - from - 2, .05, WHITE, MAT.METAL, NEAR, .03); for (let z = from + 1.2; z < to; z += 3.3) put(w, u, z, .16, .06, .15, IRON, MAT.METAL, NEAR); }
}
/** Dishes on short posts behind the parapet, seen against the sky. */
export function roofDishes(put: Put, l: Look, w: Wall, z: number, para: number) {
  if (w.L < 8 || l.tower) return; const n = Math.floor(roll(l.s, 1, 1, 8) * Math.min(4, w.L / 8) + .4); for (let k = 0; k < n; k++) { const u = 1.4 + (w.L - 2.8) * roll(l.s, k, 1, 9), r = .8 + .5 * roll(l.s, k, 2, 9); put(w, u, z, .07, para + .75, .07, IRON, MAT.METAL, STREET, -.9); put(w, u, z + para + .45, r, r, .06, [.48, .47, .45], MAT.DISH + RISE, STREET, -.84); }
}
