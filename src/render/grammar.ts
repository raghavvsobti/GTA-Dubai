import { inRings, opened, type Gate } from '../core/passages';
import { duct, garden, loggias, services, spouts, wayIn, windows, type Kit } from './lived';
import { balconyLife, roll, roofDishes, wallPipes, type Put } from './life';
import { narrower } from './shrink';
import { solidSides, type Shape } from '../core/towers';
import type { Building, Tile } from '../core/types';

/** The parts that stand out of the walls: bands, piers, window surrounds, cheeks of balconies, cornices, raised parapets, porches, fins and crowns of towers.
 *  A grammar picks them from the use, the height, the district and the seed of a house. The worker writes them as plain boxes, src/render/dress.ts draws all of one cell in one call.
 *  Positions follow the same grid as the windows that src/render/facade.ts draws: grid() below is written twice, here and there. Nothing here is surveyed, only plausible. */
export interface Parts { x: number; y: number; z: number; r: number; /** 0 seen close up only, 1 across the street, 2 on the skyline */ reach: Reach; /** x, y up, z of the middle of the back edge at the bottom */ pos: Float32Array; /** length, height, depth in cm, direction of the wall in 65536 parts of a turn */ size: Uint16Array; /** square root of the colour, material */ tone: Uint8Array }
export type Reach = 0 | 1 | 2;
export const MAT = { WALL: 0, STONE: 1, METAL: 2, DARK: 3, GLASS: 4, LIGHT: 5, WOOD: 6, CLOTH: 7, LEAF: 8, DISH: 9 } as const;
/** Added to a material: the front of the part hangs lower or higher than its back, 45 cm for each metre. */ export const FALL = 16, RISE = 32;
type RGB = readonly number[];
export const fr = (v: number) => v - Math.floor(v), mixN = (a: number, b: number, t: number) => a + (b - a) * t;

/** Paint of the houses, share and linear colour, from the photo set: white and cream lead, then sand, ochre, grey, salmon, terracotta, brown. facade.ts gets the same list. */
export const COATS: readonly (readonly [number, number, number, number])[] = [[.13, .62, .59, .53], [.29, .565, .485, .37], [.45, .51, .395, .265], [.54, .515, .395, .215], [.65, .455, .425, .385], [.75, .53, .375, .275], [.84, .43, .28, .20], [.92, .35, .26, .19], [1, .365, .355, .34]];
export const coat = (r: number, q: number): number[] => { const c = COATS.find(c => r < c[0]) ?? COATS[COATS.length - 1]; return [c[1], c[2], c[3]].map(v => v * (.88 + .2 * q)); };
export const COAT_GLSL = `vec3 coat(float r,float q){vec3 c=${COATS.map((c, i) => (i < COATS.length - 1 ? `r<${c[0].toFixed(3)}?` : '') + `vec3(${c.slice(1).map(v => v.toFixed(4)).join(',')})`).join(':')};return c*(.88+.20*q);}`;

/** Storeys fill the height of a house, so no window is cut by the roof. base: the ground storey, 4.2 m where shops may stand. Storey n (from 1) starts at base + (n - 1) * fh. */
export interface Storeys { fh: number; base: number; n: number }
export const shopKind = (k: number) => k < .5 || k > 3.5 && k < 4.5 || k > 5.5 && k < 7.5;
export function storeys(kind: number, H: number, ground = true): Storeys {
  if (kind === 3) return { fh: 5, base: 5, n: Math.max(1, Math.floor(H / 5)) }; const h0 = kind === 4 ? 4.8 : 3.4, shop = ground && shopKind(kind) && H > 8 && H < 70, base = shop ? 4.2 : 0, n = Math.max(1, Math.round((H - base) / h0 + .01)); const fh = (H - base) / n;
  return shop ? { fh, base, n: n + 1 } : { fh, base: fh, n };
}
/** The same in GLSL: sets fh and gives the height with an even storey grid, floor(Y1/fh) is the storey. */
export const STOREYS_GLSL = `float grid1(float k,float H,float Y,bool gr,out float fh){ if(k>2.5&&k<3.5){fh=5.;return Y;} float h0=k>3.5&&k<4.5?4.8:3.4; bool sh=gr&&(k<.5||(k>3.5&&k<4.5)||(k>5.5&&k<7.5))&&H>8.&&H<70.; float b=sh?4.2:0.; fh=(H-b)/max(1.,floor((H-b)/h0+.51)); return sh?(Y<b?Y*fh/b:Y-b+fh):Y; }`;

/** Middle and half size of the glass in a window cell of 2.56 m, the same as part() in facade.ts. */
const PART = [[0, 1.37, .80, .75], [0, 1.325, .82, .725], [0, 1.375, .75, .825], [0, 1.25, .80, 1.09], [0, 1.29, .78, .87], [0, 1.32, .62, .92], [0, 1.36, .80, .66], [0, 1.29, .62, .95]] as const;
export const isCurtain = (k: number, H: number, r4: number) => k === 2 && (H > 16 || r4 > .55) || k === 6 && H > 50 && r4 > .3 || H > 85 && r4 > .38 || k > 11.5;
/** The shop fronts of a wall of L metres: n units of w metres from its start, boards between the heights from and to above the ground, their face out metres before the wall. Walls longer than 7 m of a look() with shops have them.
 *  The shader has the same grid (facade.ts, search for L/5.4) and awnings() in streetLayout.ts too. Boards with real names stand on it, so these numbers stay as they are. */
export const shopUnits = (L: number) => { const n = Math.max(1, Math.floor(L / 5.4 + .5)); return { n, w: L / n, from: 3.12, to: 4.08, out: .19 }; };
/** Many glass towers in Dubai have solid strips at the ends of their walls with small windows in them. Width of a strip in metres, 0 without them, L for a narrow wall that is solid as a whole. The same in facade.ts. */
export const sideOf = (l: Pick<Look, 'curtain' | 'k' | 'H' | 's'>, L: number) => { if (!l.curtain || l.k > 11.5 || l.H <= 60 || !solidSides(l.s)) return 0; const w = 2.4 + 3.2 * fr(l.s * 139.7); return L < w * 3 ? L : w; };
/** Everything the shader decides about one house. */
export interface Look { k: number; H: number; s: number; r: readonly [number, number, number, number]; paint: number[]; villa: boolean; tower: boolean; curtain: boolean; low: boolean; shops: boolean; bay: number; style: number; st: Storeys; ground: boolean; /** a small house between the blocks of an old quarter */ old: boolean }
export function look(k: number, s: number, H: number, ground = true, old = false, rgb = -1): Look {
  const r1 = fr(s * 17.31), r2 = fr(s * 91.7), r3 = fr(s * 313.1), r4 = fr(s * 733.7), curtain = isCurtain(k, H, r4), tower = !curtain && H > 42, villa = k === 1; let style = tower ? .2 + .55 * r2 : r2; if (H > 26 && style < .3) style = .86;
  return { k, H, s, r: [r1, r2, r3, r4], paint: ((c: number[]) => old ? faded(c) : c)(rgb < 0 ? coat(r3, r1) : known(rgb)), villa, tower, curtain, low: !villa && k !== 5 && H < 27, shops: ground && shopKind(k) && H > 8 && H < 70, bay: villa ? mixN(3.8, 4.8, r2) : mixN(2.9, 4.1, r1), style, st: storeys(k, H, ground), ground, old };
}
/** A colour from the map, the same in facade.ts. */
export const known = (c: number) => [c >> 8, c >> 4 & 15, c & 15].map(v => Math.pow(v / 15, 2.2) * .88);
/** Paint after forty summers, the same in facade.ts. */
export const faded = (c: number[]) => c.map((v, i) => (v * .6 + [.47, .395, .295][i] * .4) * .93);
/** Small houses of Al Karama, Satwa or Deira that stand between blocks: plain walls, grilles, no columns. */
export function oldHouses(t: Tile): Set<Tile['buildings'][number]> {
  const l = t.buildings.filter(b => b.kind === 0 && b.h > 9 || (b.kind === 2 || b.kind === 6) && b.h > 25), out = new Set<Tile['buildings'][number]>(); for (const b of t.buildings) { if (b.kind !== 1 || b.h > 9.5) continue; const x = (b.minx + b.maxx) / 2, y = (b.miny + b.maxy) / 2; let n = 0; for (const o of l) if (Math.max(o.minx - x, x - o.maxx, 0) + Math.max(o.miny - y, y - o.maxy, 0) < 55 && ++n > 1) { out.add(b); break; } } return out;
}
/** Some bays of a plain front hold only the small window of a bath or a kitchen. */
export const narrow = (l: Look, i: number) => !l.villa && !l.tower && l.style < .8 && l.k !== 5 && fr(i * .381966 + fr(l.s * 61)) < .3;
/** A wall without a window here. */
export const blank = (l: Look, i: number, f: number) => fr(i * .8034 + f * .7548777 + fr(l.s * 53)) < (l.villa ? .2 : l.style < .3 ? .07 : 0);
export const hasBalcony = (l: Look, i: number, f: number, w: number) => !l.villa && !l.curtain && l.k !== 5 && l.k !== 3 && l.style >= .3 && l.style <= .8 && w >= 2.4 && f >= (l.shops ? 2 : 1) && fr(i * .618034 + fr(l.s * 97)) >= (l.tower ? .25 : .45);
/** Type of the window of the house, see facade.ts. */
export function windowType(l: Look, i: number, f: number) {
  const [r1, , r3] = l.r, wt = fr(r1 * 7.3 + r3 * 3.1); let w = l.old ? wt < .6 ? 6 : 0 : l.villa ? wt < .34 ? 7 : wt < .58 ? 5 : wt < .8 ? 2 : 0 : l.tower ? wt >= .5 ? 1 : 0 : wt < .3 ? 0 : wt < .52 ? 1 : wt < .68 ? 2 : wt < .8 ? 6 : wt < .9 ? 3 : 4;
  if (w === 4 && (i + Math.floor(l.s * 50)) % 3 > .5) w = 1; if (l.low && f < .5 && wt < .68) w = 6; return w;
}
/** Glass of window i in storey f of a wall with bays of w metres: middle along the bay, bottom, half width, height, from the floor of the storey. Null where the shader draws a door, a balcony or nothing. */
export function opening(l: Look, i: number, f: number, w: number, L: number, cnt: number): { y: number; hw: number; h: number; type: number } | null {
  const { fh, base } = l.st; if (L < 1.9 || l.curtain || l.k === 3 || l.k === 5 || l.k === 8 || l.k === 10 || l.style > .8 && !l.villa || hasBalcony(l, i, f, w) || blank(l, i, f)) return null; if (l.shops && L > 7 && f < 1) return null;
  if (l.villa && f < 1 && door(l, i, cnt, L)) return null; if (l.tower && cnt > 5 && (i + Math.floor(l.s * 50)) % Math.floor(mixN(4, 7, l.r[3])) < .5) return null;
  const type = windowType(l, i, f), p = PART[type], n = narrow(l, i), sx = Math.max(.6, Math.min(1.2, w / 2.9)) * (n ? .5 : 1), sy = Math.min(fh, 3.7) / 3.3 * (l.villa ? .95 : 1) * (n ? .62 : 1), lift = n ? .62 * Math.min(fh, 3.7) / 3.3 : 0, low = (lift + (p[1] - p[3] + .34) * sy), g = f < 1 ? base / fh : 1;
  return { y: (f < 1 ? 0 : base + (f - 1) * fh) + low * g, hw: p[2] * sx, h: 2 * p[3] * sy * g, type };
}
export const door = (l: Look, i: number, cnt: number, L: number) => l.villa && i === Math.floor(cnt * .5) && L > 6 && fr(l.s * 171) >= .35;

const inPoly = (r: ArrayLike<number>, x: number, y: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
export const dull = (c: readonly number[], f: number): readonly [number, number, number] => [Math.min(.72, c[0] * f), Math.min(.72, c[1] * f), Math.min(.72, c[2] * f)], STONE = [.47, .42, .34] as const, WHITE = [.66, .645, .60] as const;
/** Colour of bands, cornices and other trim of a house. */
export const trimOf = (l: Look): readonly [number, number, number] => { const q = fr(l.s * 277.9); return q < .5 ? WHITE : q < .78 ? dull(l.paint, 1.14) : q < .9 ? STONE : dull(l.paint, .62); };
/** One wall as the grammar sees it. ta, tb: how far a part of one metre depth has to reach over the corner at both ends, 0 at an inner corner. */
export interface Wall { x0: number; y0: number; dx: number; dy: number; L: number; ta: number; tb: number; /** a sharp outer corner */ ca: boolean; cb: boolean; juts?: Jut[]; /** a neighbour leaves no room for balconies */ tight?: boolean; /** metres above the ground that real shop fronts take, on a house without shops of its own */ hold?: number; /** direction in 65536 steps, set when a part is put there */ turn?: number; /** no road cuts it */ clear?: boolean; cuts?: Uint8Array; /** a wall that follows a road: its straight pieces, each with the metres at its start */ path?: { u: number; w: Wall }[] }
/** Adds a piece to a wall that follows a road. Pieces in one line become one. */
export function bent(m: Map<number, Wall>, key: number, L: number, x0: number, y0: number, x1: number, y1: number, u0: number, u1: number) {
  const l = Math.hypot(x1 - x0, y1 - y0); if (l < .02) return; const dx = (x1 - x0) / l, dy = (y1 - y0) / l, p = (m.get(key) ?? m.set(key, { x0, y0, dx, dy, L, ta: 0, tb: 0, ca: false, cb: false, tight: true, path: [] }).get(key)!).path!, u = Math.min(u0, u1);
  for (const q of p) if (q.w.dx * dx + q.w.dy * dy > .9995) { const e = q.u + q.w.L; if (Math.abs(e - u) < .05) { q.w.L += l; return; } if (Math.abs(u + l - q.u) < .05) { q.u = u; q.w.x0 = x0; q.w.y0 = y0; q.w.L += l; return; } }
  p.push({ u, w: { x0, y0, dx, dy, L: l, ta: 0, tb: 0, ca: false, cb: false } });
}
/** Upper storeys of some bays stand forward over the pavement, as in Al Karama and Deira. a, b: metres along the wall, d: how far, z: their underside, top. */
export interface Jut { a: number; b: number; d: number; z: number; top: number }
/** Side of a cell for each reach, metres. */ const CELL = [62.5, 250, 500], CAP = 190000, SKY = 2; /** Reach of a part, see Parts. */ export const NEAR = 0, STREET = 1;
type Cell = { n: number; p: Float32Array; s: Uint16Array; t: Uint8Array; lo: number; hi: number; reach: Reach; k: number };

/** How far the wall stands forward at a place. */
export const outAt = (w: Wall, u: number, z: number) => { if (w.juts) for (const j of w.juts) if (u > j.a && u < j.b && z >= j.z - .1 && z < j.top + 3) return j.d; return 0; };
/** The two short walls at the ends of such a piece. */
const sides = (w: Wall, j: Jut): Wall[] => { const nx = w.dy, ny = -w.dx, X = (u: number) => w.x0 + w.dx * u, Y = (u: number) => w.y0 + w.dy * u, o = { L: j.d, ta: 0, tb: 0, ca: false, cb: false }; return [{ ...o, x0: X(j.a), y0: Y(j.a), dx: nx, dy: ny }, { ...o, x0: X(j.b) + nx * j.d, y0: Y(j.b) + ny * j.d, dx: -nx, dy: -ny }]; };
/** Bays of a wall that may stand forward, first and last bay. Also read by the shader's twin of the wall units, so it depends on the house and the length alone. */
export function jutBays(l: Look, L: number): [number, number][] {
  if (l.villa || l.curtain || l.k !== 0 && l.k !== 6 && l.k !== 7 || l.H < 9.5 || l.H > 75 || l.style > .8 || fr(l.s * 823.7) < .3) return []; const cnt = Math.max(1, Math.floor(L / l.bay + .3)); if (cnt < 5) return [];
  const m = Math.max(1, Math.round(cnt / (6 + Math.floor(fr(l.s * 137.9) * 3)))), a = cnt / m, W = fr(l.s * 457.3) < .5 ? 2 : 3, out: [number, number][] = []; for (let i = 0; i < m; i++) { const f = Math.max(1, Math.min(cnt - 1 - W, Math.round((i + .5) * a - W / 2))); if (!out.length || f > out[out.length - 1][1]) out.push([f, f + W]); } return out;
}

/** The same wall seen from the roof: parts on it reach inwards. */
const inside = (w: Wall): Wall => ({ x0: w.x0 + w.dx * w.L, y0: w.y0 + w.dy * w.L, dx: -w.dx, dy: -w.dy, L: w.L, ta: 0, tb: 0, ca: false, cb: false });
/** Head of the stairs: a small room at the edge of the roof, seen from the street above the parapet. Null where the roof is too small. */
export function roofHut(l: Look, walls: Wall[], area: number): { w: Wall; u: number; len: number; deep: number } | null {
  if (l.H < 6 || l.H > 60 || area < 120 || l.k !== 0 && l.k !== 1 && l.k !== 6 && l.k !== 7 || l.villa && (area < 200 || fr(l.s * 71.3) < .5) || l.curtain || !walls.length) return null; const len = l.villa ? 3 : 4.4 + 1.6 * fr(l.s * 239.1), deep = l.villa ? 2.6 : 3.2, ring = walls.flatMap(w => [w.x0, w.y0]), n = walls.length, first = Math.floor(fr(l.s * 353.9) * n);
  for (let k = 0; k < n; k++) { const w = walls[(first + k) % n]; if (w.L < len + 3) continue; const u = 1.5 + len / 2 + (w.L - len - 3) * fr(l.s * 773.3), ok = [[-len / 2 - .3, .4], [len / 2 + .3, .4], [-len / 2 - .3, deep + 1.2], [len / 2 + .3, deep + 1.2]].every(([a, d]) => inPoly(ring, w.x0 + w.dx * (u + a) - w.dy * d, w.y0 + w.dy * (u + a) + w.dx * d)); if (ok) return { w, u, len, deep }; } return null;
}

/** Collects the boxes of a tile. */
export class Dresser {
  private cells = new Map<number, Cell>(); private grid = new Map<number, Building[]>(); n = 0;
  constructor(private t: Tile) { for (const b of t.buildings) if (b.kind !== 9) for (let a = Math.floor((b.minx - 3) / 50); a <= Math.floor((b.maxx + 3) / 50); a++) for (let c = Math.floor((b.miny - 3) / 50); c <= Math.floor((b.maxy + 3) / 50); c++) { const k = a * 100 + c; (this.grid.get(k) ?? this.grid.set(k, []).get(k)!).push(b); } }
  /** Height of what stands against a point, 0 in the open. */
  private against(x: number, y: number) { let h = 0; for (const b of this.grid.get(Math.floor(x / 50) * 100 + Math.floor(y / 50)) ?? []) if (b.h > h && x > b.minx && x < b.maxx && y > b.miny && y < b.maxy && inPoly(b.rings[0], x, y)) h = b.h; return h; }
  /** From which height on a wall is free, for parts of this depth. */
  free(w: Wall, d: number) { if (w.path) return 0; let h = 0; for (const u of [.12, .5, .88]) { const X = w.x0 + w.dx * w.L * u + w.dy * d, Y = w.y0 + w.dy * w.L * u - w.dx * d; h = Math.max(h, this.against(X, Y)); } return h; }
  /** Nothing stands and no road runs around a point in front of a wall. */
  clear(w: Wall, u: number, d: number, r: number) { const x = w.x0 + w.dx * u + w.dy * d, y = w.y0 + w.dy * u - w.dx * d; return this.against(x, y) === 0 && !this.road(x, y, r); }
  /** A road runs within r metres of its edge line here. */
  private lanes?: Map<number, number[]>;
  private road(x: number, y: number, r: number) {
    if (!this.lanes) { /* pieces of road by squares of 50 m, each with 8 m around it: start, direction, length squared, half width */ const m = this.lanes = new Map(), t = this.t; for (const e of t.edges) for (let i = 1; i < e.x.length; i++) { const ax = e.x[i - 1], ay = e.y[i - 1], bx = e.x[i] - ax, by = e.y[i] - ay, w = e.hw + 8; for (let a = Math.floor((Math.min(ax, e.x[i]) - t.ox - w) / 50); a <= Math.floor((Math.max(ax, e.x[i]) - t.ox + w) / 50); a++) for (let b = Math.floor((Math.min(ay, e.y[i]) - t.oy - w) / 50); b <= Math.floor((Math.max(ay, e.y[i]) - t.oy + w) / 50); b++) { const k = a * 1000 + b; let l = m.get(k); if (!l) m.set(k, l = []); l.push(ax, ay, bx, by, bx * bx + by * by || 1, e.hw); } } }
    if (r > 8) throw new Error('road: r is at most 8 m'); const l = this.lanes.get(Math.floor(x / 50) * 1000 + Math.floor(y / 50)); if (!l) return false; x += this.t.ox; y += this.t.oy;
    for (let i = 0; i < l.length; i += 6) { const ax = l[i], ay = l[i + 1], bx = l[i + 2], by = l[i + 3], k = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / l[i + 4])); if (Math.hypot(ax + bx * k - x, ay + by * k - y) < l[i + 5] + r) return true; } return false; }
  /** A box: middle u metres along the wall, bottom z, length, height, depth. out: metres from the wall to its back. A part on a piece of the wall that stands forward moves with it. */
  box(w: Wall, u: number, z: number, l: number, h: number, d: number, c: RGB, mat: number, reach: number, out = 0) {
    if (this.dim && reach === NEAR) return; if (w.path) { /* beside a road: nothing that reaches far out, long parts go round the bend in pieces */ if (out + d > .75) return; for (const q of w.path) { const a = Math.max(u - l / 2, q.u), b = Math.min(u + l / 2, q.u + q.w.L); if (l < 1 ? u >= q.u && u < q.u + q.w.L : b - a > .02) this.place(q.w, l < 1 ? u - q.u : (a + b) / 2 - q.u, z, l < 1 ? l : b - a, h, d, c, mat, reach, out); } return; }
    const g = this.gate; if (!g || !g.cut && z >= this.lid) return this.place(w, u, z, l, h, d, c, mat, reach, out); /* a road runs beside or through this house: only what stands clear of it stays */ const f = z > 5 ? 0 : Math.max(0, out + d - .45); /* a little may reach over the edge of the paving, more only above a lorry */ if (out >= 0 && !f && (w.clear ??= this.whole(w, g))) return this.place(w, u, z, l, h, d, c, mat, reach, out);
    const n = Math.max(1, Math.ceil(l / .5)), s = l / n, shut = (x: number) => { if (!f && out >= 0) { const m = w.cuts ??= this.cutsOf(w, g); return m[Math.max(0, Math.min(m.length - 1, Math.round(x * 4)))] > 0; } const X = this.t.ox + w.x0 + w.dx * x, Y = this.t.oy + w.y0 + w.dy * x; return opened({ gate: g }, X, Y) || f > 0 && opened({ gate: g }, X + w.dy * f, Y - w.dx * f); };
    if (n < 3) { if (!shut(u - l / 2) && !shut(u + l / 2)) this.place(w, u, z, l, h, d, c, mat, reach, out); return; } for (let i = 0, a = -1; i <= n; i++) { if (i < n && !shut(u - l / 2 + (i + .5) * s)) { if (a < 0) a = i; } else if (a >= 0) { this.place(w, u - l / 2 + (a + i) / 2 * s, z, (i - a) * s, h, d, c, mat, reach, out); a = -1; } }
  }
  /** Where a road cuts this wall, every 25 cm. */
  private cutsOf(w: Wall, g: Gate) { const m = new Uint8Array(Math.ceil(w.L * 4) + 1); for (let i = 0; i < m.length; i++) if (opened({ gate: g }, this.t.ox + w.x0 + w.dx * i / 4, this.t.oy + w.y0 + w.dy * i / 4)) m[i] = 1; return m; }
  /** No road cuts this wall. */
  private whole(w: Wall, g: Gate) { return !(w.cuts ??= this.cutsOf(w, g)).includes(1); }
  /** Set while a house is dressed that a road touches, see core/passages.ts. lid: free height of a passage. */ gate?: Gate; lid = 0; /** a wall at a yard, more than 30 m from every road: no small parts */ private dim = false;
  /** Nothing stands, no paving lies and no road runs around a point before a wall. */
  private paths?: Map<number, Float32Array[][]>;
  private paved(x: number, y: number) {
    if (!this.paths) { const m = this.paths = new Map(); for (const p of this.t.sidewalks ?? []) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const r = p[0]; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } for (let i = Math.floor(a / 50); i <= Math.floor(c / 50); i++) for (let j = Math.floor(b / 50); j <= Math.floor(d / 50); j++) { const k = i * 1000 + j; (m.get(k) ?? m.set(k, []).get(k)!).push(p); } } }
    for (const p of this.paths.get(Math.floor(x / 50) * 1000 + Math.floor(y / 50)) ?? []) if (inRings(p, x, y)) return true; return false;
  }
  private kit: Kit = {
    put: (...a) => this.box(...a), near: (w, u, d) => this.road(w.x0 + w.dx * u + w.dy * d, w.y0 + w.dy * u - w.dx * d, 7.9),
    open: (w, u, d) => { const at = (e: number) => [w.x0 + w.dx * u + w.dy * e, w.y0 + w.dy * u - w.dx * e] as const, [x, y] = at(d), [a, b] = at(d + .5), [p, q] = at(d * .5); return !this.against(x, y) && !this.against(a, b) && !this.against(p, q) && !this.road(x, y, 1.6) && !this.paved(a, b) && !this.paved(x, y); },
  };
  private place(w: Wall, u: number, z: number, l: number, h: number, d: number, c: RGB, mat: number, reach: number, out: number) {
    if (l < .02 || h < .02 || this.n >= CAP) return; out += outAt(w, u, z + h / 2); const x = w.x0 + w.dx * u + w.dy * out, y = w.y0 + w.dy * u - w.dx * out, S = CELL[reach], N = 1000 / S, k = (Math.min(N - 1, Math.max(0, Math.floor(x / S))) * N + Math.min(N - 1, Math.max(0, Math.floor(y / S)))) * 3 + reach;
    let q = this.cells.get(k); if (!q) this.cells.set(k, q = { n: 0, p: new Float32Array(192), s: new Uint16Array(256), t: new Uint8Array(256), lo: 1e9, hi: -1e9, reach: reach as Reach, k: Math.floor(k / 3) }); this.n++;
    const n = q.n++, a = n * 3, b = n * 4; if (a >= q.p.length) { const p = new Float32Array(a * 2), g = new Uint16Array(b * 2), e = new Uint8Array(b * 2); p.set(q.p); g.set(q.s); e.set(q.t); q.p = p; q.s = g; q.t = e; }
    q.p[a] = x; q.p[a + 1] = z; q.p[a + 2] = -y; q.s[b] = Math.round(Math.min(655, l) * 100); q.s[b + 1] = Math.round(Math.min(655, h) * 100); q.s[b + 2] = Math.max(1, Math.round(d * 100)); q.s[b + 3] = w.turn ??= Math.round(fr(Math.atan2(w.dy, w.dx) / 6.283185307) * 65536) & 65535;
    for (let i = 0; i < 3; i++) q.t[b + i] = Math.round(Math.sqrt(Math.min(1, c[i])) * 255); q.t[b + 3] = mat; if (z < q.lo) q.lo = z; if (z + h > q.hi) q.hi = z + h;
  }
  /** A band along the whole wall that closes at the corners and follows the pieces that stand forward. */
  band(w: Wall, z: number, h: number, d: number, c: RGB, mat = MAT.WALL as number, reach = STREET) {
    const put = (a: number, b: number, ea: number, eb: number) => { a -= ea * d; b += eb * d; this.box(w, (a + b) / 2, z, b - a, h, d, c, mat, reach); }; let at = 0, e = w.ta;
    for (const j of w.juts ?? []) { if (z < j.z || z + h > j.top + .1) continue; put(at, j.a, e, 0); put(j.a, j.b, 1, 1); for (const q of sides(w, j)) this.box(q, j.d / 2, z, j.d, h, d, c, mat, reach); at = j.b; e = 0; } put(at, w.L, e, w.tb);
  }
  /** How far parts stand out of a wall in front of a field on it, u: its middle. What hangs below counts too, because it hides the field from the road. */
  reachOut(w: Wall, u: number, wide: number, z0: number, z1: number): number {
    const x = w.x0 + w.dx * u, y = w.y0 + w.dy * u, nx = w.dy, ny = -w.dx, R = wide / 2 + 60; let out = 0; for (const [k, q] of this.cells) { if (q.lo > z1 || q.hi < z0 - 3) continue; const S = CELL[k % 3], N = 1000 / S, c = Math.floor(k / 3), cx = Math.floor(c / N) * S, cy = c % N * S; if (cx > x + R || cx + S < x - R || cy > y + R || cy + S < y - R) continue;
      for (let i = 0; i < q.n; i++) { const z = q.p[i * 3 + 1], h = q.s[i * 4 + 1] / 100, top = z + h; if (z > z1 || top < z0 - 3) continue; const rx = q.p[i * 3] - x, ry = -q.p[i * 3 + 2] - y, v = rx * nx + ry * ny; const l = q.s[i * 4] / 200; if (v < -6 - l || v > 3 + l) continue; const d = q.s[i * 4 + 2] / 100, a = q.s[i * 4 + 3] / 65536 * 6.283185307, dx = Math.cos(a), dy = Math.sin(a), m = rx * w.dx + ry * w.dy, co = dx * w.dx + dy * w.dy, si = dx * nx + dy * ny; if (Math.abs(m) > wide / 2 + l + d) continue;
        /* both long edges of the part, cut to the width of the field */ const f = dy * nx - dx * ny, g = dy * w.dx - dx * w.dy, H = wide / 2; let lo = 1e9, hi = -1e9; for (const e of [0, d]) { let u0 = m + g * e - co * l, u1 = m + g * e + co * l, v0 = v + f * e - si * l, v1 = v + f * e + si * l; if (u0 > u1) { [u0, u1] = [u1, u0]; [v0, v1] = [v1, v0]; } if (u1 < -H || u0 > H) continue; const at = (u: number) => u1 - u0 < .01 ? Math.max(v0, v1) : v0 + (v1 - v0) * (u - u0) / (u1 - u0), a = at(Math.max(-H, u0)), b = at(Math.min(H, u1)); lo = Math.min(lo, a, b); hi = Math.max(hi, a, b); }
        if (lo > 1.5 || hi < .02 || hi > 2.4) continue; if (top + hi * 1.7 > z0 && hi > out) out = hi; } }
    return out;
  }
  done(): Parts[] {
    return [...this.cells.values()].map(q => { const S = CELL[q.reach], N = 1000 / S, x = (Math.floor(q.k / N) + .5) * S, z = -(q.k % N + .5) * S, y = (q.lo + q.hi) / 2; let r = 0; for (let i = 0, j = 0; i < q.n * 3; i += 3, j += 4) { const a = q.p[i] - x, b = Math.max(Math.abs(q.p[i + 1] - y), Math.abs(q.p[i + 1] + q.s[j + 1] / 100 - y)), c = q.p[i + 2] - z, far = r - q.s[j] / 200 - q.s[j + 2] / 100; /* clearly inside of the ball so far */ if (far > 0 && a * a + b * b + c * c < far * far * .9999) continue; r = Math.max(r, Math.hypot(a, b, c) + q.s[j] / 200 + q.s[j + 2] / 100); }
      return { x, y, z, r, reach: q.reach, pos: q.p.slice(0, q.n * 3), size: q.s.slice(0, q.n * 4), tone: q.t.slice(0, q.n * 4) }; });
  }

  /** Marks the pieces of the walls that stand forward, where the street has room for them. */
  jut(l: Look, walls: Wall[], z0: number, zt: number) { for (const w of walls) { const q = jutBays(l, w.L); if (!q.length || this.free(w, 3.2) > 0) continue; const cw = w.L / Math.max(1, Math.floor(w.L / l.bay + .3)), d = .8 + .5 * fr(l.s * 211.9); w.juts = q.map(([a, b]) => ({ a: a * cw, b: b * cw, d, z: z0 + l.st.base + .15, top: zt })); } }
  /** What lies on a flat roof: the head of the stairs, pipes along the parapet, a duct, water heaters that face south. Tanks, chillers and dishes are models, see roofs() in streetLayout.ts. z: the roof. */
  private roof(l: Look, walls: Wall[], z: number, area: number) {
    if (l.H < 4 || l.H > 75 || l.k === 3 || l.k === 5 || l.k === 8 || l.k === 10 || l.curtain && l.H > 45) return; const steel: RGB = [.34, .35, .36], { s, paint: P } = l, q = (n: number) => fr(s * n), trim = trimOf(l), hut = roofHut(l, walls, area);
    if (hut) { const { w, u, len, deep } = hut, i = inside(w), at = w.L - u, h = 2.75; this.box(w, u, z, len, h, deep, P, MAT.WALL, STREET, -.3 - deep); this.box(w, u, z + h, len + .4, .16, deep + .4, trim, MAT.WALL, STREET, -.5 - deep); if (!l.villa && q(631.3) < .7) { /* a tank of white plates on a steel frame, over the stairs so that the water runs by itself */ const a = Math.min(3, len - .9), b = Math.min(2, deep - .8), o = -.3 - deep / 2 - b / 2, y = z + h + .16; for (const e of [-1, 0, 1]) this.box(w, u + e * a * .45, y, .12, .45, b, steel, MAT.METAL, STREET, o); this.box(w, u, y + .45, a, 1.55, b, [.50, .50, .48], MAT.METAL, STREET, o); for (const v of [.02, .52, 1.0, 1.5]) this.box(w, u, y + .45 + v, a + .06, .045, b + .06, [.36, .36, .35], MAT.METAL, NEAR, o - .03); for (const e of [-1, 0, 1]) this.box(w, u + e * a / 3, y + .45, .045, 1.55, b + .06, [.36, .36, .35], MAT.METAL, NEAR, o - .03); } this.box(i, at - len * .2, z, .95, 2.1, .06, [.16, .09, .05], MAT.WOOD, NEAR, .3 + deep); this.box(i, at - len * .2, z + 2.2, 1.5, .1, .7, trim, MAT.WALL, NEAR, .3 + deep); this.box(i, at + len * .25, z + 1.3, .7, .6, .05, [.05, .06, .065], MAT.GLASS, NEAR, .3 + deep); }
    const long = walls.reduce((a, w) => w.L > a.L ? w : a, walls[0]); if (area < 110 || long.L < 9) return; const i = inside(long), L = long.L, white: RGB = [.5, .5, .48], copper: RGB = [.20, .13, .08];
    for (let k = 0; k < 3; k++) { const o = .5 + k * .17, m = L * (.5 + .06 * k), a = k < 2 ? L - 2.4 - k * .5 : L * .55; this.box(i, m > a ? L / 2 : m, z + .16, Math.min(a, L - 1.6), k ? .07 : .11, k ? .07 : .11, k === 1 ? copper : white, MAT.METAL, k ? NEAR : STREET, o); } for (let u = 1.6; u < L - 1.2; u += 2.8) this.box(i, u, z, .14, .16, .55, [.33, .32, .3], MAT.STONE, NEAR, .42);
    if (l.villa || area < 200) return; const D = area / L; if (q(311.7) < .7 && D > 9) { const u = L * (.2 + .25 * q(97.7)); this.box(i, u, z + .28, .62, .5, D * .42, steel, MAT.METAL, STREET, 1); this.box(i, u + 1.8, z + .28, 4.2, .5, .62, steel, MAT.METAL, STREET, 1 + D * .42 - .62); this.box(i, u - .9, z + .2, .1, .1, D * .5, white, MAT.METAL, NEAR, .7); }
    if (l.k === 0 && l.H < 32 && q(419.3) < .45 && D > 8) { const n = Math.min(6, Math.floor(L / 6)); for (let k = 0; k < n; k++) { const u = L * .5 + (k - (n - 1) / 2) * 2.5; this.box(i, u, z + .25, 1.9, .1, 1.5, [.03, .04, .07], MAT.GLASS + RISE, STREET, D * .55); this.box(i, u, z + 1.0, 1.7, .5, .5, white, MAT.METAL, STREET, D * .55 + 1.5); this.box(i, u, z, 1.6, .9, .06, steel, MAT.METAL, NEAR, D * .55 + 1.45); } }
  }
  /** Dress a house. walls: its outer ring. z0: the ground, foot: where these walls start, zt: top of the parapet, para: height of the parapet above the roof. */
  house(l: Look, walls: Wall[], z0: number, zt: number, para: number, area: number, foot = z0 - 1) {
    if (!walls.length) return;
    const { k, H, s, r: [, r2], paint: P } = l, up = foot > z0, q1 = fr(s * 181.3), q2 = fr(s * 277.9), q3 = fr(s * 401.7), q4 = fr(s * 569.1), B = MAT.WALL; if (k === 10 || k === 11 || k > 12) return;
    const white = WHITE, stone = STONE, trim = trimOf(l);
    const long = walls.reduce((a, w) => w.L > a.L ? w : a, walls[0]), z = (f: number) => z0 + l.st.base + (f - 1) * l.st.fh;
    /* a road runs within 16 m of this wall: only there is it worth to show how people live */ const seen = (w: Wall) => !!w.path || [.2, .5, .8].some(u => this.kit.near(w, w.L * u, 8));
    for (const w of walls) {
      if (this.gate && !w.path && !(w.clear ??= this.whole(w, this.gate))) w.tight = true; /* a road cuts it: mesh.ts hangs no balconies there */
      this.dim = !seen(w) && ![.1, .5, .9].some(u => this.kit.near(w, w.L * u, 22)); const L = w.L; if (L < .4) continue; const hold = up ? 0 : w.hold ?? 0, from = up ? foot - z0 : Math.max(hold, this.free(w, .5)), deep = up ? 1 : from > hold ? from : this.free(w, 2), open = Math.max(z0 + from, foot); if (open > zt - 1) continue; if (this.ribs && L > this.ribs[1] * 1.5) { const [e, r] = this.ribs, n = Math.max(1, Math.round((L - r) / e)); for (let i = 0; i <= n; i++) this.box(w, r / 2 + (L - r) * i / n, open, r, zt - open, .6, P, B, SKY); } if (this.cross && L > 8 && L <= this.cross[1] && from <= 0) { const [n] = this.cross, y = z0 + 9, H = (zt - y) / n, k = 7, a = (L - 1.8) / k; for (let i = 0; i < n; i++) { this.box(w, L / 2, y + H * i, L, .8, .5, P, B, SKY); for (let j = 0; j < k; j++) for (const e of [0, 1]) this.box(w, .9 + a * ((e ? k - 1 - j : j) + .5), y + H * (i + j / k), a * 1.05, H / k * .62, .4, P, B, SKY); } } if (w.juts) for (const j of w.juts) { const c = q2 < .7 ? trim : P; this.box(w, (j.a + j.b) / 2, j.z - .3, j.b - j.a + .04, .3, j.d + .02, c, B, STREET, 0); this.box(w, (j.a + j.b) / 2, zt - .02, j.b - j.a, .1, j.d + .2, c, B, SKY, -.2 - j.d); if (para) this.box(w, (j.a + j.b) / 2, zt, j.b - j.a + .1, .25 + .5 * q4, .3, c, B, SKY, -.24); } const cnt = Math.max(1, Math.floor(L / l.bay + .3)), cw = L / cnt;
      if (l.curtain) { this.glass(l, w, z0, zt, open, L, q1, q2, q3, q4); continue; }
      if (k === 3) { // warehouse: concrete foot, steel columns, gutter
        const c = dull(P, .8); if (!from) this.band(w, z0, 1.15, .09, [.40, .38, .34], MAT.STONE); this.band(w, zt - .42, .42, .24, dull(c, 1.1), MAT.METAL); if (L > 5) for (let u = .2, n = Math.max(1, Math.round((L - .4) / 6)), i = 0; i <= n; i++) this.box(w, u + (L - .4) * i / n, open, .24, zt - .4 - open, .16, c, MAT.METAL, STREET); continue;
      }
      if (k === 5) { // mosque: battlements and a band
        this.band(w, zt - .5, .22, .16, white); if (L > 2) { const n = Math.max(1, Math.round(L / 1.1)), a = L / n; for (let i = 0; i < n; i++) { this.box(w, (i + .5) * a, zt, a * .55, .42, .24, white, B, STREET, -.24); this.box(w, (i + .5) * a, zt + .42, a * .28, .25, .24, white, B, NEAR, -.24); } } if (!from) this.band(w, z0, .8, .07, stone, MAT.STONE); continue;
      }
      if (k === 8) { // car park: a parapet on every deck, columns between
        for (let y = 2.73; y < H - 1; y += 3.1) if (z0 + y > open) this.band(w, z0 + y, Math.min(1.3, H - y), .16, y % 6.2 < 3.1 ? P : dull(P, 1.05)); const n = Math.max(1, Math.round(L / 8)); if (L > 5) for (let i = 0; i <= n; i++) this.box(w, Math.min(L - .25, Math.max(.25, L * i / n)), open, .5, zt - open, .26, dull(P, 1.05), B, STREET); continue;
      }
      if (l.villa) { const m = Math.floor(cnt * .5); if (seen(w) && !l.old && !up && from <= 0 && !w.path) garden(this.kit, l, w, z0, w === long && door(l, m, cnt, L) ? (m + .5) * cw : -1, stone, trim); if (seen(w)) { windows(this.kit.put, l, w, z0, open, zt - para, cnt, cw); if (para) spouts(this.kit.put, l, w, zt - para); } if (seen(w) && !w.path && !up && from <= 0 && !l.old) services(this.kit.put, l, w, z0, false, cnt, cw); this.villa(l, w, z0, zt, open, cnt, cw, trim, stone, q1, q3, !w.path && (w === long || L > 8)); continue; }

      // Blocks and concrete towers ---------------------------------------------------------------------------------
      const scheme = Math.floor(q1 * 5), T = l.tower, top = q3 < .35 ? 0 : q3 < .6 ? 1 : q3 < .8 ? 2 : 3;
      if (L > .8) { if (top === 0) { this.band(w, zt - .30, .22, .34, trim); this.band(w, zt - .52, .22, .16, trim); } else if (top === 1) this.band(w, zt - .62, .5, .20, trim); else if (top === 2) { this.band(w, zt - para - .22, .24, .62, trim); } else this.band(w, zt - .16, .14, .12, trim); }
      const bands = scheme === 0 || scheme === 1 || T && q4 < .5, ribs = scheme === 1 || scheme === 4 || T && q4 > .35; let run = -1; const bal = (i: number) => !w.tight && i >= 0 && i < cnt && hasBalcony(l, i, 2, cw), step = (i: number) => outAt(w, (i - .5) * cw, z0 + l.st.base + 1) !== outAt(w, (i + .5) * cw, z0 + l.st.base + 1);
      if (bands) for (let f = 1; f < l.st.n; f++) { const y = z(f) - .14; if (y < open || y > zt - 1.2) continue; if (l.shops && f === 1) continue; this.band(w, y, .3, T ? .22 : .13, trim); }
      if (l.shops && L > 7 && !from) { // a slab over the shops keeps the sun off them
        const d = q4 < .55 && deep === 0 ? 1.05 : .24; this.band(w, z0 + 4.14, .17, d, d > .5 ? dull(trim, .95) : trim); if (d > .5 && !w.juts) this.band(w, z0 + 4.31, .1, .06, trim);
        const { n } = shopUnits(L); for (let i = 0; i <= n; i++) this.box(w, Math.min(L - .15, Math.max(.15, L * i / n)), z0, .3, 3.1, .19, q2 < .5 ? stone : dull(P, 1.03), q2 < .5 ? MAT.STONE : B, NEAR);
      } else if (!from && L > .8) this.band(w, z0, .55, .07, stone, MAT.STONE);
      if (ribs && L > 3) for (let i = 0; i <= cnt; i++) { if (T && i % 2 && !bal(i) && !bal(i - 1)) continue; const e = T ? .55 : .34; this.box(w, Math.min(L - e / 2, Math.max(e / 2, i * cw)), Math.max(open, z0 + (l.shops ? 4.2 : 0)), e, zt - .3 - Math.max(open, z0 + (l.shops ? 4.2 : 0)), T ? .34 : .17, scheme === 4 ? trim : P, B, STREET); }
      // Cheeks: walls that close a stack of balconies at both sides, from the first to the roof. The slabs hang between them.
      const cheeks = !ribs && deep === 0 && (T ? q3 > .4 : q3 > .45); if (deep === 0) for (let i = 0; i <= cnt; i++) {
        if (bal(i) && run < 0) run = i; if (run >= 0 && (!bal(i) || i > run && step(i))) { const a = run * cw, b = i * cw, y = Math.max(z(l.shops && L > 7 ? 2 : 1), hold ? z0 + 4.4 : 0), e = zt - para - y; run = bal(i) ? i : -1; if (e < 2) continue;
          if (cheeks) { for (const u of [a + .09, b - .09]) this.box(w, u, y, .18, e + .25, 1.16, trim, B, STREET); if (q2 > .3) this.box(w, (a + b) / 2, y + e, b - a, .25, 1.22, trim, B, STREET); }
          else for (let j = 1; j < Math.round((b - a) / cw); j++) this.box(w, a + j * cw, y, .1, e - .4, 1.06, P, B, NEAR); }
      }
      // What the people of the house put there.
      const put: Put = (...a) => this.box(...a); if (!deep) for (let i = 0; i < cnt; i++) if (bal(i)) for (let f = l.shops || hold ? 2 : 1; f < l.st.n; f++) balconyLife(put, l, w, (i + .5) * cw, z(f), cw, l.st.fh, i, f);
      if (w.tight && !from) loggias(put, l, w, z0, zt - para, cnt, cw, trim);
      if (l.style < .8) wallPipes(put, l, w, cnt, cw, Math.max(open, z0 + (l.shops ? 4.4 : .1)), zt - para, i => bal(i) || bal(i - 1) || step(i) || ribs); if (para && !deep) roofDishes(put, l, w, zt - para, para);
      if (!T && seen(w)) { const taken = (i: number) => bal(i) || bal(i - 1) || step(i) || ribs, shops = l.shops && L > 7; if (from <= 0) services(put, l, w, z0, shops, cnt, cw); if (shops && !w.path && !hold && !from && !up && (w === long || L > 24) && L > 10) wayIn(put, l, w, z0, stone); if (shops && !deep) duct(put, l, w, cnt, cw, Math.max(z0 + 4.7, open), zt, taken); windows(put, l, w, z0, open, zt - para, cnt, cw); }
      // Windows: a sill under each, on some houses a hood or a whole surround.
      if (H < 75) { const frame = scheme === 3 ? 2 : scheme === 2 || q4 > .7 ? 1 : 0, mx = frame > 1 ? .10 : 0; for (let i = 0; i < cnt; i++) for (let f = 0; f < l.st.n; f++) { const o = opening(l, i, f, cw, L, cnt); if (!o) continue; const y = z0 + o.y, u = (i + .5) * cw, W = o.hw * 2 + .2; if (y - .1 < open || y + o.h + .3 > zt - para) continue;
        this.box(w, u, y - .13, W + .1, .09, frame > 1 ? .24 : .13, frame ? trim : dull(P, 1.08), frame ? B : MAT.STONE, NEAR); if (frame) this.box(w, u, y + o.h + .05, W + .1 + mx * 2, .10, frame > 1 ? .30 : .26, trim, B, NEAR); if (frame > 1) for (const e of [-1, 1]) this.box(w, u + e * (W / 2 + .05), y - .04, .10, o.h + .1, .22, trim, B, NEAR); } }
      // Outdoor units on the pieces that may stand forward. The others are models: awnings() in streetLayout.ts.
      if (H < 27 && l.style < .8) { const few = mixN(.3, .78, fr(s * 29.3)); for (const [a, b] of jutBays(l, L)) for (let i = a + 1; i < b; i++) if (!bal(i) && !bal(i - 1)) for (let f = 1; f < l.st.n - 1; f++) if (fr(i * .618034 * 1.7 + f * .7548777 + fr(s * 53)) >= few) { const y = z(f) + .41 * l.st.fh - .33, u = i * cw; this.box(w, u, y, .84, .58, .32, [.56, .55, .52], MAT.METAL, NEAR, .06); this.box(w, u - .12, y + .06, .46, .46, .01, [.05, .05, .05], MAT.DARK, NEAR, .38); this.box(w, u, y - .06, .7, .05, .36, [.2, .2, .2], MAT.DARK, NEAR); this.box(w, u + .5, y - 1.2, .05, 1.4, .05, [.5, .5, .48], MAT.METAL, NEAR); } }
      // The roof line: a raised piece over the stairs or at the corners.
      if (para && L > 9 && open < zt && !T) { const hi = .55 + 1.1 * q4, inner = -.24; if (q3 > .3 && q1 < .75) { const n = L > 26 ? 2 : 1; for (let i = 0; i < n; i++) { const e = Math.min(cw * (1 + Math.floor(q2 * 3)), L * .5 / n), u = n === 1 ? L * (.3 + .4 * r2) : L * (.2 + .6 * i); this.box(w, u, zt - .5, e, hi + .5, .34, q2 < .5 ? trim : P, B, STREET, inner); this.box(w, u, zt + hi, e + .16, .12, .5, trim, B, STREET, inner - .08); } }
        else if (q1 < .9) for (const u of [.9, L - .9]) this.box(w, u, zt - .5, 1.8, hi + .3, .34, P, B, STREET, inner); }
      if (!T && !w.path && !l.shops && !hold && L > 9 && !deep && w === long && !this.road(w.x0 + w.dx * L / 2 + w.dy * 1.5, w.y0 + w.dy * L / 2 - w.dx * 1.5, 2.6)) this.portal(w, (Math.floor(cnt / 2) + .5) * cw, z0, trim, stone);
    }
    this.dim = false; if (long.path) return; if (!l.curtain || H < 45) this.roof(l, walls, zt - para, area); if ((l.tower || l.curtain) && zt > z0 + H - 1) this.crown(l, walls, zt, trim, area, q1, q4);
  }
  /** Entrance of a house: stone frame, glass door, canopy. */
  private portal(w: Wall, u: number, z0: number, trim: RGB, stone: RGB) { for (const e of [-1, 1]) this.box(w, u + e * 1.45, z0, .5, 3.1, .42, stone, MAT.STONE, NEAR); this.box(w, u, z0 + 2.75, 2.5, .35, .42, stone, MAT.STONE, NEAR); this.box(w, u, z0 + .05, 2.4, 2.7, .1, [.05, .06, .065], MAT.GLASS, NEAR); this.box(w, u, z0 + 3.1, 4.2, .22, 1.5, trim, MAT.WALL, STREET); this.box(w, u, z0, 3.4, .14, 1.1, stone, MAT.STONE, NEAR); this.box(w, u, z0 + 3.05, 2, .05, .9, [1, .8, .5], MAT.LIGHT, NEAR); }
  /** A small house of the seventies: a concrete slab over every opening, a step in front of the door, pipes, a cooling unit. */
  private plain(l: Look, w: Wall, z0: number, zt: number, open: number, cnt: number, cw: number, front: boolean) {
    const { L } = w, P = l.paint as RGB, B = MAT.WALL, c = dull(P, 1.12), { base } = l.st; if (L > .8) { this.band(w, zt - .12, .12, .07, c); if (fr(l.s * 61.7) < .6) this.band(w, zt - .95, .14, .32, c); if (open <= z0) this.band(w, z0, .45, .04, dull(P, .7), MAT.STONE); }
    const put: Put = (...a) => this.box(...a); for (let i = 0; i < cnt; i++) for (let f = 0; f < l.st.n; f++) { const o = opening(l, i, f, cw, L, cnt), y = z0 + (o?.y ?? 0), u = (i + .5) * cw; if (!o || y - .1 < open || y + o.h + .3 > zt - .7) continue; this.box(w, u, y - .12, o.hw * 2 + .3, .08, .12, c, B, NEAR); this.box(w, u, y + o.h + .12, o.hw * 2 + .7, .1, .55, c, B, STREET); if (roll(l.s, i, f, 21) < .45) { const x = u + o.hw + .55; if (x < L - .5) { this.box(w, x, y - .05, .84, .58, .32, [.52, .50, .46], MAT.METAL, NEAR, .06); this.box(w, x - .12, y + .01, .46, .46, .01, [.05, .05, .05], MAT.DARK, NEAR, .38); { const z = Math.max(z0, open) + .3; this.box(w, x + .5, z, .05, y - z + .3, .05, WHITE, MAT.METAL, NEAR); } } } }
    wallPipes(put, l, w, cnt, cw, Math.max(open, z0), zt - .5, () => false); const m = Math.floor(cnt * .5), u = (m + .5) * cw; if (front && open <= z0 && door(l, m, cnt, L) && this.free(w, 1.4) === 0) { this.box(w, u, z0 + Math.min(2.85, base - .2), 2.6, .12, 1.15, c, B, STREET); this.box(w, u, z0, 2.4, .13, .7, STONE, MAT.STONE, NEAR); }
  }
  private villa(l: Look, w: Wall, z0: number, zt: number, open: number, cnt: number, cw: number, trim: RGB, stone: RGB, q1: number, q3: number, front: boolean) {
    if (l.old) { this.plain(l, w, z0, zt, open, cnt, cw, front); return; }
    const { L } = w, { fh, base } = l.st, B = MAT.WALL, P = l.paint; if (L > .8) { this.band(w, zt - .34, .22, .30, trim); this.band(w, zt - .52, .18, .15, trim); if (open <= z0) this.band(w, z0, .5, .07, stone, MAT.STONE); for (let f = 1; f < l.st.n; f++) { const y = z0 + base + (f - 1) * fh - .1; if (y > open) this.band(w, y, .2, .10, trim); } }
    if (L > 4 && q1 > .35) for (const [u, c] of [[.27, w.ca], [L - .27, w.cb]] as const) if (c) this.box(w, u, open, .54, zt - .5 - open, .07, q1 > .7 ? stone : trim, q1 > .7 ? MAT.STONE : B, STREET);
    if (L > 5 && q3 > .55 && open < zt) { const n = Math.max(1, Math.round(L / 2.4)), a = L / n; for (let i = 0; i <= n; i++) this.box(w, Math.min(L - .2, Math.max(.2, i * a)), zt, .36, .38, .36, trim, B, STREET, -.31); if (q3 > .78) this.box(w, L / 2, zt + .24, L, .07, .07, trim, B, NEAR, -.16); }
    for (let i = 0; i < cnt; i++) for (let f = 0; f < l.st.n; f++) { const o = opening(l, i, f, cw, L, cnt); if (!o) continue; const y = z0 + o.y, u = (i + .5) * cw, W = o.hw * 2 + .2; if (y - .1 < open || y + o.h + .3 > zt - .9) continue; this.box(w, u, y - .15, W + .3, .12, .2, trim, B, NEAR); if (o.type !== 5) this.box(w, u, y + o.h + .06, W + .3, .16, .22, trim, B, NEAR); if (q1 < .6) for (const e of [-1, 1]) this.box(w, u + e * (W / 2 + .09), y - .04, .18, o.h + .1, .10, trim, B, NEAR); }
    const m = Math.floor(cnt * .5); if (front && open <= z0 && door(l, m, cnt, L) && this.free(w, 2.4) === 0 && !this.road(w.x0 + w.dx * (m + .5) * cw + w.dy * 2, w.y0 + w.dy * (m + .5) * cw - w.dx * 2, 3.4)) { // porch: two columns, a slab, a railing on it
      const u = (m + .5) * cw, W = Math.min(cw, 3.4), y = Math.min(3.3, base - .1); for (const e of [-1, 1]) { this.box(w, u + e * (W / 2 - .2), z0, .34, y, .34, trim, B, STREET, 1.5); this.box(w, u + e * (W / 2 - .2), z0, .46, .4, .46, stone, MAT.STONE, NEAR, 1.44); this.box(w, u + e * (W / 2 - .2), y + z0 - .22, .46, .22, .46, trim, B, NEAR, 1.44); }
      this.box(w, u, z0 + y, W + .3, .32, 2, trim, B, STREET); this.box(w, u, z0 + y + .32, W + .1, .75, .14, P, B, STREET, 1.76); for (const e of [-1, 1]) this.box(w, u + e * (W / 2 - .02), z0 + y + .32, .14, .75, 1.76, P, B, STREET); this.box(w, u, z0, W + .3, .14, 2, stone, MAT.STONE, STREET); }
  }
  /** Glass towers: blades between the storeys or upright fins, a canopy over the lobby. No two neighbours get the same. */
  private glass(l: Look, w: Wall, z0: number, zt: number, open: number, L: number, q1: number, q2: number, q3: number, q4: number) {
    const { H, r: [, r2, r3], paint: P } = l, bay = mixN(1.35, 1.9, r2), fh = H / Math.max(1, Math.floor(H / 3.8 + .51)), M = MAT.METAL, frame: RGB = r3 < .22 ? [.50, .49, .46] : r3 < .55 ? [.16, .17, .18] : r3 < .8 ? [.30, .31, .315] : dull(P, .8), dark: RGB = [.10, .105, .11], pod = H > 26 ? 2 * fh : 0, foot = Math.max(open, z0 + pod), top = zt - .3, way = q1 < .28 ? 0 : q1 < .55 ? 1 : q1 < .78 ? 2 : 3; if (l.k > 11.5) return;
    const sw = sideOf(l, L), wide = L - 2 * sw, band = (y: number, h: number, d: number, c: RGB, m: number, reach = STREET as number) => { if (!sw) this.band(w, y, h, d, c, m, reach); else if (wide > .5) this.box(w, L / 2, y, wide, h, d, c, m, reach); }, open_ = (u: number) => !sw || u > sw - .05 && u < L - sw + .05; if (sw && wide > .5) for (const u of [sw - .28, L - sw + .28]) this.box(w, u, foot, .56, zt - foot, .45, P, MAT.WALL, SKY);
    if (way === 0 || way === 2) { const d = way === 0 ? .32 + .3 * q2 : .14, every = way === 0 && q4 > .7 ? 2 : 1; for (let y = z0 + pod + (pod ? 0 : fh); y < top - 1; y += fh * every) if (y >= open && L > .6) band(y - .1, way === 0 ? .16 : .24, d, frame, M); }
    if ((way === 1 || way === 2) && L > 2.4) { const e = way === 1 ? q2 < .4 ? 1 : 2 : 4, n = Math.max(1, Math.round(L / bay / e)), a = L / n, d = way === 1 ? .26 + .3 * q3 : .42; for (let i = 0; i <= n; i++) if (open_(i * a)) this.box(w, Math.min(L - .06, Math.max(.06, i * a)), foot, way === 1 ? .09 : .38, zt + (H > 60 && q4 > .5 ? 1.2 : 0) - foot, d, way === 1 ? frame : q2 < .5 ? frame : P, M, STREET); }
    if (way === 3 && L > 6) { if (!sw) for (const u of [.45, L - .45]) this.box(w, u, foot, .9, zt - foot, .38, frame, M, SKY); for (let y = foot + fh * 8; y < top - 4; y += fh * (9 + Math.floor(q3 * 4))) band(y - .3, .7, .34, frame, M, SKY); }
    if (way !== 1 && L > 1.1) { /* mullions with their own depth where you stand near */ const n = Math.max(1, Math.round(L / bay)), a = L / n, f = Math.max(foot, z0 + pod); if (zt - f > 3) for (let i = 0; i <= n; i++) if (open_(i * a)) this.box(w, Math.min(L - .04, Math.max(.04, i * a)), f, .07, Math.min(75, zt - f), way === 3 ? .20 : .13, frame, M, NEAR); if (way === 3) for (let y = z0 + pod + fh, k = 0; y < top - 1 && k < 16; y += fh, k++) if (y >= open) band(y - .04, .07, .11, frame, M, NEAR); }
    if (H > 50 && fr(l.s * 211) >= .12) { /* storeys for machines: louvres in the shader, a frame above and below them here */ const pn = Math.floor(mixN(11, 21, fr(l.s * 457))), sh = Math.floor(l.r[3] * 9); for (let f = 2; f * fh <= H - 9; f++) if ((f + sh) % pn === pn - 1 && z0 + f * fh >= open && z0 + (f + 1) * fh < zt) { band(z0 + f * fh - .2, .4, .42, frame, M, SKY); band(z0 + (f + 1) * fh - .2, .4, .42, frame, M, SKY); if (L > 3) for (let y = .5; y < fh - .4; y += .55) band(z0 + f * fh + y, .1, .2, [.09, .095, .10], M, NEAR); } }
    this.band(w, zt - .9, .9, .28, frame, M, H > 42 ? SKY : STREET); if (pod && open <= z0 && top > z0 + pod - 1) { this.base(l, w, z0, pod, L, bay, q2, frame); }
  }
  /** The foot of a glass tower: stone piers in front of the tall panes, a cornice, and on long walls the way in with canopy, frame, doors and plants. */
  private base(l: Look, w: Wall, z0: number, pod: number, L: number, bay: number, q: number, frame: RGB) {
    const M = MAT.METAL, pw = bay * 3, h = Math.min(6.55, pod), stone = l.paint.map((v, i) => v * .4 + [.50, .46, .39][i] * .6) as RGB, dark: RGB = [.10, .105, .11], room = this.free(w, 3.2) === 0; this.band(w, z0 + pod - .55, .55, .46, frame, M); this.band(w, z0 + h - .35, .35, .36, stone, MAT.STONE); if (L < 3) return;
    for (let i = 0; i * pw < L + .1 * pw; i++) { const a = Math.max(0, (i - .1) * pw), b = Math.min(L, (i + .1) * pw); if (b - a > .15) this.box(w, (a + b) / 2, z0, b - a, h - .35, .30, stone, MAT.STONE, STREET); }
    const n = Math.floor(L / pw); if (n < 3 || !room) return; const k = Math.min(n - 1, Math.max(0, Math.floor(n * (.3 + .4 * q)))), u = (k + .5) * pw, W = pw * .8, X = w.x0 + w.dx * u, Y = w.y0 + w.dy * u; if (this.road(X + w.dy * 2.6, Y - w.dx * 2.6, .8)) return;
    const wide = Math.min(L - 1, pw * (q < .5 ? 3 : 1.6)), cu = Math.max(wide / 2 + .3, Math.min(L - wide / 2 - .3, u)), deep = 2.4 + 1.2 * q; this.box(w, cu, z0 + 4.35, wide, .26, deep, dark, M, STREET); this.box(w, cu, z0 + 4.33, wide - .5, .04, deep - .4, [1, .84, .60], MAT.LIGHT, STREET, .1); this.box(w, cu, z0 + 4.38, wide + .04, .16, .05, l.r[2] < .5 ? [.52, .51, .48] : frame, M, STREET, deep);
    for (const e of [-1, 1]) { this.box(w, u + e * (W / 2 + .05), z0, .42, 4.35, .8, stone, MAT.STONE, STREET); this.box(w, cu + e * (wide / 2 - .5), z0 + 4.6, .06, 1.2, .06, frame, M, NEAR, deep * .7); this.box(w, cu + e * (wide / 2 - .5), z0 + 5.72, .06, .06, deep * .7, frame, M, NEAR); const p = u + e * (W / 2 + 1.15); if (p > .9 && p < L - .9) { this.box(w, p, z0, 1.1, .55, .55, [.20, .19, .18], MAT.STONE, NEAR, .5); this.box(w, p, z0 + .5, 1.0, .85, .5, [.07, .15, .04], MAT.LEAF, NEAR, .52); } }
    this.box(w, u, z0 + 2.62, W, .16, .34, frame, M, NEAR); this.box(w, u, z0, W + .5, .10, 1.5, stone, MAT.STONE, NEAR); const m = Math.max(2, Math.round(W / 1.05)), a = W / m; for (let i = 0; i <= m; i++) this.box(w, u - W / 2 + i * a, z0, .07, 2.65, .16, frame, M, NEAR); for (let i = 0; i < m; i++) this.box(w, u - W / 2 + (i + (i % 2 ? .16 : .84)) * a, z0 + .85, .035, .75, .06, [.55, .55, .53], M, NEAR, .16);
  }
  /** While a tower with a shape of its own is built, no other crown is put on it. */ known = false; /** stone piers of the tower that is built now: distance, width */ ribs: [number, number] | undefined; /** crosses in front of its glass, see Shape */ cross: [number, number] | undefined;
  /** The tip of a tower that people know, on its last outline from height z up to tip. */
  tip(q: Shape, l: Look, ring: Float32Array, z: number, tip: number, foot: Float32Array, z0: number) {
    const h = tip - z, P = l.paint as RGB, steel: RGB = [.40, .41, .42], gold: RGB = [.52, .38, .16], M = MAT.METAL, B = MAT.WALL, [cx, cy] = middle(ring), [x, y] = along(ring); if (!q.top || h < 2) return;
    let a = 0, b = 0; for (let i = 0; i < ring.length; i += 2) { a = Math.max(a, Math.abs((ring[i] - cx) * x + (ring[i + 1] - cy) * y)); b = Math.max(b, Math.abs((ring[i + 1] - cy) * x - (ring[i] - cx) * y)); }
    const w: Wall = { x0: cx, y0: cy, dx: x, dy: y, L: 1, ta: 0, tb: 0, ca: false, cb: false }, mast = (from: number, r: number, c: RGB = steel) => { const e = tip - from; for (const [f, t, k] of [[0, .4, 1], [.4, .75, .6], [.75, 1, .3]]) this.box(w, 0, from + e * f, r * k, e * (t - f), r * k, c, M, SKY, -r * k / 2); };
    if (q.clock) for (const v of wallsOf(foot, turn2(foot) > 0)) if (v.L > 9) { const r = Math.min(4.2, v.L * .2), c = z0 + (tip - z0) * q.clock, u = v.L / 2, dark: RGB = [.05, .05, .055]; this.box(v, u, c - r * 1.3, r * 2.6, r * 2.6, .5, P, B, SKY); for (const [w, h] of [[1.7, 1], [1.4, 1.4], [1, 1.7]]) this.box(v, u, c - r * h * .5 - r * .0, r * w, r * h, .06, dark, M, SKY, .5 + w * .02); for (const [w, h] of [[1.5, .85], [1.2, 1.2], [.85, 1.5]]) this.box(v, u, c - r * h * .5, r * w, r * h, .06, [.9, .88, .8], MAT.LIGHT, SKY, .56 + w * .02); this.box(v, u, c - r * .05, r * .09, r * .7, .05, dark, M, SKY, .68); this.box(v, u + r * .24, c - r * .05, r * .5, r * .1, .05, dark, M, SKY, .68); }
    if (q.top === 'mast') mast(z, Math.min(2.2, a * .5));
    else if (q.top === 'pyramid') { /* four sloping sides of glass between light ribs, a needle on the tip */ const n = 10, H = h * .86, ccw = turn2(ring) > 0; for (let i = 0; i < n; i++) for (const v of wallsOf(scaled(ring, 1 - i / n * .97), ccw)) { const s = a / n * 1.05; this.box(v, v.L / 2, z + H * i / n, v.L, H / n + .1, s, [.12, .16, .18], MAT.GLASS, SKY, -s); this.box(v, v.L / 2, z + H * i / n, v.L + .1, .5, .3, P, B, SKY, -.2); for (const e of [.02, .5, .98]) this.box(v, v.L * e, z + H * i / n, .7, H / n + .2, s, P, B, SKY, .25 - s); } mast(z + H * .95, .7); }
    else if (q.top === 'horns') { /* two blades that bend towards each other */ const n = 9; for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const f = i / n; this.box(w, e * a * (.86 - .55 * f * f), z + h * f, a * (.42 - .34 * f), h / n + .4, b * (1.1 - .8 * f), P, B, SKY, -b * (1.1 - .8 * f) / 2); } }
    else if (q.top === 'hat') { /* an open storey, then a wide flat roof */ for (const v of wallsOf(scaled(ring, .8), turn2(ring) > 0)) this.box(v, v.L / 2, z, v.L, h - .8, .4, [.10, .12, .14], MAT.GLASS, SKY, -.4); for (const v of wallsOf(ring, turn2(ring) > 0)) { this.box(v, v.L / 2, tip - .9, v.L + .8, .9, Math.min(a, b) * .9, P, B, SKY, 1.1 - Math.min(a, b) * .9); if (v.L > 4) for (const e of [.04, .5, .96]) this.box(v, v.L * e, z, .5, h - .8, .5, P, B, SKY, -.6); } }
    else if (q.top === 'box') { /* parapet and the room of the machines */ for (const v of wallsOf(ring, turn2(ring) > 0)) this.box(v, v.L / 2, z - .1, v.L, 1.3, .35, P, B, SKY, -.35); for (const v of wallsOf(scaled(ring, .56), turn2(ring) > 0)) { this.box(v, v.L / 2, z, v.L, h, .35, P, B, SKY, -.35); for (let y = 1; y < h - .6; y += .7) this.box(v, v.L / 2, z + y, v.L * .7, .12, .12, [.12, .125, .13], M, STREET); this.box(v, v.L / 2, tip - .25, v.L, .25, Math.min(a, b) * .56, P, B, SKY, -Math.min(a, b) * .56); } }
    else if (q.top === 'frame') { /* a white portal over the whole width with a needle in it */ const H = h * .82, t = Math.min(3.4, b * .5); for (const e of [-1, 1]) this.box(w, e * (a - t / 2), z, t, H, t * 1.5, P, B, SKY, -t * .75); this.box(w, 0, z + H - t, a * 2, t, t * 1.5, P, B, SKY, -t * .75); mast(z, 1.1, [.6, .6, .6]); }
    else if (q.top === 'drum') { /* a cornice that hangs over, a round room with a flat hat, a mast */ const n = 14, R = Math.min(a, b) * .72, c = Float32Array.from({ length: n * 2 }, (_, i) => i % 2 ? cy + R * Math.sin((i - 1) / n * Math.PI) : cx + R * Math.cos(i / n * Math.PI)), k = h * .42; for (const v of wallsOf(ring, turn2(ring) > 0)) this.band(v, z - 2.2, 2.4, 1.5, P, B, SKY); for (const v of wallsOf(c, true)) { this.box(v, v.L / 2, z, v.L + .1, k, .4, [.10, .12, .14], MAT.GLASS, SKY, -.4); for (const f of [0, .33, .66]) this.box(v, v.L / 2, z + k * f, v.L + .3, k * .1, .7, P, B, SKY, -.45); this.box(v, v.L / 2, z + k, v.L + .5, 1.1, R, P, B, SKY, 1.2 - R); } mast(z + k + 1, 1.6, P); }
    else if (q.top === 'lattice') { /* a pyramid of gold bars that glows at night */ const n = 9; for (let i = 0; i < n; i++) { const f = 1 - i / n, y0 = z + h * i / n; for (const v of wallsOf(scaled(ring, Math.max(.02, f)), turn2(ring) > 0)) { this.box(v, v.L / 2, y0, v.L + .2, .75, .75, gold, M, SKY, -.7); this.box(v, v.L / 2, y0 + .2, v.L, .3, .06, [1, .74, .36], MAT.LIGHT, SKY, .06); const step = Math.max(2.4, v.L / 5); for (let u = .3; u <= v.L; u += step) this.box(v, u, y0, .55, h / n + .5, .55, gold, M, SKY, -.75 - a / n * .5); } } }
    else if (q.top === 'blade') { /* a thin wall along the middle, higher at one end */ for (let i = 0; i < 6; i++) this.box(w, a * (-.75 + i * .25), z, a * .26, h * (.35 + .13 * i), b * .3, P, B, SKY, -b * .15); mast(z + h * .6, .9); }
  }
  /** The top of a tower stands on its roof, so the shaft keeps its height: an open frame that lets the sky through, a set back room with louvres, one wall that rises like a blade, or a room with a mast. */
  private crown(l: Look, walls: Wall[], zt: number, trim: RGB, area: number, q1: number, q4: number) {
    const { H, s } = l; if (area < 180 || H < 45 || this.known) return; const way = Math.floor(q4 * 4.6), h = Math.max(3, Math.min(14, H * (.035 + .05 * fr(q1 * 7.7)))), M = l.curtain ? MAT.METAL : MAT.WALL, c: RGB = l.curtain ? l.r[2] < .22 ? [.52, .52, .50] : [.22, .23, .24] : trim;
    if (H > 70 && fr(s * 349.7) < .42) { /* light strips on the edges, on at night */ const g = fr(s * 877.1), glow: RGB = g < .45 ? [.72, .66, .54] : g < .75 ? [.42, .60, .72] : g < .88 ? [.30, .62, .50] : [.62, .34, .62]; for (const w of walls) if (w.L > 7 && w.ca) this.box(w, .10, zt - H * (.55 + .4 * fr(s * 129.3)), .10, H * (.55 + .4 * fr(s * 129.3)), .12, glow, MAT.LIGHT, SKY); }
    if (way === 0 || way === 4) { for (const w of walls) { if (w.L < 3) continue; const n = Math.max(1, Math.round(w.L / (q1 > .5 ? 2.2 : 3.6))), a = (w.L - .5) / n; for (let i = 0; i <= n; i++) this.box(w, .25 + i * a, zt, .5, h, .5, c, M, SKY, -.44); this.box(w, w.L / 2, zt + h, w.L, .9, .8, c, M, SKY, -.58); if (h > 5) this.box(w, w.L / 2, zt + h * .5, w.L, .35, .5, c, M, SKY, -.5); } if (fr(s * 91.3) < .5) return; }
    const long = walls.reduce((a, w) => w.L > a.L ? w : a, walls[0]); if (way === 1) { // blades on two opposite walls
      for (const w of walls) if (w.L > long.L * .8) { this.box(w, w.L / 2, zt, w.L * (.55 + .45 * fr(s * 97.1)), h, .7, c, M, SKY, -.75); this.box(w, w.L / 2, zt + h - .5, w.L * (.55 + .45 * fr(s * 97.1)), .5, .06, [1, .85, .6], MAT.LIGHT, SKY, -.05); } }
    const f = .55 + .2 * fr(s * 63.7), n = walls.length; let cx = 0, cy = 0; for (const w of walls) { cx += w.x0 / n; cy += w.y0 / n; } const ring = walls.flatMap(w => [cx + (w.x0 - cx) * f, cy + (w.y0 - cy) * f]), k = Math.min(5.5, h), dark: RGB = [.17, .175, .18];
    for (const w of wallsOf(ring, true)) { this.box(w, w.L / 2, zt - 1.6, w.L, k + 1.6, .3, way === 2 ? c : dark, M, SKY, -.3); for (let y = .8; y < k; y += .8) this.box(w, w.L / 2, zt + y, w.L, .16, .12, c, M, STREET); this.box(w, w.L / 2, zt + k, w.L + .3, .25, .8, c, M, SKY, -.6); if (w.L < 30) this.box(w, w.L / 2, zt + k - .15, w.L, .1, w.L * .5, dark, M, SKY, -w.L * .5); }
    if (way === 3 || way === 0 || fr(s * 523.9) < .2) { const w: Wall = { x0: cx, y0: cy, dx: 1, dy: 0, L: 1, ta: 0, tb: 0, ca: false, cb: false }, m = Math.min(26, H * .16); this.box(w, 0, zt + k, 1.1, m * .4, 1.1, c, M, SKY, -.55); this.box(w, 0, zt + k + m * .4, .55, m * .6, .55, c, M, SKY, -.27); }
  }
}
/** Outer walls of a ring in the order and direction of mesh.ts, with their corners. */
export function wallsOf(r: ArrayLike<number>, ccw: boolean): Wall[] {
  const n = r.length / 2, p: [number, number][] = []; for (let i = 0; i < n; i++) { const j = ccw ? i : n - 1 - i, x = r[j * 2], y = r[j * 2 + 1], q = p[p.length - 1]; if (!q || Math.hypot(x - q[0], y - q[1]) > .05) p.push([x, y]); } while (p.length > 1 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < .05) p.pop(); if (p.length < 3) return [];
  const l: Wall[] = p.map((a, i) => { const b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x0: a[0], y0: a[1], dx: (b[0] - a[0]) / L, dy: (b[1] - a[1]) / L, L, ta: 0, tb: 0, ca: false, cb: false }; });
  l.forEach((w, i) => { const v = l[(i + 1) % l.length], cr = w.dx * v.dy - w.dy * v.dx, co = w.dx * v.dx + w.dy * v.dy; if (cr > .01) { const t = Math.min(1.2, Math.tan(Math.atan2(cr, co) / 2)); w.tb = v.ta = t; w.cb = v.ca = cr > .43 || co < 0; } }); return l;
}

/** Tall towers often end in one or two smaller storeys. The outline on the ground and the height stay as mapped. */
/** The outline with cut (1) or rounded (4) corners: n pieces for each corner that is sharp, points outwards and has long walls beside it. d: metres from the corner. */
export function trimmed(r: Float32Array, d: number, n: number): Float32Array | null {
  const N = r.length / 2, sg = Math.sign(turn2(r)), o: number[] = []; let cut = 0; for (let i = 0; i < N; i++) { const a = (i + N - 1) % N * 2, c = i * 2, e = (i + 1) % N * 2, ax = r[a] - r[c], ay = r[a + 1] - r[c + 1], bx = r[e] - r[c], by = r[e + 1] - r[c + 1], la = Math.hypot(ax, ay), lb = Math.hypot(bx, by), cos = (ax * bx + ay * by) / (la * lb || 1);
    if (la < d * 3 || lb < d * 3 || Math.abs(cos) > .5 || (ax * by - ay * bx) * sg > 0) { o.push(r[c], r[c + 1]); continue; } cut++; const px = r[c] + ax / la * d, py = r[c + 1] + ay / la * d, qx = r[c] + bx / lb * d, qy = r[c + 1] + by / lb * d;
    for (let k = 0; k <= n; k++) { const t = k / n, u = (1 - t) * (1 - t), v = 2 * t * (1 - t), w = t * t; o.push(n < 2 ? k ? qx : px : px * u + r[c] * v + qx * w, n < 2 ? k ? qy : py : py * u + r[c + 1] * v + qy * w); } } return cut ? Float32Array.from(o) : null;
}
const turn2 = (r: ArrayLike<number>) => { let A = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) A += r[k] * r[i + 1] - r[i] * r[k + 1]; return A; };
/** Height of the base storeys of a glass tower, the same as pd in facade.ts. */
/** The part of an outline without inner corners in front of a line: points with x * nx + y * ny > d. */
export function clip(r: ArrayLike<number>, nx: number, ny: number, d: number): Float32Array { const o: number[] = [], n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = r[i * 2], ay = r[i * 2 + 1], bx = r[j * 2], by = r[j * 2 + 1], a = ax * nx + ay * ny - d, b = bx * nx + by * ny - d; if (a > 0) o.push(ax, ay); if (a > 0 !== b > 0) { const t = a / (a - b); o.push(ax + (bx - ax) * t, ay + (by - ay) * t); } } return Float32Array.from(o); }
export const convex = (r: ArrayLike<number>, slack = .5) => { const s = Math.sign(turn2(r)), n = r.length / 2; for (let i = 0; i < n; i++) { const a = i * 2, c = (i + 1) % n * 2, d = (i + 2) % n * 2; if (((r[c] - r[a]) * (r[d + 1] - r[c + 1]) - (r[c + 1] - r[a + 1]) * (r[d] - r[c])) * s < -slack) return false; } return true; };
const middle = (r: ArrayLike<number>) => { let A = 0, x = 0, y = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const c = r[k] * r[i + 1] - r[i] * r[k + 1]; A += c; x += (r[k] + r[i]) * c; y += (r[k + 1] + r[i + 1]) * c; } return [x / (3 * A), y / (3 * A)]; };
const scaled = (r: ArrayLike<number>, f: number, [x, y] = middle(r)) => Float32Array.from(r, (v, i) => i % 2 ? y + (v - y) * f : x + (v - x) * f);
/** Direction of the longest wall. */ const along = (r: ArrayLike<number>) => { let b = 0, x = 1, y = 0; for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const dx = r[i] - r[k], dy = r[i + 1] - r[k + 1], l = Math.hypot(dx, dy); if (l > b) { b = l; x = dx / l; y = dy / l; } } return [x, y]; };
/** A rectangle in the middle of an outline, along its longest wall, that covers about so many square metres. Null when it does not fit. */
function core(r: Float32Array, area: number): Float32Array | null {
  const [x, y] = along(r), [cx, cy] = middle(r); let a = 0, b = 0; for (let i = 0; i < r.length; i += 2) { a = Math.max(a, Math.abs((r[i] - cx) * x + (r[i + 1] - cy) * y)); b = Math.max(b, Math.abs((r[i + 1] - cy) * x - (r[i] - cx) * y)); }
  for (let f = Math.min(.8, Math.sqrt(area / (4 * a * b))), k = 0; k < 4; k++, f *= .88) { const at = (u: number, v: number) => [cx + x * a * f * u - y * b * f * v, cy + y * a * f * u + x * b * f * v], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; if ([...q, [0, -1], [1, 0], [0, 1], [-1, 0]].every(([u, v]) => { const [X, Y] = at(u * 1.05, v * 1.05); return inPoly(r, X, Y); })) return Float32Array.from(q.flatMap(([u, v]) => at(u, v))); } return null;
}
/** Outlines of more than this many square metres are a base with shops and car parks, the tower stands on it. */ const FAT = 3800;
/** The storey grid of a tall building: height of a storey and where the first full one starts. */ const gridOf = (l: Look) => l.curtain ? { fh: l.H / Math.max(1, Math.floor(l.H / 3.8 + .51)), base: 0 } : { fh: l.st.fh, base: l.st.base - l.st.fh };
export const podium = (H: number) => 2 * H / Math.max(1, Math.floor(H / 3.8 + .51));
/** A tall building as it is drawn: a base with the outline of the map, the shaft with cut or round corners on it, the top set back on some. Null: a plain prism. Physics keeps the outline of the map. */
export function stepped(b: Building): Steps | null {
  const q = pieces(b); if (!b.gate || b.h < 40 || b.kind !== 0 && b.kind !== 2 && b.kind !== 6 || !plain(b)) return q; /* a road goes through the base: the storeys above it are a piece of their own */
  const l = look(b.kind, b.seed / 65536, b.h), z = l.curtain ? podium(b.h) : l.st.base + l.st.fh, p = q ?? [{ ring: b.rings[0], from: 0, top: b.h }]; if (z < b.gate.hi + .5) return null; return p[0].top <= z + 1 ? p : [{ ...p[0], top: z }, { ...p[0], from: z }, ...p.slice(1)];
}
function pieces(b: Building): Steps | null {
  if (b.shape) return known3(b); const wide = onBase(b); if (wide) return wide; const q = setback(b), s = b.seed / 65536, way = fr(s * 461.3), l = look(b.kind, s, b.h); if (b.h < 40 || way < .1 || !l.curtain && (!l.tower || way > .55) || b.kind > 11 || !plain(b) || b.rings[0].length > 48 || Math.abs(turn2(b.rings[0])) < 900) return q;
  const round = way > .55, d = round ? 3 + 4 * fr(s * 271.9) : (l.curtain ? 1.8 : 2.6) + 2.2 * fr(s * 271.9), t = (r: Float32Array) => trimmed(r, d, round ? 4 : 1), pz = l.curtain ? podium(b.h) : l.st.base + l.st.fh; if (!t(b.rings[0])) return q;
  const up = (q ?? [{ ring: b.rings[0], from: 0, top: b.h }]).map(e => ({ ...e, ring: t(e.ring) ?? e.ring })); up[0].from = pz; return [{ ring: b.rings[0], from: 0, top: pz }, ...up];
}
type Steps = { ring: Float32Array; from: number; top: number; /** a paint of its own */ rgb?: number }[];
const plain = (b: Building) => b.mh <= 1 && !b.gate?.cut && !b.posts?.length && b.rings.length === 1;
/** A tower on the wide base of its block. */
function onBase(b: Building): Steps | null {
  if (b.h < 70 || b.kind !== 0 && b.kind !== 2 && b.kind !== 6 || !plain(b)) return null; const r = b.rings[0], A = Math.abs(turn2(r)) / 2; if (A < FAT || A > 16000) return null; const s = b.seed / 65536, l = look(b.kind, s, b.h), { fh, base } = gridOf(l), c = core(r, Math.min(2600, 1500 + A * .12)); if (!c) return null;
  const z = base + fh * (4 + Math.floor(fr(s * 389.1) * 3)), way = fr(s * 461.3), up = trimmed(c, way > .55 ? 3 + 4 * fr(s * 271.9) : 2.2 + 2 * fr(s * 271.9), way > .55 ? 4 : 1) ?? c, k = Math.max(2, Math.round(b.h * (.06 + .06 * fr(s * 517.7)) / fh)), top = base + fh * (Math.round((b.h - base) / fh) - k), out = [{ ring: r, from: 0, top: z }];
  if (b.h > 90 && fr(s * 611.3) < .5) out.push({ ring: up, from: z, top }, { ring: scaled(up, .8), from: top, top: b.h }); else out.push({ ring: up, from: z, top: b.h }); return out;
}
/** A tower that people know, in the pieces of core/towers.ts. They end on whole storeys. */
function known3(b: Building): Steps | null {
  const q = b.shape!, s = b.seed / 65536, l = look(b.kind, s, b.h), { fh, base } = gridOf(l), z = (f: number) => f >= 1 ? b.h : base + fh * Math.max(1, Math.round((f * b.h - base) / fh)); if (!plain(b)) return null; const r = b.rings[0], ok = convex(r, 6), steps = q.steps ?? [[1, 1]], pz = l.curtain ? podium(b.h) : l.st.base + fh, hull = ok || steps[0][0] > .1 ? r : core(r, 2600) ?? r;
  const cut = (g: Float32Array) => q.sharp ? g : trimmed(g, 2.6, 1) ?? g, out: Steps = [{ ring: r, from: 0, top: pz }]; let from = pz; let last: Float32Array = r; const [x, y] = along(r), [cx, cy] = middle(r);
  if (q.twist) { const n = Math.max(4, Math.round((b.h - pz) / fh / 3)), k = steps[0][1], a = q.twist * Math.PI / 180; for (let i = 0; i < n; i++) { const c = Math.cos(a * i / (n - 1)) * k, d = Math.sin(a * i / (n - 1)) * k, top = i === n - 1 ? b.h : base + fh * Math.round((pz + (b.h - pz) * (i + 1) / n - base) / fh), g = Float32Array.from(r); for (let j = 0; j < g.length; j += 2) { const u = r[j] - cx, v = r[j + 1] - cy; g[j] = cx + u * c - v * d; g[j + 1] = cy + u * d + v * c; } if (top > from + .1) out.push({ ring: g, from, top }); from = top; } return out; }
  for (const [i, [f, k]] of steps.entries()) { const top = z(f), rgb = q.roof && i >= q.roof[0] ? q.roof[1] : undefined; /* less than a storey and a half is no step */ if (top <= from + 5.1) { if (top === b.h && out.length > 1 && top > from) { out[out.length - 1].top = top; from = top; } continue; } const whole = cut(r), ring: Float32Array = k === 1 ? whole : hull !== r ? scaled(hull, Math.min(1, k / .42), middle(hull)) : convex(whole, 0) ? scaled(whole, k, [cx, cy]) : narrower(whole, k, last); last = ring;
    if (q.legs && from < q.legs[1] * b.h) { const end = Math.min(top, z(q.legs[1])), n = 6; let a = from; for (let i = 0; i < n; i++) { const e = i === n - 1 ? end : base + fh * Math.round((from + (end - from) * (i + 1) / n - base) / fh), g = q.legs[0] / 2 * Math.sqrt(1 - i / n), d = cx * x + cy * y; out.push({ ring: clip(r, x, y, d + g), from: a, top: e }, { ring: clip(r, -x, -y, g - d), from: a, top: e }); a = e; } if (top > end + .1) out.push({ ring, from: end, top }); }
    else if (q.twin && i >= q.twin[0]) { const g = q.twin[1] / 2, d = cx * x + cy * y; for (const e of [clip(cut(hull), x, y, d + g), clip(cut(hull), -x, -y, g - d)]) if (e.length > 5) out.push({ ring: scaled(e, k), from, top }); }
    else out.push({ ring, from, top, rgb }); from = top; }
  return out.filter(e => e.ring.length > 5);
}
/** Towers that get narrower near the top. */
function setback(b: Building): { ring: Float32Array; from: number; top: number }[] | null {
  const s = b.seed / 65536, r = b.rings[0], n = r.length / 2; if (b.h < 62 || !plain(b) || b.kind !== 0 && b.kind !== 2 && b.kind !== 6 || n < 4 || n > 12 || fr(s * 611.3) > .5) return null;
  let A = 0, cx = 0, cy = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]; A += c; cx += (r[i * 2] + r[j * 2]) * c; cy += (r[i * 2 + 1] + r[j * 2 + 1]) * c; } if (Math.abs(A) < 1000) return null; cx /= 3 * A; cy /= 3 * A;
  for (let i = 0; i < n; i++) { const a = i * 2, c = (i + 1) % n * 2, d = (i + 2) % n * 2, k = (r[c] - r[a]) * (r[d + 1] - r[c + 1]) - (r[c + 1] - r[a + 1]) * (r[d] - r[c]); if (k * Math.sign(A) < -.5) return null; } // only outlines without an inner corner shrink cleanly
  const l = look(b.kind, s, b.h), fh = l.curtain ? b.h / Math.max(1, Math.floor(b.h / 3.8 + .51)) : l.st.fh, base = l.curtain ? 0 : l.st.base - fh, two = b.h > 110 && fr(s * 733.1) < .5, k1 = Math.max(2, Math.round(b.h * (.05 + .07 * fr(s * 517.7)) / fh)), shrink = (f: number) => r.map((v, i) => i % 2 ? cy + (v - cy) * f : cx + (v - cx) * f) as Float32Array;
  const N = Math.round((b.h - base) / fh), z = (m: number) => base + (N - m) * fh, out = [{ ring: r, from: 0, top: z(two ? k1 * 2 : k1) }]; if (two) out.push({ ring: shrink(.84), from: z(k1 * 2), top: z(k1) }); out.push({ ring: shrink(two ? .66 : .8), from: z(k1), top: b.h }); return out;
}
