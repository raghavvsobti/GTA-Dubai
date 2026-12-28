import chains from '../../data/shop_chains.json';
import { CANOPY, CROWN, DOOR, LOWEST, raise, SHOP, type Front, type Fronts, type Stretch } from '../core/fronts';
import { opened, type Gate } from '../core/passages';
import { inside } from '../core/ground';
import { terrainAt } from '../core/world';
import type { Tile } from '../core/types';
import { hasBalcony, MAT, NEAR, outAt, shopUnits, STREET, trimOf, type Dresser, type Look, type Wall } from './grammar';

/** The boards of the real shops and houses of a tile, laid out in the tile worker. src/render/boards.ts draws them.
 *  Names come from Overture places as they are. Chains get one plain colour field each (data/shop_chains.json), never a logo or the letters of the brand. */
export interface Boards {
  n: number; /** x, up, z of the middle of the back edge at the bottom, turn of the wall */ at: Float32Array; /** length, height, depth */ dim: Float32Array; /** place of the name in the atlas in pixels: x, y, width, height */ cell: Uint16Array; /** half the size of the name on the board, metres */ half: Float32Array;
  /** colour of the field, kind: 0 board, 1 letters alone, 2 poster, 3 one face of a sign that stands out from the wall, 4 to 6 left end, right end and middle of a board in pieces */ field: Uint8Array; /** colour of the letters, a number for the look */ ink: Uint8Array;
  names: Name[]; /** height of the atlas in pixels, and of one name */ H: number; px: number; box: [number, number, number, number, number, number];
}
/** One name in the atlas. way: 0 one line, 1 both languages side by side, 2 Arabic over English, 3 one language in two lines. */
export interface Name { en: string; ar: string; way: number; x: number; y: number; w: number }
export const ATLAS_W = 2048; const fr = (x: number) => x - Math.floor(x); type Hex = readonly [number, number, number];
const hex = (s: string): Hex => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) as unknown as Hex, CHAINS = (chains as { ground: string; ink: string }[]).map(c => [hex(c.ground), hex(c.ink)] as const);
/** Fields and letters for shops without a colour of their own, as seen in Al Karama and Deira. Made up, like the paint of the houses. */
const FIELD: readonly (readonly [Hex, Hex])[] = ([['#a82422', '#ffffff'], ['#17603a', '#ffffff'], ['#1c3f86', '#ffffff'], ['#c98a1c', '#1a1a1a'], ['#1d6b78', '#ffffff'], ['#7c1f42', '#ffffff'], ['#222326', '#e9d9a8'], ['#e8e6df', '#a3201e'], ['#e3dbc4', '#23324f'], ['#54264f', '#ffffff'], ['#c0531c', '#ffffff'], ['#5a3a24', '#f0dfb6'], ['#eceae4', '#17603a'], ['#26282c', '#ffffff'], ['#f0c22a', '#1a1a1a'], ['#e9e8e3', '#1c3f86']] as const).map(([a, b]) => [hex(a), hex(b)] as const);
/** Some trades keep to a few colours. Rooms by their number in ROOMS. */
const TRADE: Record<number, readonly number[]> = { /* pharmacy */ 1: [1, 12, 4], /* laundry */ 2: [2, 15, 4], /* supermarket */ 4: [1, 0, 14, 12], /* grocery */ 5: [1, 0, 14, 12], /* perfume */ 16: [6, 11, 13], /* jewellery */ 17: [6, 5, 11], /* clinic, dental */ 22: [15, 4, 12], 23: [15, 4, 12], /* bank, travel */ 35: [2, 13, 15], /* tyres */ 46: [13, 0, 14], /* exchange */ 47: [2, 14, 1], /* coffee */ 48: [11, 6, 13, 8] };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h ^ h >>> 13) >>> 0; };
/** Rough width of a letter in units of the size of the type. Size of the type and height of the name in units of the height of the board: capitals fill two thirds of it. */ const EN = .60, AR = .52, FILL = .9, CELL = .98;
/** What a shop sells, for boards with room beside the name. Only trades that the data says for sure. */
const WORD: Record<number, [string, RegExp]> = { 0: ['Bakery', /bak|bread|patis/i], 1: ['Pharmacy', /pharm|drug|medic/i], 2: ['Laundry', /laund|wash|clean|press/i], 4: ['Supermarket', /market|mart|grocer|carrefour|hyper/i], 5: ['Grocery', /market|mart|grocer|food|store|trad/i], 8: ['Tailor', /tailor|stitch|fashion/i], 12: ['Opticals', /optic|eye|vision|lens/i], 18: ['Flowers', /flow|flor|rose|bloom/i], 33: ['Gym', /gym|fit|sport|train|yoga|studio/i], 47: ['Exchange', /exchange|money|western|remit/i] };
/** Which of its three fronts a shop has: 0 a door in the middle, 1 and 2 a door near the right or left end. facade.ts draws it, trolleys and papers keep clear of the door. */
export const frontOf = (f: Front) => { const h = hash(f.en + f.ar + Math.round(f.x) + Math.round(f.y)); return f.room === 4 ? 1 + h % 2 : h % 3; };
/** Middle of the door, part of the unit. */ const DOOR_AT = [.5, .817, .183];
const colours = (f: Front) => f.chain >= 0 && CHAINS[f.chain] ? CHAINS[f.chain] : FIELD[TRADE[f.room]?.[hash(f.en || f.ar) % TRADE[f.room].length] ?? hash(f.en || f.ar) % FIELD.length];

export class BoardPlan {
  private at: number[] = []; private dim: number[] = []; private cell: number[] = []; private half: number[] = []; private field: number[] = []; private ink: number[] = []; private names: Name[] = []; private have = new Map<string, Name>(); private x = 0; private y = 0;
  private done = new Set<Front>(); readonly F: Fronts | null;
  /** px: pixels in the height of one name */
  constructor(private t: Tile, private kit: Dresser, private px: number) { this.F = t.fronts?.list.length ? t.fronts : null; if (this.F) raise(t); }
  /** Fronts on a wall that reaches the ground. Where a road runs through the house, a front takes the free part of its place, or the nearest free piece of the wall. */
  on(x0: number, y0: number, x1: number, y1: number, L: number, gate?: Gate): Stretch[] {
    const l = this.F!.on(x0, y0, x1, y1, shopUnits(L).n); if (!gate || !l.length) return l; const { ox, oy } = this.t, n = Math.ceil(L / .5), free = Array.from({ length: n + 1 }, (_, i) => !opened({ gate }, ox + x0 + (x1 - x0) * i / n, oy + y0 + (y1 - y0) * i / n)); if (free.every(Boolean)) return l;
    const out: Stretch[] = [], open = (u: number) => free[Math.max(0, Math.min(n, Math.round(u / L * n)))] && !out.some(s => u > s.a - .1 && u < s.b + .1), run = (a: number, b: number) => { let best = [0, 0], from = -1; for (let u = a; u <= b + .01; u += .25) { if (open(u)) { if (from < 0) from = u; if (u - from > best[1] - best[0]) best = [from, u]; } else from = -1; } return best; };
    for (const s of l) { let [a, b] = run(s.a, s.b); for (let r = 2; b - a < 2.2 && r < 16; r += 2) [a, b] = run(Math.max(0, s.a - r), Math.min(L, s.b + r)); if (b - a < 2.2) continue; const w = s.b - s.a, m = Math.max(a + Math.min(w, b - a) / 2, Math.min(b - Math.min(w, b - a) / 2, (s.a + s.b) / 2)), h = Math.min(w, b - a) / 2; out.push({ f: s.f, a: m - h, b: m + h }); } return out.sort((p, q) => p.a - q.a);
  }
  /** Height under which nothing else hangs on this wall: the fronts take the place, where the house has no shops of its own. */
  hold(l: Look, w: Wall, s: Stretch[]) { return s.some(q => q.f.type === SHOP) && !(l.shops && w.L > 7) ? LOWEST - .05 : 0; }

  /** Width of a name at its full height on a board of h metres. */
  private wide(en: string, ar: string, h: number) { return (en.length * EN + ar.length * AR) * FILL * h + (en && ar ? .5 * h : 0); }
  private name(en: string, ar: string, wide: number, h: number) {
    const room = Math.max(.3, wide - .3 * h), full = this.wide(en, ar, h); let way = 0, w = full; if (en && ar) { way = 1; if (full > room * 1.45) { way = 2; w = Math.max(en.length * EN * .44 * h, ar.length * AR * .5 * h); } }
    else if (full > room * 1.3 && /\S \S/.test(en || ar)) { way = 3; w = full * .32; }
    w = Math.min(room, w * 1.06); const H = this.px, W = Math.max(16, Math.min(1200, Math.ceil(w / (CELL * h) * H))), key = `${en}|${ar}|${way}|${W}`; let n = this.have.get(key);
    if (!n) { if (this.x + W > ATLAS_W) { this.x = 0; this.y += H + 2; } n = { en, ar, way, x: this.x, y: this.y, w: W }; this.x += W + 4; this.names.push(n); this.have.set(key, n); } return { n, w, h: CELL * h };
  }
  /** u: middle along the wall, z: bottom. The box starts at the wall, so nothing hangs in the air. */
  private put(w: Wall, u: number, z: number, wide: number, h: number, d: number, kind: number, c: readonly [Hex, Hex], en: string, ar: string, tall = 1) {
    const q = kind === 2 ? null : this.name(en, ar, wide, h * tall); this.at.push(w.x0 + w.dx * u, z, -(w.y0 + w.dy * u), Math.atan2(w.dy, w.dx)); this.dim.push(wide, h, d); this.cell.push(q?.n.x ?? 0, q?.n.y ?? 0, q?.n.w ?? 0, this.px); this.half.push(q ? q.w / 2 : 0, q ? q.h / 2 : 0); this.field.push(...c[0], kind); this.ink.push(...c[1], hash(en + ar) & 255);
  }
  /** Everything of the real shops on one wall, once. zt: top of the wall. */
  wall(l: Look | null, w: Wall, s: Stretch[], z0: number, zt: number, main: boolean) {
    for (const { f, a, b } of s) {
      if (f.type === CROWN || this.done.has(f)) continue; this.done.add(f); const u = (a + b) / 2, c = colours(f);
      if (f.type === SHOP) {
        const g = shopUnits(w.L), wide = b - a; this.board(w, u, z0 + g.from, wide - .05, g.to - g.from, g.out + .02, c, f); if (l) this.blade(l, w, a, b, z0, zt, f, c, s); if (l && !(l.shops && w.L > 7)) { const t = trimOf(l); this.kit.box(w, u, z0 + 4.14, Math.min(w.L, wide + .1), .15, .34, t, MAT.WALL, STREET); for (const e of [a + .1, b - .1]) this.kit.box(w, e, z0, .2, 3.1, .17, t, MAT.WALL, NEAR); }
        if (f.room === 4 && !f.half) this.market(w, a, b, z0, f, !!l); continue;
      }
      this.house(l, w, f, a, b, z0, zt, main, s.some(q => q.f.type === SHOP && q.a < b + .2 && q.b > a - .2));
    }
  }
  /** The board of a shop. Where the name alone would look lost on it, the trade stands beside the name or the name comes twice. */
  private board(w: Wall, u: number, z: number, wide: number, h: number, d: number, c: readonly [Hex, Hex], f: Front) {
    const n = this.wide(f.en, f.ar, h), q = WORD[f.room], t = q && !q[1].test(f.en) && n < wide * .62 ? q[0] : '', tw = this.wide(t, '', h * .66), max = wide * .93, unit = n + .9 * h, both = unit + tw + .7 * h, one: [string, string, number, number][] = [[f.en, f.ar, unit, 1]]; let l = one;
    if (t && both < max) { const g: typeof one = [...one, [t, '', tw + .7 * h, .66]]; l = both * 2 < max ? [...g, ...g] : g; } else for (let k = 2; k <= 3 && n * l.length < wide * .4 && unit * k < max; k++) l = [...l, one[0]];
    const sum = l.reduce((s, q) => s + q[2], 0), pad = (wide - sum) / l.length; let at = u - wide / 2; l.forEach(([en, ar, k, tall], i) => { const W = k + pad; this.put(w, at + W / 2, z, W, h, d, l.length < 2 ? 0 : i === 0 ? 4 : i === l.length - 1 ? 5 : 6, c, en, ar, tall); at += W; });
  }
  /** A small sign at a right angle to the wall, over the board. It is read from the road, along the street. Under a balcony it hangs below the board, high enough to walk under it. */
  private blade(l: Look, w: Wall, a: number, b: number, z0: number, zt: number, f: Front, c: readonly [Hex, Hex], /** the name of the house keeps its place */ all: Stretch[]) {
    const name = f.en || f.ar, out = 1.12, cnt = Math.max(1, Math.floor(w.L / l.bay + .3)), cw = w.L / cnt; if (f.half || name.length > 24) return;
    const room = (u: number) => u > .2 && u < w.L - .2 && this.kit.clear(w, u, out + .3, .4), open = (u: number) => { if (zt - z0 < 5.6 || outAt(w, u, z0 + 5.26) || outAt(w, u, z0 + 4.42) || all.some(q => q.f.type !== SHOP && q.f.type !== CROWN && u > q.a - (q.f.room === 1 ? 3.6 : .3) && u < q.b + (q.f.room === 1 ? 3.6 : .3))) return false; const i = Math.floor(u / cw); return ![i - 1, i, i + 1].some(k => k >= 0 && k < cnt && Math.abs((k + .5) * cw - u) < cw / 2 + .2 && (hasBalcony(l, k, 1, cw) || hasBalcony(l, k, 2, cw))); };
    const at = frontOf(f) === 2 ? [b - .3, a + .3] : [a + .3, b - .3], high = at.find(u => room(u) && open(u)), u = high ?? at.find(room); if (u === undefined) return; const z = high === undefined ? 2.36 : 4.42, h = high === undefined ? .7 : .84;
    const n = [w.dy, -w.dx], m = .06 + out / 2, x0 = w.x0 + w.dx * u + n[0] * m, y0 = w.y0 + w.dy * u + n[1] * m; for (const s of [1, -1]) this.put({ x0, y0, dx: n[0] * s, dy: n[1] * s } as Wall, 0, z0 + z, out, h, .07, 3, c, f.en, f.en.length + f.ar.length > 24 ? '' : f.ar);
  }
  /** A supermarket: papers with offers on the glass, trolleys in a row beside the door. No two shops have the same papers. */
  private market(w: Wall, a: number, b: number, z0: number, f: Front, near: boolean) {
    const n = Math.max(1, Math.round((b - a) / 5.4)), u = (b - a) / n, h = hash(f.en + f.ar + Math.round(f.x) + Math.round(f.y)), r = (k: number) => fr((h % 9973) * .1031 + k * .618034), door = DOOR_AT[frontOf(f)], spots = door > .5 ? [.09, .25, .42, .58] : [.42, .58, .75, .91];
    const P = [[hex('#d8261f'), hex('#ffe23a')], [hex('#ffd21c'), hex('#c4201c')], [hex('#f4f2ea'), hex('#c4201c')], [hex('#1f7a3d'), hex('#ffffff')], [hex('#f4f2ea'), hex('#1c4f9c')], [hex('#ef7d1a'), hex('#ffffff')]] as const, cart = near && b - a > 5 ? Math.floor(r(1) * n) : -1, first = door > .5 ? .06 : .55;
    let k = 7; for (let i = 0; i < n; i++) for (const e of spots) { k++; if (r(k) < .45 || i === cart && r(k + 40) < .5) continue; const tall = .7 + .5 * r(k + 9), wide = Math.min(.8, tall * (.62 + .4 * r(k + 17))); this.put(w, a + (i + e + .03 * (r(k + 23) - .5)) * u, z0 + .8 + (2.15 - .8 - tall) * r(k + 31), wide, tall, .05, 2, P[Math.floor(r(k + 5) * 6)], f.en + k + h, ''); }
    if (cart < 0) return; const row = 8, x0 = a + (cart + first) * u + .4; if (!this.kit.clear(w, x0 + 1, .75, .5) || !this.kit.clear(w, x0 + 1, 1.3, .2)) return;
    const steel: Hex = [.30, .31, .32], mesh: Hex = [.17, .175, .18], grip = CHAINS[f.chain]?.[0] ?? P[Math.floor(r(3) * 2)][0], tint: Hex = [grip[0] / 255, grip[1] / 255, grip[2] / 255];
    // The wheels stand on what is drawn there: paving 15 cm over the ground, or the bare ground.
    const px = w.x0 + w.dx * (x0 + .7) + w.dy * .6, py = w.y0 + w.dy * (x0 + .7) - w.dx * .6, paved = this.t.sidewalks.some(q => { const r = q[0]; let l = 1e9, m = -1e9, n = 1e9, o = -1e9; for (let k = 0; k < r.length; k += 2) { l = Math.min(l, r[k]); m = Math.max(m, r[k]); n = Math.min(n, r[k + 1]); o = Math.max(o, r[k + 1]); } return px > l && px < m && py > n && py < o && inside(r, px, py) && !q.slice(1).some(h => inside(h, px, py)); }), g = Math.max(-.4, Math.min(.5, terrainAt(this.t, px, py) + (paved ? .15 : 0) - z0));
    const B = (x: number, y: number, l: number, hh: number, d: number, oo: number, c: Hex = steel, m: number = MAT.METAL) => this.kit.box(w, x, z0 + g + y, l, hh, d, c, m, NEAR, .34 + oo), black: Hex = [.04, .04, .04];
    for (let i = 0; i < row; i++) { const x = x0 + i * .19, first = i === 0, last = i === row - 1;
      B(x - .37, .97, .05, .05, .56, 0, tint, MAT.WALL); for (const d of [0, .52]) { B(x - .35, .14, .04, .84, .04, d); B(x + .02, .86, .76, .04, .04, d); for (const e of [-.28, .33]) B(x + e, 0, .12, .12, .045, d, black, MAT.DARK); }
      /* the basket: floor, sides and ends of wire, seen as dark plates between bright bars */ for (const d of [.005, .525]) { B(x + .02, .54, .70, .33, .025, d, mesh); B(x + .02, .69, .73, .022, .04, d); } B(x + .02, .52, .70, .035, .52, .02, mesh); B(x + .04, .17, .64, .04, .5, .03); if (first) B(x - .33, .54, .03, .35, .54, .01, tint, MAT.WALL); if (last) { B(x + .38, .54, .03, .35, .54, .01, mesh); for (const y of [.58, .72, .86]) B(x + .395, y, .03, .025, .54, .01); }
    }
    /* a hoop of steel tube keeps them in their row */ const a0 = x0 - .62, b0 = x0 + row * .19 + .42; for (const x of [a0, b0]) B(x, 0, .06, .95, .06, .74); for (const y of [.45, .92]) B((a0 + b0) / 2, y, b0 - a0 + .06, .055, .055, .745); for (const x of [a0, b0]) B(x, .92, .055, .055, .74, .02);
  }
  /** The name of a house over its entrance. */
  private house(l: Look | null, w: Wall, f: Front, a: number, b: number, z0: number, zt: number, main: boolean, /** real shops under it */ over: boolean) {
    let u = (a + b) / 2, wide = Math.min(b - a, Math.max(3, Math.min(9, (Math.max(f.en.length, f.ar.length) * .4 + 1)))), h = .62, z = 4.46, d = .42; const /** a hotel on a long wall says it larger */ big = f.room === 1 && w.L > 18; if (big) { h = 1.02; wide = Math.min(w.L * .7, 15, Math.max(4, Math.max(f.en.length, f.ar.length) * .58 + 1.4)); u = Math.max(wide / 2 + .3, Math.min(w.L - wide / 2 - .3, u)); } const out = (p: number, q: number, y: number) => Math.max(0, ...(w.juts ?? []).filter(j => j.b > p && j.a < q && y + h > j.z - z0 - .3).map(j => j.d));
    if (l && over) d = .42; else if (l) {
      const cnt = Math.max(1, Math.floor(w.L / l.bay + .3)), cw = w.L / cnt; if (l.curtain) { if (l.H > 26) { z = 5.35; d = .5; } else { z = 3.1; d = .68; } }
      else if (l.shops) d = l.tower ? .46 : .42; else if (l.villa) { z = Math.max(2.5, Math.min(2.75, l.st.base - .7)); d = .3; }
      else if (main && !l.tower && w.L > 9 && this.kit.free(w, 2) === 0) { /* on the canopy of the entrance */ u = (Math.floor(cnt / 2) + .5) * cw; wide = Math.min(wide, 4.2); z = 3.32; d = 1.5; h = .55; }
      else { z = Math.max(2.55, l.st.base - .72); d = .3; }
      if (z + h > l.st.base - .1 && !l.shops && !l.curtain && !l.villa && !over && z < 3.3) { for (let i = 0; i < cnt; i++) if ((i + 1) * cw > u - wide / 2 && i * cw < u + wide / 2 && hasBalcony(l, i, 2, cw)) d = Math.max(d, 1.2); }
    }
    if (z0 + z + h > zt - .1) { z = zt - z0 - h - .15; if (z < (over ? 4.2 : 2.3)) return; } d = Math.max(d, out(u - wide / 2, u + wide / 2, z) + (l?.shops || l ? .12 : 0)); this.put(w, u, z0 + z, wide, h, d, 0, f.room === 1 ? [hex('#2a2320'), hex('#f1dfb0')] : [hex(hash(f.en) % 2 ? '#e6e2d8' : '#2b2f35'), hex(hash(f.en) % 2 ? '#3a2f22' : '#f2f0ea')], f.en, f.ar);
  }
  /** Letters near the top of a tower. walls: the outline up there, which may be smaller than the one on the ground. */
  crown(walls: Wall[], x0: number, y0: number, x1: number, y1: number, zt: number, /** a light wall takes dark letters by day, glass and dark paint take pale ones */ light = false, /** outline of the house itself */ own?: ArrayLike<number>) {
    if (!this.F) return; const L = Math.hypot(x1 - x0, y1 - y0); for (const { f } of this.F.on(x0, y0, x1, y1, 1)) {
      if (f.type !== CROWN || this.done.has(f)) continue; let best: Wall | null = null, far = 1e9; const nx = (y1 - y0) / L, ny = -(x1 - x0) / L; for (const w of walls) { if (w.dx * (x1 - x0) / L + w.dy * (y1 - y0) / L < .97 || w.L < 5) continue; const q = Math.abs((w.x0 - x0) * nx + (w.y0 - y0) * ny) - w.L * .1; if (q < far) { far = q; best = w; } }
      this.done.add(f); if (!best) continue; const [a, L1] = this.free(best, zt - 3, own); if (L1 < 5) continue; /* read from the road below: one line as high as the wall lets it, a long name in two lines */ const len = (f.en || f.ar).length, two = !(f.en && f.ar), tall = Math.max(1.6, Math.min(5, L1 * .15)), line = Math.min(tall * .8, (L1 - 1) / (len * .56 + .4)), one = two && (line > tall * .42 || !/\S \S/.test(f.en || f.ar)), h = one ? Math.max(1.4, line) : tall, n = one ? len * .56 : two ? len * .34 : Math.max(f.en.length * EN * .34, f.ar.length * AR * .42) * 1.15, wide = Math.min(L1 - 1, Math.max(4, n * h + .4 * h)); this.high.push({ w: best, u: a + L1 / 2, z: zt - h - 1.3, wide, h, c: [hex(light ? f.room === 1 ? '#3a1f16' : '#23272d' : '#f4f4f0'), hex(f.room === 1 ? '#ffe9bd' : '#f4f4f0')], f, light });
    }
  }
  private high: { w: Wall; u: number; z: number; wide: number; h: number; c: readonly [Hex, Hex]; f: Front; light: boolean }[] = [];
  /** The longest piece of a wall that no other house hides at this height: start and length. */
  private free(w: Wall, z: number, own?: ArrayLike<number>): [number, number] {
    const n = Math.max(2, Math.ceil(w.L)), near = this.t.buildings.filter(b => b.rings[0] !== own && !(b.flags & 4) && b.h > 20 && b.maxx > Math.min(w.x0, w.x0 + w.dx * w.L) - 3 && b.minx < Math.max(w.x0, w.x0 + w.dx * w.L) + 3 && b.maxy > Math.min(w.y0, w.y0 + w.dy * w.L) - 3 && b.miny < Math.max(w.y0, w.y0 + w.dy * w.L) + 3 && terrainAt(this.t, b.rings[0][0], b.rings[0][1]) + b.h > z); if (!near.length) return [0, w.L];
    let a = 0, out: [number, number] = [0, 0]; for (let i = 0; i <= n + 1; i++) { const u = Math.min(w.L, i * w.L / n), shut = i > n || [.8, 2].some(v => near.some(b => inside(b.rings[0], w.x0 + w.dx * u + w.dy * v, w.y0 + w.dy * u - w.dx * v))); if (!shut) continue; const e = i > n ? w.L : (i - 1) * w.L / n; if (e - a > out[1]) out = [a, e - a]; a = Math.min(w.L, (i + 1) * w.L / n); } return out;
  }
  /** The names on the roofs come last: they stand in front of the balconies and bays of their wall, so that nothing cuts them, also seen from the road below. */
  private roofs() { for (const { w, u, z, wide, h, c, f, light } of this.high) { const d = Math.max(.72, Math.min(2.4, this.kit.reachOut(w, u, wide, z, z + h) + .06)); this.put(w, u, z, wide, h, d, 1, c, f.en, f.ar); /* dark letters need a pale panel, or they are lost before dark windows */ if (light) this.kit.box(w, u, z - .15, Math.min(w.L - .2, wide + .3), h + .3, .12, [.62, .60, .55], MAT.WALL, 2, d - .24); } this.high = []; }
  /** The brand of a petrol station on the white edge of its canopy, see fuel_roof() in pipeline/blender/roadside.py. */
  private canopies() { for (const f of this.F?.list ?? []) if (f.type === CANOPY) this.put({ x0: f.x, y0: f.y, dx: f.dx, dy: f.dy } as Wall, 0, terrainAt(this.t, f.x - f.dy * f.wide, f.y + f.dx * f.wide) + 5.56, Math.min(6, Math.max(4.4, f.wide * .8)), .7, .06, 0, colours(f), f.en, f.ar); }
  finish(): Boards | null {
    this.roofs(); this.canopies(); const n = this.at.length / 4; if (!n) return null; const box: Boards['box'] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { const r = [this.dim[i * 3] / 2 + 1, 0, this.dim[i * 3] / 2 + 1], h = [r[0], this.dim[i * 3 + 1], r[2]]; for (let k = 0; k < 3; k++) { box[k] = Math.min(box[k], this.at[i * 4 + k] - r[k]); box[k + 3] = Math.max(box[k + 3], this.at[i * 4 + k] + h[k]); } }
    return { n, at: Float32Array.from(this.at), dim: Float32Array.from(this.dim), cell: Uint16Array.from(this.cell), half: Float32Array.from(this.half), field: Uint8Array.from(this.field), ink: Uint8Array.from(this.ink), names: this.names, H: this.y + this.px + 2, px: this.px, box };
  }
}
/** Both faces of the tall sign of a petrol station, over the invented ones of fuel_sign() in pipeline/blender/roadside.py. The faces look along x of the sign. */
export function signBoards(b: { chain: number; en: string; ar: string }): Boards {
  const p = new BoardPlan({ ox: 0, oy: 0 } as Tile, null as never, 48), c = CHAINS[b.chain], two = !!b.en && !!b.ar; for (const s of [1, -1]) { const w = { x0: 0, y0: 0, dx: 0, dy: s } as Wall; p['put'](w, 0, 5.72, 2.46, 3.98, .34, 0, c, '', ''); if (two) p['put'](w, 0, 6.45, 2.3, .85, .36, 0, c, '', b.ar); p['put'](w, 0, two ? 7.65 : 7.2, 2.3, 1, .36, 0, c, b.en || b.ar, ''); } return p.finish()!;
}
export const boardBuffers = (b: Boards) => [b.at, b.dim, b.cell, b.half, b.field, b.ink].map(a => a.buffer as ArrayBuffer);
